import React from 'react';
import type { GameState } from '../core/types';
import { Check } from 'lucide-react';

interface GoalsViewProps {
  gameState: GameState;
  onClaim: (goalId: string) => void;
}

export const GoalsView: React.FC<GoalsViewProps> = ({ gameState, onClaim }) => {
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#2c2520]">Daily Goals</h2>
          <p className="text-xs text-[#6c6157]">
            Check-in streak: Day {gameState.checkInStreak} · Resets every midnight
          </p>
        </div>
      </div>

      <div className="divide-y divide-[#e4dac7]">
        {gameState.dailyGoals.map((goal) => {
          const pct = Math.min(100, Math.round((goal.progress / goal.target) * 100));
          const ready = goal.progress >= goal.target && !goal.claimed;
          return (
            <div key={goal.id} className="py-3.5 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-[#2c2520]">{goal.title}</p>
                  <p className="text-xs text-[#6c6157] tabular-nums">
                    {goal.progress} / {goal.target} · Reward: {goal.rewardCoins} coins
                  </p>
                </div>
                <button
                  disabled={!ready}
                  onClick={() => onClaim(goal.id)}
                  className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                    goal.claimed
                      ? 'bg-[#ebe3d3] text-[#6c6157] cursor-default'
                      : ready
                        ? 'bg-[#5b8259] hover:bg-[#4c6f4b] text-white'
                        : 'bg-[#ebe3d3] text-[#9b8f82] cursor-not-allowed'
                  }`}
                >
                  {goal.claimed ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Claimed
                    </>
                  ) : ready ? (
                    'Claim'
                  ) : (
                    'In progress'
                  )}
                </button>
              </div>
              <div className="h-2 rounded-full bg-[#e6dfd0] overflow-hidden">
                <div
                  className="h-full bg-[#5b8259] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
