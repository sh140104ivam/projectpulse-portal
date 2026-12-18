import { CheckCircle2, Circle, CircleDashed, Flag } from 'lucide-react';
import { cn, daysUntil, fmtDate } from '../../lib/utils';
import { EmptyState } from '../ui/States';
import { TaskStatusBadge } from '../ui/Badge';

const sortByDue = (a, b) => {
  if (!a.dueDate && !b.dueDate) return 0;
  if (!a.dueDate) return 1;
  if (!b.dueDate) return -1;
  return new Date(a.dueDate) - new Date(b.dueDate);
};

export default function MilestonesTab({ tasks, project }) {
  const milestones = tasks.filter((t) => t.isMilestone).sort(sortByDue);

  if (milestones.length === 0) {
    return (
      <EmptyState
        icon={Flag}
        title="No milestones yet"
        message="Tasks flagged as milestones appear here as a delivery timeline for the client."
      />
    );
  }

  const done = milestones.filter((m) => m.status === 'DONE').length;
  const pct = Math.round((done / milestones.length) * 100);

  return (
    <div className="space-y-6">
      <div className="card p-5">
        <div className="mb-2 flex items-end justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Milestone progress</h3>
            <p className="text-xs text-slate-500">
              {done} of {milestones.length} delivered · project deadline {fmtDate(project.deadline)}
            </p>
          </div>
          <span className="text-2xl font-bold text-slate-900">{pct}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ol className="relative space-y-4 border-l-2 border-slate-200 pl-7">
        {milestones.map((m) => {
          const isDone = m.status === 'DONE';
          const inFlight = m.status === 'IN_PROGRESS' || m.status === 'REVIEW';
          const days = m.dueDate ? daysUntil(m.dueDate) : null;
          const Icon = isDone ? CheckCircle2 : inFlight ? CircleDashed : Circle;
          return (
            <li key={m.id} className="relative">
              <span
                className={cn(
                  'absolute -left-[41px] top-4 flex h-6 w-6 items-center justify-center rounded-full bg-slate-50 ring-4 ring-slate-50',
                  isDone ? 'text-emerald-500' : inFlight ? 'text-blue-500' : 'text-slate-400'
                )}
              >
                <Icon className="h-6 w-6" />
              </span>
              <div className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">{m.title}</h4>
                  <TaskStatusBadge status={m.status} />
                </div>
                {m.description && <p className="mt-1 text-sm text-slate-500">{m.description}</p>}
                <p className="mt-2 text-xs text-slate-500">
                  {m.dueDate ? (
                    <>
                      Target: <span className="font-medium text-slate-700">{fmtDate(m.dueDate)}</span>
                      {!isDone && (
                        <span className={cn('ml-2 font-medium', days < 0 ? 'text-red-600' : days <= 7 ? 'text-amber-600' : 'text-slate-500')}>
                          {days < 0 ? `${Math.abs(days)} days overdue` : days === 0 ? 'due today' : `in ${days} days`}
                        </span>
                      )}
                    </>
                  ) : (
                    'No target date set'
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
