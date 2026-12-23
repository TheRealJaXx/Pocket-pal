import React, { useState } from 'react';
import { QUALITY_PRESETS } from '../core/BalanceConfig';
import { formatPetAgeYears, getActivePet, isSitterActive } from '../core/PetSimulation';
import { SaveManager } from '../core/SaveManager';
import type { GameState, QualityPreset } from '../core/types';
import { Clock, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';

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
          <Clock className="w-3.5 h-3.5" /> Test time away & states
        </p>
        <p className="text-[11px] text-[#6c6157]">
          Fast-forward time to preview time away (24h cap), poop spawning, sickness escalation, and Teen/Adult evolution.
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

interface HiddenTestMenuProps {
  gameState: GameState;
  onClose: () => void;
  onAddCoins: (delta: number) => void;
  onSetCoinsZero: () => void;
  onSetStat: (stat: 'hunger' | 'hygiene' | 'happiness' | 'energy' | 'health', value: number) => void;
  onMakeSick: (doses: 1 | 2 | 3) => void;
  onCure: () => void;
  onSpawnPoop: () => void;
  onClearPoop: () => void;
  onHatchNow: () => void;
  onSetStage: (stage: 'BABY' | 'TEEN' | 'ADULT') => void;
  onSimulateHours: (hours: number) => void;
  onEndSitter: () => void;
  onResetSitterHires: () => void;
  onResetSave: () => void;
}

export const HiddenTestMenu: React.FC<HiddenTestMenuProps> = ({
  gameState,
  onClose,
  onAddCoins,
  onSetCoinsZero,
  onSetStat,
  onMakeSick,
  onCure,
  onSpawnPoop,
  onClearPoop,
  onHatchNow,
  onSetStage,
  onSimulateHours,
  onEndSitter,
  onResetSitterHires,
  onResetSave,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const pet = getActivePet(gameState);
  const sitterActive = isSitterActive(gameState);

  const statItems: Array<{ key: 'hunger' | 'hygiene' | 'happiness' | 'energy' | 'health'; label: string }> = [
    { key: 'hunger', label: 'Hunger' },
    { key: 'hygiene', label: 'Hygiene' },
    { key: 'happiness', label: 'Happiness' },
    { key: 'energy', label: 'Energy' },
    { key: 'health', label: 'Health' },
  ];

  const remainingMin =
    sitterActive && gameState.sitter.activeUntilMs
      ? Math.max(0, Math.round((gameState.sitter.activeUntilMs - Date.now()) / 60000))
      : 0;

  return (
    <div className="fixed inset-0 z-[100] bg-[#2c2520]/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-lg max-h-[92vh] bg-[#faf6ee] text-[#2c2520] rounded-3xl border border-[#d6c9b4] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e4dac7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#2c2520]">Test Menu</h2>
            <p className="text-[11px] text-[#6c6157] tabular-nums">
              {pet.name} · {pet.stage} · {formatPetAgeYears(pet)} ({(pet.ageHours / 24).toFixed(2)}d / {pet.ageHours.toFixed(1)}h) · {gameState.coins} coins
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-[#2c2520] hover:bg-[#3f3630] text-[#faf6ee] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            aria-label="Close test menu"
          >
            <X className="w-3.5 h-3.5" /> Close
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto warm-scroll">
          {/* Coins */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#4f463f]">Coins</p>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#8c5a18]">
                {gameState.coins}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onAddCoins(100)}
                className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold cursor-pointer tabular-nums"
              >
                +100
              </button>
              <button
                onClick={() => onAddCoins(1000)}
                className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold cursor-pointer tabular-nums"
              >
                +1000
              </button>
              <button
                onClick={onSetCoinsZero}
                className="px-3 py-1.5 rounded-lg bg-[#f3ded9] hover:bg-[#e9cbc4] text-xs font-semibold text-[#9a3428] cursor-pointer"
              >
                Set to 0
              </button>
            </div>
          </div>

          {/* Active pet stats */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#4f463f]">Active Pet Stats (0–100)</p>
            <div className="space-y-2">
              {statItems.map(({ key, label }) => {
                const val = Math.round(pet[key]);
                return (
                  <div key={key} className="grid grid-cols-[76px_1fr_36px] items-center gap-2 text-xs">
                    <span className="font-medium text-[#2c2520]">{label}</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => onSetStat(key, Number(e.target.value))}
                      className="w-full accent-[#d96c45] cursor-pointer"
                      aria-label={`Set ${label}`}
                    />
                    <span className="font-mono tabular-nums text-right text-[#6c6157]">{val}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sickness */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#4f463f]">Sickness</p>
              <span className="text-[11px] font-mono tabular-nums text-[#6c6157]">
                {pet.sick ? `Sick (${pet.sickDosesRemaining} doses)` : 'Healthy'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {([1, 2, 3] as const).map((doses) => (
                <button
                  key={doses}
                  disabled={pet.stage === 'EGG'}
                  onClick={() => onMakeSick(doses)}
                  className="px-3 py-1.5 rounded-lg bg-[#f3ded9] hover:bg-[#e9cbc4] disabled:opacity-40 text-xs font-semibold text-[#9a3428] cursor-pointer disabled:cursor-not-allowed"
                >
                  Sick ({doses}d)
                </button>
              ))}
              <button
                onClick={onCure}
                className="px-3 py-1.5 rounded-lg bg-[#dce9d8] hover:bg-[#cde0c8] text-xs font-semibold text-[#3f6b3c] cursor-pointer"
              >
                Cure instantly
              </button>
            </div>
          </div>

          {/* Mess */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#4f463f]">Mess</p>
              <span className="text-[11px] font-mono tabular-nums text-[#6c6157]">
                {pet.poopCount} poop{pet.poopCount === 1 ? '' : 's'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={pet.stage === 'EGG'}
                onClick={onSpawnPoop}
                className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] disabled:opacity-40 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                Spawn poop
              </button>
              <button
                onClick={onClearPoop}
                className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold cursor-pointer"
              >
                Clear poop
              </button>
            </div>
          </div>

          {/* Growth */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#4f463f]">Growth</p>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={pet.stage !== 'EGG'}
                onClick={onHatchNow}
                className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] disabled:opacity-40 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                Hatch egg now
              </button>
              {(['BABY', 'TEEN', 'ADULT'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => onSetStage(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    pet.stage === st
                      ? 'bg-[#2c2520] text-[#faf6ee]'
                      : 'bg-[#ebe3d3] hover:bg-[#dfd4be] text-[#2c2520]'
                  }`}
                >
                  {st[0] + st.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Time */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#4f463f] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Fast-forward time
            </p>
            <div className="flex flex-wrap gap-2">
              {[1, 3, 6, 24].map((h) => (
                <button
                  key={h}
                  onClick={() => onSimulateHours(h)}
                  className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold cursor-pointer tabular-nums"
                >
                  +{h}h
                </button>
              ))}
            </div>
          </div>

          {/* Sitter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#4f463f]">Sitter</p>
              <span className="text-[11px] font-mono tabular-nums text-[#6c6157]">
                {sitterActive ? `Active (${remainingMin}m)` : 'Inactive'} · {gameState.sitter.hiresToday}/3 today
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={!sitterActive}
                onClick={onEndSitter}
                className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] disabled:opacity-40 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                End now
              </button>
              <button
                onClick={onResetSitterHires}
                className="px-3 py-1.5 rounded-lg bg-[#ebe3d3] hover:bg-[#dfd4be] text-xs font-semibold cursor-pointer"
              >
                Reset hire count
              </button>
            </div>
          </div>

          {/* Reset Save with inline confirmation */}
          <div className="pt-3 border-t border-[#e4dac7] flex items-center justify-between gap-2">
            {confirmReset ? (
              <>
                <span className="text-xs font-semibold text-[#9a3428]">Reset entire save?</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-xl bg-[#ebe3d3] text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setConfirmReset(false);
                      onResetSave();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#b83b2f] hover:bg-[#9c2f24] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm reset
                  </button>
                </div>
              </>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#9a3428] bg-[#f3ded9] hover:bg-[#e9cbc4] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset save
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
