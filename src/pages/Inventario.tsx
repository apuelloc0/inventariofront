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
import { supabase } from '@/integrations/supabase/client';
import { Producto, TipoProducto, EstadoProducto } from '@/types/database';
import { Search, Plus, Edit, Loader2, Package } from 'lucide-react';

export default function Inventario() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTipo, setFilterTipo] = useState<string>('all');
  const [filterEstado, setFilterEstado] = useState<string>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProducto, setEditingProducto] = useState<Producto | null>(null);
  const [formData, setFormData] = useState({
    nombre: '',
    sku: '',
    tipo: 'linea_blanca' as TipoProducto,
    descripcion: '',
    precio_referencia: '',
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchProductos();
  }, []);

  const fetchProductos = async () => {
    try {
      const { data, error } = await supabase
        .from('productos')
        .select('*')
        .order('nombre');

      if (error) throw error;
      setProductos(data as Producto[]);
    } catch (error) {
      console.error('Error fetching productos:', error);
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los productos',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const productData = {
        nombre: formData.nombre,
        sku: formData.sku,
        tipo: formData.tipo,
        descripcion: formData.descripcion || null,
        precio_referencia: formData.precio_referencia ? parseFloat(formData.precio_referencia) : null,
      };

      if (editingProducto) {
        const { error } = await supabase
          .from('productos')
          .update(productData)
          .eq('id', editingProducto.id);

        if (error) throw error;
        toast({ title: 'Producto actualizado correctamente' });
      } else {
        const { error } = await supabase.from('productos').insert({
          ...productData,
          estado: 'disponible' as EstadoProducto,
        });

        if (error) throw error;
        toast({ title: 'Producto creado correctamente' });
      }

      setDialogOpen(false);
      resetForm();
      fetchProductos();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message?.includes('duplicate')
          ? 'Ya existe un producto con ese SKU'
          : 'No se pudo guardar el producto',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      nombre: '',
      sku: '',
      tipo: 'linea_blanca',
      descripcion: '',
      precio_referencia: '',
    });
    setEditingProducto(null);
  };

  const openEditDialog = (producto: Producto) => {
    setEditingProducto(producto);
    setFormData({
      nombre: producto.nombre,
      sku: producto.sku,
      tipo: producto.tipo,
      descripcion: producto.descripcion || '',
      precio_referencia: producto.precio_referencia?.toString() || '',
    });
    setDialogOpen(true);
  };

  const getTipoBadge = (tipo: TipoProducto) => {
    return (
      <Badge variant="outline">
        {tipo === 'linea_blanca' ? 'Línea Blanca' : 'Línea Marrón'}
      </Badge>
    );
  };

  const getEstadoBadge = (estado: EstadoProducto) => {
    return (
      <Badge variant={estado === 'disponible' ? 'default' : 'secondary'}>
        {estado === 'disponible' ? 'Disponible' : 'Vendido'}
      </Badge>
    );
  };

  const filteredProductos = productos.filter((p) => {
    const matchesSearch =
      p.nombre.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesTipo = filterTipo === 'all' || p.tipo === filterTipo;
    const matchesEstado = filterEstado === 'all' || p.estado === filterEstado;
    return matchesSearch && matchesTipo && matchesEstado;
  });

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold">Inventario</h1>
            <p className="text-muted-foreground">Gestión de productos</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Nuevo Producto
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingProducto ? 'Editar Producto' : 'Nuevo Producto'}
                </DialogTitle>
                <DialogDescription>
                  {editingProducto
                    ? 'Modifica los datos del producto'
                    : 'Ingresa los datos del nuevo producto'}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre *</Label>
                  <Input
                    id="nombre"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    placeholder="Nevera Samsung 300L"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sku">SKU *</Label>
                  <Input
                    id="sku"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    placeholder="NEV-SAM-001"
                    required
                    disabled={!!editingProducto}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tipo">Tipo *</Label>
                  <Select
                    value={formData.tipo}
                    onValueChange={(value) => setFormData({ ...formData, tipo: value as TipoProducto })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="linea_blanca">Línea Blanca</SelectItem>
                      <SelectItem value="linea_marron">Línea Marrón</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="precio">Precio de Referencia</Label>
                  <Input
                    id="precio"
                    type="number"
                    step="0.01"
                    value={formData.precio_referencia}
                    onChange={(e) => setFormData({ ...formData, precio_referencia: e.target.value })}
                    placeholder="500.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descripcion">Descripción</Label>
                  <Input
                    id="descripcion"
                    value={formData.descripcion}
                    onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                    placeholder="Descripción del producto"
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {editingProducto ? 'Actualizar' : 'Crear'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                Lista de Productos
              </CardTitle>
              <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 w-full sm:w-48"
                  />
                </div>
                <Select value={filterTipo} onValueChange={setFilterTipo}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los tipos</SelectItem>
                    <SelectItem value="linea_blanca">Línea Blanca</SelectItem>
                    <SelectItem value="linea_marron">Línea Marrón</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterEstado} onValueChange={setFilterEstado}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="disponible">Disponible</SelectItem>
                    <SelectItem value="vendido">Vendido</SelectItem>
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
            ) : filteredProductos.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {search || filterTipo !== 'all' || filterEstado !== 'all'
                  ? 'No se encontraron productos'
                  : 'No hay productos registrados'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>SKU</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Precio Ref.</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProductos.map((producto) => (
                      <TableRow key={producto.id}>
                        <TableCell className="font-mono text-sm">{producto.sku}</TableCell>
                        <TableCell className="font-medium">{producto.nombre}</TableCell>
                        <TableCell>{getTipoBadge(producto.tipo)}</TableCell>
                        <TableCell>
                          {producto.precio_referencia
                            ? `$${Number(producto.precio_referencia).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`
                            : '-'}
                        </TableCell>
                        <TableCell>{getEstadoBadge(producto.estado)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(producto)}
                            disabled={producto.estado === 'vendido'}
                          >
                            <Edit className="w-4 h-4" />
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
