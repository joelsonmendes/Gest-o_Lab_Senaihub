import React, { useState } from 'react';
import { 
  Settings as SettingsIcon, 
  User, 
  Bell, 
  Shield, 
  Database, 
  Palette, 
  Globe, 
  Save,
  CheckCircle2,
  AlertCircle,
  ArrowLeft
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';

export default function Settings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('profile');
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSave = () => {
    setIsSaving(true);
    // Simulating save
    setTimeout(() => {
      setIsSaving(false);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    }, 1000);
  };

  const tabs = [
    { id: 'profile', label: 'Perfil', icon: User },
    { id: 'notifications', label: 'Notificações', icon: Bell },
    { id: 'security', label: 'Segurança', icon: Shield },
    { id: 'system', label: 'Sistema', icon: SettingsIcon },
    { id: 'database', label: 'Banco de Dados', icon: Database },
  ];

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-5xl mx-auto">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors font-medium text-sm group"
      >
        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
        Voltar
      </button>

      <header>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Configurações</h1>
        <p className="text-sm md:text-base text-slate-500">Gerencie sua conta e as preferências do SENAI Hub.</p>
      </header>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Tabs */}
        <aside className="w-full md:w-64 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all",
                activeTab === tab.id 
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" 
                  : "text-slate-500 hover:bg-slate-100"
              )}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </aside>

        {/* Content Area */}
        <main className="flex-1 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="p-8">
            <AnimatePresence mode="wait">
              {activeTab === 'profile' && (
                <motion.div
                  key="profile"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-6 mb-8">
                    <div className="w-20 h-20 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600 text-2xl font-bold border-2 border-indigo-50">
                      {user?.name?.charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{user?.name}</h3>
                      <p className="text-sm text-slate-500">{user?.role} • SENAI Hub</p>
                      <button className="text-xs font-bold text-indigo-600 mt-2 hover:underline">Alterar Foto</button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Nome Completo</label>
                      <input 
                        type="text" 
                        defaultValue={user?.name}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">E-mail</label>
                      <input 
                        type="email" 
                        defaultValue={user?.email}
                        disabled
                        className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Cargo / Função</label>
                      <input 
                        type="text" 
                        defaultValue={user?.role}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Departamento</label>
                      <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all">
                        <option>Eletrônica</option>
                        <option>Mecânica</option>
                        <option>Automação</option>
                        <option>TI</option>
                      </select>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'notifications' && (
                <motion.div
                  key="notifications"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="space-y-6"
                >
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Preferências de Notificação</h3>
                  <div className="space-y-4">
                    {[
                      { label: 'Novas Reservas', desc: 'Receber alerta quando um professor reservar um laboratório.' },
                      { label: 'Alertas de Manutenção', desc: 'Notificar quando um equipamento entrar em manutenção.' },
                      { label: 'Estoque Baixo', desc: 'Avisar quando insumos atingirem a quantidade mínima.' },
                      { label: 'Relatórios Semanais', desc: 'Enviar resumo de atividades por e-mail.' },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{item.label}</p>
                          <p className="text-xs text-slate-500">{item.desc}</p>
                        </div>
                        <div className="relative inline-flex h-6 w-11 items-center rounded-full bg-indigo-600">
                          <span className="inline-block h-4 w-4 translate-x-6 transform rounded-full bg-white transition" />
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {activeTab === 'system' && (
                <motion.div
                  key="system"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="space-y-6"
                >
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Configurações do Sistema</h3>
                  <div className="grid grid-cols-1 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Idioma do Sistema</label>
                      <div className="flex items-center gap-3">
                        <Globe size={18} className="text-slate-400" />
                        <select className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all">
                          <option>Português (Brasil)</option>
                          <option>English (US)</option>
                          <option>Español</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tema Visual</label>
                      <div className="flex items-center gap-3">
                        <Palette size={18} className="text-slate-400" />
                        <div className="flex gap-2">
                          <button className="px-4 py-2 rounded-lg border-2 border-indigo-600 bg-white text-xs font-bold text-indigo-600">Claro</button>
                          <button className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500">Escuro</button>
                          <button className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500">Sistema</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'database' && (
                <motion.div
                  key="database"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="space-y-6"
                >
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Informações do Firebase</h3>
                  <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 space-y-4">
                    <div className="flex items-start gap-3">
                      <Database className="text-indigo-600 mt-1" size={20} />
                      <div>
                        <p className="text-sm font-bold text-indigo-900">Projeto Ativo</p>
                        <p className="text-xs font-mono text-indigo-700 mt-1">gen-lang-client-0303294800</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Shield className="text-indigo-600 mt-1" size={20} />
                      <div>
                        <p className="text-sm font-bold text-indigo-900">Database ID</p>
                        <p className="text-xs font-mono text-indigo-700 mt-1">ai-studio-75cbf16f-52da-4cde-8628-72527020a20f</p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100 flex items-start gap-3">
                    <AlertCircle className="text-amber-600 mt-1" size={20} />
                    <div>
                      <p className="text-sm font-bold text-amber-900">Atenção</p>
                      <p className="text-xs text-amber-700">As configurações de banco de dados são gerenciadas pelo ambiente do AI Studio. Alterações manuais podem afetar a sincronização.</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <AnimatePresence>
              {showSuccess && (
                <motion.div 
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex items-center gap-2 text-emerald-600 font-bold text-sm"
                >
                  <CheckCircle2 size={18} />
                  Configurações salvas!
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex-1" />
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleSave}
              disabled={isSaving}
              className="px-8 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2 disabled:opacity-50"
            >
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save size={18} />
              )}
              Salvar Alterações
            </motion.button>
          </div>
        </main>
      </div>
    </div>
  );
}
