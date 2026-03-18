import React, { useEffect, useState } from 'react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  Monitor, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Info, 
  Image as ImageIcon,
  FlaskConical,
  Settings,
  Layers,
  ArrowLeft
} from 'lucide-react';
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
import { useAuth } from '../hooks/useAuth';

const benchSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres').max(100, 'Nome muito longo'),
  description: z.string().min(5, 'Descrição é obrigatória'),
  laboratoryId: z.string().min(1, 'Selecione um laboratório'),
  status: z.enum(['AVAILABLE', 'IN_USE', 'MAINTENANCE']),
  imageUrl: z.string().url('URL da imagem inválida').or(z.literal('')),
  specifications: z.string().optional(),
  components: z.string().optional(),
});

type BenchFormValues = z.infer<typeof benchSchema>;

export default function DidacticBenches() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [benches, setBenches] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBench, setEditingBench] = useState<any>(null);
  const [selectedBench, setSelectedBench] = useState<any>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<string | null>(null);

  const isStaff = user?.role === 'ADMIN' || user?.role === 'COORDINATOR' || user?.role === 'TECHNICIAN';

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BenchFormValues>({
    resolver: zodResolver(benchSchema),
    defaultValues: {
      name: '',
      description: '',
      laboratoryId: '',
      status: 'AVAILABLE',
      imageUrl: '',
      specifications: '',
      components: '',
    }
  });

  const imageUrl = watch('imageUrl');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Max dimensions for compression
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 600;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        // Compress to JPEG with 0.7 quality
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
        
        if (compressedBase64.length > 1000000) {
          alert('A imagem ainda é muito grande. Tente uma imagem com menor resolução.');
          return;
        }

        reset({ ...watch(), imageUrl: compressedBase64 });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const q = query(collection(db, 'didactic_benches'), orderBy('createdAt', 'desc'));
    const unsubscribeBenches = onSnapshot(q, (snapshot) => {
      const benchesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setBenches(benchesData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'didactic_benches');
    });

    const unsubscribeLabs = onSnapshot(collection(db, 'laboratories'), (snapshot) => {
      const labsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setLabs(labsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'laboratories');
    });

    return () => {
      unsubscribeBenches();
      unsubscribeLabs();
    };
  }, []);

  const onSubmit = async (values: BenchFormValues) => {
    const lab = labs.find(l => l.id === values.laboratoryId);
    const data = {
      ...values,
      laboratoryName: lab?.name || 'Não alocado',
      updatedAt: serverTimestamp()
    };

    try {
      if (editingBench) {
        await updateDoc(doc(db, 'didactic_benches', editingBench.id), data);
      } else {
        await addDoc(collection(db, 'didactic_benches'), {
          ...data,
          createdAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (e) {
      handleFirestoreError(e, editingBench ? OperationType.UPDATE : OperationType.CREATE, 'didactic_benches');
    }
  };

  const openModal = (bench?: any) => {
    if (bench) {
      setEditingBench(bench);
      reset(bench);
    } else {
      setEditingBench(null);
      reset({
        name: '',
        description: '',
        laboratoryId: labs[0]?.id || '',
        status: 'AVAILABLE',
        imageUrl: '',
        specifications: '',
        components: '',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBench(null);
    reset();
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'didactic_benches', id));
      setDeleteConfirmation(null);
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `didactic_benches/${id}`);
    }
  };

  const filteredBenches = benches.filter(bench => 
    bench.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bench.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bench.laboratoryName.toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Bancadas Didáticas</h1>
          <p className="text-sm md:text-base text-slate-500">Gestão detalhada de equipamentos e bancadas de ensino.</p>
        </div>
        {isStaff && (
          <button 
            onClick={() => openModal()}
            className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/10"
          >
            <Plus size={20} />
            Nova Bancada
          </button>
        )}
      </header>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por nome, laboratório ou descrição..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
          {filteredBenches.map((bench) => (
            <motion.div
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              key={bench.id}
              className="group bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-xl hover:border-indigo-200 transition-all"
            >
              <div className="aspect-video w-full bg-slate-100 relative overflow-hidden">
                {bench.imageUrl ? (
                  <img 
                    src={bench.imageUrl} 
                    alt={bench.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <Monitor size={48} />
                  </div>
                )}
                <div className="absolute top-3 right-3">
                  <span className={cn(
                    "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm",
                    bench.status === 'AVAILABLE' ? "bg-emerald-500 text-white" : 
                    bench.status === 'IN_USE' ? "bg-blue-500 text-white" : "bg-amber-500 text-white"
                  )}>
                    {bench.status === 'AVAILABLE' ? 'Disponível' : bench.status === 'IN_USE' ? 'Em Uso' : 'Manutenção'}
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{bench.name}</h3>
                  <div className="flex items-center gap-1.5 text-slate-500 text-sm mt-1">
                    <FlaskConical size={14} />
                    {bench.laboratoryName}
                  </div>
                </div>

                <p className="text-sm text-slate-600 line-clamp-2 min-h-[40px]">
                  {bench.description}
                </p>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <button 
                    onClick={() => setSelectedBench(bench)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                  >
                    <Info size={14} />
                    Ver Detalhes
                  </button>

                  {isStaff && (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => openModal(bench)}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => setDeleteConfirmation(bench.id)}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {filteredBenches.length === 0 && !loading && (
          <div className="p-12 text-center text-slate-400">
            <Monitor size={48} className="mx-auto mb-4 opacity-20" />
            <p>Nenhuma bancada encontrada.</p>
          </div>
        )}
      </div>

      {/* Details Modal */}
      <AnimatePresence>
        {selectedBench && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedBench(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="relative h-64 bg-slate-100">
                {selectedBench.imageUrl ? (
                  <img 
                    src={selectedBench.imageUrl} 
                    alt={selectedBench.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <Monitor size={64} />
                  </div>
                )}
                <button 
                  onClick={() => setSelectedBench(null)}
                  className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/40 backdrop-blur-md text-white rounded-full transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-8">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-bold text-slate-900">{selectedBench.name}</h2>
                    <div className="flex items-center gap-2 text-slate-500 mt-2">
                      <FlaskConical size={18} />
                      <span className="font-medium">{selectedBench.laboratoryName}</span>
                    </div>
                  </div>
                  <span className={cn(
                    "px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider self-start",
                    selectedBench.status === 'AVAILABLE' ? "bg-emerald-100 text-emerald-700" : 
                    selectedBench.status === 'IN_USE' ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"
                  )}>
                    {selectedBench.status === 'AVAILABLE' ? 'Disponível' : selectedBench.status === 'IN_USE' ? 'Em Uso' : 'Manutenção'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                      <Info size={14} />
                      Descrição
                    </h3>
                    <p className="text-slate-600 leading-relaxed">
                      {selectedBench.description}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                      <Settings size={14} />
                      Especificações Técnicas
                    </h3>
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                      <p className="text-sm text-slate-600 whitespace-pre-wrap">
                        {selectedBench.specifications || 'Nenhuma especificação cadastrada.'}
                      </p>
                    </div>
                  </div>

                  <div className="col-span-1 md:col-span-2 space-y-4">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                      <Layers size={14} />
                      Componentes
                    </h3>
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                      <p className="text-sm text-slate-600 whitespace-pre-wrap">
                        {selectedBench.components || 'Nenhum componente listado.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end">
                <button
                  onClick={() => setSelectedBench(null)}
                  className="px-8 py-2.5 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmation && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirmation(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center"
            >
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertCircle size={32} />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Confirmar Exclusão</h2>
              <p className="text-slate-500 mb-8">
                Tem certeza que deseja excluir esta bancada? Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirmation(null)}
                  className="flex-1 px-4 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirmation)}
                  className="flex-1 px-4 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-500 transition-all shadow-lg shadow-red-600/20"
                >
                  Excluir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Form Modal */}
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
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingBench ? 'Editar Bancada' : 'Nova Bancada Didática'}
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Nome da Bancada</label>
                    <input
                      {...register('name')}
                      className={cn(
                        "w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.name ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-indigo-100"
                      )}
                      placeholder="Ex: Bancada de Automação Industrial 01"
                    />
                    {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Descrição Curta</label>
                    <textarea
                      {...register('description')}
                      rows={2}
                      className={cn(
                        "w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition-all resize-none",
                        errors.description ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-indigo-100"
                      )}
                      placeholder="Breve resumo da finalidade da bancada..."
                    />
                    {errors.description && <p className="text-red-500 text-xs mt-1">{errors.description.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Laboratório</label>
                    <select
                      {...register('laboratoryId')}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                    >
                      <option value="">Selecione um laboratório</option>
                      {labs.map(lab => (
                        <option key={lab.id} value={lab.id}>{lab.name}</option>
                      ))}
                    </select>
                    {errors.laboratoryId && <p className="text-red-500 text-xs mt-1">{errors.laboratoryId.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Status</label>
                    <select
                      {...register('status')}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                    >
                      <option value="AVAILABLE">Disponível</option>
                      <option value="IN_USE">Em Uso</option>
                      <option value="MAINTENANCE">Manutenção</option>
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5 flex items-center gap-2">
                      <ImageIcon size={16} />
                      Imagem ou Foto da Bancada
                    </label>
                    <div className="space-y-4">
                      {/* Preview Area */}
                      <div className="relative w-full h-48 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl overflow-hidden flex items-center justify-center group">
                        {imageUrl ? (
                          <>
                            <img 
                              src={imageUrl} 
                              alt="Preview" 
                              className="w-full h-full object-cover" 
                              referrerPolicy="no-referrer" 
                            />
                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                              <button 
                                type="button"
                                onClick={() => reset({ ...watch(), imageUrl: '' })}
                                className="p-2 bg-white text-red-500 rounded-full hover:bg-red-50 transition-all shadow-lg"
                              >
                                <Trash2 size={20} />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="text-center p-6">
                            <ImageIcon size={40} className="mx-auto text-slate-300 mb-2" />
                            <p className="text-sm text-slate-400">Nenhuma imagem selecionada</p>
                          </div>
                        )}
                      </div>

                      {/* Input Options */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="relative">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                            id="bench-image-upload"
                          />
                          <label 
                            htmlFor="bench-image-upload"
                            className="w-full h-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 hover:border-indigo-300 transition-all text-sm font-medium text-slate-600"
                          >
                            <Plus size={18} />
                            Fazer Upload
                          </label>
                        </div>
                        <div className="relative">
                          <input
                            {...register('imageUrl')}
                            className={cn(
                              "w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm",
                              errors.imageUrl ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-indigo-100"
                            )}
                            placeholder="Ou cole a URL da imagem..."
                          />
                        </div>
                      </div>
                      {errors.imageUrl && <p className="text-red-500 text-xs mt-1">{errors.imageUrl.message}</p>}
                      <p className="text-[10px] text-slate-400 italic">
                        Dica: Para melhor desempenho, utilize imagens comprimidas (máx 1MB).
                      </p>
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Especificações Técnicas</label>
                    <textarea
                      {...register('specifications')}
                      rows={4}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all resize-none"
                      placeholder="Detalhes técnicos, potência, tensões, etc..."
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Componentes</label>
                    <textarea
                      {...register('components')}
                      rows={4}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all resize-none"
                      placeholder="Lista de componentes integrados na bancada..."
                    />
                  </div>
                </div>

                <div className="pt-6 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="w-full sm:flex-1 px-4 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:flex-1 px-4 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      'Salvar Bancada'
                    )}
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
