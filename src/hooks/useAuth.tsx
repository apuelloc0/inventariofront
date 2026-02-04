import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api from '@/lib/api';
import { AppRole } from '@/types/database';

interface User {
  id: string;
  nombre: string;
  email: string;
  rol: AppRole;
}

interface AuthContextType {
  user: User | null;
  role: AppRole | null;
  loading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  signUp: (data: any) => Promise<{ error: any }>;
  signOut: () => void;
  profile: User | null; // Mantenemos profile para compatibilidad con Dashboard
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Al cargar la app, buscamos si hay sesión guardada
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    
    const { token, user } = response.data;

    // Guardar en localStorage
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));

    setUser(user);
  };

  const signUp = async (data: any) => {
    try {
      // Enviamos los datos al endpoint de registro que acabamos de corregir
      await api.post('/auth/registro', data);
      return { error: null };
    } catch (error: any) {
      console.error('Register error:', error);
      return { 
        error: { 
          message: error.response?.data?.message || 'Error al registrar usuario' 
        } 
      };
    }
  };

  const signOut = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const value = {
    user,
    role: user?.rol || null,
    loading,
    isAdmin: user?.rol === 'admin',
    login,
    signUp,
    signOut,
    profile: user, // Alias para que Dashboard funcione sin cambios
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}