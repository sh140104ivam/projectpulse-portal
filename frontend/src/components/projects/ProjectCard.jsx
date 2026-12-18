import { Link } from 'react-router-dom';
import { CalendarDays, DollarSign, Pencil, Trash2, UserRound } from 'lucide-react';
import { cn, daysUntil, fmtDate, fmtMoney } from '../../lib/utils';
import { ProjectStatusBadge } from '../ui/Badge';

export default function ProjectCard({ project, onEdit, onDelete }) {
  const { stats } = project;
  const days = daysUntil(project.deadline);
  const finished = project.status === 'COMPLETED';
  const deadlineTone = finished ? 'text-slate-500' : days < 0 ? 'text-red-600' : days <= 14 ? 'text-amber-600' : 'text-slate-500';
  const deadlineNote = finished ? '' : days < 0 ? ` · ${Math.abs(days)}d overdue` : days === 0 ? ' · due today' : ` · ${days}d left`;

  return (
    <article className="card flex flex-col transition hover:border-slate-300 hover:shadow-md">
      <Link to={`/projects/${project.id}`} className="flex-1 rounded-t-xl p-5 focus-visible:ring-inset">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-base font-semibold leading-snug text-slate-900">{project.name}</h3>
          <ProjectStatusBadge status={project.status} />
        </div>
        <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">{project.description || 'No description provided.'}</p>

        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs">
            <span className="font-medium text-slate-600">{stats.completionRate}% complete</span>
            <span className="text-slate-500">
              {stats.done}/{stats.total} tasks
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={stats.completionRate} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${stats.completionRate}%` }} />
          </div>
        </div>

        <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-slate-400" />
            <dt className="sr-only">Client</dt>
            <dd className="truncate">{project.client?.name}</dd>
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-slate-400" />
            <dt className="sr-only">Deadline</dt>
            <dd className={cn('truncate', deadlineTone)}>
              {fmtDate(project.deadline)}
              {deadlineNote}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-slate-400" />
            <dt className="sr-only">Budget</dt>
            <dd>{fmtMoney(project.budget)}</dd>
          </div>
        </dl>
      </Link>

      <div className="flex items-center justify-between border-t border-slate-100 px-5 py-2.5">
        <span className="truncate text-xs text-slate-500">Manager: {project.manager?.name}</span>
        {project.canEdit && (
          <div className="flex gap-1">
            <button type="button" className="btn-icon" onClick={() => onEdit(project)} aria-label={`Edit ${project.name}`}>
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" className="btn-icon hover:!bg-red-50 hover:!text-red-600" onClick={() => onDelete(project)} aria-label={`Delete ${project.name}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
