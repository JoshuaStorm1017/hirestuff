'use client';

import { useState, useTransition } from 'react';
import { addScreeningQuestionAction, deleteScreeningQuestionAction } from '@/actions/jobs';

export interface QuestionRow {
  id: string;
  questionText: string;
  questionType: string;
  required: boolean;
}

export function QuestionsEditor({ jobId, questions }: { jobId: string; questions: QuestionRow[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState('text');

  function handleAdd(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await addScreeningQuestionAction(jobId, formData);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not add question.');
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteScreeningQuestionAction(jobId, id).catch((e) =>
        setError(e instanceof Error ? e.message : 'Could not remove question.')
      );
    });
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-1.5">
        {questions.map((q) => (
          <li key={q.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm">
            <span>
              {q.questionText}
              <span className="text-xs text-slate-400 ml-2">
                ({q.questionType}
                {q.required ? ', required' : ''})
              </span>
            </span>
            <button type="button" disabled={pending} onClick={() => handleDelete(q.id)} className="text-xs text-red-600 hover:underline">
              Remove
            </button>
          </li>
        ))}
        {questions.length === 0 && <p className="text-xs text-slate-400">No custom screening questions yet.</p>}
      </ul>
      <form action={handleAdd} className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-100">
        <div className="flex-1 min-w-[200px]">
          <label className="label">Question</label>
          <input className="input" name="questionText" required />
        </div>
        <div>
          <label className="label">Type</label>
          <select className="input" name="questionType" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="text">Text</option>
            <option value="yesno">Yes / No</option>
            <option value="multiple_choice">Multiple choice</option>
          </select>
        </div>
        {type === 'multiple_choice' && (
          <div>
            <label className="label">Options (comma-separated)</label>
            <input className="input" name="options" placeholder="Option A, Option B" />
          </div>
        )}
        <label className="flex items-center gap-1.5 text-xs text-slate-600 pb-2">
          <input type="checkbox" name="required" value="true" /> Required
        </label>
        <button type="submit" className="btn-secondary" disabled={pending}>
          Add question
        </button>
      </form>
    </div>
  );
}
