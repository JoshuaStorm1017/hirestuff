export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center justify-center py-14 px-6 text-center">
      <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-6 w-6">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 13.5h6m-6-3h6m-7.5 9h9a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0016.5 4.5h-9a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 007.5 19.5z" />
        </svg>
      </div>
      <p className="font-medium text-slate-700">{title}</p>
      {body && <p className="text-sm text-slate-500 mt-1 max-w-sm">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-14 text-slate-400 text-sm gap-2">
      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
      {label}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', body }: { title?: string; body?: string }) {
  return (
    <div className="card border-red-200 bg-red-50 flex flex-col items-center justify-center py-10 px-6 text-center">
      <p className="font-medium text-red-700">{title}</p>
      {body && <p className="text-sm text-red-600 mt-1 max-w-sm">{body}</p>}
    </div>
  );
}
