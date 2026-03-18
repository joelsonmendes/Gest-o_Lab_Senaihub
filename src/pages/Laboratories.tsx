import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, FlaskConical, Users, CheckCircle2, AlertCircle, X, ArrowLeft } from 'lucide-react';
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

const labSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres').max(50, 'Nome muito longo'),
  responsible: z.string().min(3, 'Responsável deve ter pelo menos 3 caracteres'),
  capacity: z.number().min(1, 'Capacidade mínima é 1').max(100, 'Capacidade máxima é 100'),
  description: z.string().optional(),
  status: z.enum(['AVAILABLE', 'BUSY', 'MAINTENANCE']),
});

type LabFormValues = z.infer<typeof labSchema>;

export default function Laboratories() {
  const navigate = useNavigate();
  const [labs, setLabs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLab, setEditingLab] = useState<any>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LabFormValues>({
    resolver: zodResolver(labSchema),
    defaultValues: {
      name: '',
      responsible: '',
      capacity: 20,
      description: '',
      status: 'AVAILABLE',
    }
  });

  useEffect(() => {
    const q = query(collection(db, 'laboratories'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const labsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setLabs(labsData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'laboratories');
    });

    return () => unsubscribe();
  }, []);

  const onSubmit = async (values: LabFormValues) => {
    try {
      if (editingLab) {
        await updateDoc(doc(db, 'laboratories', editingLab.id), {
          ...values,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'laboratories'), {
          ...values,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (e) {
      handleFirestoreError(e, editingLab ? OperationType.UPDATE : OperationType.CREATE, 'laboratories');
    }
  };

  const openModal = (lab?: any) => {
    if (lab) {
      setEditingLab(lab);
      reset(lab);
    } else {
      setEditingLab(null);
      reset({
        name: '',
        responsible: '',
        capacity: 20,
        description: '',
        status: 'AVAILABLE',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingLab(null);
    reset();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este laboratório?')) return;
    try {
      await deleteDoc(doc(db, 'laboratories', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `laboratories/${id}`);
    }
  };

  const filteredLabs = labs.filter(lab => 
    lab.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    lab.responsible.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Laboratórios</h1>
          <p className="text-sm md:text-base text-slate-500">Gerenciamento de espaços físicos e infraestrutura.</p>
        </div>
        <button 
          onClick={() => openModal()}
          className="w-full sm:w-auto bg-orange-500 hover:bg-orange-400 text-slate-900 font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-500/10"
        >
          <Plus size={20} />
          Novo Laboratório
        </button>
      </header>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por nome ou responsável..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-bold tracking-wider">
                <th className="px-6 py-4">Laboratório</th>
                <th className="px-6 py-4">Responsável</th>
                <th className="px-6 py-4 text-center">Capacidade</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLabs.map((lab, i) => (
                <motion.tr
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={lab.id}
                  className="hover:bg-slate-50/50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600">
                        <FlaskConical size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{lab.name}</p>
                        <p className="text-xs text-slate-500">{lab.description || 'Sem descrição'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <Users size={14} className="text-slate-400" />
                      {lab.responsible}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center text-sm font-medium text-slate-900">
                    {lab.capacity} alunos
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                      lab.status === 'AVAILABLE' ? "bg-orange-100 text-orange-700" : 
                      lab.status === 'BUSY' ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"
                    )}>
                      {lab.status === 'AVAILABLE' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                      {lab.status === 'AVAILABLE' ? 'Disponível' : lab.status === 'BUSY' ? 'Ocupado' : 'Manutenção'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => openModal(lab)}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(lab.id)}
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
                  {editingLab ? 'Editar Laboratório' : 'Novo Laboratório'}
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Nome do Laboratório</label>
                    <input
                      {...register('name')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.name ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                      placeholder="Ex: Laboratório de Elétrica 01"
                    />
                    {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Responsável</label>
                    <input
                      {...register('responsible')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.responsible ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                      placeholder="Nome do professor"
                    />
                    {errors.responsible && <p className="text-red-500 text-xs mt-1">{errors.responsible.message}</p>}
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Capacidade (Alunos)</label>
                    <input
                      type="number"
                      {...register('capacity', { valueAsNumber: true })}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.capacity ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                    />
                    {errors.capacity && <p className="text-red-500 text-xs mt-1">{errors.capacity.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Status</label>
                    <select
                      {...register('status')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    >
                      <option value="AVAILABLE">Disponível</option>
                      <option value="BUSY">Ocupado</option>
                      <option value="MAINTENANCE">Manutenção</option>
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Descrição (Opcional)</label>
                    <textarea
                      {...register('description')}
                      rows={3}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all resize-none"
                      placeholder="Breve descrição do laboratório..."
                    />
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
                    className="w-full sm:flex-1 px-4 py-2 bg-orange-500 text-slate-900 font-bold rounded-xl hover:bg-orange-400 transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? 'Salvando...' : 'Salvar Laboratório'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
