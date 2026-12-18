import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  DollarSign,
  Eye,
  FileSpreadsheet,
  FileText,
  Flag,
  History,
  KanbanSquare,
  ListTodo,
  Pencil,
  Percent,
  Plus,
  SearchX,
  Trash2,
  UserRound,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { downloadReport, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PRIORITIES } from '../lib/constants';
import { byPosition, cn, daysUntil, fmtDate, fmtMoney, isOverdue } from '../lib/utils';
import ActivityTimeline from '../components/activity/ActivityTimeline';
import KanbanBoard from '../components/kanban/KanbanBoard';
import TaskModal from '../components/kanban/TaskModal';
import MilestonesTab from '../components/projects/MilestonesTab';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import { ProjectStatusBadge } from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Skeleton, Spinner } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/States';

const TABS = [
  { key: 'board', label: 'Board', icon: KanbanSquare },
  { key: 'milestones', label: 'Milestones', icon: Flag },
  { key: 'activity', label: 'Activity', icon: History },
];

/** Optimistically move a task: re-number the destination column locally (mirrors the server logic). */
function applyMove(tasks, taskId, toStatus, index) {
  const moving = tasks.find((t) => t.id === taskId);
  if (!moving) return tasks;
  const dest = tasks.filter((t) => t.id !== taskId && t.status === toStatus).sort(byPosition);
  const at = Math.min(index ?? dest.length, dest.length);
  dest.splice(at, 0, { ...moving, status: toStatus });
  const positions = new Map(dest.map((t, i) => [t.id, i]));
  return tasks.map((t) => {
    if (t.id === taskId) return { ...t, status: toStatus, position: positions.get(taskId) };
    return positions.has(t.id) ? { ...t, position: positions.get(t.id) } : t;
  });
}

