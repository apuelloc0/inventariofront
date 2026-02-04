// Custom types for the application
export type AppRole = 'admin' | 'cobrador';
export type TipoProducto = 'linea_blanca' | 'linea_marron';
export type EstadoProducto = 'disponible' | 'vendido';
export type EstadoContrato = 'activo' | 'pagado' | 'vencido';
export type FrecuenciaPago = 'semanal' | 'quincenal';

export interface Profile {
  id: string;
  user_id: string;
  username: string;
  full_name: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  createdAt: string;
}

export interface Cliente {
  id: string;
  cedula: string;
  nombre: string;
  telefono: string | null;
  direccion: string | null;
  createdAt: string;
  updatedAt: string;
  // Sequelize a veces devuelve las relaciones en mayúscula o minúscula, definimos ambas por seguridad
  Contratos?: Contrato[];
}

export interface Producto {
  id: string;
  nombre: string;
  sku: string;
  tipo: TipoProducto;
  estado: EstadoProducto;
  descripcion: string | null;
  precio_referencia: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Contrato {
  id: string;
  clienteId: string;
  productoId: string;
  monto_total: number;
  cuotas: number;
  frecuencia_pago: FrecuenciaPago;
  fecha_inicio: string;
  saldo_restante: number;
  estatus: EstadoContrato;
  notas: string | null;
  creadoPor: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined data
  cliente?: Cliente;
  producto?: Producto;
}

export interface Abono {
  id: string;
  contratoId: string;
  monto_pagado: number;
  fecha_pago: string;
  registradoPor: string | null;
  notas: string | null;
  createdAt: string;
  // Joined data
  contrato?: Contrato;
}
