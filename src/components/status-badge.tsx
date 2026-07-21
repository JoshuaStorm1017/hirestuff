const COLORS: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  open: 'bg-green-100 text-green-700',
  on_hold: 'bg-amber-100 text-amber-700',
  closed: 'bg-slate-200 text-slate-600',
  filled: 'bg-brand-100 text-brand-700',
  active: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  withdrawn: 'bg-slate-200 text-slate-600',
  hired: 'bg-brand-100 text-brand-700',
  scheduled: 'bg-brand-100 text-brand-700',
  completed: 'bg-green-100 text-green-700',
  canceled: 'bg-slate-200 text-slate-600',
  sent: 'bg-brand-100 text-brand-700',
  accepted: 'bg-green-100 text-green-700',
  declined: 'bg-red-100 text-red-700',
  rescinded: 'bg-slate-200 text-slate-600',
};

const LABELS: Record<string, string> = {
  draft: 'Draft',
  open: 'Open',
  on_hold: 'On hold',
  closed: 'Closed',
  filled: 'Filled',
  active: 'Active',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
  hired: 'Hired',
  scheduled: 'Scheduled',
  completed: 'Completed',
  canceled: 'Canceled',
  sent: 'Sent',
  accepted: 'Accepted',
  declined: 'Declined',
  rescinded: 'Rescinded',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge ${COLORS[status] ?? 'bg-slate-100 text-slate-600'}`}>
      {LABELS[status] ?? status}
    </span>
  );
}
