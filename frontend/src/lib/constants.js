export const TASK_STATUSES = [
  { key: 'TODO', label: 'To Do', dot: 'bg-slate-400', color: '#94a3b8' },
  { key: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-blue-500', color: '#3b82f6' },
  { key: 'REVIEW', label: 'Review', dot: 'bg-amber-500', color: '#f59e0b' },
  { key: 'DONE', label: 'Done', dot: 'bg-emerald-500', color: '#10b981' },
];

export const PRIORITIES = [
  { key: 'LOW', label: 'Low', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', color: '#10b981' },
  { key: 'MEDIUM', label: 'Medium', cls: 'bg-amber-50 text-amber-700 ring-amber-600/20', color: '#f59e0b' },
  { key: 'HIGH', label: 'High', cls: 'bg-red-50 text-red-700 ring-red-600/20', color: '#ef4444' },
];

export const PROJECT_STATUSES = [
  { key: 'PLANNING', label: 'Planning', cls: 'bg-slate-100 text-slate-700 ring-slate-500/20' },
  { key: 'ACTIVE', label: 'Active', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  { key: 'ON_HOLD', label: 'On Hold', cls: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  { key: 'COMPLETED', label: 'Completed', cls: 'bg-blue-50 text-blue-700 ring-blue-600/20' },
];

export const ROLE_STYLES = {
  Admin: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  Manager: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Client: 'bg-teal-50 text-teal-700 ring-teal-600/20',
};

// Must match backend/prisma/seed.js
export const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@projectpulse.io', password: 'Admin@123', blurb: 'Full access, team + global audit feed' },
  { role: 'Manager', email: 'manager@projectpulse.io', password: 'Manager@123', blurb: 'Manage projects, Kanban boards, reports' },
  { role: 'Client', email: 'client@projectpulse.io', password: 'Client@123', blurb: 'Read-only view, milestones, report downloads' },
];

export const DEMO_LOGIN_ENABLED = import.meta.env.VITE_ENABLE_DEMO_LOGIN !== 'false';

export const findStatus = (key) => TASK_STATUSES.find((s) => s.key === key);
export const findPriority = (key) => PRIORITIES.find((p) => p.key === key);
export const findProjectStatus = (key) => PROJECT_STATUSES.find((s) => s.key === key);
