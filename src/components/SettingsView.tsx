import React from 'react';
import { QUALITY_PRESETS } from '../core/BalanceConfig';
import { SaveManager } from '../core/SaveManager';
import type { GameState, QualityPreset } from '../core/types';
import { Clock, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface SettingsViewProps {
  gameState: GameState;
  onQualityChange: (q: QualityPreset) => void;
  onToggleSound: () => void;
  onToggleThoughtBubbles: () => void;
  onSimulateHours: (hours: number) => void;
  onTriggerTestPoop: () => void;
  onTriggerTestSick: () => void;
  onResetSave: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  gameState,
  onQualityChange,
  onToggleSound,
  onToggleThoughtBubbles,
  onSimulateHours,
  onTriggerTestPoop,
  onTriggerTestSick,
  onResetSave,
}) => {
  const handleExport = () => {
    const json = SaveManager.exportJson(gameState);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pocketpal-save.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-semibold text-[#2c2520]">Settings & Quality</h2>
        <p className="text-xs text-[#6c6157]">Tune frame rate and effects for battery life or smoothness.</p>
      </div>

      {/* 3 Performance & Quality Presets */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#4f463f]">Performance preset</p>
        <div className="grid grid-cols-1 gap-2">
          {(['LOW', 'MEDIUM', 'HIGH'] as QualityPreset[]).map((q) => {
            const p = QUALITY_PRESETS[q];
            const active = gameState.settings.quality === q;
            return (
              <button
                key={q}
                onClick={() => onQualityChange(q)}
                className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#f8f3e8] border-[#d96c45]'
                    : 'bg-[#f2ece0] border-[#ded4c2] hover:bg-[#ebe3d3]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-[#2c2520]">
                    {p.label} ({p.shortLabel})
                  </span>
                  {active && <span className="text-xs font-semibold text-[#b4502d]">Active</span>}
                </div>
                <p className="text-xs text-[#6c6157] mt-0.5">{p.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound & Bubble toggles */}
      <div className="divide-y divide-[#e4dac7] border-t border-b border-[#e4dac7]">
        <button
          onClick={onToggleSound}
          className="w-full py-3 flex items-center justify-between text-sm text-[#2c2520] cursor-pointer"
        >
          <span className="flex items-center gap-2 font-medium">
            {gameState.settings.soundEnabled ? <Volume2 className="w-4 h-4 text-[#5b8259]" /> : <VolumeX className="w-4 h-4 text-[#8d8174]" />}
            Handheld sound effects
          </span>
          <span className="text-xs font-semibold text-[#6c6157]">
            {gameState.settings.soundEnabled ? 'On' : 'Off'}
          </span>
        </button>
        <button
          onClick={onToggleThoughtBubbles}
          className="w-full py-3 flex items-center justify-between text-sm text-[#2c2520] cursor-pointer"
        >
          <span className="font-medium">Pet request thought bubbles</span>
          <span className="text-xs font-semibold text-[#6c6157]">
            {gameState.settings.showThoughtBubbles ? 'Shown' : 'Hidden'}
          </span>
        </button>
      </div>

      {/* Care Simulation Test Controls */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#4f463f] flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" /> Test offline decay & states
        </p>
        <p className="text-[11px] text-[#6c6157]">
          Fast-forward time to preview offline decay (24h cap), poop spawning, sickness escalation, and Teen/Adult evolution.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {[1, 3, 6, 24].map((h) => (
            <button
              key={h}
              onClick={() => onSimulateHours(h)}
              className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold text-[#2c2520] cursor-pointer tabular-nums"
            >
              +{h}h
            </button>
          ))}
          <button
            onClick={onTriggerTestPoop}
            className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold text-[#2c2520] cursor-pointer"
          >
            Spawn mess
          </button>
          <button
            onClick={onTriggerTestSick}
            className="px-3 py-1.5 rounded-lg bg-[#f3ded9] hover:bg-[#e9cbc4] text-xs font-semibold text-[#9a3428] cursor-pointer"
          >
            Test sick anim
          </button>
        </div>
      </div>

      {/* Save export / reset */}
      <div className="flex items-center justify-between gap-2 pt-2">
        <button
          onClick={handleExport}
          className="px-3.5 py-2 rounded-xl bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold text-[#2c2520] cursor-pointer"
        >
          Export save.json
        </button>
        <button
          onClick={onResetSave}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#9a3428] hover:bg-[#f3ded9] flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset save
        </button>
      </div>
    </div>
  );
};
