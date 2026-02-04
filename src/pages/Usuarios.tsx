import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Loader2, Shield, UserX, UserCheck, KeyRound, Pencil } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: 'admin' | 'cobrador';
  activo: boolean;
  createdAt: string;
}

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const { isAdmin, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [passDialog, setPassDialog] = useState<{open: boolean, userId: string | null}>({ open: false, userId: null });
  const [newPass, setNewPass] = useState('');
  const [editDialog, setEditDialog] = useState(false);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      navigate('/dashboard');
      return;
    }
    fetchUsuarios();
  }, [isAdmin, navigate]);

  const fetchUsuarios = async () => {
    try {
      const { data } = await api.get('/usuarios');
      setUsuarios(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const toggleEstado = async (id: string, estadoActual: boolean) => {
    if (id === user?.id) {
      toast({ title: "No puedes desactivar tu propio usuario", variant: "destructive" });
      return;
    }
    try {
      await api.put(`/usuarios/${id}/estado`, { activo: !estadoActual });
      fetchUsuarios();
      toast({ title: `Usuario ${!estadoActual ? 'activado' : 'desactivado'} correctamente` });
    } catch (error) {
      toast({ title: "Error al cambiar estado", variant: "destructive" });
    }
  };

  const handleResetPass = async () => {
    if (!passDialog.userId || !newPass) return;
    try {
      await api.put(`/usuarios/${passDialog.userId}/password`, { password: newPass });
      toast({ title: "Contraseña actualizada" });
      setPassDialog({ open: false, userId: null });
      setNewPass('');
    } catch (error) {
      toast({ title: "Error al actualizar", variant: "destructive" });
    }
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await api.put(`/usuarios/${editingUser.id}`, {
        nombre: editingUser.nombre,
        email: editingUser.email,
        rol: editingUser.rol
      });
      toast({ title: "Datos actualizados correctamente" });
      setEditDialog(false);
      setEditingUser(null);
      fetchUsuarios();
    } catch (error) {
      console.error(error);
      toast({ title: "Error al actualizar", variant: "destructive" });
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Administración de Usuarios</h1>
          <p className="text-muted-foreground">Gestiona el acceso del personal al sistema</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Usuarios Registrados</CardTitle>
            <CardDescription>Lista de empleados con acceso al sistema</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="animate-spin" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Rol</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usuarios.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.nombre}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        <Badge variant={u.rol === 'admin' ? 'default' : 'secondary'}>
                          {u.rol === 'admin' ? <Shield className="w-3 h-3 mr-1" /> : null}
                          {u.rol.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.activo ? 'outline' : 'destructive'}>
                          {u.activo ? 'Activo' : 'Bloqueado'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button variant="ghost" size="icon" onClick={() => {
                          setEditingUser(u);
                          setEditDialog(true);
                        }}>
                          <Pencil className="w-4 h-4 text-muted-foreground" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => setPassDialog({ open: true, userId: u.id })}>
                          <KeyRound className="w-4 h-4 text-muted-foreground" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => toggleEstado(u.id, u.activo)}>
                          {u.activo ? <UserX className="w-4 h-4 text-destructive" /> : <UserCheck className="w-4 h-4 text-green-600" />}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={passDialog.open} onOpenChange={(open) => setPassDialog({ ...passDialog, open })}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cambiar Contraseña</DialogTitle>
              <DialogDescription>Ingresa la nueva contraseña para este usuario.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label>Nueva Contraseña</Label>
              <Input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
            </div>
            <DialogFooter>
              <Button onClick={handleResetPass}>Guardar Cambios</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Diálogo de Edición de Datos */}
        <Dialog open={editDialog} onOpenChange={setEditDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar Usuario</DialogTitle>
              <DialogDescription>Modificar datos personales y rol.</DialogDescription>
            </DialogHeader>
            {editingUser && (
              <form onSubmit={handleEditUser} className="space-y-4">
                <div className="space-y-2">
                  <Label>Nombre Completo</Label>
                  <Input 
                    value={editingUser.nombre} 
                    onChange={(e) => setEditingUser({...editingUser, nombre: e.target.value})} 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input 
                    value={editingUser.email} 
                    onChange={(e) => setEditingUser({...editingUser, email: e.target.value})} 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Rol</Label>
                  <Select value={editingUser.rol} onValueChange={(val: any) => setEditingUser({...editingUser, rol: val})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cobrador">Cobrador</SelectItem>
                      <SelectItem value="admin">Administrador</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter><Button type="submit">Guardar Cambios</Button></DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}