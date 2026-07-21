'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { submitApplicationAction, type ApplyFormState } from '@/actions/public';

interface Question {
  id: string;
  questionText: string;
  questionType: string;
  options: string | null;
  required: boolean;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary w-full" disabled={pending}>
      {pending ? 'Submitting…' : 'Submit application'}
    </button>
  );
}

export function ApplyForm({ jobSlug, questions }: { jobSlug: string; questions: Question[] }) {
  const action = submitApplicationAction.bind(null, jobSlug);
  const [state, formAction] = useFormState<ApplyFormState, FormData>(action, {});

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {state.error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Full name</label>
          <input className="input" name="name" required />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" name="email" required />
        </div>
        <div>
          <label className="label">Phone</label>
          <input className="input" name="phone" />
        </div>
        <div>
          <label className="label">LinkedIn URL</label>
          <input className="input" name="linkedinUrl" />
        </div>
        <div className="col-span-2">
          <label className="label">Portfolio / website URL</label>
          <input className="input" name="portfolioUrl" />
        </div>
        <div className="col-span-2">
          <label className="label">Resume (PDF/DOC)</label>
          <input className="input" type="file" name="resume" accept=".pdf,.doc,.docx,.txt,.rtf" />
        </div>
        <div className="col-span-2">
          <label className="label">Cover letter (optional)</label>
          <textarea className="input" name="coverLetterText" rows={4} />
        </div>
      </div>

      {questions.length > 0 && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-700">Screening questions</h3>
          {questions.map((q) => (
            <div key={q.id}>
              <label className="label">
                {q.questionText}
                {q.required && <span className="text-red-500 ml-1">*</span>}
              </label>
              {q.questionType === 'yesno' ? (
                <select className="input" name={`question_${q.id}`} required={q.required}>
                  <option value="">Select…</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              ) : q.questionType === 'multiple_choice' ? (
                <select className="input" name={`question_${q.id}`} required={q.required}>
                  <option value="">Select…</option>
                  {(JSON.parse(q.options ?? '[]') as string[]).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <textarea className="input" name={`question_${q.id}`} rows={2} required={q.required} />
              )}
            </div>
          ))}
        </div>
      )}

      <SubmitButton />
    </form>
  );
}
