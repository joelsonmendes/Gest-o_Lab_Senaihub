import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Package, CheckCircle2, AlertCircle, X, ShoppingCart, ArrowLeft } from 'lucide-react';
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

const supplySchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  category: z.string().min(1, 'Categoria é obrigatória'),
  quantity: z.number().min(0, 'Quantidade não pode ser negativa'),
  minQuantity: z.number().min(0, 'Quantidade mínima não pode ser negativa'),
  unit: z.string().min(1, 'Unidade é obrigatória'),
  laboratoryId: z.string().min(1, 'Selecione um laboratório'),
});

type SupplyFormValues = z.infer<typeof supplySchema>;

export default function Supplies() {
  const navigate = useNavigate();
  const [supplies, setSupplies] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupply, setEditingSupply] = useState<any>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupplyFormValues>({
    resolver: zodResolver(supplySchema),
    defaultValues: {
      name: '',
      category: '',
      quantity: 0,
      minQuantity: 10,
      unit: '',
      laboratoryId: '',
    }
  });

  useEffect(() => {
    const qSupplies = query(collection(db, 'supplies'), orderBy('name', 'asc'));
    const unsubscribeSupplies = onSnapshot(qSupplies, (snapshot) => {
      setSupplies(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'supplies'));

    const qLabs = query(collection(db, 'laboratories'), orderBy('name', 'asc'));
    const unsubscribeLabs = onSnapshot(qLabs, (snapshot) => {
      setLabs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'laboratories'));

    return () => {
      unsubscribeSupplies();
      unsubscribeLabs();
    };
  }, []);

  const onSubmit = async (values: SupplyFormValues) => {
    try {
      if (editingSupply) {
        await updateDoc(doc(db, 'supplies', editingSupply.id), {
          ...values,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'supplies'), {
          ...values,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (e) {
      handleFirestoreError(e, editingSupply ? OperationType.UPDATE : OperationType.CREATE, 'supplies');
    }
  };

  const openModal = (supply?: any) => {
    if (supply) {
      setEditingSupply(supply);
      reset(supply);
    } else {
      setEditingSupply(null);
      reset({
        name: '',
        category: 'Componentes Elétricos',
        quantity: 0,
        minQuantity: 10,
        unit: 'unidades',
        laboratoryId: labs[0]?.id || '',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingSupply(null);
    reset();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja excluir este insumo?')) return;
    try {
      await deleteDoc(doc(db, 'supplies', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `supplies/${id}`);
    }
  };

  const filteredSupplies = supplies.filter(supp => {
    const matchesSearch = 
      supp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      supp.category.toLowerCase().includes(searchTerm.toLowerCase());
    
    let status = 'OK';
    if (supp.quantity === 0) status = 'OUT';
    else if (supp.quantity <= supp.minQuantity) status = 'LOW';

    const matchesStatus = statusFilter === 'ALL' || status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const statusOptions = [
    { label: 'Todos', value: 'ALL' },
    { label: 'Estoque OK', value: 'OK' },
    { label: 'Estoque Baixo', value: 'LOW' },
    { label: 'Esgotado', value: 'OUT' },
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
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Inventário</h1>
          <p className="text-sm md:text-base text-slate-500">Controle de estoque, consumo e reposição de materiais.</p>
        </div>
        <button 
          onClick={() => openModal()}
          className="w-full sm:w-auto bg-orange-600 hover:bg-orange-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-600/10"
        >
          <Plus size={20} />
          Novo Insumo
        </button>
      </header>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por nome ou categoria..."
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
                <th className="px-6 py-4">Insumo</th>
                <th className="px-6 py-4">Categoria</th>
                <th className="px-6 py-4">Estoque Atual</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSupplies.map((supp, i) => (
                <motion.tr
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={supp.id}
                  className="hover:bg-slate-50/50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600">
                        <Package size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{supp.name}</p>
                        <p className="text-xs text-slate-500">{labs.find(l => l.id === supp.laboratoryId)?.name || 'Almoxarifado Central'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    {supp.category}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-slate-900">
                    {supp.quantity} {supp.unit}
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                      supp.quantity > supp.minQuantity ? "bg-orange-100 text-orange-700" : 
                      supp.quantity > 0 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                    )}>
                      {supp.quantity > supp.minQuantity ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                      {supp.quantity > supp.minQuantity ? 'Estoque OK' : 
                       supp.quantity > 0 ? 'Estoque Baixo' : 'Esgotado'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => openModal(supp)}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(supp.id)}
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
                  {editingSupply ? 'Editar Insumo' : 'Novo Insumo'}
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-8">
                {/* Section 1: Material Info */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="p-1.5 bg-orange-50 text-orange-600 rounded-lg">
                      <Package size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Informações do Material</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-bold text-slate-700 mb-1">Nome do Material</label>
                      <input
                        {...register('name')}
                        className={cn(
                          "w-full px-4 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white transition-all",
                          errors.name ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                        )}
                        placeholder="Ex: Fio de Cobre 2.5mm"
                      />
                      {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Categoria</label>
                      <select
                        {...register('category')}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                      >
                        <option value="Componentes Elétricos">Componentes Elétricos</option>
                        <option value="Cabos e Fios">Cabos e Fios</option>
                        <option value="Ferramentas Manuais">Ferramentas Manuais</option>
                        <option value="Equipamentos de Proteção">Equipamentos de Proteção</option>
                        <option value="Outros">Outros</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Unidade</label>
                      <input
                        {...register('unit')}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                        placeholder="Ex: metros, unidades, kg"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Stock Control */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                      <ShoppingCart size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Controle de Estoque</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Quantidade Atual</label>
                      <input
                        type="number"
                        {...register('quantity', { valueAsNumber: true })}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Estoque Mínimo</label>
                      <input
                        type="number"
                        {...register('minQuantity', { valueAsNumber: true })}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-sm font-bold text-slate-700 mb-1">Laboratório Destino</label>
                      <select
                        {...register('laboratoryId')}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:bg-white transition-all"
                      >
                        <option value="">Selecione um laboratório</option>
                        {labs.map(lab => (
                          <option key={lab.id} value={lab.id}>{lab.name}</option>
                        ))}
                      </select>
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
                    {isSubmitting ? 'Salvando...' : 'Salvar Insumo'}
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
