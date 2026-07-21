'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateOfferStatusAction } from '@/actions/offers';

const NEXT_STATUSES: Record<string, { label: string; value: string; danger?: boolean }[]> = {
  draft: [
    { label: 'Mark as sent', value: 'sent' },
    { label: 'Rescind', value: 'rescinded', danger: true },
  ],
  sent: [
    { label: 'Mark accepted', value: 'accepted' },
    { label: 'Mark declined', value: 'declined' },
    { label: 'Rescind', value: 'rescinded', danger: true },
  ],
  accepted: [],
  declined: [],
  rescinded: [],
};

export function OfferStatusControls({ offerId, status }: { offerId: string; status: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const options = NEXT_STATUSES[status] ?? [];

  if (options.length === 0) return null;

  return (
    <div className="flex gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await updateOfferStatusAction(offerId, opt.value);
              router.refresh();
            })
          }
          className={opt.danger ? 'btn-danger text-xs' : 'btn-secondary text-xs'}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
