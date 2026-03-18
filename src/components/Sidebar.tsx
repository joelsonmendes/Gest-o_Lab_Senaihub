import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FlaskConical, 
  Zap, 
  Users, 
  Package, 
  Wrench, 
  ShieldCheck, 
  FileText, 
  Settings,
  LogOut,
  Calendar,
  Activity,
  Monitor,
  Layout,
  Database,
  Cpu,
  Layers
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../lib/utils';
import { collection, onSnapshot, query, orderBy, where } from 'firebase/firestore';
import { db } from '../lib/firebase';

const iconMap: Record<string, any> = {
  'layout-dashboard': LayoutDashboard,
  'flask-conical': FlaskConical,
  'zap': Zap,
  'users': Users,
  'package': Package,
  'wrench': Wrench,
  'shield-check': ShieldCheck,
  'file-text': FileText,
  'settings': Settings,
  'calendar': Calendar,
  'activity': Activity,
  'monitor': Monitor,
  'layout': Layout,
  'database': Database,
  'cpu': Cpu,
  'layers': Layers
};

interface Module {
  id: string;
  title: string;
  route: string;
  icon: string;
  enabled: boolean;
  order: number;
}

export default function Sidebar({ isOpen, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dynamicModules, setDynamicModules] = useState<Module[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, 'modules'), 
      where('enabled', '==', true),
      orderBy('order', 'asc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setDynamicModules(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Module)));
    });

    return unsubscribe;
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const staticMenuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
    { icon: FlaskConical, label: 'Laboratórios', path: '/laboratorios' },
    { icon: Zap, label: 'Instrumentos', path: '/instrumentos' },
    { icon: Calendar, label: 'Reservas', path: '/reservas' },
    { icon: Users, label: 'Professores', path: '/professores' },
    { icon: Package, label: 'Inventário', path: '/insumos' },
    { icon: Wrench, label: 'Ferramentas', path: '/ferramentas' },
    { icon: ShieldCheck, label: 'EPI e EPC', path: '/seguranca' },
    { icon: Monitor, label: 'Bancadas Didáticas', path: '/bancadas' },
    { icon: Activity, label: 'Energia', path: '/energia' },
    { icon: FileText, label: 'Relatórios', path: '/relatorios' },
  ];

  const adminMenuItems = [
    { icon: Layers, label: 'Módulos', path: '/admin/modules' },
    { icon: Settings, label: 'Configurações', path: '/configuracoes' },
  ];

  const getIcon = (iconName: string) => {
    return iconMap[iconName] || Layout;
  };

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col h-screen border-r border-slate-800 transition-transform duration-300 lg:sticky lg:translate-x-0",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 bg-orange-500 rounded flex items-center justify-center text-slate-900 font-bold">S</div>
            <h1 className="text-xl font-bold text-white tracking-tight">SENAI Hub</h1>
          </div>
          <p className="text-xs text-slate-500 uppercase font-semibold tracking-wider">Gestão de Laboratórios</p>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Principal</p>
          {staticMenuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) => cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group",
                isActive 
                  ? "bg-orange-500/10 text-orange-400 font-medium" 
                  : "hover:bg-slate-800 hover:text-white"
              )}
            >
              <item.icon size={20} className={cn("transition-colors", "group-hover:text-orange-400")} />
              <span className="text-sm">{item.label}</span>
            </NavLink>
          ))}

          {dynamicModules.length > 0 && (
            <>
              <p className="px-3 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Módulos Extras</p>
              {dynamicModules.map((module) => {
                const Icon = getIcon(module.icon);
                return (
                  <NavLink
                    key={module.id}
                    to={`/${module.route}`}
                    onClick={onClose}
                    className={({ isActive }) => cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group",
                      isActive 
                        ? "bg-orange-500/10 text-orange-400 font-medium" 
                        : "hover:bg-slate-800 hover:text-white"
                    )}
                  >
                    <Icon size={20} className={cn("transition-colors", "group-hover:text-orange-400")} />
                    <span className="text-sm">{module.title}</span>
                  </NavLink>
                );
              })}
            </>
          )}

          <p className="px-3 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sistema</p>
          {adminMenuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) => cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group",
                isActive 
                  ? "bg-orange-500/10 text-orange-400 font-medium" 
                  : "hover:bg-slate-800 hover:text-white"
              )}
            >
              <item.icon size={20} className={cn("transition-colors", "group-hover:text-orange-400")} />
              <span className="text-sm">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-3 py-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-orange-400 font-bold border border-slate-700">
              {user?.email?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.email?.split('@')[0]}</p>
              <p className="text-[10px] text-slate-500 truncate uppercase tracking-wider">Administrador</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-colors text-slate-400"
          >
            <LogOut size={20} />
            <span className="text-sm">Sair do Sistema</span>
          </button>
        </div>
      </aside>
    </>
  );
}
