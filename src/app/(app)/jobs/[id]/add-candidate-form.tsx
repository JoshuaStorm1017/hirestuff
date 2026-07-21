'use client';

import { useState, useTransition } from 'react';
import { addManualCandidateAction } from '@/actions/applications';

export function AddCandidateForm({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await addManualCandidateAction(jobId, formData);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not add candidate.');
      }
    });
  }

  if (!open) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        + Add candidate manually
      </button>
    );
  }

  return (
    <div className="card p-4">
      {error && <p className="text-sm text-red-600 mb-2">{error}</p>}
      <form action={handleSubmit} className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Name</label>
          <input className="input" name="name" required />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" name="email" type="email" required />
        </div>
        <div>
          <label className="label">Phone</label>
          <input className="input" name="phone" />
        </div>
        <div>
          <label className="label">Source</label>
          <select className="input" name="source" defaultValue="manual">
            <option value="manual">Manual entry</option>
            <option value="sourced">Sourced</option>
            <option value="referral">Referral</option>
          </select>
        </div>
        <div>
          <label className="label">LinkedIn URL</label>
          <input className="input" name="linkedinUrl" />
        </div>
        <div>
          <label className="label">Portfolio URL</label>
          <input className="input" name="portfolioUrl" />
        </div>
        <div className="col-span-2">
          <label className="label">Resume (PDF/DOC, optional)</label>
          <input className="input" type="file" name="resume" accept=".pdf,.doc,.docx,.txt,.rtf" />
        </div>
        <div className="col-span-2">
          <label className="label">Cover letter / notes</label>
          <textarea className="input" name="coverLetterText" rows={3} />
        </div>
        <div className="col-span-2 flex gap-2">
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? 'Adding…' : 'Add candidate'}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
