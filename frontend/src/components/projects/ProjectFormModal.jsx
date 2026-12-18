import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getErrorMessage, getFieldErrors } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { PROJECT_STATUSES } from '../../lib/constants';
import { toInputDate } from '../../lib/utils';
import Field from '../ui/Field';
import Modal from '../ui/Modal';
import { Spinner } from '../ui/Spinner';

const blank = { name: '', description: '', clientId: '', managerId: '', budget: '', deadline: '', status: 'PLANNING' };

function validate(f) {
  const e = {};
  if (f.name.trim().length < 3) e.name = 'Project name must be at least 3 characters';
  if (!f.clientId) e.clientId = 'Please select a client';
  if (f.budget !== '' && (Number.isNaN(Number(f.budget)) || Number(f.budget) < 0)) e.budget = 'Budget must be a positive number';
  if (!f.deadline) e.deadline = 'Deadline is required';
  return e;
}

export default function ProjectFormModal({ project, onClose, onSaved }) {
  const { user, isAdmin } = useAuth();
  const editing = Boolean(project);

  const [form, setForm] = useState(
    editing
      ? {
          name: project.name,
          description: project.description || '',
          clientId: project.clientId,
          managerId: project.managerId,
          budget: String(project.budget ?? ''),
          deadline: toInputDate(project.deadline),
          status: project.status,
        }
      : { ...blank, managerId: user.id }
  );
  const [errors, setErrors] = useState({});
  const [clients, setClients] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const requests = [api.get('/users', { params: { role: 'Client' } })];
        if (isAdmin) requests.push(api.get('/users', { params: { team: 'true' } }));
        const [c, m] = await Promise.all(requests);
        if (!active) return;
        setClients(c.data.users);
        if (m) setManagers(m.data.users);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        if (active) setLoadingOptions(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = validate(form);
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      clientId: form.clientId,
      budget: form.budget === '' ? 0 : Number(form.budget),
      deadline: form.deadline,
      status: form.status,
      ...(isAdmin && form.managerId ? { managerId: form.managerId } : {}),
    };

    setSaving(true);
    try {
      const { data } = editing ? await api.patch(`/projects/${project.id}`, payload) : await api.post('/projects', payload);
      toast.success(editing ? 'Project updated' : 'Project created');
      onSaved(data.project);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={editing ? 'Edit project' : 'New project'}
      description={editing ? 'Update project details and status.' : 'Set up a new client engagement.'}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn-primary" disabled={saving || loadingOptions}>
            {saving && <Spinner />} {editing ? 'Save changes' : 'Create project'}
          </button>
        </>
      }
    >
      <form id="project-form" onSubmit={submit} noValidate className="space-y-4">
        <Field label="Project name" htmlFor="p-name" error={errors.name} required>
          <input id="p-name" className={`input ${errors.name ? 'input-error' : ''}`} value={form.name} onChange={set('name')} maxLength={120} autoFocus />
        </Field>
        <Field label="Description" htmlFor="p-desc" error={errors.description}>
          <textarea id="p-desc" rows={3} className="input" value={form.description} onChange={set('description')} maxLength={2000} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client" htmlFor="p-client" error={errors.clientId} required>
            <select id="p-client" className={`input ${errors.clientId ? 'input-error' : ''}`} value={form.clientId} onChange={set('clientId')} disabled={loadingOptions}>
              <option value="">{loadingOptions ? 'Loading…' : 'Select a client'}</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </select>
          </Field>

          {isAdmin ? (
            <Field label="Project manager" htmlFor="p-manager" error={errors.managerId}>
              <select id="p-manager" className="input" value={form.managerId} onChange={set('managerId')} disabled={loadingOptions}>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label="Project manager">
              <input className="input" value={editing ? project.manager?.name : user.name} disabled readOnly />
            </Field>
          )}

          <Field label="Status" htmlFor="p-status">
            <select id="p-status" className="input" value={form.status} onChange={set('status')}>
              {PROJECT_STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Deadline" htmlFor="p-deadline" error={errors.deadline} required>
            <input id="p-deadline" type="date" className={`input ${errors.deadline ? 'input-error' : ''}`} value={form.deadline} onChange={set('deadline')} />
          </Field>
        </div>

        <Field label="Budget (USD)" htmlFor="p-budget" error={errors.budget}>
          <input id="p-budget" type="number" min="0" step="100" inputMode="decimal" className={`input ${errors.budget ? 'input-error' : ''}`} value={form.budget} onChange={set('budget')} placeholder="0" />
        </Field>
      </form>
    </Modal>
  );
}
