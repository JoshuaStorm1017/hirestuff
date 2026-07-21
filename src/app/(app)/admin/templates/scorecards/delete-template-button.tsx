'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteScorecardTemplateAction } from '@/actions/admin';

export function DeleteTemplateButton({ templateId, disabled }: { templateId: string; disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    if (!confirm('Delete this scorecard template?')) return;
    startTransition(async () => {
      try {
        await deleteScorecardTemplateAction(templateId);
        router.refresh();
      } catch (e) {
        alert(e instanceof Error ? e.message : 'Failed to delete template.');
      }
    });
  }

  return (
    <button
      type="button"
      className="btn-danger text-xs px-2 py-1"
      disabled={disabled || pending}
      title={disabled ? 'Cannot delete a template already used by submitted scorecards' : undefined}
      onClick={handleClick}
    >
      {pending ? 'Deleting…' : 'Delete'}
    </button>
  );
}
