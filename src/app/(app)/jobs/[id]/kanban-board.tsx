'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { moveStageAction } from '@/actions/applications';

export interface KanbanCard {
  id: string;
  candidateName: string;
  rating: number | null;
  tags: string[];
  nextInterview: string | null;
  status: string;
}

export interface KanbanColumn {
  id: string;
  name: string;
  isTerminalHired: boolean;
  isTerminalRejected: boolean;
  cards: KanbanCard[];
}

export function KanbanBoard({ columns, canEdit }: { columns: KanbanColumn[]; canEdit: boolean }) {
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDrop(toStageId: string) {
    if (!dragCardId || !canEdit) return;
    setError(null);
    const cardId = dragCardId;
    setDragCardId(null);
    startTransition(async () => {
      try {
        await moveStageAction(cardId, toStageId);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not move candidate.');
      }
    });
  }

  return (
    <div>
      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 mb-3">
          {error}
        </div>
      )}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((col) => (
          <div
            key={col.id}
            className="w-64 shrink-0"
            onDragOver={(e) => canEdit && e.preventDefault()}
            onDrop={() => handleDrop(col.id)}
          >
            <div className="flex items-center justify-between mb-2 px-1">
              <h3 className="text-sm font-semibold text-slate-700">{col.name}</h3>
              <span className="text-xs text-slate-400">{col.cards.length}</span>
            </div>
            <div className="space-y-2 min-h-[80px] rounded-md bg-slate-100/60 p-2">
              {col.cards.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4">No candidates</p>
              )}
              {col.cards.map((card) => (
                <div
                  key={card.id}
                  draggable={canEdit}
                  onDragStart={() => setDragCardId(card.id)}
                  className={`card p-3 text-sm cursor-grab active:cursor-grabbing ${
                    isPending && dragCardId === card.id ? 'opacity-50' : ''
                  }`}
                >
                  <Link href={`/applications/${card.id}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
                    {card.candidateName}
                  </Link>
                  <div className="flex items-center gap-1 mt-1">
                    {card.rating && (
                      <span className="text-amber-500 text-xs">{'★'.repeat(card.rating)}</span>
                    )}
                  </div>
                  {card.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {card.tags.map((t) => (
                        <span key={t} className="badge bg-slate-200 text-slate-600 text-[10px]">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {card.nextInterview && (
                    <p className="text-xs text-slate-500 mt-1.5">📅 {card.nextInterview}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
