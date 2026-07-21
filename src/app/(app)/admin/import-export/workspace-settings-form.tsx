'use client';

import { useFormState, useFormStatus } from 'react-dom';
import type { Workspace } from '@prisma/client';
import { updateWorkspaceAction, type AdminFormState } from '@/actions/admin';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Saving…' : 'Save'}
    </button>
  );
}

export function WorkspaceSettingsForm({ workspace }: { workspace: Workspace }) {
  const [state, formAction] = useFormState<AdminFormState, FormData>(updateWorkspaceAction, {});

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
        <label className="label">Workspace name</label>
        <input className="input" name="name" defaultValue={workspace.name} required />
        {state.fieldErrors?.name && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.name}</p>}
      </div>
      <div>
        <label className="label">Careers page URL slug</label>
        <input className="input" name="careersSlug" defaultValue={workspace.careersSlug} required />
        {state.fieldErrors?.careersSlug && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.careersSlug}</p>}
      </div>
      <div>
        <label className="label">Brand color</label>
        <input className="input" type="text" name="brandColor" defaultValue={workspace.brandColor} required />
      </div>
      <div>
        <label className="label">Logo URL (optional)</label>
        <input className="input" name="logoUrl" defaultValue={workspace.logoUrl ?? ''} />
      </div>
      <SubmitButton />
    </form>
  );
}
