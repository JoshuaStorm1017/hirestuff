'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { moveStageAction, autoRejectRemainingAction } from '@/actions/applications';

interface Stage {
  id: string;
  name: string;
  isTerminalHired: boolean;
  isTerminalRejected: boolean;
}

export function StageMover({
  applicationId,
  jobId,
  currentStageId,
  stages,
}: {
  applicationId: string;
  jobId: string;
  currentStageId: string;
  stages: Stage[];
}) {
  const [selected, setSelected] = useState(currentStageId);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleMove() {
    if (selected === currentStageId) return;
    setError(null);
    const targetStage = stages.find((s) => s.id === selected);
    startTransition(async () => {
      try {
        await moveStageAction(applicationId, selected);
        if (targetStage?.isTerminalHired) {
          if (confirm('Candidate marked as Hired. Auto-reject all other active candidates in this pipeline?')) {
            const count = await autoRejectRemainingAction(jobId, applicationId);
            alert(`Rejected ${count} other active candidate(s).`);
          }
        }
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not move candidate.');
      }
    });
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <select className="input w-56" value={selected} onChange={(e) => setSelected(e.target.value)}>
        {stages.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <button className="btn-secondary" disabled={pending || selected === currentStageId} onClick={handleMove}>
        {pending ? 'Moving…' : 'Move stage'}
      </button>
      {error && <p className="text-sm text-red-600 w-full">{error}</p>}
    </div>
  );
}
