'use client';

import { useState, useTransition } from 'react';
import { addStageAction, deleteStageAction } from '@/actions/jobs';

export interface StageRow {
  id: string;
  name: string;
  isTerminalHired: boolean;
  isTerminalRejected: boolean;
}

export function StageEditor({ jobId, stages }: { jobId: string; stages: StageRow[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleAdd(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await addStageAction(jobId, formData);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not add stage.');
      }
    });
  }

  function handleDelete(stageId: string) {
    setError(null);
    startTransition(async () => {
      try {
        await deleteStageAction(jobId, stageId);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not delete stage.');
      }
    });
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-1.5">
        {stages.map((s) => (
          <li key={s.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm">
            <span>
              {s.name}
              {s.isTerminalHired && <span className="badge bg-brand-100 text-brand-700 ml-2">Hired stage</span>}
              {s.isTerminalRejected && <span className="badge bg-red-100 text-red-700 ml-2">Rejected stage</span>}
            </span>
            <button
              type="button"
              disabled={pending}
              onClick={() => handleDelete(s.id)}
              className="text-xs text-red-600 hover:underline"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form action={handleAdd} className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-100">
        <div>
          <label className="label">New stage name</label>
          <input className="input w-44" name="name" required />
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-600 pb-2">
          <input type="checkbox" name="isTerminalHired" value="true" /> Marks as hired
        </label>
        <label className="flex items-center gap-1.5 text-xs text-slate-600 pb-2">
          <input type="checkbox" name="isTerminalRejected" value="true" /> Marks as rejected
        </label>
        <button type="submit" className="btn-secondary" disabled={pending}>
          Add stage
        </button>
      </form>
    </div>
  );
}
