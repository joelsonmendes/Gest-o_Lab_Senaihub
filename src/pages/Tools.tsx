import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Wrench, CheckCircle2, AlertCircle, X, User, MapPin, Tag, ArrowLeft } from 'lucide-react';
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

const toolSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  category: z.string().min(1, 'Categoria é obrigatória'),
  patrimony: z.string().min(1, 'Patrimônio é obrigatório'),
  location: z.string().min(1, 'Localização é obrigatória'),
  status: z.enum(['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'LOST']),
  responsible: z.string().optional(),
});

type ToolFormValues = z.infer<typeof toolSchema>;

export default function Tools() {
  const navigate = useNavigate();
  const [tools, setTools] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTool, setEditingTool] = useState<any>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ToolFormValues>({
    resolver: zodResolver(toolSchema),
    defaultValues: {
      name: '',
      category: 'Ferramentas Manuais',
      patrimony: '',
      location: '',
      status: 'AVAILABLE',
      responsible: '',
    }
  });

  useEffect(() => {
    const q = query(collection(db, 'tools'), orderBy('name', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTools(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'tools'));

    return () => unsubscribe();
  }, []);

  const onSubmit = async (values: ToolFormValues) => {
    try {
      if (editingTool) {
        await updateDoc(doc(db, 'tools', editingTool.id), {
          ...values,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'tools'), {
          ...values,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (e) {
      handleFirestoreError(e, editingTool ? OperationType.UPDATE : OperationType.CREATE, 'tools');
    }
  };

  const openModal = (tool?: any) => {
    if (tool) {
      setEditingTool(tool);
      reset(tool);
    } else {
      setEditingTool(null);
      reset({
        name: '',
        category: 'Ferramentas Manuais',
        patrimony: '',
        location: '',
        status: 'AVAILABLE',
        responsible: '',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTool(null);
    reset();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja excluir esta ferramenta?')) return;
    try {
      await deleteDoc(doc(db, 'tools', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `tools/${id}`);
    }
  };

  const filteredTools = tools.filter(tool => {
    const matchesSearch = 
      tool.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tool.patrimony.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tool.category.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'ALL' || tool.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const statusOptions = [
    { label: 'Todos', value: 'ALL' },
    { label: 'Disponível', value: 'AVAILABLE' },
    { label: 'Em Uso', value: 'IN_USE' },
    { label: 'Manutenção', value: 'MAINTENANCE' },
    { label: 'Extraviado', value: 'LOST' },
  ];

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
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Ferramentas</h1>
          <p className="text-sm md:text-base text-slate-500">Gestão de ferramentas manuais, elétricas e acessórios.</p>
        </div>
        <button 
          onClick={() => openModal()}
          className="w-full sm:w-auto bg-orange-600 hover:bg-orange-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-600/10"
        >
          <Plus size={20} />
          Nova Ferramenta
        </button>
      </header>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por nome, patrimônio ou categoria..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
            />
          </div>
          
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
            {statusOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => setStatusFilter(option.value)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border",
                  statusFilter === option.value
                    ? "bg-orange-600 border-orange-600 text-white shadow-sm"
                    : "bg-white border-slate-200 text-slate-600 hover:border-orange-300 hover:text-orange-600"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-bold tracking-wider">
                <th className="px-6 py-4">Ferramenta</th>
                <th className="px-6 py-4">Categoria</th>
                <th className="px-6 py-4">Localização</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">Carregando ferramentas...</td>
                </tr>
              ) : filteredTools.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">Nenhuma ferramenta encontrada.</td>
                </tr>
              ) : filteredTools.map((tool, i) => (
                <motion.tr
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={tool.id}
                  className="hover:bg-slate-50/50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600">
                        <Wrench size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{tool.name}</p>
                        <p className="text-xs text-slate-500">Patrimônio: {tool.patrimony}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <Tag size={14} className="text-slate-400" />
                      {tool.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <MapPin size={14} className="text-slate-400" />
                      {tool.location}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                      tool.status === 'AVAILABLE' ? "bg-orange-100 text-orange-700" : 
                      tool.status === 'IN_USE' ? "bg-blue-100 text-blue-700" : 
                      tool.status === 'MAINTENANCE' ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700"
                    )}>
                      {tool.status === 'AVAILABLE' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                      {tool.status === 'AVAILABLE' ? 'Disponível' : 
                       tool.status === 'IN_USE' ? 'Em Uso' : 
                       tool.status === 'MAINTENANCE' ? 'Manutenção' : 'Extraviado'}
                    </span>
                    {tool.responsible && tool.status === 'IN_USE' && (
                      <p className="text-[10px] text-slate-500 mt-1 font-medium">Com: {tool.responsible}</p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => openModal(tool)}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(tool.id)}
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
                  {editingTool ? 'Editar Ferramenta' : 'Nova Ferramenta'}
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-8">
                {/* Section 1: Basic Info */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="p-1.5 bg-orange-50 text-orange-600 rounded-lg">
                      <Wrench size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Informações Gerais</h3>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-bold text-slate-700 mb-1">Nome da Ferramenta</label>
                      <input
                        {...register('name')}
                        className={cn(
                          "w-full px-4 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white transition-all",
                          errors.name ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                        )}
                        placeholder="Ex: Furadeira de Impacto"
                      />
                      {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Categoria</label>
                      <select
                        {...register('category')}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                      >
                        <option value="Ferramentas Manuais">Ferramentas Manuais</option>
                        <option value="Ferramentas Elétricas">Ferramentas Elétricas</option>
                        <option value="Instrumentos de Medição">Instrumentos de Medição</option>
                        <option value="Acessórios">Acessórios</option>
                        <option value="Outros">Outros</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Patrimônio</label>
                      <input
                        {...register('patrimony')}
                        className={cn(
                          "w-full px-4 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white transition-all",
                          errors.patrimony ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                        )}
                        placeholder="Ex: SENAI-F-001"
                      />
                      {errors.patrimony && <p className="text-red-500 text-xs mt-1">{errors.patrimony.message}</p>}
                    </div>
                  </div>
                </div>

                {/* Section 2: Management & Location */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                      <MapPin size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Gestão e Localização</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-bold text-slate-700 mb-1">Localização</label>
                      <input
                        {...register('location')}
                        className={cn(
                          "w-full px-4 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white transition-all",
                          errors.location ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                        )}
                        placeholder="Ex: Armário A - Gaveta 2"
                      />
                      {errors.location && <p className="text-red-500 text-xs mt-1">{errors.location.message}</p>}
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Status</label>
                      <select
                        {...register('status')}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                      >
                        <option value="AVAILABLE">Disponível</option>
                        <option value="IN_USE">Em Uso</option>
                        <option value="MAINTENANCE">Manutenção</option>
                        <option value="LOST">Extraviado</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Responsável (Se em uso)</label>
                      <input
                        {...register('responsible')}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                        placeholder="Nome do colaborador"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-6 flex flex-col sm:flex-row gap-3 border-t border-slate-100">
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
                    className="w-full sm:flex-1 px-4 py-2 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-500 transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? 'Salvando...' : 'Salvar Ferramenta'}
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
