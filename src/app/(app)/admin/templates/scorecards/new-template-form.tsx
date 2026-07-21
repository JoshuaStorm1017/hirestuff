'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createScorecardTemplateAction, type AdminFormState } from '@/actions/admin';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Adding…' : 'Add template'}
    </button>
  );
}

export function NewScorecardTemplateForm({ jobs }: { jobs: { id: string; title: string }[] }) {
  const [state, formAction] = useFormState<AdminFormState, FormData>(createScorecardTemplateAction, {});

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</div>
      )}
      {state.success && (
        <div className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">
          {state.success}
        </div>
      )}
      <div>
        <label className="label">Name</label>
        <input className="input" name="name" placeholder="e.g. Engineering onsite" required />
        {state.fieldErrors?.name && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.name}</p>}
      </div>
      <div>
        <label className="label">Competencies (one per line, optionally "Name: description")</label>
        <textarea
          className="input"
          name="competencies"
          rows={5}
          placeholder={'Communication: Explains ideas clearly\nProblem solving\nCode quality'}
          required
        />
        {state.fieldErrors?.competencies && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.competencies}</p>}
      </div>
      <div>
        <label className="label">Scope to a specific job (optional)</label>
        <select className="input" name="jobId" defaultValue="">
          <option value="">All jobs (available workspace-wide)</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" name="isDefault" value="true" />
        Make this the default template for new scorecards
      </label>
      <SubmitButton />
    </form>
  );
}
