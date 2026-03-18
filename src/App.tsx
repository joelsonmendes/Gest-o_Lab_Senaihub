import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Laboratories from './pages/Laboratories';
import Instruments from './pages/Instruments';
import Teachers from './pages/Teachers';
import Supplies from './pages/Supplies';
import Reservations from './pages/Reservations';
import Tools from './pages/Tools';
import Safety from './pages/Safety';
import EnergyLabs from './pages/EnergyLabs';
import DidacticBenches from './pages/DidacticBenches';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import AdminModules from './pages/AdminModules';
import DynamicPage from './pages/DynamicPage';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from './lib/firebase';

interface Module {
  id: string;
  route: string;
}

export default function App() {
  const [dynamicModules, setDynamicModules] = useState<Module[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'modules'), where('enabled', '==', true));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setDynamicModules(snapshot.docs.map(doc => ({ id: doc.id, route: doc.data().route })));
    });
    return unsubscribe;
  }, []);

  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        
        <Route element={<MainLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/laboratorios" element={<Laboratories />} />
          <Route path="/instrumentos" element={<Instruments />} />
          <Route path="/reservas" element={<Reservations />} />
          <Route path="/professores" element={<Teachers />} />
          <Route path="/insumos" element={<Supplies />} />
          <Route path="/ferramentas" element={<Tools />} />
          <Route path="/seguranca" element={<Safety />} />
          <Route path="/energia" element={<EnergyLabs />} />
          <Route path="/bancadas" element={<DidacticBenches />} />
          <Route path="/relatorios" element={<Reports />} />
          <Route path="/configuracoes" element={<Settings />} />
          <Route path="/admin/modules" element={<AdminModules />} />
          
          {/* Dynamic Routes */}
          {dynamicModules.map((module) => (
            <React.Fragment key={module.id}>
              <Route 
                path={module.route.startsWith('/') ? module.route : `/${module.route}`} 
                element={<DynamicPage />} 
              />
            </React.Fragment>
          ))}
        </Route>
        
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AuthProvider>
  );
}
