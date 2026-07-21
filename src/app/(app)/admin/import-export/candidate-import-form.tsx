'use client';

import { useRef, useState } from 'react';

interface RowReport {
  rowNumber: number;
  email: string;
  status: 'created' | 'skipped';
  errors: string[];
}

interface ImportResult {
  totalRows: number;
  created: number;
  skipped: number;
  rows: RowReport[];
}

export function CandidateImportForm({ jobs }: { jobs: { id: string; title: string; status: string }[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setResult(null);

    const formData = new FormData(e.currentTarget);
    if (!formData.get('jobId')) {
      setError('Please select a job to import candidates into.');
      return;
    }
    const file = formData.get('file');
    if (!(file instanceof File) || file.size === 0) {
      setError('Please choose a CSV file.');
      return;
    }

    setPending(true);
    try {
      const res = await fetch('/api/import/candidates', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Import failed.');
      } else {
        setResult(data);
        formRef.current?.reset();
      }
    } catch {
      setError('Import failed — network error.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{error}</div>}
        <div>
          <label className="label">Target job</label>
          <select className="input" name="jobId" required defaultValue="">
            <option value="" disabled>
              Select a job…
            </option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} ({j.status})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">CSV file</label>
          <input className="input" type="file" name="file" accept=".csv,text/csv" required />
        </div>
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? 'Importing…' : 'Import candidates'}
        </button>
      </form>

      {result && (
        <div className="mt-5">
          <div className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2 mb-3">
            Imported {result.created} of {result.totalRows} row{result.totalRows === 1 ? '' : 's'}
            {result.skipped > 0 ? ` — ${result.skipped} skipped due to validation errors.` : '.'}
          </div>
          {result.rows.length > 0 && (
            <div className="card overflow-hidden max-h-80 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-left text-slate-500 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-medium">Row</th>
                    <th className="px-3 py-2 font-medium">Email</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.rows.map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="px-3 py-2">{r.rowNumber}</td>
                      <td className="px-3 py-2">{r.email || '—'}</td>
                      <td className="px-3 py-2">
                        <span className={r.status === 'created' ? 'text-emerald-600' : 'text-red-600'}>{r.status}</span>
                      </td>
                      <td className="px-3 py-2 text-red-600">{r.errors.join('; ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
