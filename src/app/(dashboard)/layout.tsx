import React from 'react';
import Sidebar from '@/components/Sidebar';
import CurrentDate from '@/components/CurrentDate';
import { ModeHeaderControls, ModeProvider, ViewOnlyGuard } from '@/components/ModeProvider';
import { Activity } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ModeProvider>
      <div className="flex flex-col md:flex-row h-screen w-screen overflow-hidden bg-slate-50 text-slate-800 print:h-auto print:w-auto print:overflow-visible">
        {/* Sidebar Navigation */}
        <Sidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {/* Top Header Bar */}
          <header className="h-14 md:h-16 border-b border-slate-200/50 bg-white flex items-center justify-between gap-3 px-4 md:px-8 z-10 shrink-0 print:hidden">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="h-4 w-4 md:h-5 md:w-5 text-teal-600 shrink-0" />
              <h2 className="font-semibold text-slate-800 text-sm md:text-base tracking-tight truncate">
                Hệ Thống Quản Lý Tiêm Chủng
              </h2>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden lg:block text-xs text-slate-500 font-medium">
                Thời gian hệ thống: <CurrentDate />
              </div>
              <ModeHeaderControls />
            </div>
          </header>

          {/* Dynamic Content Views */}
          <main className="flex-1 overflow-auto p-4 md:p-6 pb-20 md:pb-6 relative bg-slate-50/50 print:p-0 print:overflow-visible">
            <ViewOnlyGuard>{children}</ViewOnlyGuard>
          </main>
        </div>
      </div>
    </ModeProvider>
  );
}
