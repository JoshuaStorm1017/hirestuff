'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createRejectionTemplateAction, type AdminFormState } from '@/actions/admin';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Adding…' : 'Add template'}
    </button>
  );
}

const DEFAULT_BODY = `Dear {{candidate_name}},

Thank you for taking the time to apply for the {{job_title}} role at {{workspace_name}}. After careful consideration, we've decided to move forward with other candidates at this time.

We appreciate your interest and wish you the best in your search.

The {{workspace_name}} Team`;

export function NewRejectionTemplateForm() {
  const [state, formAction] = useFormState<AdminFormState, FormData>(createRejectionTemplateAction, {});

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
        <input className="input" name="name" placeholder="e.g. Standard rejection" required />
        {state.fieldErrors?.name && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.name}</p>}
      </div>
      <div>
        <label className="label">Body template</label>
        <textarea className="input font-mono text-xs" name="bodyTemplate" rows={10} defaultValue={DEFAULT_BODY} required />
        {state.fieldErrors?.bodyTemplate && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.bodyTemplate}</p>}
      </div>
      <SubmitButton />
    </form>
  );
}
