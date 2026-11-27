import React from 'react';

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function StatCard({
  title,
  value,
  sub,
  icon,
  accent = 'navy',
}: {
  title: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
  accent?: 'navy' | 'photo' | 'video' | 'emerald' | 'amber';
}) {
  const accentMap: Record<string, string> = {
    navy: 'from-navy-600 to-navy-800',
    photo: 'from-photo-500 to-navy-700',
    video: 'from-video-500 to-navy-700',
    emerald: 'from-emerald-500 to-navy-700',
    amber: 'from-amber-500 to-navy-700',
  };
  return (
    <div className="card card-hover p-4 sm:p-5 relative overflow-hidden group">
      <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br ${accentMap[accent]} opacity-10 group-hover:opacity-20 transition-opacity`} />
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-platinum-500 dark:text-silver-400">{title}</p>
        {icon && <div className="text-navy-500 dark:text-navy-300">{icon}</div>}
      </div>
      <p className="text-2xl sm:text-[28px] font-bold text-platinum-900 dark:text-white tracking-tight">{value}</p>
      {sub && <p className="text-xs text-platinum-500 dark:text-silver-400 mt-1">{sub}</p>}
    </div>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-lg sm:text-xl font-bold text-platinum-900 dark:text-white tracking-tight">{title}</h2>
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} card rounded-b-none sm:rounded-2xl shadow-premium max-h-[92vh] sm:max-h-[85vh] flex flex-col animate-fade-in`}
      >
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-platinum-200 dark:border-navy-800">
          <h3 className="font-bold text-platinum-900 dark:text-white">{title}</h3>
          <button onClick={onClose} className="text-platinum-400 hover:text-platinum-700 dark:hover:text-white text-xl leading-none px-2">
            ×
          </button>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, sub }: { icon?: React.ReactNode; title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      {icon && <div className="text-silver-300 dark:text-navy-700 mb-3">{icon}</div>}
      <p className="font-semibold text-platinum-600 dark:text-platinum-300">{title}</p>
      {sub && <p className="text-sm text-platinum-400 dark:text-silver-500 mt-1 max-w-xs">{sub}</p>}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="w-8 h-8 rounded-full border-2 border-navy-300 border-t-navy-700 animate-spin" />
    </div>
  );
}

export function Toast({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' | 'info' }) {
  const tones: Record<string, string> = {
    success: 'bg-emerald-600 text-white',
    error: 'bg-red-600 text-white',
    info: 'bg-navy-700 text-white',
  };
  return (
    <div className={`fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[60] ${tones[tone]} rounded-xl px-5 py-3 shadow-premium text-sm font-semibold animate-fade-in`}>
      {message}
    </div>
  );
}

export function useToasts(): { toasts: { id: number; message: string; tone: 'success' | 'error' | 'info' }[]; toast: (message: string, tone?: 'success' | 'error' | 'info') => void } {
  const ref = React.useRef<{ id: number; message: string; tone: 'success' | 'error' | 'info' }[]>([]);
  const [, setTick] = React.useState(0);
  const toast = React.useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'success') => {
      const id = Date.now() + Math.random();
      ref.current = [...ref.current, { id, message, tone }];
      setTick((t) => t + 1);
      setTimeout(() => {
        ref.current = ref.current.filter((t) => t.id !== id);
        setTick((t) => t + 1);
      }, 2800);
    },
    []
  );
  return { toasts: ref.current, toast };
}

export function renderToasts(toasts: { id: number; message: string; tone: 'success' | 'error' | 'info' }[]) {
  return (
    <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 items-center pointer-events-none">
      {toasts.map((t) => (
        <Toast key={t.id} message={t.message} tone={t.tone} />
      ))}
    </div>
  );
}
