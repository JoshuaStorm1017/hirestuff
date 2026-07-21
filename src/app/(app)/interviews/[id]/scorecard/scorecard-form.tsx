'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { submitScorecardAction, type ScorecardFormState } from '@/actions/scorecards';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Submitting…' : 'Submit scorecard'}
    </button>
  );
}

export function ScorecardForm({
  interviewId,
  templateId,
  competencies,
  defaultRecommendation,
  defaultNotes,
  defaultRatings,
}: {
  interviewId: string;
  templateId: string;
  competencies: Array<{ name: string; description?: string }>;
  defaultRecommendation?: string;
  defaultNotes?: string;
  defaultRatings: Record<string, number>;
}) {
  const action = submitScorecardAction.bind(null, interviewId);
  const [state, formAction] = useFormState<ScorecardFormState, FormData>(action, {});

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {state.error}
        </div>
      )}
      <input type="hidden" name="templateId" value={templateId} />

      <div>
        <label className="label">Overall recommendation</label>
        <select className="input" name="recommendation" defaultValue={defaultRecommendation ?? 'yes'}>
          <option value="strong_yes">Strong yes</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
          <option value="strong_no">Strong no</option>
        </select>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-700">Competencies (rate 1–4)</h3>
        {competencies.map((c) => (
          <div key={c.name}>
            <label className="label">
              {c.name}
              {c.description && <span className="text-xs text-slate-400 font-normal block">{c.description}</span>}
            </label>
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((n) => (
                <label key={n} className="flex items-center gap-1 text-sm">
                  <input
                    type="radio"
                    name={`competency_${c.name}`}
                    value={n}
                    defaultChecked={defaultRatings[c.name] === n}
                    required
                  />
                  {n}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div>
        <label className="label">Notes</label>
        <textarea className="input" name="notes" rows={4} defaultValue={defaultNotes} />
      </div>

      <SubmitButton />
    </form>
  );
}
