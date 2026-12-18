import ActivityTimeline from '../components/activity/ActivityTimeline';

export default function ActivityPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Activity log</h1>
        <p className="mt-1 text-sm text-slate-500">A complete audit trail of every key action across all projects.</p>
      </div>
      <div className="card p-5 sm:p-6">
        <ActivityTimeline showProject />
      </div>
    </div>
  );
}
