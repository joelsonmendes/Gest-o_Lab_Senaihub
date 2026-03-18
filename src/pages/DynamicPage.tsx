import React from 'react';
import { useParams } from 'react-router-dom';
import { Layout, Info } from 'lucide-react';

export default function DynamicPage() {
  const { moduleName } = useParams();
  
  const formattedName = moduleName 
    ? moduleName.charAt(0).toUpperCase() + moduleName.slice(1).replace(/-/g, ' ')
    : 'Módulo';

  return (
    <div className="p-4 md:p-8 space-y-6">
      <header>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">{formattedName}</h1>
        <p className="text-sm md:text-base text-slate-500">Página gerada dinamicamente para o módulo {moduleName}.</p>
      </header>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-12 flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center text-orange-600">
          <Layout size={32} />
        </div>
        <div className="max-w-md">
          <h2 className="text-xl font-bold text-slate-900">Módulo em Desenvolvimento</h2>
          <p className="text-slate-500 mt-2">
            Esta é uma página padrão para novos módulos. Você pode personalizar este conteúdo criando um componente específico para a rota <code className="bg-slate-100 px-1 rounded text-orange-600 font-mono">/{moduleName}</code>.
          </p>
        </div>
        
        <div className="flex items-center gap-2 text-sm text-slate-400 bg-slate-50 px-4 py-2 rounded-full">
          <Info size={16} />
          <span>Configure este módulo na página de Administração</span>
        </div>
      </div>
    </div>
  );
}
