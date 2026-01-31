-- Crear enum para roles de usuario
CREATE TYPE public.app_role AS ENUM ('admin', 'cobrador');

-- Crear enum para tipo de producto
CREATE TYPE public.tipo_producto AS ENUM ('linea_blanca', 'linea_marron');

-- Crear enum para estado de producto
CREATE TYPE public.estado_producto AS ENUM ('disponible', 'vendido');

-- Crear enum para estado de contrato
CREATE TYPE public.estado_contrato AS ENUM ('activo', 'pagado', 'vencido');

-- Crear enum para frecuencia de pago
CREATE TYPE public.frecuencia_pago AS ENUM ('semanal', 'quincenal');

-- Tabla de perfiles de usuario
CREATE TABLE public.profiles (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE,
    full_name TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabla de roles de usuario (separada para seguridad)
CREATE TABLE public.user_roles (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL DEFAULT 'cobrador',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Tabla de clientes
CREATE TABLE public.clientes (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    cedula TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    telefono TEXT,
    direccion TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabla de productos (inventario)
CREATE TABLE public.productos (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    nombre TEXT NOT NULL,
    sku TEXT NOT NULL UNIQUE,
    tipo tipo_producto NOT NULL,
    estado estado_producto NOT NULL DEFAULT 'disponible',
    descripcion TEXT,
    precio_referencia DECIMAL(12,2),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabla de contratos
CREATE TABLE public.contratos (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    cliente_id UUID REFERENCES public.clientes(id) ON DELETE RESTRICT NOT NULL,
    producto_id UUID REFERENCES public.productos(id) ON DELETE RESTRICT NOT NULL,
    monto_total DECIMAL(12,2) NOT NULL,
    cuotas INTEGER NOT NULL CHECK (cuotas > 0),
    frecuencia_pago frecuencia_pago NOT NULL,
    fecha_inicio DATE NOT NULL,
    saldo_restante DECIMAL(12,2) NOT NULL,
    estatus estado_contrato NOT NULL DEFAULT 'activo',
    notas TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabla de abonos
CREATE TABLE public.abonos (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    contrato_id UUID REFERENCES public.contratos(id) ON DELETE RESTRICT NOT NULL,
    monto_pagado DECIMAL(12,2) NOT NULL CHECK (monto_pagado > 0),
    fecha_pago DATE NOT NULL DEFAULT CURRENT_DATE,
    registrado_por UUID REFERENCES auth.users(id),
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Índices para mejor rendimiento
CREATE INDEX idx_clientes_cedula ON public.clientes(cedula);
CREATE INDEX idx_clientes_nombre ON public.clientes(nombre);
CREATE INDEX idx_contratos_cliente ON public.contratos(cliente_id);
CREATE INDEX idx_contratos_estatus ON public.contratos(estatus);
CREATE INDEX idx_contratos_fecha_inicio ON public.contratos(fecha_inicio);
CREATE INDEX idx_abonos_contrato ON public.abonos(contrato_id);
CREATE INDEX idx_abonos_fecha ON public.abonos(fecha_pago);
CREATE INDEX idx_productos_estado ON public.productos(estado);
CREATE INDEX idx_user_roles_user ON public.user_roles(user_id);

-- Habilitar RLS en todas las tablas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abonos ENABLE ROW LEVEL SECURITY;

-- Función para verificar roles (security definer para evitar recursión)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles
        WHERE user_id = _user_id
        AND role = _role
    )
$$;

-- Función para verificar si es admin o cobrador
CREATE OR REPLACE FUNCTION public.is_authenticated_user(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles
        WHERE user_id = _user_id
    )
$$;

-- Función para actualizar updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Triggers para updated_at
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_clientes_updated_at
    BEFORE UPDATE ON public.clientes
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_productos_updated_at
    BEFORE UPDATE ON public.productos
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_contratos_updated_at
    BEFORE UPDATE ON public.contratos
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Función para crear perfil automáticamente al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (user_id, username, full_name)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'username', NEW.email), NEW.raw_user_meta_data->>'full_name');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger para crear perfil automáticamente
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Función para actualizar saldo y estatus del contrato al registrar abono
CREATE OR REPLACE FUNCTION public.handle_new_abono()
RETURNS TRIGGER AS $$
DECLARE
    nuevo_saldo DECIMAL(12,2);
BEGIN
    -- Calcular nuevo saldo
    SELECT saldo_restante - NEW.monto_pagado INTO nuevo_saldo
    FROM public.contratos
    WHERE id = NEW.contrato_id;
    
    -- Actualizar contrato
    UPDATE public.contratos
    SET saldo_restante = nuevo_saldo,
        estatus = CASE WHEN nuevo_saldo <= 0 THEN 'pagado'::estado_contrato ELSE estatus END,
        updated_at = now()
    WHERE id = NEW.contrato_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger para actualizar saldo al registrar abono
CREATE TRIGGER on_abono_created
    AFTER INSERT ON public.abonos
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_abono();

-- Función para marcar producto como vendido al crear contrato
CREATE OR REPLACE FUNCTION public.handle_new_contrato()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.productos
    SET estado = 'vendido'::estado_producto,
        updated_at = now()
    WHERE id = NEW.producto_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger para marcar producto como vendido
CREATE TRIGGER on_contrato_created
    AFTER INSERT ON public.contratos
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_contrato();

-- RLS Policies para profiles
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
    ON public.profiles FOR SELECT
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies para user_roles (solo lectura para usuarios autenticados)
CREATE POLICY "Users can view own role"
    ON public.user_roles FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage roles"
    ON public.user_roles FOR ALL
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies para clientes (todos los usuarios autenticados pueden ver/gestionar)
CREATE POLICY "Authenticated users can view clientes"
    ON public.clientes FOR SELECT
    USING (public.is_authenticated_user(auth.uid()));

CREATE POLICY "Authenticated users can insert clientes"
    ON public.clientes FOR INSERT
    WITH CHECK (public.is_authenticated_user(auth.uid()));

CREATE POLICY "Authenticated users can update clientes"
    ON public.clientes FOR UPDATE
    USING (public.is_authenticated_user(auth.uid()));

CREATE POLICY "Only admins can delete clientes"
    ON public.clientes FOR DELETE
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies para productos
CREATE POLICY "Authenticated users can view productos"
    ON public.productos FOR SELECT
    USING (public.is_authenticated_user(auth.uid()));

CREATE POLICY "Only admins can insert productos"
    ON public.productos FOR INSERT
    WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update productos"
    ON public.productos FOR UPDATE
    USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can delete productos"
    ON public.productos FOR DELETE
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies para contratos
CREATE POLICY "Authenticated users can view contratos"
    ON public.contratos FOR SELECT
    USING (public.is_authenticated_user(auth.uid()));

CREATE POLICY "Only admins can insert contratos"
    ON public.contratos FOR INSERT
    WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update contratos"
    ON public.contratos FOR UPDATE
    USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can delete contratos"
    ON public.contratos FOR DELETE
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies para abonos
CREATE POLICY "Authenticated users can view abonos"
    ON public.abonos FOR SELECT
    USING (public.is_authenticated_user(auth.uid()));

CREATE POLICY "Authenticated users can insert abonos"
    ON public.abonos FOR INSERT
    WITH CHECK (public.is_authenticated_user(auth.uid()));

CREATE POLICY "Only admins can delete abonos"
    ON public.abonos FOR DELETE
    USING (public.has_role(auth.uid(), 'admin'));