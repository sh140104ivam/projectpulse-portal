import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FolderKanban, Plus, SearchX } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PROJECT_STATUSES } from '../lib/constants';
import ProjectCard from '../components/projects/ProjectCard';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Skeleton } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/States';

export default function Projects() {
  const { isStaff, user } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const status = params.get('status') || '';

  const [projects, setProjects] = useState(null);
  const [error, setError] = useState(null);
  const [formProject, setFormProject] = useState(undefined); // undefined = closed, null = new, object = edit
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/projects', { params: { ...(q ? { q } : {}), ...(status ? { status } : {}) } });
      setProjects(data.projects);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [q, status]);

  useEffect(() => {
    setProjects(null);
    load();
  }, [load]);

  const setStatus = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set('status', value);
    else next.delete('status');
    setParams(next, { replace: true });
  };

  const clearFilters = () => setParams({}, { replace: true });

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/projects/${toDelete.id}`);
      toast.success(`Deleted "${toDelete.name}"`);
      setProjects((list) => list.filter((p) => p.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = Boolean(q || status);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user.role === 'Client' ? 'Projects shared with you by your consulting team.' : 'Manage client engagements, budgets and deadlines.'}
          </p>
        </div>
        {isStaff && (
          <button type="button" className="btn-primary" onClick={() => setFormProject(null)}>
            <Plus className="h-4 w-4" /> New project
          </button>
        )}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {[{ key: '', label: 'All' }, ...PROJECT_STATUSES].map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStatus(s.key)}
              aria-pressed={status === s.key}
              className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                status === s.key ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        {q && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700">
            Search: “{q}”
            <button
              type="button"
              className="font-semibold hover:text-brand-900"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete('q');
                setParams(next, { replace: true });
              }}
              aria-label="Clear search"
            >
              ×
            </button>
          </span>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !projects ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={SearchX}
            title="No matching projects"
            message="Try a different search term or status filter."
            action={
              <button type="button" className="btn-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            message={isStaff ? 'Create your first project to start tracking work.' : 'Your project manager has not shared any projects with you yet.'}
            action={
              isStaff && (
                <button type="button" className="btn-primary" onClick={() => setFormProject(null)}>
                  <Plus className="h-4 w-4" /> New project
                </button>
              )
            }
          />
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} onEdit={setFormProject} onDelete={setToDelete} />
          ))}
        </div>
      )}

      {formProject !== undefined && (
        <ProjectFormModal
          project={formProject}
          onClose={() => setFormProject(undefined)}
          onSaved={() => {
            setFormProject(undefined);
            load();
          }}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete project?"
          message={`“${toDelete.name}” and all of its tasks will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete project"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
