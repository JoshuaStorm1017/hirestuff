'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { rejectApplicationAction } from '@/actions/applications';
import { renderTemplate, buildRejectionFields } from '@/lib/templates';

interface Template {
  id: string;
  name: string;
  bodyTemplate: string;
}

export function RejectPanel({
  applicationId,
  candidateName,
  jobTitle,
  workspaceName,
  templates,
}: {
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  workspaceName: string;
  templates: Template[];
}) {
  const [open, setOpen] = useState(false);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? '');
  const [reason, setReason] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  const template = templates.find((t) => t.id === templateId);
  const rendered = template
    ? renderTemplate(template.bodyTemplate, buildRejectionFields({ candidateName, jobTitle, workspaceName }))
    : '';

  function handleReject() {
    if (!reason.trim()) {
      setError('Please provide a rejection reason.');
      return;
    }
    setError(null);
    const fd = new FormData();
    fd.set('reason', reason);
    startTransition(async () => {
      try {
        await rejectApplicationAction(applicationId, fd);
        setOpen(false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not reject candidate.');
      }
    });
  }

  function copyText() {
    navigator.clipboard?.writeText(rendered).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  if (!open) {
    return (
      <button type="button" className="btn-danger" onClick={() => setOpen(true)}>
        Reject candidate
      </button>
    );
  }

  return (
    <div className="card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-slate-700">Reject candidate</h3>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div>
        <label className="label">Reason (internal)</label>
        <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Not enough experience" />
      </div>
      {templates.length > 0 && (
        <div>
          <label className="label">Rejection email template (generate content — not auto-sent)</label>
          <select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <textarea className="input mt-2" rows={6} readOnly value={rendered} />
          <button type="button" className="btn-ghost text-xs mt-1" onClick={copyText}>
            {copied ? 'Copied!' : 'Copy to clipboard'}
          </button>
        </div>
      )}
      <div className="flex gap-2">
        <button type="button" className="btn-danger" disabled={pending} onClick={handleReject}>
          {pending ? 'Rejecting…' : 'Confirm reject'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
