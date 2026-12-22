import React from 'react';
import { ALBUM_MILESTONES } from '../core/BalanceConfig';
import type { GameState } from '../core/types';
import { Lock } from 'lucide-react';

export const JournalView: React.FC<{ gameState: GameState }> = ({ gameState }) => {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-[#2c2520]">Care Journal</h2>
        <p className="text-xs text-[#6c6157]">Recent hatches, meals, evolutions, and mini-game logs.</p>
      </div>
      <div className="divide-y divide-[#e4dac7] max-h-[380px] overflow-y-auto warm-scroll pr-1">
        {gameState.journal.map((entry) => {
          const time = new Date(entry.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <div key={entry.id} className="py-2.5">
              <div className="flex items-center justify-between text-xs text-[#6c6157] mb-0.5">
                <span className="font-semibold text-[#2c2520]">{entry.petName}</span>
                <span className="font-mono tabular-nums">{time}</span>
              </div>
              <p className="text-xs text-[#4f463f] leading-relaxed">{entry.message}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AlbumView: React.FC<{ gameState: GameState }> = ({ gameState }) => {
  const unlocked = new Set(gameState.unlockedAlbumIds);
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#2c2520]">Keepsake Album</h2>
          <p className="text-xs text-[#6c6157]">Collect memories as you raise your pals.</p>
        </div>
        <span className="font-mono tabular-nums text-xs font-semibold text-[#5b8259]">
          {unlocked.size} / {ALBUM_MILESTONES.length}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {ALBUM_MILESTONES.map((m) => {
          const isUnlocked = unlocked.has(m.id);
          return (
            <div
              key={m.id}
              className={`p-3 rounded-2xl border ${
                isUnlocked
                  ? 'bg-[#f8f3e8] border-[#c8bc9f]'
                  : 'bg-[#eee7da]/60 border-[#e0d7c5] opacity-70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-sm text-[#2c2520]">{m.title}</span>
                {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#8d8174]" />}
              </div>
              <p className="text-xs text-[#6c6157]">{m.description}</p>
              <p className="text-[11px] text-[#8c7f72] mt-1">{m.category}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
