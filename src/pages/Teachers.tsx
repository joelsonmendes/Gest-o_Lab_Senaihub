import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Users, CheckCircle2, AlertCircle, X, Mail, Phone, Calendar as CalendarIcon, List, ChevronLeft, ChevronRight, Clock, ArrowLeft } from 'lucide-react';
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

const teacherSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('E-mail inválido'),
  phone: z.string().optional(),
  department: z.string().min(1, 'Departamento é obrigatório'),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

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

type TeacherFormValues = z.infer<typeof teacherSchema>;
type ReservationFormValues = z.infer<typeof reservationSchema>;

export default function Teachers() {
  const navigate = useNavigate();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<any>(null);
  const [reservationConflictError, setReservationConflictError] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [selectedDate, setSelectedDate] = useState(new Date());

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TeacherFormValues>({
    resolver: zodResolver(teacherSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      department: '',
      status: 'ACTIVE',
    }
  });

  const reservationForm = useForm<ReservationFormValues>({
    resolver: zodResolver(reservationSchema),
    defaultValues: {
      laboratoryId: '',
      teacherId: '',
      date: new Date().toISOString().split('T')[0],
      startTime: '',
      endTime: '',
      purpose: '',
      status: 'PENDING',
    }
  });

  useEffect(() => {
    const qTeachers = query(collection(db, 'teachers'), orderBy('name', 'asc'));
    const unsubscribeTeachers = onSnapshot(qTeachers, (snapshot) => {
      setTeachers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'teachers'));

    const qReservations = query(collection(db, 'reservations'), orderBy('date', 'asc'));
    const unsubscribeReservations = onSnapshot(qReservations, (snapshot) => {
      setReservations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'reservations'));

    const qLabs = query(collection(db, 'laboratories'), orderBy('name', 'asc'));
    const unsubscribeLabs = onSnapshot(qLabs, (snapshot) => {
      setLabs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'laboratories'));

    return () => {
      unsubscribeTeachers();
      unsubscribeReservations();
      unsubscribeLabs();
    };
  }, []);

  const onSubmit = async (values: TeacherFormValues) => {
    try {
      if (editingTeacher) {
        await updateDoc(doc(db, 'teachers', editingTeacher.id), {
          ...values,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'teachers'), {
          ...values,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (e) {
      handleFirestoreError(e, editingTeacher ? OperationType.UPDATE : OperationType.CREATE, 'teachers');
    }
  };

  const onReservationSubmit = async (values: ReservationFormValues) => {
    setReservationConflictError(null);
    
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
      
      setReservationConflictError(message);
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
      closeReservationModal();
    } catch (e) {
      handleFirestoreError(e, editingReservation ? OperationType.UPDATE : OperationType.CREATE, 'reservations');
    }
  };

  const openModal = (teacher?: any) => {
    if (teacher) {
      setEditingTeacher(teacher);
      reset(teacher);
    } else {
      setEditingTeacher(null);
      reset({
        name: '',
        email: '',
        phone: '',
        department: 'Energia Elétrica',
        status: 'ACTIVE',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTeacher(null);
    reset();
  };

  const openReservationModal = (reservation?: any) => {
    setReservationConflictError(null);
    if (reservation) {
      setEditingReservation(reservation);
      reservationForm.reset(reservation);
    } else {
      setEditingReservation(null);
      reservationForm.reset({
        laboratoryId: '',
        teacherId: '',
        date: new Date().toISOString().split('T')[0],
        startTime: '',
        endTime: '',
        purpose: '',
        status: 'PENDING',
      });
    }
    setIsReservationModalOpen(true);
  };

  const closeReservationModal = () => {
    setIsReservationModalOpen(false);
    setEditingReservation(null);
    setReservationConflictError(null);
    reservationForm.reset();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja excluir este professor?')) return;
    try {
      await deleteDoc(doc(db, 'teachers', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `teachers/${id}`);
    }
  };

  const filteredTeachers = teachers.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calendar Logic
  const getDaysInWeek = (date: Date) => {
    const start = new Date(date);
    start.setDate(date.getDate() - date.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  };

  const weekDays = getDaysInWeek(selectedDate);
  const timeSlots = Array.from({ length: 14 }, (_, i) => `${i + 7}:00`);

  const getReservationsForDay = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];
    return reservations.filter(r => r.date === dateStr);
  };

  const checkConflicts = (res: any) => {
    return reservations.filter(other => {
      if (other.id === res.id) return false;
      if (other.date !== res.date) return false;
      if (other.status === 'CANCELLED') return false;

      // Check time overlap
      const start1 = res.startTime;
      const end1 = res.endTime;
      const start2 = other.startTime;
      const end2 = other.endTime;

      const overlap = (start1 < end2 && end1 > start2);
      
      if (overlap) {
        // Conflict if same lab OR same teacher
        return other.laboratoryId === res.laboratoryId || other.teacherId === res.teacherId;
      }
      return false;
    });
  };

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors font-medium text-sm group"
      >
        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
        Voltar
      </button>

      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Professores e Agenda</h1>
          <p className="text-sm md:text-base text-slate-500">Gestão de corpo docente e visualização de conflitos de horários.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-1 flex gap-1 shadow-sm">
            <button
              onClick={() => setView('list')}
              className={cn(
                "flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all",
                view === 'list' ? "bg-orange-600 text-white shadow-md shadow-orange-600/20" : "text-slate-500 hover:bg-slate-50"
              )}
            >
              <List size={16} />
              Lista
            </button>
            <button
              onClick={() => setView('calendar')}
              className={cn(
                "flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all",
                view === 'calendar' ? "bg-orange-600 text-white shadow-md shadow-orange-600/20" : "text-slate-500 hover:bg-slate-50"
              )}
            >
              <CalendarIcon size={16} />
              Agenda
            </button>
          </div>
          {view === 'list' ? (
            <button 
              onClick={() => openModal()}
              className="w-full sm:w-auto bg-orange-600 hover:bg-orange-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-600/10"
            >
              <Plus size={20} />
              Novo Professor
            </button>
          ) : (
            <button 
              onClick={() => openReservationModal()}
              className="w-full sm:w-auto bg-orange-600 hover:bg-orange-500 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-600/10"
            >
              <Plus size={20} />
              Nova Reserva
            </button>
          )}
        </div>
      </header>

      {view === 'list' ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="text"
                placeholder="Buscar por nome ou e-mail..."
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
                  <th className="px-6 py-4">Professor</th>
                  <th className="px-6 py-4">Contato</th>
                  <th className="px-6 py-4">Departamento</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.map((teacher, i) => (
                  <motion.tr
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    key={teacher.id}
                    className="hover:bg-slate-50/50 transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-600 font-bold border border-orange-100">
                          {teacher.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{teacher.name}</p>
                          <p className="text-xs text-slate-500">ID: {teacher.id.slice(0, 8)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <Mail size={12} className="text-slate-400" />
                          {teacher.email}
                        </div>
                        {teacher.phone && (
                          <div className="flex items-center gap-1.5">
                            <Phone size={12} className="text-slate-400" />
                            {teacher.phone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {teacher.department}
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                        teacher.status === 'ACTIVE' ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-700"
                      )}>
                        {teacher.status === 'ACTIVE' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                        {teacher.status === 'ACTIVE' ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => openModal(teacher)}
                          className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(teacher.id)}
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
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-white p-4 rounded-2xl border border-slate-100 shadow-sm gap-4">
            <div className="flex items-center justify-between sm:justify-start gap-4">
              <button 
                onClick={() => {
                  const d = new Date(selectedDate);
                  d.setDate(d.getDate() - 7);
                  setSelectedDate(d);
                }}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-lg font-bold text-slate-900 capitalize min-w-[140px] text-center">
                {selectedDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
              </h2>
              <button 
                onClick={() => {
                  const d = new Date(selectedDate);
                  d.setDate(d.getDate() + 7);
                  setSelectedDate(d);
                }}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-orange-500" />
                <span className="text-slate-600">Confirmado</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <span className="text-slate-600">Pendente</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-slate-600">Conflito</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="grid grid-cols-8 border-b border-slate-100 bg-slate-50/50">
              <div className="p-4 border-r border-slate-100" />
              {weekDays.map(day => (
                <div key={day.toISOString()} className="p-4 text-center border-r border-slate-100 last:border-r-0">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    {day.toLocaleDateString('pt-BR', { weekday: 'short' })}
                  </p>
                  <p className={cn(
                    "text-lg font-bold mt-1",
                    day.toDateString() === new Date().toDateString() ? "text-indigo-600" : "text-slate-900"
                  )}>
                    {day.getDate()}
                  </p>
                </div>
              ))}
            </div>

            <div className="relative h-[600px] overflow-y-auto">
              {timeSlots.map(time => (
                <div key={time} className="grid grid-cols-8 border-b border-slate-50 h-16 group">
                  <div className="p-2 text-right border-r border-slate-100 bg-slate-50/30">
                    <span className="text-[10px] font-bold text-slate-400">{time}</span>
                  </div>
                  {weekDays.map(day => {
                    const dayReservations = getReservationsForDay(day).filter(r => r.startTime.startsWith(time.split(':')[0].padStart(2, '0')));
                    return (
                      <div key={day.toISOString()} className="relative border-r border-slate-50 last:border-r-0 group-hover:bg-slate-50/30 transition-colors">
                        {dayReservations.map(res => {
                          const conflicts = checkConflicts(res);
                          const hasConflict = conflicts.length > 0;
                          const teacher = teachers.find(t => t.id === res.teacherId);
                          const lab = labs.find(l => l.id === res.laboratoryId);

                          return (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              key={res.id}
                              onClick={() => openReservationModal(res)}
                              className={cn(
                                "absolute inset-x-1 top-1 p-2 rounded-lg text-[10px] shadow-sm border z-10 cursor-pointer hover:ring-2 hover:ring-indigo-500/50 transition-all",
                                hasConflict ? "bg-red-50 border-red-200 text-red-700" :
                                res.status === 'CONFIRMED' ? "bg-orange-50 border-orange-200 text-orange-700" : "bg-amber-50 border-amber-200 text-amber-700"
                              )}
                            >
                              <div className="font-bold truncate">{teacher?.name || 'Prof. Desconhecido'}</div>
                              <div className="opacity-80 truncate">{lab?.name || 'Lab Desconhecido'}</div>
                              <div className="flex items-center gap-1 mt-1 opacity-60">
                                <Clock size={8} />
                                {res.startTime} - {res.endTime}
                              </div>
                              {hasConflict && (
                                <div className="mt-1 flex items-center gap-1 text-[8px] font-bold uppercase">
                                  <AlertCircle size={8} />
                                  Conflito Detectado
                                </div>
                              )}
                            </motion.div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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
                  {editingTeacher ? 'Editar Professor' : 'Novo Professor'}
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Nome Completo</label>
                    <input
                      {...register('name')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.name ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                      placeholder="Ex: Prof. Dr. Carlos Silva"
                    />
                    {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">E-mail Institucional</label>
                    <input
                      type="email"
                      {...register('email')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        errors.email ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                      placeholder="carlos.silva@senai.br"
                    />
                    {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Telefone</label>
                    <input
                      {...register('phone')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                      placeholder="(00) 00000-0000"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Status</label>
                    <select
                      {...register('status')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    >
                      <option value="ACTIVE">Ativo</option>
                      <option value="INACTIVE">Inativo</option>
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Departamento</label>
                    <select
                      {...register('department')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    >
                      <option value="Energia Elétrica">Energia Elétrica</option>
                      <option value="Mecatrônica">Mecatrônica</option>
                      <option value="Automação Industrial">Automação Industrial</option>
                      <option value="Energias Renováveis">Energias Renováveis</option>
                    </select>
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
                    {isSubmitting ? 'Salvando...' : 'Salvar Professor'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isReservationModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeReservationModal}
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
                <button onClick={closeReservationModal} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <form onSubmit={reservationForm.handleSubmit(onReservationSubmit)} className="p-6 space-y-4">
                {reservationConflictError && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-3"
                  >
                    <AlertCircle className="text-red-600 shrink-0" size={18} />
                    <p className="text-red-700 text-sm font-medium">{reservationConflictError}</p>
                  </motion.div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Laboratório</label>
                    <select
                      {...reservationForm.register('laboratoryId')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        reservationForm.formState.errors.laboratoryId ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                    >
                      <option value="">Selecione um laboratório</option>
                      {labs.map(lab => (
                        <option key={lab.id} value={lab.id}>{lab.name}</option>
                      ))}
                    </select>
                    {reservationForm.formState.errors.laboratoryId && <p className="text-red-500 text-xs mt-1">{reservationForm.formState.errors.laboratoryId.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Professor</label>
                    <select
                      {...reservationForm.register('teacherId')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        reservationForm.formState.errors.teacherId ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                    >
                      <option value="">Selecione um professor</option>
                      {teachers.map(teacher => (
                        <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                      ))}
                    </select>
                    {reservationForm.formState.errors.teacherId && <p className="text-red-500 text-xs mt-1">{reservationForm.formState.errors.teacherId.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Data</label>
                    <input
                      type="date"
                      {...reservationForm.register('date')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        reservationForm.formState.errors.date ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                    />
                    {reservationForm.formState.errors.date && <p className="text-red-500 text-xs mt-1">{reservationForm.formState.errors.date.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Início</label>
                    <input
                      type="time"
                      {...reservationForm.register('startTime')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        reservationForm.formState.errors.startTime ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                    />
                    {reservationForm.formState.errors.startTime && <p className="text-red-500 text-xs mt-1">{reservationForm.formState.errors.startTime.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Término</label>
                    <input
                      type="time"
                      {...reservationForm.register('endTime')}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all",
                        reservationForm.formState.errors.endTime ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                    />
                    {reservationForm.formState.errors.endTime && <p className="text-red-500 text-xs mt-1">{reservationForm.formState.errors.endTime.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Objetivo / Aula</label>
                    <textarea
                      {...reservationForm.register('purpose')}
                      rows={3}
                      className={cn(
                        "w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 transition-all resize-none",
                        reservationForm.formState.errors.purpose ? "border-red-300 focus:ring-red-100" : "border-slate-200 focus:ring-orange-100"
                      )}
                      placeholder="Ex: Aula prática de circuitos elétricos I"
                    />
                    {reservationForm.formState.errors.purpose && <p className="text-red-500 text-xs mt-1">{reservationForm.formState.errors.purpose.message}</p>}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Status</label>
                    <select
                      {...reservationForm.register('status')}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all"
                    >
                      <option value="PENDING">Pendente</option>
                      <option value="CONFIRMED">Confirmado</option>
                      <option value="CANCELLED">Cancelado</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={closeReservationModal}
                    className="w-full sm:flex-1 px-4 py-2 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={reservationForm.formState.isSubmitting}
                    className="w-full sm:flex-1 px-4 py-2 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-500 transition-all disabled:opacity-50"
                  >
                    {reservationForm.formState.isSubmitting ? 'Salvando...' : 'Salvar Reserva'}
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
