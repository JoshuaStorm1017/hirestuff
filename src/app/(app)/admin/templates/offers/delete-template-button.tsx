'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteOfferTemplateAction } from '@/actions/admin';

export function DeleteOfferTemplateButton({ templateId }: { templateId: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    if (!confirm('Delete this offer template?')) return;
    startTransition(async () => {
      try {
        await deleteOfferTemplateAction(templateId);
        router.refresh();
      } catch (e) {
        alert(e instanceof Error ? e.message : 'Failed to delete template.');
      }
    });
  }

  return (
    <button type="button" className="btn-danger text-xs px-2 py-1" disabled={pending} onClick={handleClick}>
      {pending ? 'Deleting…' : 'Delete'}
    </button>
  );
}
