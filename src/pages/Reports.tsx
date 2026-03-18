import React, { useEffect, useState } from 'react';
import { 
  FileText, 
  Download, 
  BarChart3, 
  PieChart as PieChartIcon, 
  TrendingUp, 
  FlaskConical, 
  Zap, 
  Monitor, 
  Calendar,
  Filter,
  ChevronDown,
  FileSpreadsheet,
  FileJson,
  X,
  Check,
  ArrowLeft
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const COLORS = ['#f97316', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function Reports() {
  const navigate = useNavigate();
  const [data, setData] = useState({
    laboratories: [] as any[],
    instruments: [] as any[],
    benches: [] as any[],
    reservations: [] as any[],
    energyData: [] as any[],
    safety: [] as any[]
  });
  const [loading, setLoading] = useState(true);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  
  // Filter states
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [selectedLab, setSelectedLab] = useState('all');

  useEffect(() => {
    const unsubscribes: (() => void)[] = [];
    const collections = ['laboratories', 'instruments', 'didactic_benches', 'reservations', 'energy_data', 'safety'];

    collections.forEach(col => {
      const q = query(collection(db, col));
      const unsub = onSnapshot(q, (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setData(prev => ({
          ...prev,
          [col === 'didactic_benches' ? 'benches' : col === 'energy_data' ? 'energyData' : col]: docs
        }));
      });
      unsubscribes.push(unsub);
    });

    setLoading(false);
    return () => unsubscribes.forEach(unsub => unsub());
  }, []);

  const getFilteredData = (items: any[], dateField = 'date') => {
    return items.filter(item => {
      const matchesLab = selectedLab === 'all' || item.laboratoryId === selectedLab || item.id === selectedLab;
      const itemDate = item[dateField] ? new Date(item[dateField]) : null;
      const matchesStart = !dateRange.start || (itemDate && itemDate >= new Date(dateRange.start));
      const matchesEnd = !dateRange.end || (itemDate && itemDate <= new Date(dateRange.end));
      return matchesLab && matchesStart && matchesEnd;
    });
  };

  const exportToCSV = (collectionName: string, items: any[]) => {
    const filtered = getFilteredData(items);
    if (filtered.length === 0) {
      alert('Nenhum dado encontrado para os filtros selecionados.');
      return;
    }
    
    const headers = Object.keys(filtered[0]).filter(key => key !== 'id' && key !== 'createdAt' && key !== 'updatedAt');
    const csvRows = [
      headers.join(','),
      ...filtered.map(item => headers.map(header => {
        const val = item[header];
        return typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val;
      }).join(','))
    ];
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `relatorio_${collectionName}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToExcel = (collectionName: string, items: any[]) => {
    const filtered = getFilteredData(items);
    if (filtered.length === 0) {
      alert('Nenhum dado encontrado para os filtros selecionados.');
      return;
    }

    const cleanData = filtered.map(({ id, createdAt, updatedAt, ...rest }) => rest);
    const worksheet = XLSX.utils.json_to_sheet(cleanData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, collectionName);
    XLSX.writeFile(workbook, `relatorio_${collectionName}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportToPDF = (collectionName: string, items: any[]) => {
    const filtered = getFilteredData(items);
    if (filtered.length === 0) {
      alert('Nenhum dado encontrado para os filtros selecionados.');
      return;
    }

    const doc = new jsPDF();
    doc.text(`Relatório de ${collectionName}`, 14, 15);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 22);
    
    const headers = Object.keys(filtered[0]).filter(key => key !== 'id' && key !== 'createdAt' && key !== 'updatedAt');
    const rows = filtered.map(item => headers.map(header => String(item[header] || '')));

    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: 30,
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fillColor: '#f97316' }
    });

    doc.save(`relatorio_${collectionName}_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // Data processing for charts
  const filteredInstruments = getFilteredData(data.instruments);
  const filteredBenches = getFilteredData(data.benches);
  const filteredReservations = getFilteredData(data.reservations);
  const filteredEnergy = getFilteredData(data.energyData);

  const instrumentStatusData = [
    { name: 'Disponível', value: filteredInstruments.filter(i => i.status === 'AVAILABLE').length },
    { name: 'Em Uso', value: filteredInstruments.filter(i => i.status === 'IN_USE').length },
    { name: 'Manutenção', value: filteredInstruments.filter(i => i.status === 'MAINTENANCE').length },
  ].filter(d => d.value > 0);

  const benchStatusData = [
    { name: 'Disponível', value: filteredBenches.filter(b => b.status === 'AVAILABLE').length },
    { name: 'Em Uso', value: filteredBenches.filter(b => b.status === 'IN_USE').length },
    { name: 'Manutenção', value: filteredBenches.filter(b => b.status === 'MAINTENANCE').length },
  ].filter(d => d.value > 0);

  const labUsageData = data.laboratories
    .filter(lab => selectedLab === 'all' || lab.id === selectedLab)
    .map(lab => ({
      name: lab.name,
      reservas: filteredReservations.filter(res => res.laboratoryId === lab.id).length
    })).sort((a, b) => b.reservas - a.reservas).slice(0, 5);

  const energyTrendData = filteredEnergy
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-10)
    .map(d => ({
      date: new Date(d.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      consumo: d.consumption,
      geracao: d.generation
    }));

  if (loading) return <div className="p-8 text-slate-500">Carregando relatórios...</div>;

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors font-medium text-sm group mb-4"
      >
        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
        Voltar
      </button>

      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Relatórios e Exportação</h1>
          <p className="text-sm md:text-base text-slate-500">Análise de dados e exportação de indicadores do SENAI Hub.</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setIsFilterModalOpen(true)}
            className={cn(
              "px-4 py-2 border rounded-xl text-sm font-bold flex items-center gap-2 transition-all",
              (selectedLab !== 'all' || dateRange.start || dateRange.end) 
                ? "bg-indigo-50 border-indigo-200 text-indigo-600" 
                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
            )}
          >
            <Filter size={18} />
            Filtros Avançados
            {(selectedLab !== 'all' || dateRange.start || dateRange.end) && (
              <span className="w-2 h-2 bg-indigo-600 rounded-full" />
            )}
          </button>
        </div>
      </header>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total de Reservas', value: filteredReservations.length, icon: Calendar, color: 'text-orange-500', bg: 'bg-orange-50' },
          { label: 'Instrumentos Ativos', value: filteredInstruments.length, icon: Zap, color: 'text-blue-500', bg: 'bg-blue-50' },
          { label: 'Bancadas Didáticas', value: filteredBenches.length, icon: Monitor, color: 'text-indigo-500', bg: 'bg-indigo-50' },
          { label: 'Alertas de Segurança', value: data.safety.filter(s => s.status !== 'VALID').length, icon: FileText, color: 'text-red-500', bg: 'bg-red-50' },
        ].map((stat, i) => (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            key={stat.label}
            className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4"
          >
            <div className={cn("p-3 rounded-xl", stat.bg)}>
              <stat.icon className={stat.color} size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Lab Usage Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <BarChart3 size={20} className="text-orange-500" />
            Uso de Laboratórios (Top 5)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={labUsageData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="reservas" fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Energy Trend Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <TrendingUp size={20} className="text-emerald-500" />
            Tendência Energética (kWh)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={energyTrendData}>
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
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="consumo" stroke="#ef4444" fillOpacity={1} fill="url(#colorConsumo)" />
                <Area type="monotone" dataKey="geracao" stroke="#10b981" fillOpacity={1} fill="url(#colorGeracao)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Instrument Status Pie */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <PieChartIcon size={20} className="text-blue-500" />
            Status dos Instrumentos
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={instrumentStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {instrumentStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bench Status Pie */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <PieChartIcon size={20} className="text-indigo-500" />
            Status das Bancadas
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={benchStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {benchStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Export Section */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Download size={20} className="text-slate-600" />
            Exportar Dados Detalhados
          </h3>
          <p className="text-sm text-slate-500 mt-1">Selecione o formato e o conjunto de dados para baixar.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          {[
            { name: 'Laboratórios', data: data.laboratories, icon: FlaskConical, col: 'laboratories' },
            { name: 'Instrumentos', data: data.instruments, icon: Zap, col: 'instruments' },
            { name: 'Bancadas Didáticas', data: data.benches, icon: Monitor, col: 'benches' },
            { name: 'Reservas', data: data.reservations, icon: Calendar, col: 'reservations' },
            { name: 'Dados de Energia', data: data.energyData, icon: TrendingUp, col: 'energy_data' },
            { name: 'Equipamentos de Segurança', data: data.safety, icon: FileText, col: 'safety' },
          ].map((item) => (
            <div key={item.name} className="p-6 flex flex-col gap-4 hover:bg-slate-50 transition-colors group">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-slate-100 rounded-lg text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                    <item.icon size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">{getFilteredData(item.data).length} registros filtrados</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => exportToCSV(item.col, item.data)}
                  className="flex-1 flex items-center justify-center gap-2 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:border-orange-200 hover:text-orange-600 transition-all"
                  title="Exportar CSV"
                >
                  <FileJson size={14} />
                  CSV
                </button>
                <button 
                  onClick={() => exportToExcel(item.col, item.data)}
                  className="flex-1 flex items-center justify-center gap-2 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:border-emerald-200 hover:text-emerald-600 transition-all"
                  title="Exportar Excel"
                >
                  <FileSpreadsheet size={14} />
                  Excel
                </button>
                <button 
                  onClick={() => exportToPDF(item.col, item.data)}
                  className="flex-1 flex items-center justify-center gap-2 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:border-red-200 hover:text-red-600 transition-all"
                  title="Exportar PDF"
                >
                  <FileText size={14} />
                  PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter Modal */}
      <AnimatePresence>
        {isFilterModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFilterModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Filter size={20} className="text-indigo-600" />
                  Filtros Avançados
                </h2>
                <button onClick={() => setIsFilterModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Laboratório</label>
                  <select
                    value={selectedLab}
                    onChange={(e) => setSelectedLab(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                  >
                    <option value="all">Todos os Laboratórios</option>
                    {data.laboratories.map(lab => (
                      <option key={lab.id} value={lab.id}>{lab.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Período</label>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Início</p>
                      <input
                        type="date"
                        value={dateRange.start}
                        onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                        className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                      />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Fim</p>
                      <input
                        type="date"
                        value={dateRange.end}
                        onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                        className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex gap-3">
                  <button
                    onClick={() => {
                      setSelectedLab('all');
                      setDateRange({ start: '', end: '' });
                    }}
                    className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                  >
                    Limpar
                  </button>
                  <button
                    onClick={() => setIsFilterModalOpen(false)}
                    className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-500 transition-all flex items-center justify-center gap-2"
                  >
                    <Check size={18} />
                    Aplicar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
