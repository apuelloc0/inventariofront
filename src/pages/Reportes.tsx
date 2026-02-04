import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import api from '@/lib/api';
import { Contrato, Abono } from '@/types/database';
import { useAuth } from '@/hooks/useAuth';
import { 
  BarChart3, 
  CreditCard, 
  AlertTriangle, 
  TrendingUp,
  Loader2,
  FileText,
  DollarSign,
  Users
} from 'lucide-react';
import { format, startOfWeek, startOfMonth, endOfWeek, endOfMonth, isWithinInterval, subMonths, addDays } from 'date-fns';
import { es } from 'date-fns/locale';

interface ReporteStats {
  totalRecaudadoHoy: number;
  totalRecaudadoSemana: number;
  totalRecaudadoMes: number;
  contratosActivos: number;
  saldosPendientes: number;
  contratosMorosos: number;
  contratosProximosCompletar: number;
}

export default function Reportes() {
  const { isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<ReporteStats | null>(null);
  const [cobrosHoy, setCobrosHoy] = useState<any[]>([]);
  const [abonosRecientes, setAbonosRecientes] = useState<Abono[]>([]);
  const [contratosMorosos, setContratosMorosos] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Si termina de cargar y NO es admin, lo sacamos de aquí
    if (!authLoading) {
      if (!isAdmin) {
        navigate('/dashboard');
      } else {
        fetchReporteData();
      }
    }
  }, [authLoading, isAdmin, navigate]);

  const fetchReporteData = async () => {
    try {
      const hoy = new Date();
      const inicioSemana = startOfWeek(hoy, { weekStartsOn: 1 });
      const finSemana = endOfWeek(hoy, { weekStartsOn: 1 });
      const inicioMes = startOfMonth(hoy);
      const finMes = endOfMonth(hoy);

      // Peticiones en paralelo a la API local
      const [abonosRes, contratosRes] = await Promise.all([
        api.get('/abonos'),
        api.get('/contratos')
      ]);

      // Normalizar abonos
      const abonos = (abonosRes.data as any[]).map(a => {
        const contrato = a.Contrato || a.contrato;
        if (contrato) {
          contrato.cliente = contrato.Cliente || contrato.cliente;
        }
        return { ...a, contrato };
      }) as Abono[] || [];

      // Normalizar y filtrar contratos activos
      const allContratos = (contratosRes.data as any[]).map((c: any) => ({
        ...c,
        cliente: c.Cliente || c.cliente,
        producto: c.Producto || c.producto
      })) as Contrato[] || [];
      const contratos = allContratos.filter(c => c.estatus === 'activo');

      // Calculate stats
      const hoyStr = format(hoy, 'yyyy-MM-dd');
      const totalRecaudadoHoy = abonos
        .filter(a => a.fecha_pago === hoyStr)
        .reduce((sum, a) => sum + Number(a.monto_pagado), 0);

      const totalRecaudadoSemana = abonos
        .filter(a => {
          const fecha = new Date(a.fecha_pago);
          return isWithinInterval(fecha, { start: inicioSemana, end: finSemana });
        })
        .reduce((sum, a) => sum + Number(a.monto_pagado), 0);

      const totalRecaudadoMes = abonos
        .filter(a => {
          const fecha = new Date(a.fecha_pago);
          return isWithinInterval(fecha, { start: inicioMes, end: finMes });
        })
        .reduce((sum, a) => sum + Number(a.monto_pagado), 0);

      const saldosPendientes = contratos.reduce((sum, c) => sum + Number(c.saldo_restante), 0);

      // Find morosos and proximos a completar
      const morosos: Contrato[] = [];
      const proximosCompletar: Contrato[] = [];

      contratos.forEach(contrato => {
        const fechaInicio = new Date(contrato.fecha_inicio);
        const intervalo = contrato.frecuencia_pago === 'semanal' ? 7 : 15;
        const montoCuota = Number(contrato.monto_total) / contrato.cuotas;
        const diasDesdeInicio = Math.floor((hoy.getTime() - fechaInicio.getTime()) / (1000 * 60 * 60 * 24));
        const cuotasEsperadas = Math.floor(diasDesdeInicio / intervalo) + 1;
        const pagadoHasta = Number(contrato.monto_total) - Number(contrato.saldo_restante);
        const cuotasPagadas = Math.floor(pagadoHasta / montoCuota);

        if (cuotasPagadas < cuotasEsperadas - 1) {
          morosos.push(contrato);
        }

        const porcentajePagado = pagadoHasta / Number(contrato.monto_total);
        if (porcentajePagado >= 0.8 && Number(contrato.saldo_restante) > 0) {
          proximosCompletar.push(contrato);
        }
      });

      setStats({
        totalRecaudadoHoy,
        totalRecaudadoSemana,
        totalRecaudadoMes,
        contratosActivos: contratos.length,
        saldosPendientes,
        contratosMorosos: morosos.length,
        contratosProximosCompletar: proximosCompletar.length,
      });

      setAbonosRecientes(abonos.slice(0, 10));
      setContratosMorosos(morosos);

      // Calculate cobros del día
      const cobros: any[] = [];
      contratos.forEach((contrato) => {
        const fechaInicio = new Date(contrato.fecha_inicio);
        const intervalo = contrato.frecuencia_pago === 'semanal' ? 7 : 15;
        const montoCuota = Number(contrato.monto_total) / contrato.cuotas;

        for (let i = 0; i < contrato.cuotas; i++) {
          const fechaPago = addDays(fechaInicio, i * intervalo);
          if (format(fechaPago, 'yyyy-MM-dd') === hoyStr) {
            const pagadoHasta = Number(contrato.monto_total) - Number(contrato.saldo_restante);
            if (pagadoHasta < (i + 1) * montoCuota) {
              cobros.push({
                cliente: contrato.cliente?.nombre,
                direccion: contrato.cliente?.direccion,
                monto: montoCuota,
              });
            }
            break;
          }
        }
      });
      setCobrosHoy(cobros);

    } catch (error) {
      console.error('Error fetching reporte data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Reportes</h1>
          <p className="text-muted-foreground">Análisis y métricas del negocio</p>
        </div>

        {/* Stats Overview */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Recaudado Hoy</p>
                  <p className="text-2xl font-bold">
                    ${stats?.totalRecaudadoHoy.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <DollarSign className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Recaudado Esta Semana</p>
                  <p className="text-2xl font-bold">
                    ${stats?.totalRecaudadoSemana.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <TrendingUp className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Recaudado Este Mes</p>
                  <p className="text-2xl font-bold">
                    ${stats?.totalRecaudadoMes.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <BarChart3 className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Saldos Pendientes</p>
                  <p className="text-2xl font-bold">
                    ${stats?.saldosPendientes.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <FileText className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Secondary Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Contratos Activos</p>
                  <p className="text-2xl font-bold">{stats?.contratosActivos}</p>
                </div>
                <Users className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card className={stats?.contratosMorosos ? 'border-destructive/50' : ''}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">En Mora</p>
                  <p className={`text-2xl font-bold ${stats?.contratosMorosos ? 'text-destructive' : ''}`}>
                    {stats?.contratosMorosos}
                  </p>
                </div>
                <AlertTriangle className={`w-8 h-8 ${stats?.contratosMorosos ? 'text-destructive' : 'text-muted-foreground'} opacity-80`} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Próximos a Completar</p>
                  <p className="text-2xl font-bold">{stats?.contratosProximosCompletar}</p>
                </div>
                <CreditCard className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs for detailed reports */}
        <Tabs defaultValue="cobros" className="space-y-4">
          <TabsList>
            <TabsTrigger value="cobros">Cobros del Día</TabsTrigger>
            <TabsTrigger value="recaudacion">Últimas Recaudaciones</TabsTrigger>
            <TabsTrigger value="morosos">Contratos Morosos</TabsTrigger>
          </TabsList>

          <TabsContent value="cobros">
            <Card>
              <CardHeader>
                <CardTitle>Reporte de Cobros del Día</CardTitle>
                <CardDescription>
                  {format(new Date(), "EEEE d 'de' MMMM, yyyy", { locale: es })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {cobrosHoy.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">
                    No hay cobros programados para hoy
                  </p>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Cliente</TableHead>
                          <TableHead>Dirección</TableHead>
                          <TableHead className="text-right">Monto</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {cobrosHoy.map((cobro, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium">{cobro.cliente}</TableCell>
                            <TableCell>{cobro.direccion || '-'}</TableCell>
                            <TableCell className="text-right font-semibold">
                              ${cobro.monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <div className="mt-4 p-4 bg-muted rounded-lg text-right">
                      <span className="text-sm text-muted-foreground">Total a Recaudar: </span>
                      <span className="text-xl font-bold">
                        ${cobrosHoy.reduce((sum, c) => sum + c.monto, 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="recaudacion">
            <Card>
              <CardHeader>
                <CardTitle>Últimas Recaudaciones</CardTitle>
                <CardDescription>Historial de pagos recibidos</CardDescription>
              </CardHeader>
              <CardContent>
                {abonosRecientes.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">
                    No hay recaudaciones registradas
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead className="text-right">Monto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {abonosRecientes.map((abono) => (
                        <TableRow key={abono.id}>
                          <TableCell>
                            {format(new Date(abono.fecha_pago), 'dd/MM/yyyy')}
                          </TableCell>
                          <TableCell>
                            {(abono as any).contrato?.cliente?.nombre || '-'}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            ${Number(abono.monto_pagado).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="morosos">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  Contratos en Mora
                </CardTitle>
                <CardDescription>Contratos con pagos atrasados</CardDescription>
              </CardHeader>
              <CardContent>
                {contratosMorosos.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">
                    No hay contratos en mora 🎉
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Producto</TableHead>
                        <TableHead>Saldo Pendiente</TableHead>
                        <TableHead>Contacto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {contratosMorosos.map((contrato) => (
                        <TableRow key={contrato.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{contrato.cliente?.nombre}</p>
                              <p className="text-xs text-muted-foreground">{contrato.cliente?.cedula}</p>
                            </div>
                          </TableCell>
                          <TableCell>{contrato.producto?.nombre}</TableCell>
                          <TableCell className="font-semibold text-destructive">
                            ${Number(contrato.saldo_restante).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell>{contrato.cliente?.telefono || '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
