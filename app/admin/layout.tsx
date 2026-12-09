'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NAV_ITEMS } from '@/components/layout/nav-items';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isDarkMode, setIsDarkMode] = useState(true);

  const toggleDarkMode = () => {
    const html = document.documentElement;
    html.classList.toggle('dark');
    setIsDarkMode(html.classList.contains('dark'));
  };

  useEffect(() => {
    setIsDarkMode(document.documentElement.classList.contains('dark'));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1329] text-slate-900 dark:text-slate-100 transition-colors duration-300">

      {/* Header */}
      <header className="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-4 md:px-8 h-16 bg-white/90 dark:bg-[#0f1a36]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white shadow-sm">
            <span className="material-symbols-outlined text-[20px]">sports_esports</span>
          </div>
          <div>
            <span className="text-lg md:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              JOYFULL GAMING
            </span>
            <span className="hidden sm:inline-block ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary dark:bg-primary/20 dark:text-inverse-primary uppercase">
              Pro PS System
            </span>
          </div>
        </div>

        <button
          onClick={toggleDarkMode}
          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors shadow-xs"
          title="Ubah Mode Tampilan"
        >
          <span className="material-symbols-outlined text-[20px]">{isDarkMode ? 'light_mode' : 'dark_mode'}</span>
        </button>
      </header>

      {/* Sidebar PC */}
      <aside className="hidden md:flex flex-col fixed left-0 top-16 bottom-0 w-64 bg-white dark:bg-[#0f1a36] border-r border-slate-200/80 dark:border-slate-800 p-4 gap-2 z-40 overflow-y-auto">
        <div className="mb-2 px-3 py-1">
          <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Menu Utama
          </p>
        </div>

        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-3 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'bg-primary text-white font-bold shadow-md shadow-primary/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
              }`}
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
              >
                {item.icon}
              </span>
              <span className="text-sm">{item.label}</span>
            </Link>
          );
        })}
      </aside>

      {/* Konten Halaman */}
      <main className="pt-20 px-3 sm:px-6 pb-28 md:pb-8 md:ml-64 max-w-7xl mx-auto w-full min-h-screen transition-all duration-300">
        {children}
      </main>

      {/* Bottom Nav HP (Ultra Responsive, No Overflow) */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full z-50 flex items-center justify-between px-1.5 py-2 pb-safe bg-white/95 dark:bg-[#0f1a36]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800 shadow-xl rounded-t-2xl">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-200 text-center ${
                isActive
                  ? 'text-primary dark:text-inverse-primary font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <div className={`w-8 h-8 flex items-center justify-center rounded-xl mb-0.5 ${isActive ? 'bg-primary/10 dark:bg-primary/20' : ''}`}>
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                >
                  {item.icon}
                </span>
              </div>
              <span className="text-[10px] leading-tight truncate w-full px-0.5">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}