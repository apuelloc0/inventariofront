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
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface Cliente {
  id: string;
  cedula: string;
  nombre: string;
  telefono: string | null;
  direccion: string | null;
  created_at: string;
  updated_at: string;
}

export interface Producto {
  id: string;
  nombre: string;
  sku: string;
  tipo: TipoProducto;
  estado: EstadoProducto;
  descripcion: string | null;
  precio_referencia: number | null;
  created_at: string;
  updated_at: string;
}

export interface Contrato {
  id: string;
  cliente_id: string;
  producto_id: string;
  monto_total: number;
  cuotas: number;
  frecuencia_pago: FrecuenciaPago;
  fecha_inicio: string;
  saldo_restante: number;
  estatus: EstadoContrato;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  cliente?: Cliente;
  producto?: Producto;
}

export interface Abono {
  id: string;
  contrato_id: string;
  monto_pagado: number;
  fecha_pago: string;
  registrado_por: string | null;
  notas: string | null;
  created_at: string;
  // Joined data
  contrato?: Contrato;
}
