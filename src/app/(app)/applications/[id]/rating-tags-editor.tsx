'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateRatingTagsAction } from '@/actions/applications';

export function RatingTagsEditor({
  applicationId,
  rating,
  tags,
}: {
  applicationId: string;
  rating: number | null;
  tags: string[];
}) {
  const [selectedRating, setSelectedRating] = useState(rating ?? 0);
  const [tagsInput, setTagsInput] = useState(tags.join(', '));
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function save(nextRating: number, nextTags: string) {
    const fd = new FormData();
    fd.set('rating', String(nextRating));
    fd.set('tags', nextTags);
    startTransition(async () => {
      await updateRatingTagsAction(applicationId, fd);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            disabled={pending}
            onClick={() => {
              setSelectedRating(n);
              save(n, tagsInput);
            }}
            className={`text-lg ${n <= selectedRating ? 'text-amber-500' : 'text-slate-300'}`}
            aria-label={`Rate ${n} stars`}
          >
            ★
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          className="input w-56"
          value={tagsInput}
          placeholder="strong yes, referral, follow-up"
          onChange={(e) => setTagsInput(e.target.value)}
          onBlur={() => save(selectedRating, tagsInput)}
        />
      </div>
    </div>
  );
}
