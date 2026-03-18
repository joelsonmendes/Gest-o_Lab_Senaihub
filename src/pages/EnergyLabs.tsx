import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  query, 
  orderBy, 
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { db } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { 
  Activity, 
  Zap, 
  TrendingUp, 
  Battery, 
  Plus, 
  Calendar,
  FlaskConical,
  ArrowLeft
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { motion } from 'motion/react';

interface EnergyReading {
  id: string;
  laboratoryId: string;
  laboratoryName: string;
  date: string;
  consumption: number;
  generation: number;
  efficiency: number;
  createdAt: any;
}

interface Laboratory {
  id: string;
  name: string;
}

export default function EnergyLabs() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [readings, setReadings] = useState<EnergyReading[]>([]);
  const [laboratories, setLaboratories] = useState<Laboratory[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Form state
  const [formData, setFormData] = useState({
    laboratoryId: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    consumption: '',
    generation: '',
  });

  useEffect(() => {
    const q = query(collection(db, 'energy_data'), orderBy('date', 'desc'));
    const unsubscribeReadings = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as EnergyReading[];
      setReadings(data);
      setLoading(false);
    });

    const unsubscribeLabs = onSnapshot(collection(db, 'laboratories'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name
      })) as Laboratory[];
      setLaboratories(data);
    });

    return () => {
      unsubscribeReadings();
      unsubscribeLabs();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const lab = laboratories.find(l => l.id === formData.laboratoryId);
    if (!lab) return;

    const consumption = parseFloat(formData.consumption);
    const generation = parseFloat(formData.generation);
    // Simple efficiency calculation: (generation / consumption) * 100
    const efficiency = consumption > 0 ? (generation / consumption) * 100 : 0;

    try {
      await addDoc(collection(db, 'energy_data'), {
        laboratoryId: formData.laboratoryId,
        laboratoryName: lab.name,
        date: formData.date,
        consumption,
        generation,
        efficiency,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      
      setIsModalOpen(false);
      setFormData({
        laboratoryId: '',
        date: format(new Date(), 'yyyy-MM-dd'),
        consumption: '',
        generation: '',
      });
    } catch (error) {
      console.error("Error adding energy data:", error);
    }
  };

  const chartData = [...readings].reverse().map(r => ({
    name: format(new Date(r.date), 'dd/MM'),
    consumo: r.consumption,
    geracao: r.generation,
    eficiencia: r.efficiency
  }));

  const stats = {
    totalConsumption: readings.reduce((acc, curr) => acc + curr.consumption, 0),
    totalGeneration: readings.reduce((acc, curr) => acc + curr.generation, 0),
    avgEfficiency: readings.length > 0 
      ? readings.reduce((acc, curr) => acc + curr.efficiency, 0) / readings.length 
      : 0
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors font-medium text-sm group"
      >
        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
        Voltar
      </button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Laboratórios de Energia</h1>
          <p className="text-slate-500 mt-1">Monitoramento de consumo, geração e eficiência energética.</p>
        </div>
        
        {user?.role !== 'TEACHER' && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-6 py-2.5 rounded-xl font-semibold transition-all shadow-lg shadow-orange-500/20"
          >
            <Plus size={20} />
            Nova Leitura
          </button>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-red-50 text-red-600 rounded-xl">
              <Zap size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Consumo Total</p>
              <h3 className="text-2xl font-bold text-slate-900">{stats.totalConsumption.toFixed(1)} kWh</h3>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <TrendingUp size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Geração Total</p>
              <h3 className="text-2xl font-bold text-slate-900">{stats.totalGeneration.toFixed(1)} kWh</h3>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <Battery size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Eficiência Média</p>
              <h3 className="text-2xl font-bold text-slate-900">{stats.avgEfficiency.toFixed(1)}%</h3>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <Activity size={20} className="text-orange-500" />
            Consumo vs Geração
          </h2>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorConsumo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorGeracao" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Area type="monotone" dataKey="consumo" stroke="#ef4444" fillOpacity={1} fill="url(#colorConsumo)" />
                <Area type="monotone" dataKey="geracao" stroke="#10b981" fillOpacity={1} fill="url(#colorGeracao)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <TrendingUp size={20} className="text-orange-500" />
            Tendência de Eficiência
          </h2>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Line type="monotone" dataKey="eficiencia" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Readings Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Leituras Recentes</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Data</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Laboratório</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Consumo (kWh)</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Geração (kWh)</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Eficiência</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {readings.map((reading) => (
                <tr key={reading.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-sm text-slate-600">
                    {format(new Date(reading.date), 'dd/MM/yyyy')}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-slate-900">
                    {reading.laboratoryName}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600 text-right">
                    {reading.consumption.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600 text-right">
                    {reading.generation.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      reading.efficiency >= 90 ? 'bg-emerald-100 text-emerald-700' :
                      reading.efficiency >= 70 ? 'bg-blue-100 text-blue-700' :
                      'bg-amber-100 text-amber-700'
                    }`}>
                      {reading.efficiency.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
              {readings.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    Nenhuma leitura registrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">Nova Leitura de Energia</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <FlaskConical size={16} />
                  Laboratório
                </label>
                <select
                  required
                  value={formData.laboratoryId}
                  onChange={(e) => setFormData({ ...formData, laboratoryId: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all"
                >
                  <option value="">Selecione um laboratório</option>
                  {laboratories.map(lab => (
                    <option key={lab.id} value={lab.id}>{lab.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Calendar size={16} />
                  Data da Leitura
                </label>
                <input
                  type="date"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Zap size={16} />
                    Consumo (kWh)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={formData.consumption}
                    onChange={(e) => setFormData({ ...formData, consumption: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <TrendingUp size={16} />
                    Geração (kWh)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={formData.generation}
                    onChange={(e) => setFormData({ ...formData, generation: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 transition-all border border-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-2.5 rounded-xl font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-all shadow-lg shadow-orange-500/20"
                >
                  Salvar Leitura
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
