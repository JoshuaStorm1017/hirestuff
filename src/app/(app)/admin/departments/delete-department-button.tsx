'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteDepartmentAction } from '@/actions/admin';

export function DeleteDepartmentButton({ departmentId, disabled }: { departmentId: string; disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    if (!confirm('Delete this department?')) return;
    startTransition(async () => {
      try {
        await deleteDepartmentAction(departmentId);
        router.refresh();
      } catch (e) {
        alert(e instanceof Error ? e.message : 'Failed to delete department.');
      }
    });
  }

  return (
    <button
      type="button"
      className="btn-danger text-xs px-2 py-1"
      disabled={disabled || pending}
      title={disabled ? 'Cannot delete a department with jobs assigned to it' : undefined}
      onClick={handleClick}
    >
      {pending ? 'Deleting…' : 'Delete'}
    </button>
  );
}
