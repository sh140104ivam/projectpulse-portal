import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, FolderKanban, LineChart, ShieldCheck, Sparkles, UserCog, UserRound, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api';
import { DEMO_ACCOUNTS, DEMO_LOGIN_ENABLED } from '../lib/constants';
import Field from '../components/ui/Field';
import Logo from '../components/ui/Logo';
import { Spinner } from '../components/ui/Spinner';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEMO_ICONS = { Admin: ShieldCheck, Manager: Wrench, Client: UserRound };

export function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-violet-700 p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight">Keep every client engagement on track.</h2>
          <p className="mt-3 text-brand-100">
            One portal for consulting teams and their clients: projects, Kanban boards, live KPIs and an audit trail of everything that happens.
          </p>
          <ul className="mt-8 space-y-4 text-sm">
            {[
              [FolderKanban, 'Drag-and-drop Kanban boards per project'],
              [LineChart, 'Real-time KPI dashboard and progress charts'],
              [ShieldCheck, 'Role-based access for admins, managers and clients'],
              [Sparkles, 'One-click CSV and PDF status reports'],
            ].map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-brand-200">© {new Date().getFullYear()} ProjectPulse</p>
      </div>

      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(null); // 'form' | demo role | null

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const signIn = async (email, password, key) => {
    setBusy(key);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(null);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const next = {};
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (!form.password) next.password = 'Password is required';
    setErrors(next);
    if (Object.keys(next).length) return;
    signIn(form.email.trim(), form.password, 'form');
  };

  return (
    <AuthShell title="Sign in to ProjectPulse" subtitle="Welcome back. Enter your details to continue.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className={`input ${errors.email ? 'input-error' : ''}`}
            placeholder="you@company.com"
            value={form.email}
            onChange={set('email')}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <div className="relative">
            <input
              id="password"
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              className={`input pr-10 ${errors.password ? 'input-error' : ''}`}
              placeholder="••••••••"
              value={form.password}
              onChange={set('password')}
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <button type="submit" className="btn-primary w-full" disabled={Boolean(busy)}>
          {busy === 'form' && <Spinner />} Sign in
        </button>
      </form>

      {DEMO_LOGIN_ENABLED && (
        <div className="mt-8">
          <div className="relative">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200" />
            </div>
            <p className="relative mx-auto w-fit bg-slate-50 px-3 text-xs font-medium uppercase tracking-wide text-slate-500">
              Try the live demo
            </p>
          </div>
          <div className="mt-4 grid gap-2.5">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = DEMO_ICONS[acc.role] || UserCog;
              return (
                <button
                  key={acc.role}
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => signIn(acc.email, acc.password, acc.role)}
                  className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-brand-300 hover:shadow disabled:opacity-60"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 group-hover:bg-brand-100">
                    {busy === acc.role ? <Spinner /> : <Icon className="h-[18px] w-[18px]" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">Login as {acc.role}</span>
                    <span className="block truncate text-xs text-slate-500">{acc.blurb}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-slate-500">
        New client?{' '}
        <Link to="/signup" className="font-medium text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
