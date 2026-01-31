import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Cliente, Producto, FrecuenciaPago } from '@/types/database';
import { useAuth } from '@/hooks/useAuth';
import { ArrowLeft, Loader2, Calculator } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ContratoNuevo() {
  const [searchParams] = useSearchParams();
  const preselectedClienteId = searchParams.get('cliente');
  
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    cliente_id: preselectedClienteId || '',
    producto_id: '',
    monto_total: '',
    cuotas: '',
    frecuencia_pago: 'semanal' as FrecuenciaPago,
    fecha_inicio: new Date().toISOString().split('T')[0],
  });
  
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [clientesRes, productosRes] = await Promise.all([
        supabase.from('clientes').select('*').order('nombre'),
        supabase.from('productos').select('*').eq('estado', 'disponible').order('nombre'),
      ]);

      if (clientesRes.error) throw clientesRes.error;
      if (productosRes.error) throw productosRes.error;

      setClientes(clientesRes.data as Cliente[]);
      setProductos(productosRes.data as Producto[]);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const montoTotal = parseFloat(formData.monto_total);
      const cuotas = parseInt(formData.cuotas);

      const { error } = await supabase.from('contratos').insert({
        cliente_id: formData.cliente_id,
        producto_id: formData.producto_id,
        monto_total: montoTotal,
        cuotas,
        frecuencia_pago: formData.frecuencia_pago,
        fecha_inicio: formData.fecha_inicio,
        saldo_restante: montoTotal,
        estatus: 'activo',
        created_by: user?.id,
      });

      if (error) throw error;

      toast({ title: 'Contrato creado correctamente' });
      navigate('/contratos');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'No se pudo crear el contrato',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const montoCuota = formData.monto_total && formData.cuotas
    ? parseFloat(formData.monto_total) / parseInt(formData.cuotas)
    : 0;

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
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/contratos">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Nuevo Contrato</h1>
            <p className="text-muted-foreground">Crea un nuevo contrato de crédito</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Datos del Contrato</CardTitle>
            <CardDescription>
              Completa la información para crear el contrato
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="cliente">Cliente *</Label>
                <Select
                  value={formData.cliente_id}
                  onValueChange={(value) => setFormData({ ...formData, cliente_id: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientes.map((cliente) => (
                      <SelectItem key={cliente.id} value={cliente.id}>
                        {cliente.nombre} - {cliente.cedula}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="producto">Producto *</Label>
                <Select
                  value={formData.producto_id}
                  onValueChange={(value) => setFormData({ ...formData, producto_id: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un producto disponible" />
                  </SelectTrigger>
                  <SelectContent>
                    {productos.length === 0 ? (
                      <SelectItem value="none" disabled>
                        No hay productos disponibles
                      </SelectItem>
                    ) : (
                      productos.map((producto) => (
                        <SelectItem key={producto.id} value={producto.id}>
                          {producto.nombre} ({producto.sku})
                          {producto.precio_referencia && 
                            ` - $${Number(producto.precio_referencia).toLocaleString('es-MX')}`}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="monto">Monto Total *</Label>
                  <Input
                    id="monto"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.monto_total}
                    onChange={(e) => setFormData({ ...formData, monto_total: e.target.value })}
                    placeholder="1000.00"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cuotas">Número de Cuotas *</Label>
                  <Input
                    id="cuotas"
                    type="number"
                    min="1"
                    value={formData.cuotas}
                    onChange={(e) => setFormData({ ...formData, cuotas: e.target.value })}
                    placeholder="12"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="frecuencia">Frecuencia de Pago *</Label>
                  <Select
                    value={formData.frecuencia_pago}
                    onValueChange={(value) => setFormData({ ...formData, frecuencia_pago: value as FrecuenciaPago })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="quincenal">Quincenal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fecha">Fecha de Inicio *</Label>
                  <Input
                    id="fecha"
                    type="date"
                    value={formData.fecha_inicio}
                    onChange={(e) => setFormData({ ...formData, fecha_inicio: e.target.value })}
                    required
                  />
                </div>
              </div>

              {montoCuota > 0 && (
                <div className="p-4 bg-muted rounded-lg">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Calculator className="w-4 h-4" />
                    Monto por Cuota
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    ${montoCuota.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formData.cuotas} cuotas {formData.frecuencia_pago === 'semanal' ? 'semanales' : 'quincenales'}
                  </p>
                </div>
              )}

              <div className="flex gap-4">
                <Button type="button" variant="outline" className="flex-1" asChild>
                  <Link to="/contratos">Cancelar</Link>
                </Button>
                <Button 
                  type="submit" 
                  className="flex-1" 
                  disabled={saving || productos.length === 0}
                >
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Crear Contrato
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
