import React from 'react';
import {
  ChevronRight,
  Clock3,
  ClipboardList,
  Download,
  FileSpreadsheet,
  History,
  LayoutGrid,
  Play,
  PlusCircle,
  Settings,
  Users,
} from 'lucide-react';
import { TopSection, WorkflowStep } from '../types/volleyball';

interface StepHeaderProps {
  topSection: TopSection;
  activeStep: WorkflowStep;
  inProgressCount: number;
  isViewingArchivedReadOnly: boolean;
  onSelectTopSection: (section: TopSection) => void;
  onSelectStep: (step: WorkflowStep) => void;
  onRequestNewMatch: () => void;
  onQuickBackup: () => void;
}

const TOP_MENUS: {
  id: TopSection;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'match', label: 'แมตช์ใหม่', mobileLabel: 'แมตช์', icon: PlusCircle },
  { id: 'in_progress', label: 'แมตช์ที่ค้างอยู่', mobileLabel: 'ค้างอยู่', icon: Clock3 },
  { id: 'history', label: 'ประวัติ', mobileLabel: 'ประวัติ', icon: History },
  { id: 'settings', label: 'ตั้งค่า', mobileLabel: 'ตั้งค่า', icon: Settings },
];

const WORKFLOW_STEPS: {
  id: WorkflowStep;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'setup', label: 'ตั้งค่าแมตช์', shortLabel: 'ตั้งค่าแมตช์', icon: ClipboardList },
  { id: 'roster', label: 'เบอร์ผู้เล่น', shortLabel: 'เบอร์ผู้เล่น', icon: Users },
  { id: 'lineup', label: 'จัดตัวจริง', shortLabel: 'จัดตัวจริง', icon: LayoutGrid },
  { id: 'scoring', label: 'บันทึกเกม', shortLabel: 'บันทึกเกม', icon: Play },
  { id: 'summary', label: 'สรุปและ PDF', shortLabel: 'สรุปและ PDF', icon: FileSpreadsheet },
];

export const StepHeader: React.FC<StepHeaderProps> = ({
  topSection,
  activeStep,
  inProgressCount,
  isViewingArchivedReadOnly,
  onSelectTopSection,
  onSelectStep,
  onRequestNewMatch,
  onQuickBackup,
}) => {
  return (
    <>
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto h-13 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => onSelectTopSection('match')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded cursor-pointer"
          >
            สกอร์ชีทวอลเลย์บอล ม.อุบลฯ
          </button>

          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-6 overflow-x-auto"
          >
            {TOP_MENUS.map((menu) => {
              const isActive = topSection === menu.id;
              return (
                <button
                  key={menu.id}
                  type="button"
                  onClick={() => onSelectTopSection(menu.id)}
                  className={`relative py-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{menu.label}</span>
                  {menu.id === 'in_progress' && inProgressCount > 0 && (
                    <span className="font-mono-num text-xs font-extrabold text-amber-700">
                      ({inProgressCount})
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onQuickBackup}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>สำรอง JSON</span>
            </button>
            <button
              type="button"
              onClick={onRequestNewMatch}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>เริ่มคู่ใหม่</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation for Active Match Workflow Steps */}
        {topSection === 'match' && (
          <div className="border-t border-slate-100 bg-slate-50/90">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 overflow-x-auto py-1.5">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const isActive = activeStep === step.id;
                  const disabledByReadOnly = isViewingArchivedReadOnly && step.id !== 'summary';
                  return (
                    <React.Fragment key={step.id}>
                      {idx > 0 && (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <button
                        type="button"
                        disabled={disabledByReadOnly}
                        onClick={() => onSelectStep(step.id)}
                        className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                          isActive
                            ? 'bg-blue-700 text-white'
                            : disabledByReadOnly
                              ? 'text-slate-400 cursor-not-allowed'
                              : 'text-slate-700 hover:bg-slate-200/70 cursor-pointer'
                        }`}
                      >
                        {step.shortLabel}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>

              {isViewingArchivedReadOnly && (
                <span className="text-xs font-bold text-emerald-800 whitespace-nowrap shrink-0">
                  โหมดอ่านอย่างเดียว
                </span>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation (4 Top-Level Menus) */}
      <nav
        aria-label="แถบนำทางมือถือ"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {TOP_MENUS.map((menu) => {
          const Icon = menu.icon;
          const isActive = topSection === menu.id;
          return (
            <button
              key={menu.id}
              type="button"
              onClick={() => onSelectTopSection(menu.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 px-1 transition-colors cursor-pointer relative ${
                isActive ? 'text-blue-700 font-bold' : 'text-slate-500 font-medium'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] leading-tight whitespace-nowrap truncate max-w-full">
                {menu.mobileLabel}
                {menu.id === 'in_progress' && inProgressCount > 0 ? ` (${inProgressCount})` : ''}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
