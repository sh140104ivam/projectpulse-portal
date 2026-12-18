import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { getFieldErrors } from '../../lib/api';
import { PRIORITIES, TASK_STATUSES } from '../../lib/constants';
import { fmtDate, toInputDate } from '../../lib/utils';
import { PriorityBadge, TaskStatusBadge } from '../ui/Badge';
import Avatar from '../ui/Avatar';
import Field from '../ui/Field';
import Modal from '../ui/Modal';
import { Spinner } from '../ui/Spinner';

function validate(f) {
  const e = {};
  if (f.title.trim().length < 2) e.title = 'Title must be at least 2 characters';
  if (f.dueDate && Number.isNaN(new Date(f.dueDate).getTime())) e.dueDate = 'Enter a valid date';
  return e;
}

/**
 * Create / edit / read-only view of a task.
 *  task          existing task (edit/view) or null (create)
 *  defaultStatus column to create in
 *  team          assignable users (Admins + Managers)
 *  readOnly      Client view - shows details with no inputs
 *  onSave(data)  async; should throw on failure
 *  onDelete(task) async
 */
export default function TaskModal({ task, defaultStatus = 'TODO', team, readOnly, onSave, onDelete, onClose }) {
  const editing = Boolean(task);
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || defaultStatus,
    priority: task?.priority || 'MEDIUM',
    assigneeId: task?.assigneeId || '',
    dueDate: toInputDate(task?.dueDate),
    isMilestone: task?.isMilestone || false,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  /* ---------- Read-only (Client) ---------- */
  if (readOnly) {
    return (
      <Modal title={task.title} onClose={onClose} footer={<button type="button" className="btn-secondary" onClick={onClose}>Close</button>}>
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <TaskStatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
            {task.isMilestone && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-600/20">Milestone</span>}
          </div>
          <p className="whitespace-pre-wrap text-slate-600">{task.description || 'No description provided.'}</p>
          <dl className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-3">
            <div>
              <dt className="text-xs text-slate-500">Assignee</dt>
              <dd className="mt-1 flex items-center gap-2 font-medium text-slate-800">
                {task.assignee ? (
                  <>
                    <Avatar name={task.assignee.name} size="sm" /> {task.assignee.name}
                  </>
                ) : (
                  'Unassigned'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Due date</dt>
              <dd className={`mt-1 font-medium ${task.overdue ? 'text-red-600' : 'text-slate-800'}`}>{fmtDate(task.dueDate)}</dd>
            </div>
          </dl>
        </div>
      </Modal>
    );
  }

  /* ---------- Create / edit ---------- */
  const submit = async (e) => {
    e.preventDefault();
    const next = validate(form);
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await onSave({
        title: form.title.trim(),
        description: form.description.trim(),
        status: form.status,
        priority: form.priority,
        assigneeId: form.assigneeId || null,
        dueDate: form.dueDate || null,
        isMilestone: form.isMilestone,
      });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await onDelete(task);
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const busy = saving || deleting;

  return (
    <Modal
      title={editing ? 'Edit task' : 'New task'}
      onClose={busy ? undefined : onClose}
      footer={
        <>
          {editing && (
            <div className="mr-auto">
              {confirmDelete ? (
                <span className="flex items-center gap-2 text-sm">
                  <span className="text-slate-600">Delete this task?</span>
                  <button type="button" className="btn-danger !px-2.5 !py-1.5" onClick={remove} disabled={busy}>
                    {deleting && <Spinner />} Yes, delete
                  </button>
                  <button type="button" className="btn-ghost !px-2.5 !py-1.5" onClick={() => setConfirmDelete(false)} disabled={busy}>
                    No
                  </button>
                </span>
              ) : (
                <button type="button" className="btn-ghost !text-red-600 hover:!bg-red-50" onClick={() => setConfirmDelete(true)} disabled={busy}>
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              )}
            </div>
          )}
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="task-form" className="btn-primary" disabled={busy}>
            {saving && <Spinner />} {editing ? 'Save changes' : 'Create task'}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} noValidate className="space-y-4">
        <Field label="Title" htmlFor="t-title" error={errors.title} required>
          <input id="t-title" className={`input ${errors.title ? 'input-error' : ''}`} value={form.title} onChange={set('title')} maxLength={120} autoFocus />
        </Field>
        <Field label="Description" htmlFor="t-desc" error={errors.description}>
          <textarea id="t-desc" rows={3} className="input" value={form.description} onChange={set('description')} maxLength={2000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" htmlFor="t-status">
            <select id="t-status" className="input" value={form.status} onChange={set('status')}>
              {TASK_STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority" htmlFor="t-priority">
            <select id="t-priority" className="input" value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Assignee" htmlFor="t-assignee" error={errors.assigneeId}>
            <select id="t-assignee" className="input" value={form.assigneeId} onChange={set('assigneeId')}>
              <option value="">Unassigned</option>
              {team.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Due date" htmlFor="t-due" error={errors.dueDate}>
            <input id="t-due" type="date" className={`input ${errors.dueDate ? 'input-error' : ''}`} value={form.dueDate} onChange={set('dueDate')} />
          </Field>
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-slate-50 p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" checked={form.isMilestone} onChange={set('isMilestone')} />
          <span>
            <span className="block text-sm font-medium text-slate-800">Mark as milestone</span>
            <span className="block text-xs text-slate-500">Milestones are highlighted on the client-facing Milestones tab.</span>
          </span>
        </label>
      </form>
    </Modal>
  );
}
