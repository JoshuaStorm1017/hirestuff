'use client';

import { useFormState, useFormStatus } from 'react-dom';
import type { JobFormState } from '@/actions/jobs';

interface Option {
  id: string;
  name: string;
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Saving…' : label}
    </button>
  );
}

export function JobForm({
  action,
  departments,
  managers,
  defaultValues,
  submitLabel,
}: {
  action: (prev: JobFormState, formData: FormData) => Promise<JobFormState>;
  departments: Option[];
  managers: Option[];
  defaultValues?: {
    title?: string;
    departmentId?: string | null;
    location?: string;
    employmentType?: string;
    seniority?: string | null;
    salaryMin?: number | null;
    salaryMax?: number | null;
    headcountOpen?: number;
    hiringManagerId?: string | null;
    status?: string;
    description?: string;
  };
  submitLabel: string;
}) {
  const [state, formAction] = useFormState(action, {});

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {state.error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="label">Job title</label>
          <input className="input" name="title" defaultValue={defaultValues?.title} required />
          {state.fieldErrors?.title && <p className="text-xs text-red-600 mt-1">{state.fieldErrors.title}</p>}
        </div>
        <div>
          <label className="label">Department</label>
          <select className="input" name="departmentId" defaultValue={defaultValues?.departmentId ?? ''}>
            <option value="">None</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Location</label>
          <input className="input" name="location" defaultValue={defaultValues?.location} required />
        </div>
        <div>
          <label className="label">Employment type</label>
          <select className="input" name="employmentType" defaultValue={defaultValues?.employmentType ?? 'full_time'}>
            <option value="full_time">Full-time</option>
            <option value="part_time">Part-time</option>
            <option value="contract">Contract</option>
            <option value="intern">Intern</option>
          </select>
        </div>
        <div>
          <label className="label">Seniority</label>
          <input className="input" name="seniority" defaultValue={defaultValues?.seniority ?? ''} placeholder="e.g. Senior" />
        </div>
        <div>
          <label className="label">Salary min (USD)</label>
          <input className="input" type="number" name="salaryMin" defaultValue={defaultValues?.salaryMin ?? ''} />
        </div>
        <div>
          <label className="label">Salary max (USD)</label>
          <input className="input" type="number" name="salaryMax" defaultValue={defaultValues?.salaryMax ?? ''} />
        </div>
        <div>
          <label className="label">Headcount (open seats)</label>
          <input
            className="input"
            type="number"
            min={1}
            name="headcountOpen"
            defaultValue={defaultValues?.headcountOpen ?? 1}
            required
          />
        </div>
        <div>
          <label className="label">Hiring manager</label>
          <select className="input" name="hiringManagerId" defaultValue={defaultValues?.hiringManagerId ?? ''}>
            <option value="">Unassigned</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input" name="status" defaultValue={defaultValues?.status ?? 'draft'}>
            <option value="draft">Draft</option>
            <option value="open">Open</option>
            <option value="on_hold">On hold</option>
            <option value="closed">Closed</option>
            <option value="filled">Filled</option>
          </select>
        </div>
        <div className="col-span-2">
          <label className="label">Description</label>
          <textarea
            className="input"
            name="description"
            rows={8}
            defaultValue={defaultValues?.description ?? ''}
            placeholder="Role responsibilities, requirements, benefits…"
          />
        </div>
      </div>
      <SubmitButton label={submitLabel} />
    </form>
  );
}
