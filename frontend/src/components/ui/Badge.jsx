import { PRIORITIES, PROJECT_STATUSES, ROLE_STYLES, TASK_STATUSES } from '../../lib/constants';
import { cn } from '../../lib/utils';

export function Badge({ className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        className
      )}
    >
      {children}
    </span>
  );
}

export function ProjectStatusBadge({ status }) {
  const s = PROJECT_STATUSES.find((x) => x.key === status);
  return <Badge className={s?.cls}>{s?.label || status}</Badge>;
}

export function PriorityBadge({ priority }) {
  const p = PRIORITIES.find((x) => x.key === priority);
  return <Badge className={p?.cls}>{p?.label || priority}</Badge>;
}

export function TaskStatusBadge({ status }) {
  const s = TASK_STATUSES.find((x) => x.key === status);
  return (
    <Badge className="bg-white text-slate-700 ring-slate-200">
      <span className={cn('h-1.5 w-1.5 rounded-full', s?.dot)} />
      {s?.label || status}
    </Badge>
  );
}

export function RoleBadge({ role }) {
  return <Badge className={ROLE_STYLES[role]}>{role}</Badge>;
}
