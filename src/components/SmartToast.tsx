import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export interface SmartToastAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export interface SmartToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message: string;
  badge?: string;
  meta?: string;
  actions?: SmartToastAction[];
  durationMs?: number;
}

interface SmartToastStackProps {
  toasts: SmartToastItem[];
  onDismiss: (id: string) => void;
}

const SingleToast: React.FC<{
  toast: SmartToastItem;
  onDismiss: (id: string) => void;
}> = ({ toast, onDismiss }) => {
  const duration = toast.durationMs ?? (toast.type === 'error' ? 8000 : 6500);

  useEffect(() => {
    if (duration <= 0) return;
    const timer = window.setTimeout(() => onDismiss(toast.id), duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, duration, onDismiss]);

  const styleMap = {
    success: {
      container:
        'bg-white/95 dark:bg-slate-900/95 border-emerald-500/40 dark:border-emerald-500/40 shadow-emerald-950/10',
      iconWrap: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      badge: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      bar: 'bg-emerald-500',
      Icon: CheckCircle2,
    },
    error: {
      container:
        'bg-white/95 dark:bg-slate-900/95 border-red-500/40 dark:border-red-500/40 shadow-red-950/10',
      iconWrap: 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400',
      badge: 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
      bar: 'bg-red-500',
      Icon: AlertCircle,
    },
    warning: {
      container:
        'bg-white/95 dark:bg-slate-900/95 border-amber-500/40 dark:border-amber-500/40 shadow-amber-950/10',
      iconWrap: 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      badge: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      bar: 'bg-amber-500',
      Icon: AlertTriangle,
    },
    info: {
      container:
        'bg-white/95 dark:bg-slate-900/95 border-orange-400/40 dark:border-orange-500/40 shadow-orange-950/10',
      iconWrap: 'bg-orange-100 dark:bg-orange-950/60 text-[#F6821F]',
      badge: 'bg-orange-50 dark:bg-orange-950/60 text-[#F6821F] border-orange-200 dark:border-orange-800',
      bar: 'bg-[#F6821F]',
      Icon: Info,
    },
  }[toast.type];

  const Icon = styleMap.Icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-md shadow-xl p-3.5 transition-all duration-200 animate-in fade-in slide-in-from-bottom-3 sm:slide-in-from-right-4 ${styleMap.container}`}
    >
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${styleMap.iconWrap}`}>
          <Icon className="w-4 h-4" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug truncate">
              {toast.title}
            </h4>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              aria-label="Dismiss toast"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {toast.badge && (
            <div className="mt-1.5">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-lg border font-mono text-xs font-black tracking-wide ${styleMap.badge}`}
              >
                {toast.badge}
              </span>
            </div>
          )}

          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
            {toast.message}
          </p>

          {toast.meta && (
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {toast.meta}
            </p>
          )}

          {toast.actions && toast.actions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {toast.actions.map((action, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    action.onClick();
                    onDismiss(toast.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    action.variant === 'primary'
                      ? 'bg-[#F6821F] hover:bg-[#E86C10] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-2.5 -mx-3.5 -mb-3.5 h-1 bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full ${styleMap.bar} opacity-80`}
          style={{
            width: '100%',
            animation: `shrinkBar ${duration}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
};

export const SmartToastStack: React.FC<SmartToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <>
      <style>{`
        @keyframes shrinkBar {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
      <div className="pointer-events-none fixed bottom-20 inset-x-3 sm:inset-x-auto sm:bottom-auto sm:top-4 sm:right-4 sm:w-[390px] z-50 flex flex-col gap-2.5">
        {toasts.map((toast) => (
          <SingleToast key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </div>
    </>
  );
};