function Stat({ icon: Icon, label, value, tone = 'text-slate-900' }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className={cn('text-lg font-bold leading-6', tone)}>{value}</p>
      </div>
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isStaff } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === searchParams.get('tab')) ? searchParams.get('tab') : 'board';

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [taskModal, setTaskModal] = useState(null); // { task } | { status } | null
  const [editingProject, setEditingProject] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [exporting, setExporting] = useState(null);
  const [activityKey, setActivityKey] = useState(0);

  const bumpActivity = () => setActivityKey((k) => k + 1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const [p, t] = await Promise.all([api.get(`/projects/${id}`), api.get(`/projects/${id}/tasks`)]);
      setProject(p.data.project);
      setTasks(t.data.tasks);
      if (isStaff) {
        const { data } = await api.get('/users', { params: { team: 'true' } });
        setTeam(data.users);
      }
    } catch (err) {
      if (err.response?.status === 404) setNotFound(true);
      else setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, isStaff]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'DONE').length;
    return { total, done, overdue: tasks.filter(isOverdue).length, rate: total ? Math.round((done / total) * 100) : 0 };
  }, [tasks]);

  const canEdit = Boolean(project?.canEdit);

  /* ---------------- Task mutations ---------------- */
  const moveTask = async (taskId, toStatus, index) => {
    const previous = tasks;
    setTasks((list) => applyMove(list, taskId, toStatus, index));
    try {
      const { data } = await api.patch(`/tasks/${taskId}/move`, { status: toStatus, index });
      setTasks((list) => list.map((t) => (t.id === taskId ? { ...t, ...data.task } : t)));
      bumpActivity();
    } catch (err) {
      setTasks(previous); // roll back the optimistic move
      toast.error(getErrorMessage(err));
    }
  };

  const saveTask = async (values) => {
    const existing = taskModal?.task;
    try {
      if (existing) {
        const { status, ...fields } = values;
        const { data } = await api.patch(`/tasks/${existing.id}`, fields);
        setTasks((list) => list.map((t) => (t.id === existing.id ? { ...t, ...data.task } : t)));
        if (status !== existing.status) await moveTask(existing.id, status);
        toast.success('Task updated');
      } else {
        const { data } = await api.post(`/projects/${id}/tasks`, values);
        setTasks((list) => [...list, data.task]);
        toast.success('Task created');
      }
      bumpActivity();
      setTaskModal(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
      throw err; // lets the modal show field errors and stay open
    }
  };

  const deleteTask = async (task) => {
    try {
      await api.delete(`/tasks/${task.id}`);
      setTasks((list) => list.filter((t) => t.id !== task.id));
      bumpActivity();
      setTaskModal(null);
      toast.success('Task deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
      throw err;
    }
  };

  /* ---------------- Project actions ---------------- */
  const exportReport = async (format) => {
    setExporting(format);
    try {
      await downloadReport(id, format);
      toast.success(`${format.toUpperCase()} report downloaded`);
      bumpActivity();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(null);
    }
  };

  const confirmDeleteProject = async () => {
    setDeleteBusy(true);
    try {
      await api.delete(`/projects/${id}`);
      toast.success('Project deleted');
      navigate('/projects', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleteBusy(false);
    }
  };

  const setTab = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'board') next.delete('tab');
    else next.set('tab', key);
    setSearchParams(next, { replace: true });
  };

  /* ---------------- Render ---------------- */
  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        icon={SearchX}
        title="Project not found"
        message="It may have been deleted, or it isn't assigned to you."
        action={
          <Link to="/projects" className="btn-primary">
            Back to projects
          </Link>
        }
      />
    );
  }
  if (error) return <ErrorState message={error} onRetry={load} />;

  const days = daysUntil(project.deadline);
  const deadlineTone = project.status === 'COMPLETED' ? '' : days < 0 ? 'text-red-600' : days <= 14 ? 'text-amber-600' : '';

  return (
    <div className="space-y-6">
      <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> All projects
      </Link>

      {/* Header */}
      <header className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{project.name}</h1>
              <ProjectStatusBadge status={project.status} />
            </div>
            {project.description && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{project.description}</p>}
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              <div className="flex items-center gap-1.5">
                <UserRound className="h-4 w-4 text-slate-400" />
                <dt className="text-slate-400">Client</dt>
                <dd className="font-medium text-slate-800">{project.client?.name}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <UserRound className="h-4 w-4 text-slate-400" />
                <dt className="text-slate-400">Manager</dt>
                <dd className="font-medium text-slate-800">{project.manager?.name}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-slate-400" />
                <dt className="text-slate-400">Deadline</dt>
                <dd className={cn('font-medium text-slate-800', deadlineTone)}>{fmtDate(project.deadline)}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <DollarSign className="h-4 w-4 text-slate-400" />
                <dt className="text-slate-400">Budget</dt>
                <dd className="font-medium text-slate-800">{fmtMoney(project.budget)}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => exportReport('csv')} disabled={Boolean(exporting)}>
              {exporting === 'csv' ? <Spinner /> : <FileSpreadsheet className="h-4 w-4" />} Export CSV
            </button>
            <button type="button" className="btn-secondary" onClick={() => exportReport('pdf')} disabled={Boolean(exporting)}>
              {exporting === 'pdf' ? <Spinner /> : <FileText className="h-4 w-4" />} Export PDF
            </button>
            {canEdit && (
              <>
                <button type="button" className="btn-secondary" onClick={() => setEditingProject(true)}>
                  <Pencil className="h-4 w-4" /> Edit
                </button>
                <button type="button" className="btn-secondary !text-red-600 hover:!bg-red-50" onClick={() => setDeletingProject(true)}>
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={ListTodo} label="Total tasks" value={stats.total} />
        <Stat icon={CheckCircle2} label="Completed" value={stats.done} tone="text-emerald-600" />
        <Stat icon={AlertTriangle} label="Overdue" value={stats.overdue} tone={stats.overdue ? 'text-red-600' : 'text-slate-900'} />
        <Stat icon={Percent} label="Completion" value={`${stats.rate}%`} tone="text-brand-600" />
      </div>

      {/* Tabs */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
          <div className="-mb-px flex gap-1" role="tablist">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={cn(
                  'inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition',
                  tab === key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                )}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>

          {tab === 'board' && (
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <div className="flex gap-1" role="group" aria-label="Filter tasks by priority">
                {[{ key: 'ALL', label: 'All' }, ...PRIORITIES.slice().reverse()].map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    aria-pressed={priorityFilter === p.key}
                    onClick={() => setPriorityFilter(p.key)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-medium transition',
                      priorityFilter === p.key ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {canEdit && (
                <button type="button" className="btn-primary !py-1.5" onClick={() => setTaskModal({ status: 'TODO' })}>
                  <Plus className="h-4 w-4" /> Add task
                </button>
              )}
            </div>
          )}
        </div>

        {tab === 'board' && (
          <>
            {!canEdit && (
              <div className="mb-4 flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
                <Eye className="h-4 w-4 shrink-0" /> You have read-only access to this board. Click a task to see its details.
              </div>
            )}
            <KanbanBoard
              tasks={tasks}
              canEdit={canEdit}
              priorityFilter={priorityFilter}
              onMove={moveTask}
              onOpen={(task) => setTaskModal({ task })}
              onAdd={(status) => setTaskModal({ status })}
            />
          </>
        )}
        {tab === 'milestones' && <MilestonesTab tasks={tasks} project={project} />}
        {tab === 'activity' && (
          <div className="card p-5 sm:p-6">
            <ActivityTimeline projectId={id} refreshKey={activityKey} />
          </div>
        )}
      </div>

      {/* Modals */}
      {taskModal && (
        <TaskModal
          key={taskModal.task?.id || `new-${taskModal.status}`}
          task={taskModal.task || null}
          defaultStatus={taskModal.status}
          team={team}
          readOnly={!canEdit}
          onSave={saveTask}
          onDelete={deleteTask}
          onClose={() => setTaskModal(null)}
        />
      )}

      {editingProject && (
        <ProjectFormModal
          project={project}
          onClose={() => setEditingProject(false)}
          onSaved={(updated) => {
            setProject((p) => ({ ...p, ...updated }));
            setEditingProject(false);
            bumpActivity();
          }}
        />
      )}

      {deletingProject && (
        <ConfirmDialog
          title="Delete project?"
          message={`“${project.name}” and all of its tasks will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete project"
          busy={deleteBusy}
          onConfirm={confirmDeleteProject}
          onCancel={() => setDeletingProject(false)}
        />
      )}
    </div>
  );
}
