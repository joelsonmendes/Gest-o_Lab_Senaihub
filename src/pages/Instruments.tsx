import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Zap, CheckCircle2, AlertCircle, X, Settings, History, User, Calendar, Clock, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy,
  serverTimestamp 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

const instrumentSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  model: z.string().min(2, 'Modelo é obrigatório'),
  serialNumber: z.string().min(1, 'Nº de Série é obrigatório'),
  laboratoryId: z.string().min(1, 'Selecione um laboratório'),
  status: z.enum(['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'CALIBRATION']),
  lastCalibration: z.string().optional(),
  nextCalibration: z.string().min(1, 'Data da próxima calibração é obrigatória'),
});

type InstrumentFormValues = z.infer<typeof instrumentSchema>;

export default function Instruments() {
  const navigate = useNavigate();
  const [instruments, setInstruments] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [editingInstrument, setEditingInstrument] = useState<any>(null);
  const [selectedInstrument, setSelectedInstrument] = useState<any>(null);
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InstrumentFormValues>({
    resolver: zodResolver(instrumentSchema),
    defaultValues: {
      name: '',
      model: '',
      serialNumber: '',
      laboratoryId: '',
      status: 'AVAILABLE',
      lastCalibration: '',
      nextCalibration: '',
    }
  });

  useEffect(() => {
    const q = query(collection(db, 'instruments'), orderBy('createdAt', 'desc'));
    const unsubscribeInst = onSnapshot(q, (snapshot) => {
      const instData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Automatic status update logic
      const today = new Date();
      instData.forEach(async (inst: any) => {
        if (!inst.nextCalibration) return;
        const next = new Date(inst.nextCalibration);
        const diffTime = next.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays <= 7 && inst.status !== 'CALIBRATION' && inst.status !== 'MAINTENANCE') {
          try {
            await updateDoc(doc(db, 'instruments', inst.id), { status: 'CALIBRATION' });
          } catch (err) {
            console.error(`Erro na atualização automática do instrumento ${inst.id}:`, err);
          }
        }
      });

      setInstruments(instData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'instruments');
    });

    const unsubscribeLabs = onSnapshot(collection(db, 'laboratories'), (snapshot) => {
      const labsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setLabs(labsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'laboratories');
    });

    return () => {
      unsubscribeInst();
      unsubscribeLabs();
    };
  }, []);

  const openDetailsModal = async (instrument: any) => {
    setLoadingHistory(true);
    setSelectedInstrument(instrument);
    setIsDetailsModalOpen(true);
    
    // For now, using mock history as we haven't migrated logs yet
    setHistoryData([
      { id: '1', userName: 'Prof. Ricardo', date: '2026-03-05', startTime: '08:00', endTime: '12:00', purpose: 'Aula Prática de Circuitos' },
      { id: '2', userName: 'Prof. Ana', date: '2026-03-02', startTime: '14:00', endTime: '18:00', purpose: 'Pesquisa de Materiais' },
      { id: '3', userName: 'Técnico João', date: '2026-02-28', startTime: '09:00', endTime: '10:00', purpose: 'Manutenção Preventiva' },
    ]);
    setLoadingHistory(false);
  };

  const onSubmit = async (values: InstrumentFormValues) => {
    try {
      if (editingInstrument) {
        await updateDoc(doc(db, 'instruments', editingInstrument.id), {
          ...values,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'instruments'), {
          ...values,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (e) {
      handleFirestoreError(e, editingInstrument ? OperationType.UPDATE : OperationType.CREATE, 'instruments');
    }
  };

  const openModal = (instrument?: any) => {
    if (instrument) {
      setEditingInstrument(instrument);
      reset(instrument);
    } else {
      setEditingInstrument(null);
      reset({
        name: '',
        model: '',
        serialNumber: '',
        laboratoryId: labs[0]?.id || '',
        status: 'AVAILABLE',
        lastCalibration: new Date().toISOString().split('T')[0],
        nextCalibration: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0],
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingInstrument(null);
    reset();
  };

  const closeDetailsModal = () => {
    setIsDetailsModalOpen(false);
    setSelectedInstrument(null);
    setHistoryData([]);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja excluir este instrumento?')) return;
    try {
      await deleteDoc(doc(db, 'instruments', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `instruments/${id}`);
    }
  };

  const filteredInstruments = instruments.filter(inst => 
    inst.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inst.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inst.serialNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getCalibrationStatus = (nextDate: string) => {
    if (!nextDate) return 'ok';
    const next = new Date(nextDate);
    const today = new Date();
    const diffTime = next.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'expired';
    if (diffDays <= 30) return 'warning';
    return 'ok';
  };

  const urgentCalibrations = instruments.filter(inst => {
    const status = getCalibrationStatus(inst.nextCalibration);
    return status === 'expired' || status === 'warning';
  });

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors font-medium text-sm group"
      >
        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
        Voltar
      </button>

      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Instrumentos Elétricos</h1>
          <p className="text-sm md:text-base text-slate-500">Controle de equipamentos, calibração e disponibilidade.</p>
        </div>
        <button 
          onClick={() => openModal()}
          className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/10"
        >
          <Plus size={20} />
          Novo Instrumento
        </button>
      </header>

      {urgentCalibrations.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-4"
        >
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
            <AlertCircle size={20} />
          </div>
          <div className="flex-1">
            <h3 className="text-amber-900 font-bold">Atenção: Calibrações Pendentes</h3>
            <p className="text-amber-700 text-sm">
              Existem {urgentCalibrations.length} instrumento(s) com calibração vencida ou próxima do vencimento (menos de 30 dias).
            </p>
          </div>
        </motion.div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por nome, modelo ou série..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-bold tracking-wider">
                <th className="px-6 py-4">Equipamento</th>
                <th className="px-6 py-4">Localização</th>
                <th className="px-6 py-4">Calibração</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInstruments.map((inst, i) => (
                <motion.tr
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={inst.id}
                  onClick={() => openDetailsModal(inst)}
                  className="hover:bg-slate-50/50 transition-colors group cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                        <Zap size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{inst.name}</p>
                        <p className="text-xs text-slate-500">{inst.model} • SN: {inst.serialNumber}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    {labs.find(l => l.id === inst.laboratoryId)?.name || 'Não alocado'}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">Última:</span>
                        {inst.lastCalibration ? new Date(inst.lastCalibration).toLocaleDateString('pt-BR') : 'N/A'}
                      </div>
                      <div className={cn(
                        "flex items-center gap-2 font-medium",
                        getCalibrationStatus(inst.nextCalibration) === 'expired' ? "text-red-600" :
                        getCalibrationStatus(inst.nextCalibration) === 'warning' ? "text-amber-600" : "text-slate-600"
                      )}>
                        <span className="text-xs opacity-60">Próxima:</span>
                        {inst.nextCalibration ? new Date(inst.nextCalibration).toLocaleDateString('pt-BR') : 'N/A'}
                        {getCalibrationStatus(inst.nextCalibration) === 'expired' && <AlertCircle size={14} />}
                        {getCalibrationStatus(inst.nextCalibration) === 'warning' && <AlertCircle size={14} />}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                      inst.status === 'AVAILABLE' ? "bg-orange-100 text-orange-700" : 
                      inst.status === 'IN_USE' ? "bg-blue-100 text-blue-700" : 
                      inst.status === 'MAINTENANCE' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                    )}>
                      {inst.status === 'AVAILABLE' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                      {inst.status === 'AVAILABLE' ? 'Disponível' : 
                       inst.status === 'IN_USE' ? 'Em Uso' : 
                       inst.status === 'MAINTENANCE' ? 'Manutenção' : 'Calibração'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetailsModal(inst);
                        }}
                        title="Ver Detalhes e Histórico"
                        className="p-2 text-slate-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-all"
                      >
                        <History size={16} />
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          openModal(inst);
                        }}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(inst.id);
                        }}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingInstrument ? 'Editar Instrumento' : 'Novo Instrumento'}
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Nome do Equipamento</label>
                    <input
                      {...register('name')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.name ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-blue-100"
                      )}
                      placeholder="Ex: Osciloscópio Digital"
                    />
                    {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Modelo</label>
                    <input
                      {...register('model')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.model ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-blue-100"
                      )}
                      placeholder="Ex: Tektronix TBS1052B"
                    />
                    {errors.model && <p className="text-red-500 text-xs mt-1">{errors.model.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Nº de Série</label>
                    <input
                      {...register('serialNumber')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.serialNumber ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-blue-100"
                      )}
                      placeholder="Ex: SN-123456"
                    />
                    {errors.serialNumber && <p className="text-red-500 text-xs mt-1">{errors.serialNumber.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Laboratório</label>
                    <select
                      {...register('laboratoryId')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
                    >
                      <option value="">Selecione um laboratório</option>
                      {labs.map(lab => (
                        <option key={lab.id} value={lab.id}>{lab.name}</option>
                      ))}
                    </select>
                    {errors.laboratoryId && <p className="text-red-500 text-xs mt-1">{errors.laboratoryId.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Status</label>
                    <select
                      {...register('status')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
                    >
                      <option value="AVAILABLE">Disponível</option>
                      <option value="IN_USE">Em Uso</option>
                      <option value="MAINTENANCE">Manutenção</option>
                      <option value="CALIBRATION">Calibração</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Última Calibração</label>
                    <input
                      type="date"
                      {...register('lastCalibration')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Próxima Calibração</label>
                    <input
                      type="date"
                      {...register('nextCalibration')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.nextCalibration ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-blue-100"
                      )}
                    />
                    {errors.nextCalibration && <p className="text-red-500 text-xs mt-1">{errors.nextCalibration.message}</p>}
                  </div>
                </div>

                <div className="pt-4 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="w-full sm:flex-1 px-4 py-2 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:flex-1 px-4 py-2 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-500 transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? 'Salvando...' : 'Salvar Instrumento'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isDetailsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDetailsModal}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                    <Zap size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{selectedInstrument?.name}</h2>
                    <p className="text-sm text-slate-500">{selectedInstrument?.model} • SN: {selectedInstrument?.serialNumber}</p>
                  </div>
                </div>
                <button onClick={closeDetailsModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {/* General Info & Calibration */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                      <Settings size={14} />
                      Informações Gerais
                    </h3>
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Localização</span>
                        <span className="text-sm font-bold text-slate-900">
                          {labs.find(l => l.id === selectedInstrument?.laboratoryId)?.name || 'Não alocado'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Status Atual</span>
                        <span className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                          selectedInstrument?.status === 'AVAILABLE' ? "bg-orange-100 text-orange-700" : 
                          selectedInstrument?.status === 'IN_USE' ? "bg-blue-100 text-blue-700" : 
                          selectedInstrument?.status === 'MAINTENANCE' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                        )}>
                          {selectedInstrument?.status === 'AVAILABLE' ? 'Disponível' : 
                           selectedInstrument?.status === 'IN_USE' ? 'Em Uso' : 
                           selectedInstrument?.status === 'MAINTENANCE' ? 'Manutenção' : 'Calibração'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                      <Calendar size={14} />
                      Status de Calibração
                    </h3>
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Última Calibração</span>
                        <span className="text-sm font-bold text-slate-900">
                          {selectedInstrument?.lastCalibration ? new Date(selectedInstrument.lastCalibration).toLocaleDateString('pt-BR') : 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Próxima Calibração</span>
                        <div className={cn(
                          "flex items-center gap-2 font-bold text-sm",
                          getCalibrationStatus(selectedInstrument?.nextCalibration) === 'expired' ? "text-red-600" :
                          getCalibrationStatus(selectedInstrument?.nextCalibration) === 'warning' ? "text-amber-600" : "text-slate-900"
                        )}>
                          {selectedInstrument?.nextCalibration ? new Date(selectedInstrument.nextCalibration).toLocaleDateString('pt-BR') : 'N/A'}
                          {(getCalibrationStatus(selectedInstrument?.nextCalibration) === 'expired' || getCalibrationStatus(selectedInstrument?.nextCalibration) === 'warning') && <AlertCircle size={14} />}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Usage History */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <History size={14} />
                    Histórico de Uso
                  </h3>
                  
                  {loadingHistory ? (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                      <p>Carregando histórico...</p>
                    </div>
                  ) : historyData.length > 0 ? (
                    <div className="space-y-4">
                      {historyData.map((item, i) => (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.1 }}
                          key={item.id} 
                          className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-start gap-4"
                        >
                          <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
                            <User size={18} />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <p className="font-bold text-slate-900">{item.userName}</p>
                              <div className="flex items-center gap-3 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                                <span className="flex items-center gap-1">
                                  <Calendar size={10} />
                                  {new Date(item.date).toLocaleDateString('pt-BR')}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock size={10} />
                                  {item.startTime} - {item.endTime}
                                </span>
                              </div>
                            </div>
                            <p className="text-sm text-slate-600 italic">"{item.purpose}"</p>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <History size={48} className="mx-auto mb-4 opacity-20" />
                      <p>Nenhum registro de uso encontrado.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                <button
                  onClick={() => {
                    closeDetailsModal();
                    openModal(selectedInstrument);
                  }}
                  className="w-full sm:w-auto px-4 py-2 text-blue-600 font-bold hover:bg-blue-50 rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <Edit2 size={18} />
                  Editar Instrumento
                </button>
                <button
                  onClick={closeDetailsModal}
                  className="w-full sm:w-auto px-8 py-2 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
