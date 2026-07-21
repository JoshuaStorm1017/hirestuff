'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { cancelInterviewAction, markInterviewCompletedAction } from '@/actions/interviews';

export function InterviewActions({ interviewId }: { interviewId: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <div className="flex gap-2 mb-4">
      <button
        className="btn-secondary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await markInterviewCompletedAction(interviewId);
            router.refresh();
          })
        }
      >
        Mark completed
      </button>
      <button
        className="btn-danger"
        disabled={pending}
        onClick={() => {
          if (!confirm('Cancel this interview?')) return;
          startTransition(async () => {
            await cancelInterviewAction(interviewId);
            router.refresh();
          });
        }}
      >
        Cancel interview
      </button>
    </div>
  );
}
