import React from 'react';
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { ToastMessage } from '../types/volleyball';

interface ToastBannerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="assertive"
      className="no-print fixed top-16 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((t) => {
        const iconMap = {
          error: <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />,
          warning: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
          success: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
          info: <Info className="w-5 h-5 text-blue-600 shrink-0" />,
        };
        const styleMap = {
          error: 'bg-red-50 border-red-300 text-red-950',
          warning: 'bg-amber-50 border-amber-300 text-amber-950',
          success: 'bg-emerald-50 border-emerald-300 text-emerald-950',
          info: 'bg-blue-50 border-blue-300 text-blue-950',
        };

        return (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg ${styleMap[t.type]}`}
          >
            {iconMap[t.type]}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-snug">{t.title}</p>
              {t.detail && <p className="text-xs mt-0.5 opacity-90 leading-relaxed">{t.detail}</p>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="ปิดการแจ้งเตือน"
              className="p-1 rounded-md hover:bg-black/5 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
