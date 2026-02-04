import { useEffect, useState } from 'react';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Search, Plus, Loader2, Edit, ShoppingBag, Archive } from 'lucide-react';

interface Producto {
  id: string;
  nombre: string;
  sku: string;
  tipo: 'linea_blanca' | 'linea_marron';
  estado: 'disponible' | 'vendido';
  precio_referencia: number;
  descripcion: string;
  createdAt: string;
}

export default function Inventario() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { isAdmin } = useAuth();
  const { toast } = useToast();

  // Estados para el diálogo de crear/editar
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProducto, setEditingProducto] = useState<Producto | null>(null);
  const [formData, setFormData] = useState({
    nombre: '',
    sku: '',
    tipo: 'linea_blanca',
    precio_referencia: '',
    descripcion: ''
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProductos();
  }, []);

  const fetchProductos = async () => {
    try {
      const { data } = await api.get('/productos');
      setProductos(data);
    } catch (error) {
      console.error('Error fetching productos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...formData,
        precio_referencia: parseFloat(formData.precio_referencia) || 0
      };

      if (editingProducto) {
        await api.put(`/productos/${editingProducto.id}`, payload);
        toast({ title: "Producto actualizado" });
      } else {
        await api.post('/productos', payload);
        toast({ title: "Producto creado" });
      }
      setDialogOpen(false);
      resetForm();
      fetchProductos();
    } catch (error) {
      toast({ title: "Error al guardar", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      nombre: '',
      sku: '',
      tipo: 'linea_blanca',
      precio_referencia: '',
      descripcion: ''
    });
    setEditingProducto(null);
  };

  const openEdit = (p: Producto) => {
    setEditingProducto(p);
    setFormData({
      nombre: p.nombre,
      sku: p.sku || '',
      tipo: p.tipo,
      precio_referencia: p.precio_referencia.toString(),
      descripcion: p.descripcion || ''
    });
    setDialogOpen(true);
  };

  const filteredProductos = productos.filter(p => 
    p.nombre.toLowerCase().includes(search.toLowerCase()) ||
    p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const disponibles = filteredProductos.filter(p => p.estado === 'disponible');
  const vendidos = filteredProductos.filter(p => p.estado === 'vendido');

  const ProductoTable = ({ data, showActions = false }: { data: Producto[], showActions?: boolean }) => (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>SKU / Serial</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Precio Ref.</TableHead>
            <TableHead>Estado</TableHead>
            {showActions && <TableHead className="text-right">Acciones</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                No hay productos en esta sección
              </TableCell>
            </TableRow>
          ) : (
            data.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-xs">{p.sku || '-'}</TableCell>
                <TableCell className="font-medium">{p.nombre}</TableCell>
                <TableCell>
                  {p.tipo === 'linea_blanca' ? 'Línea Blanca' : 'Línea Marrón'}
                </TableCell>
                <TableCell>${Number(p.precio_referencia).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</TableCell>
                <TableCell>
                  <Badge variant={p.estado === 'disponible' ? 'default' : 'secondary'}>
                    {p.estado.toUpperCase()}
                  </Badge>
                </TableCell>
                {showActions && (
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold">Inventario</h1>
            <p className="text-muted-foreground">Gestión de productos y stock</p>
          </div>
          {isAdmin && (
            <Dialog open={dialogOpen} onOpenChange={(open) => {
              setDialogOpen(open);
              if(!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Nuevo Producto
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingProducto ? 'Editar Producto' : 'Nuevo Producto'}</DialogTitle>
                  <DialogDescription>Ingresa los detalles del equipo.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nombre</Label>
                      <Input required value={formData.nombre} onChange={e => setFormData({...formData, nombre: e.target.value})} />
                    </div>
                    <div className="space-y-2">
                      <Label>SKU / Serial</Label>
                      <Input required value={formData.sku} onChange={e => setFormData({...formData, sku: e.target.value})} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Tipo</Label>
                      <Select value={formData.tipo} onValueChange={val => setFormData({...formData, tipo: val as any})}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="linea_blanca">Línea Blanca</SelectItem>
                          <SelectItem value="linea_marron">Línea Marrón</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Precio Referencia</Label>
                      <Input type="number" step="0.01" value={formData.precio_referencia} onChange={e => setFormData({...formData, precio_referencia: e.target.value})} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Descripción</Label>
                    <Input value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})} />
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={saving}>
                      {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Guardar
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Productos</CardTitle>
              <div className="relative w-64">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Buscar por nombre o serial..." 
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="disponibles">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="disponibles" className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4" />
                  Disponibles ({disponibles.length})
                </TabsTrigger>
                <TabsTrigger value="vendidos" className="flex items-center gap-2">
                  <Archive className="w-4 h-4" />
                  Vendidos / Historial ({vendidos.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="disponibles">
                {loading ? <div className="flex justify-center py-8"><Loader2 className="animate-spin" /></div> : 
                  <ProductoTable data={disponibles} showActions={isAdmin} />
                }
              </TabsContent>
              
              <TabsContent value="vendidos">
                {loading ? <div className="flex justify-center py-8"><Loader2 className="animate-spin" /></div> : 
                  <ProductoTable data={vendidos} showActions={false} />
                }
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}