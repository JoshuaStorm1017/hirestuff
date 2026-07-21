'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useFormState, useFormStatus } from 'react-dom';
import type { User, UserRole } from '@prisma/client';
import { updateUserAction, resetUserPasswordAction, type AdminFormState } from '@/actions/admin';

function ResetSubmit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-ghost text-xs px-2 py-1" disabled={pending}>
      {pending ? 'Saving…' : 'Reset'}
    </button>
  );
}

export function UserRow({ user, isSelf }: { user: User; isSelf: boolean }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const [role, setRole] = useState<UserRole>(user.role);
  const [active, setActive] = useState(user.active);
  const [showReset, setShowReset] = useState(false);
  const [resetState, resetFormAction] = useFormState<AdminFormState, FormData>(resetUserPasswordAction, {});

  function saveChanges(nextRole: UserRole, nextActive: boolean) {
    const fd = new FormData();
    fd.set('name', user.name);
    fd.set('role', nextRole);
    if (nextActive) fd.set('active', 'true');
    startTransition(async () => {
      await updateUserAction(user.id, fd);
      router.refresh();
    });
  }

  return (
    <tr className="hover:bg-slate-50 align-top">
      <td className="px-4 py-3 font-medium text-slate-800">
        {user.name}
        {isSelf && <span className="ml-2 text-xs text-slate-400">(you)</span>}
      </td>
      <td className="px-4 py-3 text-slate-600">{user.email}</td>
      <td className="px-4 py-3">
        <select
          className="input py-1"
          value={role}
          disabled={isSelf || isPending}
          onChange={(e) => {
            const next = e.target.value as UserRole;
            setRole(next);
            saveChanges(next, active);
          }}
        >
          <option value="admin">Admin</option>
          <option value="recruiter">Recruiter</option>
          <option value="hiring_manager">Hiring Manager</option>
          <option value="interviewer">Interviewer</option>
        </select>
      </td>
      <td className="px-4 py-3">
        <input
          type="checkbox"
          checked={active}
          disabled={isSelf || isPending}
          onChange={(e) => {
            setActive(e.target.checked);
            saveChanges(role, e.target.checked);
          }}
        />
      </td>
      <td className="px-4 py-3">
        {!showReset ? (
          <button type="button" className="btn-ghost text-xs px-2 py-1" onClick={() => setShowReset(true)}>
            Reset password
          </button>
        ) : (
          <form action={resetFormAction} className="flex items-center gap-1">
            <input type="hidden" name="userId" value={user.id} />
            <input className="input py-1 text-xs w-32" type="password" name="password" placeholder="New password" minLength={8} required />
            <ResetSubmit />
          </form>
        )}
        {resetState.error && <p className="text-xs text-red-600 mt-1">{resetState.error}</p>}
        {resetState.success && <p className="text-xs text-emerald-600 mt-1">{resetState.success}</p>}
      </td>
    </tr>
  );
}
