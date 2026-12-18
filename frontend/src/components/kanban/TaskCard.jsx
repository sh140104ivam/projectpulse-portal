import { CalendarDays, Flag } from 'lucide-react';
import { cn, fmtShortDate, isOverdue } from '../../lib/utils';
import Avatar from '../ui/Avatar';
import { PriorityBadge } from '../ui/Badge';

export default function TaskCard({ task, dragging, onOpen, dragHandleProps, draggableProps, innerRef }) {
  const overdue = isOverdue(task);

  return (
    <div
      ref={innerRef}
      {...draggableProps}
      {...dragHandleProps}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => {
        // Space is used by the drag library to lift the card; Enter opens the task.
        if (e.key === 'Enter') onOpen(task);
      }}
      role="button"
      aria-label={`Task: ${task.title}`}
      className={cn(
        'cursor-pointer rounded-lg border bg-white p-3 text-left shadow-card transition',
        dragging ? 'border-brand-400 shadow-lg ring-2 ring-brand-500/20' : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-5 text-slate-900">{task.title}</p>
        {task.isMilestone && <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" aria-label="Milestone" />}
      </div>
      {task.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{task.description}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <PriorityBadge priority={task.priority} />
          {task.dueDate && (
            <span className={cn('inline-flex items-center gap-1 whitespace-nowrap text-xs', overdue ? 'font-medium text-red-600' : 'text-slate-500')}>
              <CalendarDays className="h-3.5 w-3.5" />
              {fmtShortDate(task.dueDate)}
            </span>
          )}
        </div>
        {task.assignee ? <Avatar name={task.assignee.name} size="sm" /> : <span className="h-6 w-6 rounded-full border border-dashed border-slate-300" title="Unassigned" />}
      </div>
    </div>
  );
}
