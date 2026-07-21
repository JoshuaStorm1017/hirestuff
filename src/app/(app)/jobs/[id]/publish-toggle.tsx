'use client';

import { useState, useTransition } from 'react';
import { togglePublicAction } from '@/actions/jobs';

export function PublishToggle({ jobId, isPublic, shareUrl }: { jobId: string; isPublic: boolean; shareUrl: string }) {
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const [current, setCurrent] = useState(isPublic);

  function toggle() {
    startTransition(async () => {
      await togglePublicAction(jobId, !current);
      setCurrent(!current);
    });
  }

  function copyLink() {
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={`btn ${current ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
      >
        {current ? 'Public on careers page' : 'Not published'}
      </button>
      {current && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <code className="bg-slate-100 rounded px-2 py-1">{shareUrl}</code>
          <button type="button" onClick={copyLink} className="btn-ghost px-2 py-1 text-xs">
            {copied ? 'Copied!' : 'Copy link'}
          </button>
        </div>
      )}
    </div>
  );
}
