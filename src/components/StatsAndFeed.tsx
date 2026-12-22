import React, { useState } from 'react';
import {
  BALANCE,
  FOOD_CATALOG,
  getEffectiveFoodRestore,
} from '../core/BalanceConfig';
import { computeMoodTier } from '../core/BehaviorEngine';
import { getHygieneCap } from '../core/PetSimulation';
import { SpeciesRegistry } from '../core/SpeciesRegistry';
import type { BehaviorSnapshot, GameState, PetData, SpeciesId } from '../core/types';
import { Check, Pencil, Plus, X } from 'lucide-react';

export const StatsView: React.FC<{
  pet: PetData;
  snapshot: BehaviorSnapshot | null;
  onRename: (name: string) => void;
}> = ({ pet, snapshot, onRename }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(pet.name);
  const species = SpeciesRegistry.get(pet.speciesId);
  const mood = computeMoodTier(pet);
  const hygieneCap = getHygieneCap(pet.poopCount);

  const statRows = [
    {
      label: 'Hunger',
      value: Math.round(pet.hunger),
      note: pet.hunger < BALANCE.LOW_HUNGER_THRESHOLD ? 'Hungry' : 'Fed',
      color: pet.hunger < BALANCE.LOW_HUNGER_THRESHOLD ? '#c84b31' : '#d96c45',
      cap: 100,
    },
    {
      label: 'Hygiene',
      value: Math.round(pet.hygiene),
      note: pet.poopCount > 0 ? `Capped at ${hygieneCap} (${pet.poopCount} mess)` : 'Clean',
      color: '#4f8699',
      cap: hygieneCap,
    },
    {
      label: 'Happiness',
      value: Math.round(pet.happiness),
      note: pet.happiness < 35 ? 'Low' : pet.happiness >= 72 ? 'Bright' : 'Steady',
      color: '#c98d29',
      cap: 100,
    },
    {
      label: 'Energy',
      value: Math.round(pet.energy),
      note: pet.sleeping ? 'Recovering +18/hr' : pet.energy < 25 ? 'Tired' : 'Rested',
      color: '#5b8259',
      cap: 100,
    },
    {
      label: 'Health',
      value: Math.round(pet.health),
      note: pet.sick ? `Sick · ${pet.sickDosesRemaining} dose${pet.sickDosesRemaining === 1 ? '' : 's'} left` : 'Healthy',
      color: pet.sick ? '#b83b2f' : '#58946b',
      cap: 100,
    },
  ];

  const saveRename = () => {
    onRename(draft);
    setEditing(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          {editing ? (
            <div className="flex items-center gap-1.5">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveRename();
                  if (e.key === 'Escape') setEditing(false);
                }}
                maxLength={14}
                autoFocus
                className="px-2.5 py-1 rounded-lg bg-white border border-[#cbbda5] text-sm font-semibold text-[#2c2520] w-36 focus:outline-none focus:border-[#d96c45]"
              />
              <button
                onClick={saveRename}
                className="p-1.5 rounded-lg bg-[#5b8259] text-white cursor-pointer"
                aria-label="Save name"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setEditing(false)}
                className="p-1.5 rounded-lg bg-[#e6dfd0] text-[#4f463f] cursor-pointer"
                aria-label="Cancel rename"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-semibold text-[#2c2520]">{pet.name}</h2>
              <button
                onClick={() => {
                  setDraft(pet.name);
                  setEditing(true);
                }}
                className="p-1 text-[#8d8174] hover:text-[#2c2520] cursor-pointer"
                aria-label="Rename pet"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <p className="text-xs text-[#6c6157] mt-0.5">
            {species.stageNames[pet.stage]} · {pet.ageHours.toFixed(1)}h old · Mood: {mood.replace('_', ' ')}
          </p>
        </div>

        <div className="text-right text-xs text-[#6c6157] tabular-nums">
          <p>Slot {pet.slotIndex + 1} of {BALANCE.MAX_PET_SLOTS}</p>
          <p>Feed ×{BALANCE.FOOD_STAGE_MULTIPLIER[pet.stage].toFixed(2)}</p>
        </div>
      </div>

      <div className="space-y-3">
        {statRows.map((row) => (
          <div key={row.label} className="space-y-1">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-[#2c2520]">{row.label}</span>
              <span className="text-[#6c6157] font-mono tabular-nums">
                {row.value}/100 · {row.note}
              </span>
            </div>
            <div className="relative h-2.5 rounded-full bg-[#e6dfd0] overflow-hidden">
              {row.cap < 100 && (
                <div
                  className="absolute top-0 bottom-0 right-0 bg-[#c2b5a1]/60"
                  style={{ width: `${100 - row.cap}%` }}
                />
              )}
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${row.value}%`, backgroundColor: row.color }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-[#e4dac7] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <p className="text-[#85796c]">Next evolution</p>
          <p className="font-semibold text-[#2c2520] tabular-nums">
            {pet.stage === 'EGG'
              ? `${Math.max(0, Math.ceil(BALANCE.EGG_TOTAL_SECONDS - pet.eggElapsedSec))}s hatch`
              : pet.stage === 'BABY'
                ? `${Math.max(0, BALANCE.TEEN_AGE_HOURS - pet.ageHours).toFixed(1)}h to Teen`
                : pet.stage === 'TEEN'
                  ? `${Math.max(0, BALANCE.ADULT_AGE_HOURS - pet.ageHours).toFixed(1)}h to Adult`
                  : 'Adult (Max)'}
          </p>
        </div>
        <div>
          <p className="text-[#85796c]">State machine</p>
          <p className="font-semibold text-[#2c2520]">{snapshot?.state.replace('_', ' ') ?? 'IDLE'}</p>
        </div>
        <div>
          <p className="text-[#85796c]">Hunger decay</p>
          <p className="font-semibold text-[#2c2520] tabular-nums">
            -{(BALANCE.HUNGER_DECAY_PER_HOUR[pet.stage] * (pet.sleeping ? BALANCE.SLEEP_HUNGER_MULTIPLIER : 1)).toFixed(1)}/hr
          </p>
        </div>
        <div>
          <p className="text-[#85796c]">Meals served</p>
          <p className="font-semibold text-[#2c2520] tabular-nums">{pet.totalFeeds}</p>
        </div>
      </div>
    </div>
  );
};

export const FeedModal: React.FC<{
  gameState: GameState;
  pet: PetData;
  onFeed: (itemId: string) => void;
  onClose: () => void;
}> = ({ gameState, pet, onFeed, onClose }) => {
  const [cat, setCat] = useState<'snack' | 'drink'>('snack');
  const items = FOOD_CATALOG.filter((f) => f.category === cat);

  return (
    <div className="fixed inset-0 z-50 bg-[#2c2520]/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-[#faf6ee] rounded-t-3xl sm:rounded-3xl border border-[#d6c9b4] shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2c2520]">Feed {pet.name}</h3>
            <p className="text-xs text-[#6c6157]">
              Stage multiplier: ×{BALANCE.FOOD_STAGE_MULTIPLIER[pet.stage].toFixed(2)} ({pet.stage})
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#ebe3d3] hover:bg-[#dfd4be] flex items-center justify-center text-[#2c2520] cursor-pointer"
            aria-label="Close feed menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1 p-1 bg-[#ebe3d3] rounded-xl">
          <button
            onClick={() => setCat('snack')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              cat === 'snack' ? 'bg-[#faf6ee] text-[#2c2520] shadow-sm' : 'text-[#6c6157]'
            }`}
          >
            Snacks
          </button>
          <button
            onClick={() => setCat('drink')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              cat === 'drink' ? 'bg-[#faf6ee] text-[#2c2520] shadow-sm' : 'text-[#6c6157]'
            }`}
          >
            Drinks
          </button>
        </div>

        <div className="divide-y divide-[#e4dac7] max-h-[55vh] overflow-y-auto warm-scroll">
          {items.map((item) => {
            const owned = gameState.inventory.items[item.id] ?? 0;
            const usable = item.free || owned > 0;
            const restore = getEffectiveFoodRestore(item, pet.stage);
            return (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-[#2c2520]">{item.name}</p>
                  <p className="text-xs text-[#6c6157]">
                    +{restore} hunger · {item.free ? 'Always free' : `Owned: ${owned}`}
                  </p>
                </div>
                <button
                  disabled={!usable}
                  onClick={() => onFeed(item.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    usable
                      ? 'bg-[#d96c45] hover:bg-[#c55a34] text-white'
                      : 'bg-[#e6dfd0] text-[#9b8f82] cursor-not-allowed'
                  }`}
                >
                  {usable ? 'Serve' : 'Empty'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const PetSlotsModal: React.FC<{
  gameState: GameState;
  onSelectSlot: (slotIndex: number) => void;
  onAdopt: (slotIndex: number, name: string, speciesId: SpeciesId) => void;
  onClose: () => void;
}> = ({ gameState, onSelectSlot, onAdopt, onClose }) => {
  const [adoptTarget, setAdoptTarget] = useState<number | null>(null);
  const [name, setName] = useState('Biscuit');

  return (
    <div className="fixed inset-0 z-50 bg-[#2c2520]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#faf6ee] rounded-3xl border border-[#d6c9b4] shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2c2520]">Pet Slots</h3>
            <p className="text-xs text-[#6c6157]">Care for up to 3 Pups · {gameState.coins} coins</p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#ebe3d3] hover:bg-[#dfd4be] flex items-center justify-center text-[#2c2520] cursor-pointer"
            aria-label="Close pet slots"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {adoptTarget === null ? (
          <div className="space-y-2.5">
            {[0, 1, 2].map((slotIdx) => {
              const occupant = gameState.pets.find((p) => p.slotIndex === slotIdx);
              const cost = BALANCE.ADOPT_SLOT_COSTS[slotIdx] ?? 100;
              const isActive = gameState.activeSlot === slotIdx;
              if (occupant) {
                return (
                  <button
                    key={slotIdx}
                    onClick={() => {
                      onSelectSlot(slotIdx);
                      onClose();
                    }}
                    className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#f4ecdb] border-[#d96c45]'
                        : 'bg-[#f7f2e7] border-[#ddd2be] hover:bg-[#eee6d4]'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#2c2520]">{occupant.name}</p>
                      <p className="text-xs text-[#6c6157]">
                        Slot {slotIdx + 1} · {SpeciesRegistry.get(occupant.speciesId).stageNames[occupant.stage]}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold ${isActive ? 'text-[#b4502d]' : 'text-[#6c6157]'}`}>
                      {isActive ? 'Active' : 'Switch'}
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={slotIdx}
                  onClick={() => {
                    setName(slotIdx === 1 ? 'Biscuit' : 'Clover');
                    setAdoptTarget(slotIdx);
                  }}
                  className="w-full text-left p-3.5 rounded-2xl border border-dashed border-[#cbbda5] bg-[#f4efe4] hover:bg-[#ebe3d3] flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#2c2520] flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-[#d96c45]" /> Adopt into Slot {slotIdx + 1}
                    </p>
                    <p className="text-xs text-[#6c6157]">Hatch a new spotted egg · {cost} coins</p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#4f463f] mb-1">Pup name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={14}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#cbbda5] text-sm text-[#2c2520] focus:outline-none focus:border-[#d96c45]"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setAdoptTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#ebe3d3] text-xs font-semibold text-[#2c2520] cursor-pointer"
              >
                Back
              </button>
              <button
                disabled={gameState.coins < (BALANCE.ADOPT_SLOT_COSTS[adoptTarget] ?? 100)}
                onClick={() => {
                  onAdopt(adoptTarget, name, 'dog');
                  setAdoptTarget(null);
                  onClose();
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  gameState.coins >= (BALANCE.ADOPT_SLOT_COSTS[adoptTarget] ?? 100)
                    ? 'bg-[#d96c45] hover:bg-[#c55a34] text-white'
                    : 'bg-[#e6dfd0] text-[#9b8f82] cursor-not-allowed'
                }`}
              >
                Adopt · {BALANCE.ADOPT_SLOT_COSTS[adoptTarget] ?? 100} c
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
