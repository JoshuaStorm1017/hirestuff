'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { archiveJobAction } from '@/actions/jobs';

export function ArchiveButton({ jobId, disabled }: { jobId: string; disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    if (!confirm('Close this requisition? It will be removed from the careers page.')) return;
    startTransition(async () => {
      await archiveJobAction(jobId);
      router.refresh();
    });
  }

  return (
    <button type="button" className="btn-secondary" disabled={disabled || pending} onClick={handleClick}>
      {pending ? 'Closing…' : 'Close job'}
    </button>
  );
}
