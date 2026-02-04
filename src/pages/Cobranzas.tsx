import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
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
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';
import { Contrato } from '@/types/database';
import { useAuth } from '@/hooks/useAuth';
import { CreditCard, Loader2, MapPin, Phone, AlertTriangle, CheckCircle, Search, Info } from 'lucide-react';
import { format, addDays, isToday, isBefore, startOfDay } from 'date-fns';
import { es } from 'date-fns/locale';

interface CobroItem {
  contrato: Contrato;
  fechaCobro: Date;
  montoCuota: number;
  esMoroso: boolean;
}

export default function Cobranzas() {
  const [cobrosHoy, setCobrosHoy] = useState<CobroItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCobro, setSelectedCobro] = useState<CobroItem | null>(null);
  const [montoAbono, setMontoAbono] = useState('');
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    fetchCobrosHoy();
  }, []);

  const fetchCobrosHoy = async () => {
    try {
      const { data } = await api.get('/contratos');

      const hoy = startOfDay(new Date());
      const cobros: CobroItem[] = [];

      // Normalizar y filtrar activos
      const contratosActivos = data
        .map((c: any) => ({ ...c, cliente: c.Cliente || c.cliente, producto: c.Producto || c.producto }))
        .filter((c: any) => c.estatus === 'activo');

      (contratosActivos as Contrato[]).forEach((contrato) => {
        const fechaInicio = new Date(contrato.fecha_inicio);
        const intervalo = contrato.frecuencia_pago === 'semanal' ? 7 : 15;
        const montoCuota = Number(contrato.monto_total) / contrato.cuotas;

        // Calculate all payment dates and find those due today or overdue
        for (let i = 0; i < contrato.cuotas; i++) {
          const fechaPago = addDays(fechaInicio, i * intervalo);
          const pagadoHasta = Number(contrato.monto_total) - Number(contrato.saldo_restante);
          const cuotasNecesarias = i + 1;
          const montoPagadoRequerido = cuotasNecesarias * montoCuota;

          if (pagadoHasta < montoPagadoRequerido) {
            if (isToday(fechaPago)) {
              cobros.push({
                contrato,
                fechaCobro: fechaPago,
                montoCuota,
                esMoroso: false,
              });
              break;
            } else if (isBefore(fechaPago, hoy)) {
              cobros.push({
                contrato,
                fechaCobro: fechaPago,
                montoCuota,
                esMoroso: true,
              });
              break;
            }
          }
        }
      });

      // Sort: morosos first, then by date
      cobros.sort((a, b) => {
        if (a.esMoroso && !b.esMoroso) return -1;
        if (!a.esMoroso && b.esMoroso) return 1;
        return a.fechaCobro.getTime() - b.fechaCobro.getTime();
      });

      setCobrosHoy(cobros);
    } catch (error) {
      console.error('Error fetching cobros:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRegistrarAbono = (cobro: CobroItem) => {
    setSelectedCobro(cobro);
    setMontoAbono(cobro.montoCuota.toFixed(2));
    setDialogOpen(true);
  };

  const handleAbonoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCobro) return;

    const monto = parseFloat(montoAbono);
    if (monto <= 0) {
      toast({ title: 'El monto debe ser mayor a 0', variant: 'destructive' });
      return;
    }
    if (monto > Number(selectedCobro.contrato.saldo_restante)) {
      toast({ title: 'El monto no puede ser mayor al saldo pendiente', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      await api.post('/abonos', {
        contratoId: selectedCobro.contrato.id,
        monto_pagado: monto,
        registradoPor: user?.id,
      });

      toast({ title: 'Abono registrado correctamente' });
      setDialogOpen(false);
      setSelectedCobro(null);
      setMontoAbono('');
      fetchCobrosHoy();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'No se pudo registrar el abono',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredCobros = cobrosHoy.filter((c) =>
    c.contrato.cliente?.nombre.toLowerCase().includes(search.toLowerCase()) ||
    c.contrato.cliente?.cedula.includes(search)
  );

  const totalEsperado = filteredCobros.reduce((sum, c) => sum + c.montoCuota, 0);
  const morosos = filteredCobros.filter((c) => c.esMoroso).length;

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">Cobranzas del Día</h1>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="w-5 h-5 text-muted-foreground hover:text-primary cursor-help transition-colors" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p>Esta es tu <b>agenda automática</b>. El sistema revisa todos los contratos activos y te muestra quién debe pagar hoy. Usa el botón "Cobrar" para registrar el pago.</p>
              </TooltipContent>
            </Tooltip>
          </div>
          <p className="text-muted-foreground">
            {format(new Date(), "EEEE d 'de' MMMM, yyyy", { locale: es })}
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Cobros Pendientes</p>
                  <p className="text-2xl font-bold">{filteredCobros.length}</p>
                </div>
                <CreditCard className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total a Recaudar</p>
                  <p className="text-2xl font-bold">
                    ${totalEsperado.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <CheckCircle className="w-8 h-8 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
          {morosos > 0 && (
            <Card className="border-destructive/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">En Mora</p>
                    <p className="text-2xl font-bold text-destructive">{morosos}</p>
                  </div>
                  <AlertTriangle className="w-8 h-8 text-destructive opacity-80" />
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Lista de Cobros */}
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <CardTitle>Lista de Cobros</CardTitle>
                <CardDescription>Pagos programados para hoy y atrasados</CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar cliente..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : filteredCobros.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No hay cobros pendientes para hoy</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Contacto</TableHead>
                      <TableHead>Dirección</TableHead>
                      <TableHead>Monto</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCobros.map((cobro, index) => (
                      <TableRow key={`${cobro.contrato.id}-${index}`}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{cobro.contrato.cliente?.nombre}</p>
                            <p className="text-xs text-muted-foreground">{cobro.contrato.cliente?.cedula}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {cobro.contrato.cliente?.telefono ? (
                            <span className="flex items-center gap-1 text-sm">
                              <Phone className="w-3 h-3" />
                              {cobro.contrato.cliente.telefono}
                            </span>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell className="max-w-[200px]">
                          {cobro.contrato.cliente?.direccion ? (
                            <span className="flex items-center gap-1 text-sm truncate">
                              <MapPin className="w-3 h-3 flex-shrink-0" />
                              {cobro.contrato.cliente.direccion}
                            </span>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell className="font-semibold">
                          ${cobro.montoCuota.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell>
                          {cobro.esMoroso ? (
                            <Badge variant="destructive">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Atrasado
                            </Badge>
                          ) : (
                            <Badge>Hoy</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" onClick={() => handleRegistrarAbono(cobro)}>
                            <CreditCard className="w-4 h-4 mr-1" />
                            Cobrar
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialog de Abono */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar Cobro</DialogTitle>
            <DialogDescription>
              {selectedCobro && (
                <>
                  Cliente: {selectedCobro.contrato.cliente?.nombre}
                  <br />
                  Saldo pendiente: ${Number(selectedCobro.contrato.saldo_restante).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAbonoSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="monto">Monto del Cobro *</Label>
              <Input
                id="monto"
                type="number"
                step="0.01"
                min="0.01"
                max={selectedCobro?.contrato.saldo_restante}
                value={montoAbono}
                onChange={(e) => setMontoAbono(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Registrar Cobro
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
