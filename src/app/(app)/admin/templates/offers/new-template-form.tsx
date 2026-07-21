'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createOfferTemplateAction, type AdminFormState } from '@/actions/admin';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Adding…' : 'Add template'}
    </button>
  );
}

const DEFAULT_BODY = `Dear {{candidate_name}},

We're excited to offer you the {{job_title}} position at {{workspace_name}}.

Base salary: {{base_salary}}
Bonus: {{bonus}}
Equity: {{equity}}
Start date: {{start_date}}

Welcome to the team!

{{hiring_manager_name}}`;

export function NewOfferTemplateForm() {
  const [state, formAction] = useFormState<AdminFormState, FormData>(createOfferTemplateAction, {});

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
        <input className="input" name="name" placeholder="e.g. Standard full-time offer" required />
        {state.fieldErrors?.name && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.name}</p>}
      </div>
      <div>
        <label className="label">Body template</label>
        <textarea className="input font-mono text-xs" name="bodyTemplate" rows={12} defaultValue={DEFAULT_BODY} required />
        {state.fieldErrors?.bodyTemplate && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.bodyTemplate}</p>}
      </div>
      <SubmitButton />
    </form>
  );
}
