import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, FolderKanban, ListTodo, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PRIORITIES, TASK_STATUSES } from '../lib/constants';
import { cn, daysUntil, fmtDate, timeAgo } from '../lib/utils';
import Avatar from '../components/ui/Avatar';
import { ProjectStatusBadge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/States';

const POLL_MS = 30000; // dashboard refreshes itself every 30s

function KpiCard({ label, value, hint, icon: Icon, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', tones[tone])}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {hint && <p className="mt-3 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function ChartCard({ title, subtitle, children, className }) {
  return (
    <section className={cn('card p-5', className)}>
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const truncate = (s, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [, tick] = useState(0);
  const loadedOnce = useRef(false);

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
      setUpdatedAt(new Date());
      setError(null);
    } catch (err) {
      // Keep showing stale data on background-refresh failures.
      if (!loadedOnce.current) setError(getErrorMessage(err));
    } finally {
      loadedOnce.current = true;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const poll = setInterval(() => load(), POLL_MS);
    const label = setInterval(() => tick((n) => n + 1), 15000); // keep "updated Xs ago" fresh
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(poll);
      clearInterval(label);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  if (error && !data) return <ErrorState message={error} onRetry={() => load(true)} />;

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  const { kpis, statusBreakdown, priorityBreakdown, projectProgress, upcomingDeadlines, recentActivity } = data;
  const pieData = statusBreakdown.map((s) => ({ ...s, color: TASK_STATUSES.find((x) => x.key === s.key)?.color }));
  const maxPriority = Math.max(1, ...priorityBreakdown.map((p) => p.value));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user.role === 'Client' ? 'Here is where your projects stand today.' : 'Here is what is happening across your projects today.'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {updatedAt && <span>Updated {timeAgo(updatedAt)}</span>}
          <button type="button" className="btn-secondary !px-2.5 !py-1.5" onClick={() => load(true)} disabled={refreshing} aria-label="Refresh dashboard">
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total projects" value={kpis.totalProjects} icon={FolderKanban} tone="brand" hint={`${kpis.activeProjects} active`} />
        <KpiCard label="Active tasks" value={kpis.activeTasks} icon={ListTodo} tone="blue" hint={`${kpis.totalTasks} tasks in total`} />
        <KpiCard
          label="Completion rate"
          value={`${kpis.completionRate}%`}
          icon={CheckCircle2}
          tone="green"
          hint={`${kpis.completedTasks} of ${kpis.totalTasks} tasks done`}
        />
        <KpiCard
          label="Overdue tasks"
          value={kpis.overdueTasks}
          icon={AlertTriangle}
          tone={kpis.overdueTasks ? 'red' : 'green'}
          hint={kpis.overdueTasks ? 'Past their due date and not done' : 'Nothing is overdue'}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-5">
        <ChartCard title="Task status breakdown" subtitle="All tasks across your projects" className="lg:col-span-2">
          {kpis.totalTasks === 0 ? (
            <EmptyState title="No tasks yet" message="Create tasks on a project board to see the breakdown." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="label" innerRadius={58} outerRadius={88} paddingAngle={2} stroke="none">
                    {pieData.map((s) => (
                      <Cell key={s.key} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, name) => [`${v} task${v === 1 ? '' : 's'}`, name]} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Project progress" subtitle="Share of tasks completed per project" className="lg:col-span-3">
          {projectProgress.length === 0 ? (
            <EmptyState title="No projects yet" message="Projects you manage or are assigned to will show up here." />
          ) : (
            <div style={{ height: Math.max(256, projectProgress.length * 52) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectProgress} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={150}
                    tickFormatter={(v) => truncate(v, 24)}
                    tick={{ fontSize: 12, fill: '#334155' }}
                  />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    formatter={(v, _n, item) => [`${v}% (${item.payload.done}/${item.payload.total} tasks)`, 'Complete']}
                  />
                  <Bar dataKey="progress" fill="#4f46e5" radius={[0, 6, 6, 0]} barSize={20} background={{ fill: '#f1f5f9', radius: 6 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Priority */}
        <ChartCard title="Open tasks by priority" subtitle="Excludes completed work">
          <ul className="space-y-4">
            {priorityBreakdown.map((p) => {
              const meta = PRIORITIES.find((x) => x.key === p.key);
              return (
                <li key={p.key}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{p.label}</span>
                    <span className="text-slate-500">{p.value}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full transition-all" style={{ width: `${(p.value / maxPriority) * 100}%`, background: meta?.color }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </ChartCard>

        {/* Deadlines */}
        <ChartCard title="Upcoming deadlines" subtitle="Nearest project due dates">
          {upcomingDeadlines.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No upcoming deadlines.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingDeadlines.map((p) => {
                const days = daysUntil(p.deadline);
                return (
                  <li key={p.id}>
                    <Link to={`/projects/${p.id}`} className="flex items-center gap-3 py-2.5 hover:text-brand-700">
                      <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-800">{p.name}</span>
                        <span className="block text-xs text-slate-500">{fmtDate(p.deadline)}</span>
                      </span>
                      <span className={cn('whitespace-nowrap text-xs font-medium', days < 0 ? 'text-red-600' : days <= 14 ? 'text-amber-600' : 'text-slate-500')}>
                        {days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'Today' : `${days}d left`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </ChartCard>

        {/* Recent activity */}
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
            {user.role === 'Admin' && (
              <Link to="/activity" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
          {recentActivity.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No activity yet.</p>
          ) : (
            <ul className="mt-3 space-y-3.5">
              {recentActivity.map((a) => (
                <li key={a.id} className="flex gap-3">
                  <Avatar name={a.user?.name || '?'} size="sm" className="mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm leading-5 text-slate-700">
                      <span className="font-medium text-slate-900">{a.user?.name || 'Someone'}</span> {a.action.charAt(0).toLowerCase() + a.action.slice(1)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">{timeAgo(a.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Project list quick links */}
      {projectProgress.length > 0 && (
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Projects</h2>
            <Link to="/projects" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700">
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {projectProgress.map((p) => (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="flex items-center gap-4 py-3 hover:bg-slate-50/60">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{p.name}</span>
                  <span className="hidden sm:block">
                    <ProjectStatusBadge status={p.status} />
                  </span>
                  <span className="hidden w-32 sm:block">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <span className="block h-full rounded-full bg-brand-600" style={{ width: `${p.progress}%` }} />
                    </span>
                  </span>
                  <span className="w-10 text-right text-xs font-medium text-slate-600">{p.progress}%</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
