'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { scheduleInterviewAction, type InterviewFormState } from '@/actions/interviews';

interface Stage {
  id: string;
  name: string;
}
interface UserOption {
  id: string;
  name: string;
  role: string;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? 'Scheduling…' : 'Schedule interview'}
    </button>
  );
}

export function ScheduleForm({
  applicationId,
  stages,
  users,
}: {
  applicationId: string;
  stages: Stage[];
  users: UserOption[];
}) {
  const action = scheduleInterviewAction.bind(null, applicationId);
  const [state, formAction] = useFormState<InterviewFormState, FormData>(action, {});

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {state.error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Type</label>
          <select className="input" name="type" defaultValue="video">
            <option value="phone">Phone</option>
            <option value="video">Video</option>
            <option value="onsite">Onsite</option>
            <option value="take_home">Take-home</option>
          </select>
        </div>
        <div>
          <label className="label">Stage</label>
          <select className="input" name="stageId">
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Date & time</label>
          <input className="input" type="datetime-local" name="scheduledAt" required />
        </div>
        <div>
          <label className="label">Duration (minutes)</label>
          <input className="input" type="number" name="durationMinutes" defaultValue={45} min={5} max={480} required />
        </div>
        <div className="col-span-2">
          <label className="label">Location / video link</label>
          <input className="input" name="locationOrLink" placeholder="Zoom link or office room" />
        </div>
        <div className="col-span-2">
          <label className="label">Panelists</label>
          <select className="input" name="panelistIds" multiple size={Math.min(6, users.length)}>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role})
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-400 mt-1">Hold ⌘/Ctrl to select multiple.</p>
        </div>
      </div>
      <SubmitButton />
    </form>
  );
}
