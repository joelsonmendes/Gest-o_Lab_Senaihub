import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Clock, CheckCircle2, AlertCircle, X, Calendar, User, FlaskConical, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { 
  startOfWeek, 
  endOfWeek, 
  addWeeks, 
  subWeeks, 
  format, 
  isWithinInterval, 
  parseISO,
  startOfDay,
  endOfDay
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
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

const reservationSchema = z.object({
  laboratoryId: z.string().min(1, 'Selecione um laboratório'),
  teacherId: z.string().min(1, 'Selecione um professor'),
  date: z.string().min(1, 'Data é obrigatória'),
  startTime: z.string().min(1, 'Horário de início é obrigatório'),
  endTime: z.string().min(1, 'Horário de término é obrigatório'),
  purpose: z.string().min(5, 'Finalidade deve ter pelo menos 5 caracteres'),
  status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED']),
}).refine((data) => data.startTime < data.endTime, {
  message: "O horário de término deve ser após o horário de início",
  path: ["endTime"],
});

type ReservationFormValues = z.infer<typeof reservationSchema>;

export default function Reservations() {
  const navigate = useNavigate();
  const [reservations, setReservations] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<any>(null);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 0 });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReservationFormValues>({
    resolver: zodResolver(reservationSchema),
    defaultValues: {
      status: 'PENDING',
    }
  });

  useEffect(() => {
    const qReservations = query(collection(db, 'reservations'), orderBy('date', 'desc'));
    const unsubscribeReservations = onSnapshot(qReservations, (snapshot) => {
      setReservations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'reservations'));

    const qLabs = query(collection(db, 'laboratories'), orderBy('name', 'asc'));
    const unsubscribeLabs = onSnapshot(qLabs, (snapshot) => {
      setLabs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'laboratories'));

    const qTeachers = query(collection(db, 'teachers'), orderBy('name', 'asc'));
    const unsubscribeTeachers = onSnapshot(qTeachers, (snapshot) => {
      setTeachers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'teachers'));

    return () => {
      unsubscribeReservations();
      unsubscribeLabs();
      unsubscribeTeachers();
    };
  }, []);

  const onSubmit = async (values: ReservationFormValues) => {
    setConflictError(null);
    
    // Check for conflicts
    const conflicts = reservations.filter(other => {
      if (editingReservation && other.id === editingReservation.id) return false;
      if (other.date !== values.date) return false;
      if (other.status === 'CANCELLED') return false;

      const start1 = values.startTime;
      const end1 = values.endTime;
      const start2 = other.startTime;
      const end2 = other.endTime;

      const overlap = (start1 < end2 && end1 > start2);
      
      if (overlap) {
        return other.laboratoryId === values.laboratoryId || other.teacherId === values.teacherId;
      }
      return false;
    });

    if (conflicts.length > 0) {
      const conflict = conflicts[0];
      const isLabConflict = conflict.laboratoryId === values.laboratoryId;
      const teacher = teachers.find(t => t.id === conflict.teacherId)?.name || 'Professor';
      const lab = labs.find(l => l.id === conflict.laboratoryId)?.name || 'Laboratório';
      
      const message = isLabConflict 
        ? `Conflito de Laboratório: O laboratório "${lab}" já está reservado por ${teacher} neste horário.`
        : `Conflito de Professor: O professor ${teacher} já possui uma reserva no laboratório "${lab}" neste horário.`;
      
      setConflictError(message);
      return;
    }

    try {
      if (editingReservation) {
        await updateDoc(doc(db, 'reservations', editingReservation.id), {
          ...values,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'reservations'), {
          ...values,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (e) {
      handleFirestoreError(e, editingReservation ? OperationType.UPDATE : OperationType.CREATE, 'reservations');
    }
  };

  const openModal = (reservation?: any) => {
    setConflictError(null);
    if (reservation) {
      setEditingReservation(reservation);
      reset(reservation);
    } else {
      setEditingReservation(null);
      reset({
        laboratoryId: labs[0]?.id || '',
        teacherId: teachers[0]?.id || '',
        date: new Date().toISOString().split('T')[0],
        startTime: '08:00',
        endTime: '10:00',
        purpose: '',
        status: 'PENDING',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingReservation(null);
    setConflictError(null);
    reset();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja cancelar esta reserva?')) return;
    try {
      await deleteDoc(doc(db, 'reservations', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `reservations/${id}`);
    }
  };

  const nextWeek = () => setCurrentDate(addWeeks(currentDate, 1));
  const prevWeek = () => setCurrentDate(subWeeks(currentDate, 1));
  const goToToday = () => setCurrentDate(new Date());

  const filteredReservations = reservations.filter(res => {
    const labName = labs.find(l => l.id === res.laboratoryId)?.name || '';
    const teacherName = teachers.find(t => t.id === res.teacherId)?.name || '';
    
    const matchesSearch = labName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         teacherName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const resDate = parseISO(res.date);
    const matchesWeek = isWithinInterval(resDate, {
      start: startOfDay(weekStart),
      end: endOfDay(weekEnd)
    });

    return matchesSearch && matchesWeek;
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
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Reservas de Laboratórios</h1>
          <p className="text-sm md:text-base text-slate-500">Agendamento e controle de uso dos espaços.</p>
        </div>
        <button 
          onClick={() => openModal()}
          className="w-full sm:w-auto bg-orange-600 hover:bg-orange-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-600/10"
        >
          <Plus size={20} />
          Nova Reserva
        </button>
      </header>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-slate-50 rounded-xl border border-slate-200 p-1">
            <button 
              onClick={prevWeek}
              className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all text-slate-600"
              title="Semana Anterior"
            >
              <ChevronLeft size={20} />
            </button>
            <button 
              onClick={goToToday}
              className="px-4 py-2 text-sm font-bold text-slate-700 hover:bg-white hover:shadow-sm rounded-lg transition-all"
            >
              Hoje
            </button>
            <button 
              onClick={nextWeek}
              className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all text-slate-600"
              title="Próxima Semana"
            >
              <ChevronRight size={20} />
            </button>
          </div>
          
          <div className="flex flex-col">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Período</span>
            <span className="text-sm font-bold text-slate-900">
              {format(weekStart, "dd 'de' MMM", { locale: ptBR })} - {format(weekEnd, "dd 'de' MMM 'de' yyyy", { locale: ptBR })}
            </span>
          </div>
        </div>

        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Buscar por laboratório ou professor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-bold tracking-wider">
                <th className="px-6 py-4">Laboratório</th>
                <th className="px-6 py-4">Professor</th>
                <th className="px-6 py-4">Data e Hora</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                    Carregando reservas...
                  </td>
                </tr>
              ) : filteredReservations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                    Nenhuma reserva encontrada para este período.
                  </td>
                </tr>
              ) : filteredReservations.map((res, i) => (
                <motion.tr
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={res.id}
                  className="hover:bg-slate-50/50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600">
                        <FlaskConical size={20} />
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {labs.find(l => l.id === res.laboratoryId)?.name || 'Lab Desconhecido'}
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <User size={14} className="text-slate-400" />
                      {teachers.find(t => t.id === res.teacherId)?.name || 'Professor Desconhecido'}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5 font-medium text-slate-900">
                        <Calendar size={12} />
                        {new Date(res.date).toLocaleDateString('pt-BR')}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        <Clock size={12} />
                        {res.startTime} - {res.endTime}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                      res.status === 'CONFIRMED' ? "bg-orange-100 text-orange-700" : 
                      res.status === 'PENDING' ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                    )}>
                      {res.status === 'CONFIRMED' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                      {res.status === 'CONFIRMED' ? 'Confirmada' : 
                       res.status === 'PENDING' ? 'Pendente' : 'Cancelada'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => openModal(res)}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(res.id)}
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
                  {editingReservation ? 'Editar Reserva' : 'Nova Reserva'}
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
                {conflictError && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-3"
                  >
                    <AlertCircle className="text-red-600 shrink-0" size={18} />
                    <p className="text-red-700 text-sm font-medium">{conflictError}</p>
                  </motion.div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Laboratório</label>
                    <select
                      {...register('laboratoryId')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    >
                      <option value="">Selecione um laboratório</option>
                      {labs.map(lab => (
                        <option key={lab.id} value={lab.id}>{lab.name}</option>
                      ))}
                    </select>
                    {errors.laboratoryId && <p className="text-red-500 text-xs mt-1">{errors.laboratoryId.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Professor</label>
                    <select
                      {...register('teacherId')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    >
                      <option value="">Selecione um professor</option>
                      {teachers.map(teacher => (
                        <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                      ))}
                    </select>
                    {errors.teacherId && <p className="text-red-500 text-xs mt-1">{errors.teacherId.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Data</label>
                    <input
                      type="date"
                      {...register('date')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Início</label>
                    <input
                      type="time"
                      {...register('startTime')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Término</label>
                    <input
                      type="time"
                      {...register('endTime')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Status</label>
                    <select
                      {...register('status')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    >
                      <option value="PENDING">Pendente</option>
                      <option value="CONFIRMED">Confirmada</option>
                      <option value="CANCELLED">Cancelada</option>
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Finalidade / Aula</label>
                    <textarea
                      {...register('purpose')}
                      rows={3}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all resize-none"
                      placeholder="Ex: Aula prática de circuitos elétricos I"
                    />
                    {errors.purpose && <p className="text-red-500 text-xs mt-1">{errors.purpose.message}</p>}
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
                    className="w-full sm:flex-1 px-4 py-2 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-500 transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? 'Salvando...' : 'Salvar Reserva'}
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
