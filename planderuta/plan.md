

# Sistema de Gestión de Inventarios y Cobranzas

Sistema web para administrar clientes, contratos de crédito, cobranzas e inventario de línea blanca y marrón, con cálculo automático de saldos y reportes operativos.

---

## 🔐 Módulo de Autenticación y Roles

### Pantalla de Login
- Formulario seguro de inicio de sesión con usuario y contraseña
- Contraseñas cifradas en base de datos
- Redirección automática según el rol del usuario

### Gestión de Roles
- **Administradora**: Acceso completo a clientes, contratos, inventario, reportes y gestión de usuarios
- **Personal de Cobranza**: Acceso a consulta de tarjetería, registro de abonos y lista de cobros del día

### Administración de Usuarios (Solo Admin)
- Lista de usuarios registrados en el sistema
- Alta de nuevos empleados (Cobradores)
- Bloqueo/Desactivación de acceso a ex-empleados
- Restablecimiento de contraseñas

---

## 👥 Módulo de Tarjetería Digital (Clientes)

### Lista de Clientes
- Tabla con búsqueda rápida por cédula, nombre o teléfono
- Indicador visual del estado de cada cliente (con contratos activos, sin deuda, moroso)
- Botones de acción para ver detalle, editar o crear nuevo contrato

### Formulario de Cliente
- Campos: cédula/documento, nombre completo, teléfono, dirección
- Validación en tiempo real de campos obligatorios
- Historial de contratos asociados visible desde el perfil del cliente

---

## 📋 Módulo de Contratos de Crédito

### Lista de Contratos
- Vista filtrable por estado (activo, pagado, vencido)
- Información resumida: cliente, producto, monto total, saldo pendiente, próximo pago
- Código de colores para contratos al día vs. atrasados

### Creación de Contrato
- Selección de cliente existente o creación rápida de nuevo cliente
- Selección de producto del inventario disponible
- Configuración de: monto total, número de cuotas, frecuencia de pago (semanal/quincenal), fecha de inicio
- Cálculo automático del monto por cuota
- Al confirmar, el producto cambia a estado "vendido"

### Detalle de Contrato
- Información completa del contrato y cliente
- Saldo restante calculado en tiempo real
- Historial de abonos realizados con fechas y montos
- **Generación de PDF del Contrato**: Documento legal con tabla de amortización y espacio para firma
- Próximas fechas de pago programadas

---

## 💰 Módulo de Abonos y Cobranzas

### Registro de Abono
- Búsqueda rápida de contrato por nombre de cliente o número de contrato
- Visualización del saldo pendiente antes de registrar
- Campo para monto del abono con validación (no mayor al saldo)
- Actualización automática del saldo restante
- Cambio automático de estado a "pagado" cuando el saldo llega a cero
- Generación de comprobante digital del pago
- **Anulación de Movimientos**: Opción exclusiva de Admin para corregir errores de digitación

### Lista de Cobros del Día
- Vista automática de todos los pagos que vencen hoy
- Información del cliente, monto a cobrar y dirección
- Marcador para indicar si ya fue cobrado
- Alerta visual para pagos atrasados

---

## 📦 Módulo de Inventario

### Lista de Productos
- Catálogo de productos de línea blanca (neveras, lavadoras) y marrón (televisores, equipos de sonido)
- Filtros por tipo de producto y estado (disponible/vendido)
- Información: nombre, SKU, estado, contrato asociado (si aplica)

### Gestión de Productos
- Formulario para agregar nuevos productos al inventario
- Edición de productos existentes
- Vista de productos vendidos con enlace al contrato correspondiente

---

## 📊 Módulo de Reportes

### Reporte de Cobros del Día
- Lista detallada de pagos programados para hoy
- Total esperado a recaudar
- Exportable o imprimible para uso en campo

### Resumen de Recaudación
- Total cobrado por día, semana o mes
- Desglose por cobrador (cuando aplique)
- Comparativa con períodos anteriores

### Estado de Cartera
- Total de contratos activos y saldos pendientes
- Contratos en mora (pagos atrasados)
- Contratos próximos a completar
- Indicadores clave del negocio

---

## 🖥️ Dashboard Principal

### Panel de Control (Administradora)
- Resumen de cobros del día con monto total
- Alertas de contratos vencidos o morosos
- Productos disponibles en inventario
- Acceso rápido a los módulos principales

### Panel de Control (Cobrador)
- Lista de cobros asignados para hoy
- Registro rápido de abonos
- Consulta de tarjetería de clientes

---

## 🗄️ Estructura de Base de Datos

### Diagrama Relacional
```
USUARIOS
├── id (UUID, PK)
├── username (único)
├── email
└── created_at

USER_ROLES (tabla separada para roles)
├── id (UUID, PK)
├── user_id (FK → usuarios)
└── role (admin/cobrador)

CLIENTES
├── id (UUID, PK)
├── cedula (único)
├── nombre
├── telefono
├── direccion
└── created_at

PRODUCTOS
├── id (UUID, PK)
├── nombre
├── sku (único)
├── tipo (linea_blanca/linea_marron)
├── estado (disponible/vendido)
└── created_at

CONTRATOS
├── id (UUID, PK)
├── cliente_id (FK → clientes)
├── producto_id (FK → productos)
├── monto_total
├── cuotas
├── frecuencia_pago (semanal/quincenal)
├── fecha_inicio
├── saldo_restante (calculado)
├── estatus (activo/pagado/vencido)
└── created_at

ABONOS
├── id (UUID, PK)
├── contrato_id (FK → contratos)
├── monto_pagado
├── fecha_pago
├── registrado_por (FK → usuarios)
└── created_at
```

---

## 🎨 Diseño Visual

- **Estilo**: Simple y funcional, enfocado en productividad
- **Colores**: Paleta neutra con acentos para estados (verde = al día, amarillo = próximo vencimiento, rojo = moroso)
- **Navegación**: Menú lateral con acceso directo a módulos principales
- **Optimizado para desktop**: Tablas amplias, formularios claros, tipografía legible

---

## ⚡ Características Técnicas

- Consultas optimizadas para respuesta menor a 2 segundos
- Cálculo de saldos en tiempo real al registrar abonos
- Alertas automáticas de cobros del día al iniciar sesión
- Validación de formularios con mensajes claros
- Backend con Lovable Cloud (Supabase) para autenticación, base de datos y funciones
