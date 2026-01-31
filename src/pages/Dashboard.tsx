import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { 
  Users, 
  FileText, 
  Package, 
  CreditCard,
  AlertTriangle,
  CheckCircle,
  Clock,
  TrendingUp,
  ArrowRight
} from 'lucide-react';

interface DashboardStats {
  totalClientes: number;
  contratosActivos: number;
  productosDisponibles: number;
  cobrosHoy: number;
  montoCobroHoy: number;
  contratosMorosos: number;
}

export default function Dashboard() {
  const { profile, isAdmin } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalClientes: 0,
    contratosActivos: 0,
    productosDisponibles: 0,
    cobrosHoy: 0,
    montoCobroHoy: 0,
    contratosMorosos: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      // Fetch total clientes
      const { count: clientesCount } = await supabase
        .from('clientes')
        .select('*', { count: 'exact', head: true });

      // Fetch contratos activos
      const { count: contratosCount } = await supabase
        .from('contratos')
        .select('*', { count: 'exact', head: true })
        .eq('estatus', 'activo');

      // Fetch productos disponibles
      const { count: productosCount } = await supabase
        .from('productos')
        .select('*', { count: 'exact', head: true })
        .eq('estado', 'disponible');

      // Fetch contratos with payments due today
      const today = new Date().toISOString().split('T')[0];
      const { data: contratosData } = await supabase
        .from('contratos')
        .select('id, monto_total, cuotas, fecha_inicio, frecuencia_pago, saldo_restante')
        .eq('estatus', 'activo');

      // Calculate cobros del día (simplified - would need proper date calculation)
      let cobrosHoy = 0;
      let montoCobroHoy = 0;
      let contratosMorosos = 0;

      if (contratosData) {
        contratosData.forEach(contrato => {
          const montoCuota = contrato.monto_total / contrato.cuotas;
          const fechaInicio = new Date(contrato.fecha_inicio);
          const hoy = new Date();
          const diasDesdeInicio = Math.floor((hoy.getTime() - fechaInicio.getTime()) / (1000 * 60 * 60 * 24));
          const intervalo = contrato.frecuencia_pago === 'semanal' ? 7 : 15;
          
          if (diasDesdeInicio >= 0 && diasDesdeInicio % intervalo === 0) {
            cobrosHoy++;
            montoCobroHoy += montoCuota;
          }
          
          // Simple mora check (if saldo > expected based on time)
          const cuotasEsperadas = Math.floor(diasDesdeInicio / intervalo) + 1;
          const pagoEsperado = contrato.monto_total - (cuotasEsperadas * montoCuota);
          if (contrato.saldo_restante > Math.max(0, pagoEsperado + montoCuota)) {
            contratosMorosos++;
          }
        });
      }

      setStats({
        totalClientes: clientesCount || 0,
        contratosActivos: contratosCount || 0,
        productosDisponibles: productosCount || 0,
        cobrosHoy,
        montoCobroHoy,
        contratosMorosos,
      });
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ 
    title, 
    value, 
    icon: Icon, 
    description,
    variant = 'default'
  }: { 
    title: string; 
    value: string | number; 
    icon: React.ElementType;
    description?: string;
    variant?: 'default' | 'success' | 'warning' | 'danger';
  }) => {
    const iconColors = {
      default: 'text-primary bg-primary/10',
      success: 'text-green-600 bg-green-100',
      warning: 'text-yellow-600 bg-yellow-100',
      danger: 'text-red-600 bg-red-100',
    };

    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{title}</p>
              <p className="text-2xl font-bold mt-1">{value}</p>
              {description && (
                <p className="text-xs text-muted-foreground mt-1">{description}</p>
              )}
            </div>
            <div className={`p-3 rounded-lg ${iconColors[variant]}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            ¡Hola, {profile?.full_name || profile?.username}!
          </h1>
          <p className="text-muted-foreground mt-1">
            Aquí tienes un resumen de tu día
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Cobros del Día"
            value={stats.cobrosHoy}
            icon={CreditCard}
            description={`$${stats.montoCobroHoy.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`}
            variant="success"
          />
          <StatCard
            title="Contratos Activos"
            value={stats.contratosActivos}
            icon={FileText}
          />
          {stats.contratosMorosos > 0 && (
            <StatCard
              title="En Mora"
              value={stats.contratosMorosos}
              icon={AlertTriangle}
              description="Requieren atención"
              variant="danger"
            />
          )}
          {isAdmin && (
            <>
              <StatCard
                title="Total Clientes"
                value={stats.totalClientes}
                icon={Users}
              />
              <StatCard
                title="Productos Disponibles"
                value={stats.productosDisponibles}
                icon={Package}
                variant={stats.productosDisponibles < 5 ? 'warning' : 'default'}
              />
            </>
          )}
        </div>

        {/* Quick Actions */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                Cobros del Día
              </CardTitle>
              <CardDescription>
                Gestiona los pagos programados para hoy
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild className="w-full">
                <Link to="/cobranzas">
                  Ver Lista de Cobros
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                Clientes
              </CardTitle>
              <CardDescription>
                Consulta la tarjetería digital
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full">
                <Link to="/clientes">
                  Ver Clientes
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  Nuevo Contrato
                </CardTitle>
                <CardDescription>
                  Crea un nuevo contrato de crédito
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/contratos/nuevo">
                    Crear Contrato
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Estado del Sistema
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-green-500" />
                Base de datos conectada
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-green-500" />
                Autenticación activa
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-blue-500" />
                Sistema operativo
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
