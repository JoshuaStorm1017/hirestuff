'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createDepartmentAction, type AdminFormState } from '@/actions/admin';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Adding…' : 'Add department'}
    </button>
  );
}

export function NewDepartmentForm() {
  const [state, formAction] = useFormState<AdminFormState, FormData>(createDepartmentAction, {});

  return (
    <form action={formAction} className="flex items-end gap-3">
      <div className="flex-1">
        <label className="label">Name</label>
        <input className="input" name="name" required />
        {state.fieldErrors?.name && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.name}</p>}
      </div>
      <SubmitButton />
      {state.success && <p className="text-xs text-emerald-600 ml-2">{state.success}</p>}
    </form>
  );
}
