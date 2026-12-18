export const cn = (...classes) => classes.filter(Boolean).join(' ');

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

// Dates from the API are date-only values stored at UTC midnight; format in UTC to avoid off-by-one shifts.
export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—';

export const fmtShortDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '—';

export const fmtDateTime = (d) =>
  new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const fmtMoney = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(n) || 0);

export const startOfTodayUTC = () => {
  const n = new Date();
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
};

export const isOverdue = (task) =>
  Boolean(task.dueDate) && task.status !== 'DONE' && new Date(task.dueDate) < startOfTodayUTC();

/** Whole days from today (UTC) until the date; negative if past. */
export const daysUntil = (d) => Math.round((new Date(d) - startOfTodayUTC()) / 86400000);

export function timeAgo(date) {
  const seconds = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, secs] of units) {
    if (seconds >= secs) return rtf.format(-Math.floor(seconds / secs), unit);
  }
  return 'just now';
}

export const byPosition = (a, b) => a.position - b.position || new Date(a.createdAt) - new Date(b.createdAt);
