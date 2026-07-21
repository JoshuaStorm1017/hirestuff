'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createUserAction, type AdminFormState } from '@/actions/admin';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Creating…' : 'Create user'}
    </button>
  );
}

export function NewUserForm() {
  const [state, formAction] = useFormState<AdminFormState, FormData>(createUserAction, {});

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
        <input className="input" name="name" required />
        {state.fieldErrors?.name && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.name}</p>}
      </div>
      <div>
        <label className="label">Email</label>
        <input className="input" type="email" name="email" required />
        {state.fieldErrors?.email && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.email}</p>}
      </div>
      <div>
        <label className="label">Role</label>
        <select className="input" name="role" defaultValue="interviewer">
          <option value="admin">Admin</option>
          <option value="recruiter">Recruiter</option>
          <option value="hiring_manager">Hiring Manager</option>
          <option value="interviewer">Interviewer</option>
        </select>
      </div>
      <div>
        <label className="label">Temporary password</label>
        <input className="input" type="password" name="password" minLength={8} required />
        {state.fieldErrors?.password && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.password}</p>}
      </div>
      <SubmitButton />
    </form>
  );
}
