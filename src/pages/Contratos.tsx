import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import api from '@/lib/api';
import { Contrato, EstadoContrato } from '@/types/database';
import { useAuth } from '@/hooks/useAuth';
import { Search, Plus, Eye, Loader2, FileText, Info } from 'lucide-react';
import { format } from 'date-fns';

export default function Contratos() {
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterEstatus, setFilterEstatus] = useState<string>('all');

  useEffect(() => {
    fetchContratos();
  }, []);

  const fetchContratos = async () => {
    try {
      const { data } = await api.get('/contratos');
      // Normalizar datos por si Sequelize devuelve relaciones en mayúscula
      const contratosNormalizados = data.map((c: any) => ({
        ...c,
        cliente: c.Cliente || c.cliente,
        producto: c.Producto || c.producto
      }));
      setContratos(contratosNormalizados);
    } catch (error) {
      console.error('Error fetching contratos:', error);
    } finally {
      setLoading(false);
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

  const filteredContratos = contratos.filter((c) => {
    const matchesSearch =
      c.cliente?.nombre.toLowerCase().includes(search.toLowerCase()) ||
      c.cliente?.cedula.includes(search) ||
      c.producto?.nombre.toLowerCase().includes(search.toLowerCase());
    const matchesEstatus = filterEstatus === 'all' || c.estatus === filterEstatus;
    return matchesSearch && matchesEstatus;
  });

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold">Contratos</h1>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="w-5 h-5 text-muted-foreground hover:text-primary cursor-help transition-colors" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p>El corazón del sistema. Aquí <b>unes a un Cliente con un Producto</b> y defines la deuda. Al crear un contrato, el producto se marca como vendido automáticamente.</p>
                </TooltipContent>
              </Tooltip>
            </div>
            <p className="text-muted-foreground">Gestión de contratos de crédito</p>
          </div>
          <Button asChild>
            <Link to="/contratos/nuevo">
              <Plus className="w-4 h-4 mr-2" />
              Nuevo Contrato
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Lista de Contratos
              </CardTitle>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar cliente o producto..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 w-full sm:w-64"
                  />
                </div>
                <Select value={filterEstatus} onValueChange={setFilterEstatus}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="activo">Activo</SelectItem>
                    <SelectItem value="pagado">Pagado</SelectItem>
                    <SelectItem value="vencido">Vencido</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : filteredContratos.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {search || filterEstatus !== 'all'
                  ? 'No se encontraron contratos'
                  : 'No hay contratos registrados'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Producto</TableHead>
                      <TableHead>Monto Total</TableHead>
                      <TableHead>Saldo</TableHead>
                      <TableHead>Cuotas</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredContratos.map((contrato) => (
                      <TableRow key={contrato.id}>
                        <TableCell>
                          {format(new Date(contrato.fecha_inicio), 'dd/MM/yyyy')}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{contrato.cliente?.nombre}</p>
                            <p className="text-xs text-muted-foreground">{contrato.cliente?.cedula}</p>
                          </div>
                        </TableCell>
                        <TableCell>{contrato.producto?.nombre}</TableCell>
                        <TableCell>
                          ${Number(contrato.monto_total).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className={Number(contrato.saldo_restante) > 0 ? 'font-medium' : ''}>
                          ${Number(contrato.saldo_restante).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell>
                          {contrato.cuotas} ({contrato.frecuencia_pago === 'semanal' ? 'Sem.' : 'Quinc.'})
                        </TableCell>
                        <TableCell>{getStatusBadge(contrato.estatus)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" asChild>
                            <Link to={`/contratos/${contrato.id}`}>
                              <Eye className="w-4 h-4" />
                            </Link>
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
    </MainLayout>
  );
}
