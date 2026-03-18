import React, { useEffect, useState } from 'react';
import { 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  TrendingUp,
  FlaskConical,
  Zap,
  Package,
  Monitor
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  limit,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalLabs: 0,
    instrumentsInUse: 0,
    lowStockSupplies: 0,
    expiringSafety: 0,
    totalBenches: 0,
    instrumentStatus: { available: 0, inUse: 0, maintenance: 0 },
    recentReservations: [] as any[],
    maintenanceAlerts: [] as any[]
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribes: (() => void)[] = [];

    // Labs count
    unsubscribes.push(onSnapshot(collection(db, 'laboratories'), (snapshot) => {
      setStats(prev => ({ ...prev, totalLabs: snapshot.size }));
    }));

    // Instruments stats
    unsubscribes.push(onSnapshot(collection(db, 'instruments'), (snapshot) => {
      const docs = snapshot.docs.map(d => d.data());
      const inUse = docs.filter(d => d.status === 'IN_USE').length;
      const available = docs.filter(d => d.status === 'AVAILABLE').length;
      const maintenance = docs.filter(d => d.status === 'MAINTENANCE').length;
      
      const alerts = docs
        .filter(d => d.status === 'MAINTENANCE' || d.calibrationStatus === 'EXPIRED')
        .slice(0, 2)
        .map(d => ({
          id: d.id,
          title: `${d.name} (${d.patrimony})`,
          message: d.calibrationStatus === 'EXPIRED' ? 'Calibração vencida.' : 'Em manutenção.',
          type: 'error'
        }));

      setStats(prev => ({ 
        ...prev, 
        instrumentsInUse: inUse,
        instrumentStatus: { available, inUse, maintenance },
        maintenanceAlerts: alerts
      }));
    }));

    // Supplies stats
    unsubscribes.push(onSnapshot(collection(db, 'supplies'), (snapshot) => {
      const docs = snapshot.docs.map(d => d.data());
      const lowStock = docs.filter(d => d.quantity <= d.minQuantity).length;
      setStats(prev => ({ ...prev, lowStockSupplies: lowStock }));
    }));

    // Benches count
    unsubscribes.push(onSnapshot(collection(db, 'didactic_benches'), (snapshot) => {
      setStats(prev => ({ ...prev, totalBenches: snapshot.size }));
    }));

    // Reservations
    const qReservations = query(
      collection(db, 'reservations'), 
      where('status', '==', 'CONFIRMED'),
      orderBy('date', 'asc'),
      limit(3)
    );
    unsubscribes.push(onSnapshot(qReservations, (snapshot) => {
      setStats(prev => ({ 
        ...prev, 
        recentReservations: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      }));
      setLoading(false);
    }));

    return () => unsubscribes.forEach(unsub => unsub());
  }, []);

  if (loading) return <div className="p-8 text-slate-500">Carregando indicadores...</div>;

  const barData = {
    labels: ['Lab 01', 'Lab 02', 'Lab 03', 'Lab 04', 'Lab 05'],
    datasets: [
      {
        label: 'Uso Semanal (%)',
        data: [85, 62, 45, 90, 30],
        backgroundColor: 'rgba(249, 115, 22, 0.6)',
        borderColor: 'rgb(249, 115, 22)',
        borderWidth: 1,
      },
    ],
  };

  const doughnutData = {
    labels: ['Disponível', 'Em Uso', 'Manutenção'],
    datasets: [
      {
        data: [
          stats.instrumentStatus.available,
          stats.instrumentStatus.inUse,
          stats.instrumentStatus.maintenance
        ],
        backgroundColor: [
          'rgba(249, 115, 22, 0.8)',
          'rgba(59, 130, 246, 0.8)',
          'rgba(239, 68, 68, 0.8)',
        ],
        borderWidth: 0,
      },
    ],
  };

  const cards = [
    { label: 'Laboratórios Ativos', value: stats.totalLabs, icon: FlaskConical, color: 'text-orange-500', bg: 'bg-orange-500/10', path: '/laboratorios' },
    { label: 'Instrumentos em Uso', value: stats.instrumentsInUse, icon: Zap, color: 'text-blue-500', bg: 'bg-blue-500/10', path: '/instrumentos' },
    { label: 'Bancadas Didáticas', value: stats.totalBenches, icon: Monitor, color: 'text-indigo-500', bg: 'bg-indigo-500/10', path: '/bancadas' },
    { label: 'Insumos Críticos', value: stats.lowStockSupplies, icon: Package, color: 'text-amber-500', bg: 'bg-amber-500/10', path: '/insumos' },
    { label: 'Alertas de Segurança', value: stats.expiringSafety, icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-500/10', path: '/seguranca' },
  ];

  return (
    <div className="space-y-6 p-4 md:p-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Painel de Controle</h1>
          <p className="text-sm md:text-base text-slate-500">Visão geral da operação dos laboratórios SENAI Hub.</p>
        </div>
        <button 
          onClick={() => navigate('/professores')}
          className="w-full sm:w-auto bg-orange-600 hover:bg-orange-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-600/10"
        >
          <Clock size={20} />
          Nova Reserva
        </button>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {cards.map((card, i) => (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            key={card.label}
            onClick={() => navigate(card.path)}
            className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4 cursor-pointer hover:border-orange-500/30 transition-all"
          >
            <div className={cn("p-3 rounded-xl", card.bg)}>
              <card.icon className={card.color} size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">{card.label}</p>
              <p className="text-2xl font-bold text-slate-900">{card.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp size={20} className="text-orange-500" />
              Taxa de Ocupação por Laboratório
            </h2>
            <button 
              onClick={() => navigate('/laboratorios')}
              className="text-xs font-bold text-orange-600 hover:text-orange-500 transition-colors"
            >
              Ver Detalhes
            </button>
          </div>
          <div className="h-64">
            <Bar data={barData} options={{ maintainAspectRatio: false }} />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Activity size={20} className="text-blue-500" />
              Status dos Equipamentos
            </h2>
            <button 
              onClick={() => navigate('/instrumentos')}
              className="text-xs font-bold text-blue-600 hover:text-blue-500 transition-colors"
            >
              Gerenciar
            </button>
          </div>
          <div className="h-64 flex items-center justify-center">
            <Doughnut data={doughnutData} options={{ maintainAspectRatio: false, cutout: '70%' }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Clock size={20} className="text-amber-500" />
              Próximas Reservas
            </h3>
            <button 
              onClick={() => navigate('/professores')}
              className="text-xs font-bold text-amber-600 hover:text-amber-500 transition-colors"
            >
              Ver Agenda
            </button>
          </div>
          <div className="space-y-4">
            {stats.recentReservations.length > 0 ? (
              stats.recentReservations.map((res) => (
                <div key={res.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center border border-slate-200 text-slate-400">
                      <FlaskConical size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {res.laboratoryName || 'Laboratório'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {res.teacherName || 'Professor'} - {res.turma || 'Turma'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-slate-900">
                      {new Date(res.date).toLocaleDateString('pt-BR')}
                    </p>
                    <p className="text-xs text-orange-600 font-medium">{res.startTime}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 text-center py-4">Nenhuma reserva confirmada.</p>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle size={20} className="text-red-500" />
              Alertas de Manutenção
            </h3>
            <button 
              onClick={() => navigate('/instrumentos')}
              className="text-xs font-bold text-red-600 hover:text-red-500 transition-colors"
            >
              Ver Todos
            </button>
          </div>
          <div className="space-y-4">
            {stats.maintenanceAlerts.length > 0 ? (
              stats.maintenanceAlerts.map((alert) => (
                <div key={alert.id} className="p-4 rounded-xl bg-red-50 border border-red-100 flex items-start gap-3">
                  <AlertTriangle className="text-red-500 mt-0.5" size={18} />
                  <div>
                    <p className="text-sm font-bold text-red-900">{alert.title}</p>
                    <p className="text-xs text-red-700">{alert.message}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100 flex items-start gap-3">
                <CheckCircle2 className="text-emerald-500 mt-0.5" size={18} />
                <div>
                  <p className="text-sm font-bold text-emerald-900">Tudo em ordem</p>
                  <p className="text-xs text-emerald-700">Nenhum alerta de manutenção pendente.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
