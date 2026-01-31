import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { Cliente, Contrato } from '@/types/database';
import { useAuth } from '@/hooks/useAuth';
import { ArrowLeft, Phone, MapPin, FileText, Loader2, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export default function ClienteDetalle() {
  const { id } = useParams<{ id: string }>();
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(true);
  const { isAdmin } = useAuth();

  useEffect(() => {
    if (id) fetchClienteData();
  }, [id]);

  const fetchClienteData = async () => {
    try {
      // Fetch cliente
      const { data: clienteData, error: clienteError } = await supabase
        .from('clientes')
        .select('*')
        .eq('id', id)
        .single();

      if (clienteError) throw clienteError;
      setCliente(clienteData as Cliente);

      // Fetch contratos
      const { data: contratosData, error: contratosError } = await supabase
        .from('contratos')
        .select('*, producto:productos(*)')
        .eq('cliente_id', id)
        .order('created_at', { ascending: false });

      if (contratosError) throw contratosError;
      setContratos(contratosData as Contrato[]);
    } catch (error) {
      console.error('Error fetching cliente data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (estatus: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      activo: { variant: 'default', label: 'Activo' },
      pagado: { variant: 'secondary', label: 'Pagado' },
      vencido: { variant: 'destructive', label: 'Vencido' },
    };
    const config = variants[estatus] || { variant: 'outline', label: estatus };
    return <Badge variant={config.variant}>{config.label}</Badge>;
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

  if (!cliente) {
    return (
      <MainLayout>
        <div className="text-center py-16">
          <h1 className="text-2xl font-bold">Cliente no encontrado</h1>
          <Button asChild className="mt-4">
            <Link to="/clientes">Volver a Clientes</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/clientes">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold">{cliente.nombre}</h1>
            <p className="text-muted-foreground">{cliente.cedula}</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Info Card */}
          <Card>
            <CardHeader>
              <CardTitle>Información del Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                  <Phone className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Teléfono</p>
                  <p className="font-medium">{cliente.telefono || 'No registrado'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Dirección</p>
                  <p className="font-medium">{cliente.direccion || 'No registrada'}</p>
                </div>
              </div>
              <div className="pt-4 border-t">
                <p className="text-xs text-muted-foreground">
                  Registrado el {format(new Date(cliente.created_at), "d 'de' MMMM, yyyy", { locale: es })}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Stats Card */}
          <Card>
            <CardHeader>
              <CardTitle>Resumen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">{contratos.length}</p>
                  <p className="text-sm text-muted-foreground">Contratos</p>
                </div>
                <div className="text-center p-4 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">
                    {contratos.filter(c => c.estatus === 'activo').length}
                  </p>
                  <p className="text-sm text-muted-foreground">Activos</p>
                </div>
                <div className="text-center p-4 bg-muted/50 rounded-lg col-span-2">
                  <p className="text-2xl font-bold">
                    ${contratos.reduce((sum, c) => sum + Number(c.saldo_restante), 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-sm text-muted-foreground">Saldo Total Pendiente</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Contratos */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Historial de Contratos
              </CardTitle>
              <CardDescription>Todos los contratos asociados a este cliente</CardDescription>
            </div>
            {isAdmin && (
              <Button asChild>
                <Link to={`/contratos/nuevo?cliente=${id}`}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nuevo Contrato
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {contratos.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Este cliente no tiene contratos registrados
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Producto</TableHead>
                    <TableHead>Monto Total</TableHead>
                    <TableHead>Saldo</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contratos.map((contrato) => (
                    <TableRow key={contrato.id}>
                      <TableCell>
                        {format(new Date(contrato.fecha_inicio), 'dd/MM/yyyy')}
                      </TableCell>
                      <TableCell>{contrato.producto?.nombre || '-'}</TableCell>
                      <TableCell>
                        ${Number(contrato.monto_total).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        ${Number(contrato.saldo_restante).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>{getStatusBadge(contrato.estatus)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/contratos/${contrato.id}`}>Ver</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
