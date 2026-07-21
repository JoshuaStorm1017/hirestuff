'use client';

import { useMemo, useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { createOfferAction, type OfferFormState } from '@/actions/offers';
import { renderTemplate, buildOfferLetterFields } from '@/lib/templates';

interface Template {
  id: string;
  name: string;
  bodyTemplate: string;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Creating…' : 'Create offer'}
    </button>
  );
}

export function OfferBuilder({
  applicationId,
  candidateName,
  jobTitle,
  hiringManagerName,
  workspaceName,
  templates,
}: {
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  hiringManagerName?: string;
  workspaceName: string;
  templates: Template[];
}) {
  const action = createOfferAction.bind(null, applicationId);
  const [state, formAction] = useFormState<OfferFormState, FormData>(action, {});

  const [templateId, setTemplateId] = useState(templates[0]?.id ?? '');
  const [baseSalary, setBaseSalary] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [equity, setEquity] = useState('');
  const [startDate, setStartDate] = useState('');
  const [customBody, setCustomBody] = useState('');

  const template = templates.find((t) => t.id === templateId);
  const body = customBody || template?.bodyTemplate || '';

  const preview = useMemo(() => {
    const fields = buildOfferLetterFields({
      candidateName,
      jobTitle,
      baseSalary,
      bonus,
      equity,
      startDate: startDate ? new Date(startDate) : new Date(),
      hiringManagerName,
      workspaceName,
    });
    return renderTemplate(body, fields);
  }, [body, baseSalary, bonus, equity, startDate, candidateName, jobTitle, hiringManagerName, workspaceName]);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {state.error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Base salary (USD)</label>
          <input
            className="input"
            type="number"
            name="baseSalary"
            required
            value={baseSalary || ''}
            onChange={(e) => setBaseSalary(Number(e.target.value))}
          />
        </div>
        <div>
          <label className="label">Bonus (USD, optional)</label>
          <input className="input" type="number" name="bonus" value={bonus || ''} onChange={(e) => setBonus(Number(e.target.value))} />
        </div>
        <div>
          <label className="label">Equity (optional)</label>
          <input className="input" name="equity" value={equity} onChange={(e) => setEquity(e.target.value)} placeholder="e.g. 10,000 RSUs" />
        </div>
        <div>
          <label className="label">Start date</label>
          <input className="input" type="date" name="startDate" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
      </div>

      {templates.length > 0 && (
        <div>
          <label className="label">Template</label>
          <select
            className="input"
            value={templateId}
            onChange={(e) => {
              setTemplateId(e.target.value);
              setCustomBody('');
            }}
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="label">Letter body (editable, merge fields auto-filled in preview)</label>
        <textarea
          className="input font-mono text-xs"
          rows={8}
          value={customBody || template?.bodyTemplate || ''}
          onChange={(e) => setCustomBody(e.target.value)}
        />
      </div>

      <div>
        <label className="label">Live preview</label>
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm whitespace-pre-wrap">{preview}</div>
      </div>

      <input type="hidden" name="letterBody" value={preview} />
      <SubmitButton />
    </form>
  );
}
