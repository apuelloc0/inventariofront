import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Contrato, Abono, EstadoContrato } from '@/types/database';
import { useAuth } from '@/hooks/useAuth';
import { ArrowLeft, Loader2, CreditCard, Calendar, DollarSign, User, Package } from 'lucide-react';
import { format, addDays, addWeeks } from 'date-fns';
import { es } from 'date-fns/locale';

export default function ContratoDetalle() {
  const { id } = useParams<{ id: string }>();
  const [contrato, setContrato] = useState<Contrato | null>(null);
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [montoAbono, setMontoAbono] = useState('');
  const [notasAbono, setNotasAbono] = useState('');
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [contratoRes, abonosRes] = await Promise.all([
        supabase
          .from('contratos')
          .select('*, cliente:clientes(*), producto:productos(*)')
          .eq('id', id)
          .single(),
        supabase
          .from('abonos')
          .select('*')
          .eq('contrato_id', id)
          .order('fecha_pago', { ascending: false }),
      ]);

      if (contratoRes.error) throw contratoRes.error;
      setContrato(contratoRes.data as Contrato);
      setAbonos(abonosRes.data as Abono[]);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAbonoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contrato) return;

    const monto = parseFloat(montoAbono);
    if (monto <= 0) {
      toast({ title: 'El monto debe ser mayor a 0', variant: 'destructive' });
      return;
    }
    if (monto > Number(contrato.saldo_restante)) {
      toast({ title: 'El monto no puede ser mayor al saldo pendiente', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('abonos').insert({
        contrato_id: contrato.id,
        monto_pagado: monto,
        fecha_pago: new Date().toISOString().split('T')[0],
        registrado_por: user?.id,
        notas: notasAbono || null,
      });

      if (error) throw error;

      toast({ title: 'Abono registrado correctamente' });
      setDialogOpen(false);
      setMontoAbono('');
      setNotasAbono('');
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'No se pudo registrar el abono',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const getStatusBadge = (estatus: EstadoContrato) => {
    const config: Record<EstadoContrato, { variant: 'default' | 'secondary' | 'destructive'; label: string }> = {
      activo: { variant: 'default', label: 'Activo' },
      pagado: { variant: 'secondary', label: 'Pagado' },
      vencido: { variant: 'destructive', label: 'Vencido' },
    };
    return <Badge variant={config[estatus].variant}>{config[estatus].label}</Badge>;
  };

  const calcularProximosPagos = () => {
    if (!contrato) return [];
    const pagos: Date[] = [];
    const fechaInicio = new Date(contrato.fecha_inicio);
    const intervalo = contrato.frecuencia_pago === 'semanal' ? 7 : 15;
    const montoCuota = Number(contrato.monto_total) / contrato.cuotas;
    const cuotasPagadas = Math.floor((Number(contrato.monto_total) - Number(contrato.saldo_restante)) / montoCuota);
    
    for (let i = cuotasPagadas; i < contrato.cuotas && pagos.length < 4; i++) {
      pagos.push(addDays(fechaInicio, i * intervalo));
    }
    return pagos;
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

  if (!contrato) {
    return (
      <MainLayout>
        <div className="text-center py-16">
          <h1 className="text-2xl font-bold">Contrato no encontrado</h1>
          <Button asChild className="mt-4">
            <Link to="/contratos">Volver a Contratos</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  const montoCuota = Number(contrato.monto_total) / contrato.cuotas;
  const porcentajePagado = ((Number(contrato.monto_total) - Number(contrato.saldo_restante)) / Number(contrato.monto_total)) * 100;
  const proximosPagos = calcularProximosPagos();

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/contratos">
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-3xl font-bold">Contrato</h1>
                {getStatusBadge(contrato.estatus)}
              </div>
              <p className="text-muted-foreground">
                Creado el {format(new Date(contrato.created_at), "d 'de' MMMM, yyyy", { locale: es })}
              </p>
            </div>
          </div>
          {contrato.estatus === 'activo' && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <CreditCard className="w-4 h-4 mr-2" />
                  Registrar Abono
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Registrar Abono</DialogTitle>
                  <DialogDescription>
                    Saldo pendiente: ${Number(contrato.saldo_restante).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleAbonoSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="monto">Monto del Abono *</Label>
                    <Input
                      id="monto"
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={contrato.saldo_restante}
                      value={montoAbono}
                      onChange={(e) => setMontoAbono(e.target.value)}
                      placeholder={montoCuota.toFixed(2)}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Cuota sugerida: ${montoCuota.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="notas">Notas (opcional)</Label>
                    <Input
                      id="notas"
                      value={notasAbono}
                      onChange={(e) => setNotasAbono(e.target.value)}
                      placeholder="Observaciones del pago"
                    />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={saving}>
                      {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Registrar
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Cliente */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-4 h-4" />
                Cliente
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-semibold">{contrato.cliente?.nombre}</p>
              <p className="text-sm text-muted-foreground">{contrato.cliente?.cedula}</p>
              {contrato.cliente?.telefono && (
                <p className="text-sm text-muted-foreground mt-1">{contrato.cliente.telefono}</p>
              )}
              <Button variant="link" className="px-0 mt-2" asChild>
                <Link to={`/clientes/${contrato.cliente_id}`}>Ver perfil</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Producto */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="w-4 h-4" />
                Producto
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-semibold">{contrato.producto?.nombre}</p>
              <p className="text-sm text-muted-foreground font-mono">{contrato.producto?.sku}</p>
              <Badge variant="outline" className="mt-2">
                {contrato.producto?.tipo === 'linea_blanca' ? 'Línea Blanca' : 'Línea Marrón'}
              </Badge>
            </CardContent>
          </Card>

          {/* Resumen Financiero */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                Resumen
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Monto Total</span>
                <span className="font-semibold">
                  ${Number(contrato.monto_total).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Saldo Pendiente</span>
                <span className="font-semibold text-primary">
                  ${Number(contrato.saldo_restante).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div>
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>Progreso</span>
                  <span>{porcentajePagado.toFixed(0)}%</span>
                </div>
                <Progress value={porcentajePagado} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Próximos Pagos */}
          {contrato.estatus === 'activo' && proximosPagos.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Próximos Pagos
                </CardTitle>
                <CardDescription>
                  Cuota: ${montoCuota.toLocaleString('es-MX', { minimumFractionDigits: 2 })} ({contrato.frecuencia_pago})
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {proximosPagos.map((fecha, index) => (
                    <div
                      key={index}
                      className={`flex justify-between items-center p-3 rounded-lg ${
                        index === 0 ? 'bg-primary/10' : 'bg-muted/50'
                      }`}
                    >
                      <span className={index === 0 ? 'font-medium' : ''}>
                        {format(fecha, "EEEE d 'de' MMMM", { locale: es })}
                      </span>
                      <span className="font-semibold">
                        ${montoCuota.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Historial de Abonos */}
          <Card className={contrato.estatus !== 'activo' || proximosPagos.length === 0 ? 'lg:col-span-2' : ''}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Historial de Abonos
              </CardTitle>
              <CardDescription>
                {abonos.length} pagos registrados
              </CardDescription>
            </CardHeader>
            <CardContent>
              {abonos.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No hay abonos registrados
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Monto</TableHead>
                      <TableHead>Notas</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {abonos.map((abono) => (
                      <TableRow key={abono.id}>
                        <TableCell>
                          {format(new Date(abono.fecha_pago), 'dd/MM/yyyy')}
                        </TableCell>
                        <TableCell className="font-semibold">
                          ${Number(abono.monto_pagado).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {abono.notas || '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
