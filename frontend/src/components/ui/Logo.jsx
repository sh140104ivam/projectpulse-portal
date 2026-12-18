import { cn } from '../../lib/utils';

export default function Logo({ collapsed = false, light = false, className }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 shadow-sm">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 17h6l4-9 6 16 4-7h6" />
        </svg>
      </span>
      {!collapsed && (
        <span className={cn('text-lg font-bold tracking-tight', light ? 'text-white' : 'text-slate-900')}>ProjectPulse</span>
      )}
    </div>
  );
}
