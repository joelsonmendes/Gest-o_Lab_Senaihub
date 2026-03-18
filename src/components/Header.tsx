import React from 'react';
import { Menu, X } from 'lucide-react';

interface HeaderProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export default function Header({ isSidebarOpen, onToggleSidebar }: HeaderProps) {
  return (
    <header className="lg:hidden bg-slate-900 text-white p-4 flex items-center justify-between sticky top-0 z-30 border-b border-slate-800">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-orange-500 rounded flex items-center justify-center text-slate-900 font-bold">S</div>
        <span className="font-bold tracking-tight">SENAI Hub</span>
      </div>
      <button 
        onClick={onToggleSidebar}
        className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
      >
        {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
      </button>
    </header>
  );
}
