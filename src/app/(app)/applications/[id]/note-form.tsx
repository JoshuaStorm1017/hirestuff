'use client';

import { useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addNoteAction } from '@/actions/applications';

export function NoteForm({ applicationId }: { applicationId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      await addNoteAction(applicationId, formData);
      formRef.current?.reset();
      router.refresh();
    });
  }

  return (
    <form ref={formRef} action={handleSubmit} className="flex gap-2">
      <textarea className="input flex-1" name="body" rows={2} required placeholder="Add a note about this candidate…" />
      <button type="submit" className="btn-secondary self-end" disabled={pending}>
        {pending ? 'Saving…' : 'Add note'}
      </button>
    </form>
  );
}
