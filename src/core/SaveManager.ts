import { BALANCE } from './BalanceConfig';
import { createInitialGameState } from './PetSimulation';
import type { GameState } from './types';

/**
 * Local JSON save manager mirroring Godot's `user://save.json`.
 * Auto-saves on every action, tab pause/hide, and page unload.
 */
export const SaveManager = {
  load(): { state: GameState; elapsedSeconds: number; isFresh: boolean } {
    const now = Date.now();
    try {
      const raw = window.localStorage.getItem(BALANCE.SAVE_KEY);
      if (!raw) {
        return { state: createInitialGameState(now), elapsedSeconds: 0, isFresh: true };
      }
      const parsed = JSON.parse(raw) as Partial<GameState>;
      if (!parsed || !Array.isArray(parsed.pets) || parsed.pets.length === 0) {
        return { state: createInitialGameState(now), elapsedSeconds: 0, isFresh: true };
      }
      const defaults = createInitialGameState(now);
      const merged: GameState = {
        ...defaults,
        ...parsed,
        pets: parsed.pets.map((p) => ({
          ...p,
          speciesId: 'dog',
          hatchedAtMs:
            typeof p.hatchedAtMs === 'number'
              ? p.hatchedAtMs
              : p.hatched && p.stage !== 'EGG'
                ? now - Math.max(0, p.ageHours ?? 0) * 3600000
                : null,
        })),
        activeBed: parsed.activeBed ?? defaults.activeBed,
        activeDecor: parsed.activeDecor ?? defaults.activeDecor,
        inventory: {
          ...defaults.inventory,
          ...(parsed.inventory ?? {}),
          items: { ...defaults.inventory.items, ...(parsed.inventory?.items ?? {}) },
          unlockedThemes: parsed.inventory?.unlockedThemes?.length
            ? parsed.inventory.unlockedThemes
            : defaults.inventory.unlockedThemes,
          unlockedBeds: parsed.inventory?.unlockedBeds?.length
            ? parsed.inventory.unlockedBeds
            : defaults.inventory.unlockedBeds,
          unlockedDecor: parsed.inventory?.unlockedDecor?.length
            ? parsed.inventory.unlockedDecor
            : defaults.inventory.unlockedDecor,
        },
        sitter: {
          ...defaults.sitter,
          ...(parsed.sitter ?? {}),
        },
        settings: {
          ...defaults.settings,
          ...(parsed.settings ?? {}),
        },
        highScores: {
          ...defaults.highScores,
          ...(parsed.highScores ?? {}),
        },
      };

      const lastSaved = typeof merged.lastSavedAt === 'number' ? merged.lastSavedAt : now;
      const elapsedSeconds = Math.max(0, (now - lastSaved) / 1000);
      return { state: merged, elapsedSeconds, isFresh: false };
    } catch {
      return { state: createInitialGameState(now), elapsedSeconds: 0, isFresh: true };
    }
  },

  save(state: GameState): void {
    try {
      const payload: GameState = {
        ...state,
        lastSavedAt: Date.now(),
      };
      window.localStorage.setItem(BALANCE.SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota/storage errors silently in restricted browsing modes
    }
  },

  exportJson(state: GameState): string {
    return JSON.stringify({ ...state, lastSavedAt: Date.now() }, null, 2);
  },

  reset(): GameState {
    const fresh = createInitialGameState(Date.now());
    this.save(fresh);
    return fresh;
  },
};
