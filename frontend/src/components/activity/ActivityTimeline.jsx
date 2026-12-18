import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import api, { getErrorMessage } from '../../lib/api';
import { fmtDateTime, timeAgo } from '../../lib/utils';
import Avatar from '../ui/Avatar';
import { RoleBadge } from '../ui/Badge';
import { EmptyState, ErrorState } from '../ui/States';
import { PageSpinner, Spinner } from '../ui/Spinner';

const dayLabel = (d) => {
  const date = new Date(d);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
};

/**
 * Audit timeline. Pass projectId for a per-project feed, omit it for the global (Admin) feed.
 * `refreshKey` lets a parent force a reload after it mutates data.
 */
export default function ActivityTimeline({ projectId, refreshKey = 0, showProject = false }) {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const endpoint = projectId ? `/projects/${projectId}/activity` : '/activity';

  const load = useCallback(
    async (after) => {
      try {
        const { data } = await api.get(endpoint, { params: { limit: 25, ...(after ? { cursor: after } : {}) } });
        setItems((prev) => (after ? [...prev, ...data.items] : data.items));
        setCursor(data.nextCursor);
        setError(null);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    },
    [endpoint]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    load().finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [load, refreshKey]);

  const loadMore = async () => {
    setLoadingMore(true);
    await load(cursor);
    setLoadingMore(false);
  };

  if (loading) return <PageSpinner label="Loading activity…" />;
  if (error && !items.length) return <ErrorState message={error} onRetry={() => load()} />;
  if (!items.length) {
    return <EmptyState icon={History} title="No activity yet" message="Actions on this project will appear here as they happen." />;
  }

  // Group by calendar day
  const groups = [];
  items.forEach((item) => {
    const label = dayLabel(item.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  });

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.label}>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.label}</h3>
          <ol className="relative space-y-4 border-l border-slate-200 pl-6">
            {group.items.map((item) => (
              <li key={item.id} className="relative">
                <span className="absolute -left-[37px] top-0.5 ring-4 ring-slate-50">
                  <Avatar name={item.user?.name || '?'} size="sm" />
                </span>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-medium text-slate-900">{item.user?.name || 'Deleted user'}</span>
                  {item.user && <RoleBadge role={item.user.role} />}
                  <time className="text-xs text-slate-400" dateTime={item.createdAt} title={fmtDateTime(item.createdAt)}>
                    {timeAgo(item.createdAt)}
                  </time>
                </div>
                <p className="mt-0.5 text-sm text-slate-600">{item.action}</p>
                {showProject && item.project && (
                  <Link to={`/projects/${item.project.id}`} className="mt-1 inline-block text-xs font-medium text-brand-600 hover:text-brand-700">
                    {item.project.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}

      {cursor && (
        <div className="text-center">
          <button type="button" className="btn-secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore && <Spinner />} Load older activity
          </button>
        </div>
      )}
    </div>
  );
}
