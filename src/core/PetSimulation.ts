import {
  BALANCE,
  FOOD_CATALOG,
  PET_BEDS,
  ROOM_DECOR,
  createDailyGoals,
  getEffectiveFoodRestore,
  getFoodItem,
  getRoomTheme,
  getTodayKey,
} from './BalanceConfig';
import { computeMoodTier } from './BehaviorEngine';
import type {
  EvolutionStage,
  GameState,
  JournalEntry,
  OfflineSummary,
  PetBedId,
  PetData,
  PetWant,
  QualityPreset,
  RoomDecorId,
  RoomThemeId,
  SpeciesId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randomPoopDelayHours(): number {
  return BALANCE.POOP_MIN_HOURS + Math.random() * (BALANCE.POOP_MAX_HOURS - BALANCE.POOP_MIN_HOURS);
}

function randomPoopX(existing: number[]): number {
  for (let tries = 0; tries < 10; tries++) {
    const x = 0.15 + Math.random() * 0.7;
    if (Math.abs(x - 0.5) < 0.11) continue; // Keep center clear for sick pet
    if (existing.every((ex) => Math.abs(ex - x) > 0.1)) return x;
  }
  return existing.length % 2 === 0 ? 0.22 + existing.length * 0.05 : 0.78 - existing.length * 0.04;
}

export function createPet(slotIndex: number, name: string, speciesId: SpeciesId = 'dog', now = Date.now()): PetData {
  return {
    id: `pet_${slotIndex}_${now}_${Math.random().toString(36).slice(2, 6)}`,
    slotIndex,
    name: name.trim() || 'Milo',
    speciesId,
    stage: 'EGG',
    createdAt: now,
    lastUpdatedAt: now,
    ageHours: 0,
    eggElapsedSec: 0,
    hatched: false,
    hatchedAtMs: null,

    hunger: 78,
    hygiene: 92,
    happiness: 84,
    energy: 86,
    health: 100,

    sick: false,
    sickDosesRemaining: 0,
    sickSinceMs: null,
    lastEscalationHours: 0,

    sleeping: false,
    poopCount: 0,
    poopPositions: [],
    nextPoopInHours: randomPoopDelayHours(),
    oldestPoopHours: 0,
    lowHungerHours: 0,

    ownedCareCount: 0,
    currentWant: null,
    lastGreetingAt: now,
    moodHistory: ['HAPPY'],
    totalFeeds: 0,
    totalCleans: 0,
    totalPets: 0,
    totalGamesPlayed: 0,
  };
}

export function createInitialGameState(now = Date.now()): GameState {
  const today = getTodayKey(now);
  const starterPet = createPet(0, 'Milo', 'dog', now);
  return {
    version: BALANCE.SAVE_VERSION,
    coins: BALANCE.STARTING_COINS,
    activeSlot: 0,
    maxSlots: BALANCE.MAX_PET_SLOTS,
    pets: [starterPet],
    activeTheme: 'meadow',
    activeBed: 'none',
    activeDecor: 'none',
    inventory: {
      items: {
        chicken: 1,
        warm_milk: 1,
      },
      unlockedThemes: ['meadow'],
      unlockedBeds: ['none'],
      unlockedDecor: ['none'],
    },
    sitter: {
      activeUntilMs: null,
      hiresToday: 0,
      lastHireDateKey: today,
    },
    goalsDateKey: today,
    dailyGoals: createDailyGoals(),
    checkInStreak: 1,
    lastCheckInDateKey: today,
    unlockedAlbumIds: [],
    journal: [
      {
        id: `j_init_${now}`,
        timestamp: now,
        petName: starterPet.name,
        category: 'adopt',
        message: `A warm spotted egg arrived for ${starterPet.name}. Watch closely—it hatches in 15 seconds!`,
      },
    ],
    settings: {
      quality: 'HIGH',
      soundEnabled: true,
      reducedMotion: false,
      showThoughtBubbles: true,
    },
    highScores: {
      boneCatch: 0,
      fetchJump: 0,
    },
    lastSavedAt: now,
  };
}

function addJournal(state: GameState, entry: Omit<JournalEntry, 'id'>): GameState {
  const next: JournalEntry = {
    ...entry,
    id: `j_${entry.timestamp}_${Math.random().toString(36).slice(2, 6)}`,
  };
  return {
    ...state,
    journal: [next, ...state.journal].slice(0, 60),
  };
}

function unlockAlbum(state: GameState, id: string): GameState {
  if (state.unlockedAlbumIds.includes(id)) return state;
  return {
    ...state,
    unlockedAlbumIds: [...state.unlockedAlbumIds, id],
  };
}

function bumpGoal(state: GameState, goalId: string, amount = 1): GameState {
  return {
    ...state,
    dailyGoals: state.dailyGoals.map((g) =>
      g.id === goalId && !g.claimed
        ? { ...g, progress: Math.min(g.target, g.progress + amount) }
        : g
    ),
  };
}

export function getActivePet(state: GameState): PetData {
  return state.pets.find((p) => p.slotIndex === state.activeSlot) ?? state.pets[0];
}

export function updatePet(state: GameState, petId: string, updater: (p: PetData) => PetData): GameState {
  return {
    ...state,
    pets: state.pets.map((p) => (p.id === petId ? updater(p) : p)),
  };
}

export function isSitterActive(state: GameState, now = Date.now()): boolean {
  return state.sitter.activeUntilMs !== null && state.sitter.activeUntilMs > now;
}

export function getHygieneCap(poopCount: number): number {
  return Math.max(BALANCE.FLOOR_HYGIENE, 100 - poopCount * BALANCE.POOP_HYGIENE_CAP_PENALTY);
}

export function getPetAgeYears(pet: PetData): number {
  if (pet.stage === 'EGG' || !pet.hatched) return 0;
  return Math.floor(Math.max(0, pet.ageHours) / BALANCE.HOURS_PER_YEAR);
}

export function formatPetAgeYears(pet: PetData): string {
  if (pet.stage === 'EGG' || !pet.hatched) return 'Egg';
  const years = getPetAgeYears(pet);
  return `${years} yr${years === 1 ? '' : 's'}`;
}

/**
 * Computes a contextual thought-bubble want/request for the pet.
 */
export function evaluatePetWant(pet: PetData, now = Date.now()): PetWant | null {
  if (pet.stage === 'EGG' || pet.sleeping) return null;
  if (pet.sick) {
    return {
      id: `want_med_${pet.id}`,
      kind: 'medicine',
      label: `Needs ${pet.sickDosesRemaining} dose${pet.sickDosesRemaining === 1 ? '' : 's'}`,
      createdAt: now,
      rewardCoins: 10,
    };
  }
  if (pet.poopCount > 0) {
    return {
      id: `want_clean_${pet.id}`,
      kind: 'clean',
      label: 'Sweep up mess',
      createdAt: now,
      rewardCoins: 8,
    };
  }
  if (pet.energy < 30) {
    return {
      id: `want_sleep_${pet.id}`,
      kind: 'sleep',
      label: 'Time for a nap',
      createdAt: now,
      rewardCoins: 6,
    };
  }
  if (pet.hunger < 55) {
    const pick = pet.hunger < 38 ? FOOD_CATALOG.find((f) => f.id === 'chicken') : FOOD_CATALOG.find((f) => f.id === 'rice_ball');
    return {
      id: `want_snack_${pick?.id ?? 'plain_cracker'}`,
      kind: 'snack',
      targetItemId: pick?.id,
      label: pick ? `Craving ${pick.name}` : 'Wants a snack',
      createdAt: now,
      rewardCoins: 8,
    };
  }
  if (pet.happiness < 60) {
    return {
      id: `want_play_${pet.id}`,
      kind: 'play',
      label: 'Play in Arcade',
      createdAt: now,
      rewardCoins: 10,
    };
  }
  // Keep an existing gentle drink/treat want if still fresh
  if (pet.currentWant && now - pet.currentWant.createdAt < 1000 * 60 * 10) {
    return pet.currentWant;
  }
  const drinks = ['warm_milk', 'berry_juice', 'herbal_tea'];
  const drinkId = drinks[Math.floor((now / 60000) % drinks.length)];
  const drink = getFoodItem(drinkId);
  return {
    id: `want_drink_${drinkId}`,
    kind: 'drink',
    targetItemId: drinkId,
    label: drink ? `Would love ${drink.name}` : 'Wants a sip',
    createdAt: now,
    rewardCoins: 6,
  };
}

function checkEvolution(pet: PetData): { pet: PetData; evolvedTo: EvolutionStage | null } {
  if (!pet.hatched || pet.stage === 'EGG') return { pet, evolvedTo: null };
  let target: EvolutionStage = pet.stage;
  if (pet.stage === 'BABY' && pet.ageHours >= BALANCE.TEEN_AGE_HOURS) target = 'TEEN';
  if ((pet.stage === 'BABY' || pet.stage === 'TEEN') && pet.ageHours >= BALANCE.ADULT_AGE_HOURS) target = 'ADULT';
  if (target !== pet.stage) {
    return {
      pet: { ...pet, stage: target },
      evolvedTo: target,
    };
  }
  return { pet, evolvedTo: null };
}

/**
 * Pure simulation step for elapsed seconds (handles both real-time ticks and offline return up to 24h cap).
 */
export function advanceSimulation(
  state: GameState,
  elapsedSecondsRaw: number,
  now = Date.now(),
  isOfflineCatchup = false
): {
  state: GameState;
  summary: OfflineSummary | null;
  hatchedPetIds: string[];
  birthdayPets: Array<{ id: string; name: string; years: number }>;
} {
  let nextState = syncDailyResets(state, now);
  const rawHours = Math.max(0, elapsedSecondsRaw / 3600);
  const cappedHours = Math.min(BALANCE.MAX_OFFLINE_HOURS, rawHours);

  // Calculate exact sitter coverage across the capped elapsed window [startMs, now]
  const startMs = now - cappedHours * 3600 * 1000;
  const activeUntilMs = nextState.sitter.activeUntilMs;
  let pausedHours = 0;
  let decayHours = cappedHours;
  let sitterStillActive = false;

  if (activeUntilMs !== null) {
    if (activeUntilMs >= now) {
      pausedHours = cappedHours;
      decayHours = 0;
      sitterStillActive = true;
    } else if (activeUntilMs > startMs) {
      pausedHours = (activeUntilMs - startMs) / 3600000;
      decayHours = Math.max(0, (now - activeUntilMs) / 3600000);
      // Clear expired sitter timer once time has passed it
      nextState = {
        ...nextState,
        sitter: { ...nextState.sitter, activeUntilMs: null },
      };
    } else {
      nextState = {
        ...nextState,
        sitter: { ...nextState.sitter, activeUntilMs: null },
      };
    }
  }

  let totalHungerLost = 0;
  let totalPoopSpawned = 0;
  let anyBecameSick = false;
  let totalEscalated = 0;
  let totalEnergyRecovered = 0;
  const hatchedPetIds: string[] = [];
  const birthdayPets: Array<{ id: string; name: string; years: number }> = [];

  const updatedPets = nextState.pets.map((origPet) => {
    let pet = { ...origPet, poopPositions: [...origPet.poopPositions] };

    // Handle Egg Stage timer (10s wait + 5s crack/hatch)
    if (pet.stage === 'EGG') {
      pet.eggElapsedSec += elapsedSecondsRaw;
      if (pet.eggElapsedSec >= BALANCE.EGG_TOTAL_SECONDS) {
        pet.stage = 'BABY';
        pet.hatched = true;
        pet.hatchedAtMs = now;
        pet.ageHours = 0;
        pet.eggElapsedSec = BALANCE.EGG_TOTAL_SECONDS;
        pet.lastUpdatedAt = now;
        pet.currentWant = evaluatePetWant(pet, now);
        hatchedPetIds.push(pet.id);
      } else {
        pet.lastUpdatedAt = now;
      }
      return pet;
    }

    // Real-world aging (NOT capped at 24h; 1 real day = 1 game year; birthday fires at hatch time)
    if (typeof pet.hatchedAtMs !== 'number') {
      pet.hatchedAtMs = now - Math.max(0, pet.ageHours) * 3600000;
    }
    const beforeYears = Math.floor(Math.max(0, pet.ageHours) / BALANCE.HOURS_PER_YEAR);
    const wallAgeHours = Math.max(0, (now - pet.hatchedAtMs) / 3600000);
    pet.ageHours = Math.max(pet.ageHours, wallAgeHours);
    const afterYears = Math.floor(Math.max(0, pet.ageHours) / BALANCE.HOURS_PER_YEAR);
    if (afterYears > beforeYears) {
      birthdayPets.push({ id: pet.id, name: pet.name, years: afterYears });
    }

    // Pet Sitter pauses decay only for the time it covered; apply decay to time after expiry
    if (decayHours > 0) {
      // Simulate in 0.1h slices for accurate threshold triggering (poop -> sick, hunger < 40 -> sick)
      const sliceSize = decayHours > 0.25 ? 0.1 : decayHours;
      let remaining = decayHours;

      while (remaining > 1e-6) {
        const dtH = Math.min(sliceSize, remaining);
        remaining -= dtH;

        const baseHungerRate = BALANCE.HUNGER_DECAY_PER_HOUR[pet.stage];
        const hungerRate = pet.sleeping ? baseHungerRate * BALANCE.SLEEP_HUNGER_MULTIPLIER : baseHungerRate;
        const beforeHunger = pet.hunger;
        pet.hunger = clamp(pet.hunger - hungerRate * dtH, BALANCE.FLOOR_HUNGER, 100);
        totalHungerLost += Math.max(0, beforeHunger - pet.hunger);

        // Poop spawning (1 every 5-7 hours, max 4)
        pet.nextPoopInHours -= dtH;
        if (pet.nextPoopInHours <= 0 && pet.poopCount < BALANCE.MAX_POOPS) {
          pet.poopCount += 1;
          pet.poopPositions.push(randomPoopX(pet.poopPositions));
          pet.nextPoopInHours = randomPoopDelayHours();
          totalPoopSpawned += 1;
        }

        // Hygiene decay + poop cap
        const hygieneCap = getHygieneCap(pet.poopCount);
        pet.hygiene = clamp(
          Math.min(hygieneCap, pet.hygiene - BALANCE.HYGIENE_DECAY_PER_HOUR * dtH),
          BALANCE.FLOOR_HYGIENE,
          hygieneCap
        );

        // Happiness decay
        pet.happiness = clamp(pet.happiness - BALANCE.HAPPINESS_DECAY_PER_HOUR * dtH, BALANCE.FLOOR_HAPPINESS, 100);

        // Energy decay or Sleep recovery
        if (pet.sleeping) {
          const beforeEnergy = pet.energy;
          pet.energy = clamp(pet.energy + BALANCE.SLEEP_ENERGY_RECOVERY_PER_HOUR * dtH, BALANCE.FLOOR_ENERGY, 100);
          totalEnergyRecovered += Math.max(0, pet.energy - beforeEnergy);
        } else {
          pet.energy = clamp(pet.energy - BALANCE.ENERGY_DECAY_PER_HOUR * dtH, BALANCE.FLOOR_ENERGY, 100);
        }

        // Poop sit timer -> sickness at 90 min (1.5h)
        if (pet.poopCount > 0) {
          pet.oldestPoopHours += dtH;
        } else {
          pet.oldestPoopHours = 0;
        }

        // Low hunger timer -> sickness at 3.0h below 40
        if (pet.hunger < BALANCE.LOW_HUNGER_THRESHOLD) {
          pet.lowHungerHours += dtH;
        } else {
          pet.lowHungerHours = 0;
        }

        // Trigger sickness
        if (
          !pet.sick &&
          (pet.oldestPoopHours >= BALANCE.POOP_SICK_HOURS ||
            pet.lowHungerHours >= BALANCE.LOW_HUNGER_SICK_HOURS)
        ) {
          pet.sick = true;
          pet.sickDosesRemaining = 1;
          pet.sickSinceMs = now;
          pet.lastEscalationHours = 0;
          pet.health = Math.min(pet.health, BALANCE.SICK_INITIAL_MAX_HEALTH);
          pet.health = Math.max(BALANCE.FLOOR_HEALTH, pet.health);
          anyBecameSick = true;
        }

        // Sickness progression & escalation (dose 2 at 6h, dose 3 at 24h)
        if (pet.sick) {
          pet.health = clamp(pet.health - BALANCE.SICK_HEALTH_DECAY_PER_HOUR * dtH, BALANCE.FLOOR_HEALTH, 100);
          pet.lastEscalationHours += dtH;
          if (pet.sickDosesRemaining === 1 && pet.lastEscalationHours >= BALANCE.SICK_ESCALATION_DOSE_2_HOURS) {
            pet.sickDosesRemaining = 2;
            totalEscalated += 1;
          } else if (
            pet.sickDosesRemaining === 2 &&
            pet.lastEscalationHours >= BALANCE.SICK_ESCALATION_DOSE_3_HOURS
          ) {
            pet.sickDosesRemaining = 3;
            totalEscalated += 1;
          }
        }
      }
    }

    pet.currentWant = evaluatePetWant(pet, now);
    pet.lastUpdatedAt = now;
    return pet;
  });

  nextState = {
    ...nextState,
    pets: updatedPets,
    lastSavedAt: now,
  };

  // Log hatch events
  for (const petId of hatchedPetIds) {
    const p = nextState.pets.find((item) => item.id === petId);
    if (p) {
      nextState = unlockAlbum(nextState, 'first_hatch');
      nextState = addJournal(nextState, {
        timestamp: now,
        petName: p.name,
        category: 'hatch',
        message: `${p.name} hatched into a healthy Baby Pup!`,
      });
    }
  }

  // Log birthday milestones (without revealing hidden evolution timing)
  for (const b of birthdayPets) {
    nextState = addJournal(nextState, {
      timestamp: now,
      petName: b.name,
      category: 'evolve',
      message: `Happy Birthday! ${b.name} turned ${b.years} year${b.years === 1 ? '' : 's'} old today!`,
    });
  }

  // Check evolution for all hatched pets
  nextState = {
    ...nextState,
    pets: nextState.pets.map((p) => {
      const res = checkEvolution(p);
      if (res.evolvedTo) {
        if (res.evolvedTo === 'TEEN') nextState = unlockAlbum(nextState, 'reach_teen');
        if (res.evolvedTo === 'ADULT') nextState = unlockAlbum(nextState, 'reach_adult');
        nextState = addJournal(nextState, {
          timestamp: now,
          petName: p.name,
          category: 'evolve',
          message: `${p.name} evolved into the ${res.evolvedTo} stage!`,
        });
      }
      return res.pet;
    }),
  };

  const summary: OfflineSummary | null =
    isOfflineCatchup && rawHours >= 0.08 // Show return summary if away >= ~5 minutes
      ? {
          elapsedHours: rawHours,
          cappedHours,
          sitterPaused: sitterStillActive || (pausedHours > 0 && decayHours === 0),
          hungerLost: Math.round(totalHungerLost),
          poopSpawned: totalPoopSpawned,
          becameSick: anyBecameSick,
          escalatedDoses: totalEscalated,
          energyRecovered: Math.round(totalEnergyRecovered),
        }
      : null;

  return { state: nextState, summary, hatchedPetIds, birthdayPets };
}

export function syncDailyResets(state: GameState, now = Date.now()): GameState {
  const today = getTodayKey(now);
  let next = state;

  if (next.goalsDateKey !== today) {
    next = {
      ...next,
      goalsDateKey: today,
      dailyGoals: createDailyGoals(),
    };
  }

  if (next.sitter.lastHireDateKey !== today) {
    next = {
      ...next,
      sitter: {
        ...next.sitter,
        hiresToday: 0,
        lastHireDateKey: today,
      },
    };
  }

  if (next.lastCheckInDateKey !== today) {
    const yesterday = getTodayKey(now - 86400000);
    const streak = next.lastCheckInDateKey === yesterday ? next.checkInStreak + 1 : 1;
    const bonus = Math.min(40, 10 + streak * 5);
    next = {
      ...next,
      checkInStreak: streak,
      lastCheckInDateKey: today,
      coins: next.coins + bonus,
    };
    next = addJournal(next, {
      timestamp: now,
      petName: getActivePet(next).name,
      category: 'goal',
      message: `Daily check-in streak ${streak}! Earned +${bonus} coins.`,
    });
  }

  return next;
}

export function feedPet(
  state: GameState,
  itemId: string,
  now = Date.now()
): { state: GameState; ok: boolean; reason?: string; restored?: number; fulfilledWant?: boolean } {
  const pet = getActivePet(state);
  const item = getFoodItem(itemId);
  if (!item) return { state, ok: false, reason: 'Item not found.' };
  if (pet.stage === 'EGG') return { state, ok: false, reason: 'Wait for your egg to hatch first!' };
  if (pet.sleeping) return { state, ok: false, reason: `${pet.name} is sleeping right now.` };

  const ownedCount = state.inventory.items[itemId] ?? 0;
  let nextInventory = state.inventory;
  if (!item.free) {
    if (ownedCount <= 0) {
      return { state, ok: false, reason: `Out of ${item.name}. Pick one up in the Shop!` };
    }
    nextInventory = {
      ...state.inventory,
      items: {
        ...state.inventory.items,
        [itemId]: ownedCount - 1,
      },
    };
  }

  const restore = getEffectiveFoodRestore(item, pet.stage);
  const fulfilledWant =
    pet.currentWant !== null &&
    (pet.currentWant.targetItemId === itemId ||
      (pet.currentWant.kind === item.category && !pet.currentWant.targetItemId));

  let next = {
    ...state,
    inventory: nextInventory,
    coins: fulfilledWant ? state.coins + (pet.currentWant?.rewardCoins ?? 0) : state.coins,
  };

  next = updatePet(next, pet.id, (p) => {
    const nextHunger = clamp(p.hunger + restore, 0, 100);
    return {
      ...p,
      hunger: nextHunger,
      happiness: clamp(
        p.happiness + item.happinessBonus + (fulfilledWant ? BALANCE.WANT_FULFILL_BONUS_HAPPINESS : 0),
        BALANCE.FLOOR_HAPPINESS,
        100
      ),
      energy: clamp(p.energy + item.energyBonus, BALANCE.FLOOR_ENERGY, 100),
      lowHungerHours: nextHunger >= BALANCE.LOW_HUNGER_THRESHOLD ? 0 : p.lowHungerHours,
      totalFeeds: p.totalFeeds + 1,
      currentWant: fulfilledWant ? null : p.currentWant,
      lastUpdatedAt: now,
    };
  });

  next = bumpGoal(next, 'feed_3', 1);
  if (!item.free) next = unlockAlbum(next, 'first_treat');
  next = addJournal(next, {
    timestamp: now,
    petName: pet.name,
    category: 'care',
    message: `Served ${item.name} (+${restore} hunger)${fulfilledWant ? ' · Want fulfilled!' : ''}`,
  });

  return { state: next, ok: true, restored: restore, fulfilledWant };
}

export function cleanPoop(
  state: GameState,
  now = Date.now()
): { state: GameState; ok: boolean; cleanedCount: number; remainingPoop: number; firstClearBonus: boolean } {
  const pet = getActivePet(state);
  if (pet.stage === 'EGG') return { state, ok: false, cleanedCount: 0, remainingPoop: 0, firstClearBonus: false };
  if (pet.poopCount <= 0) return { state, ok: false, cleanedCount: 0, remainingPoop: 0, firstClearBonus: false };

  const remainingPoop = Math.max(0, pet.poopCount - 1);
  const allClean = remainingPoop === 0;
  const firstClearBonus = allClean && pet.totalCleans === 0;
  const cleanedCount = 1;
  const fulfilledWant = allClean && pet.currentWant?.kind === 'clean';
  const nextPositions =
    pet.poopPositions.length > 0 ? pet.poopPositions.slice(0, -1) : [];

  let next = updatePet(state, pet.id, (p) => ({
    ...p,
    poopCount: remainingPoop,
    poopPositions: nextPositions,
    oldestPoopHours: allClean ? 0 : p.oldestPoopHours,
    hygiene: clamp(p.hygiene + 35, BALANCE.FLOOR_HYGIENE, 100),
    happiness: clamp(
      p.happiness + (firstClearBonus ? BALANCE.FIRST_CLEAN_HAPPINESS_BONUS : 4),
      BALANCE.FLOOR_HAPPINESS,
      100
    ),
    totalCleans: p.totalCleans + 1,
    currentWant: fulfilledWant ? null : p.currentWant,
    lastUpdatedAt: now,
  }));

  if (fulfilledWant) {
    next = { ...next, coins: next.coins + (pet.currentWant?.rewardCoins ?? 8) };
  }
  next = bumpGoal(next, 'clean_1', 1);
  next = unlockAlbum(next, 'first_clean');
  next = addJournal(next, {
    timestamp: now,
    petName: pet.name,
    category: 'care',
    message: allClean
      ? `Swept the last mess spotless${firstClearBonus ? ' (+10 first-clear happiness!)' : ''}.`
      : `Swept 1 mess (${remainingPoop} left).`,
  });

  return { state: next, ok: true, cleanedCount, remainingPoop, firstClearBonus };
}

export function giveMedicine(
  state: GameState,
  now = Date.now()
): { state: GameState; ok: boolean; cured: boolean; remaining: number; reason?: string } {
  const pet = getActivePet(state);
  if (pet.stage === 'EGG') return { state, ok: false, cured: false, remaining: 0, reason: 'Egg does not need medicine.' };
  if (!pet.sick) return { state, ok: false, cured: false, remaining: 0, reason: `${pet.name} feels healthy!` };

  const remaining = Math.max(0, pet.sickDosesRemaining - 1);
  const cured = remaining === 0;

  let next = updatePet(state, pet.id, (p) => ({
    ...p,
    health: cured ? 100 : clamp(p.health + BALANCE.MEDICINE_HEALTH_RESTORE, BALANCE.FLOOR_HEALTH, 100),
    energy: clamp(p.energy + BALANCE.MEDICINE_ENERGY_RESTORE, BALANCE.FLOOR_ENERGY, 100),
    sick: !cured,
    sickDosesRemaining: remaining,
    sickSinceMs: cured ? null : p.sickSinceMs,
    lastEscalationHours: 0,
    oldestPoopHours: cured ? 0 : p.oldestPoopHours,
    lowHungerHours: cured ? 0 : p.lowHungerHours,
    currentWant: cured && p.currentWant?.kind === 'medicine' ? null : p.currentWant,
    lastUpdatedAt: now,
  }));

  if (cured) {
    next = unlockAlbum(next, 'first_cure');
    next = addJournal(next, {
      timestamp: now,
      petName: pet.name,
      category: 'sick',
      message: `${pet.name} recovered completely! Health restored to 100.`,
    });
  } else {
    next = addJournal(next, {
      timestamp: now,
      petName: pet.name,
      category: 'sick',
      message: `Gave medicine dose (+25 health, +10 energy). ${remaining} dose${remaining === 1 ? '' : 's'} left.`,
    });
  }

  return { state: next, ok: true, cured, remaining };
}

export function toggleSleep(state: GameState, now = Date.now()): { state: GameState; sleeping: boolean; reason?: string } {
  const pet = getActivePet(state);
  if (pet.stage === 'EGG') return { state, sleeping: false, reason: 'Your egg is already resting!' };
  const sleeping = !pet.sleeping;
  const fulfilledWant = sleeping && pet.currentWant?.kind === 'sleep';
  let next = updatePet(state, pet.id, (p) => ({
    ...p,
    sleeping,
    currentWant: fulfilledWant ? null : p.currentWant,
    lastUpdatedAt: now,
  }));
  if (fulfilledWant) {
    next = { ...next, coins: next.coins + (pet.currentWant?.rewardCoins ?? 6) };
  }
  return { state: next, sleeping };
}

export function patPet(state: GameState, now = Date.now()): GameState {
  const pet = getActivePet(state);
  if (pet.stage === 'EGG' || pet.sleeping) return state;

  let next = updatePet(state, pet.id, (p) => ({
    ...p,
    happiness: clamp(p.happiness + (p.sick ? 2 : BALANCE.PET_TOUCH_HAPPINESS), BALANCE.FLOOR_HAPPINESS, 100),
    totalPets: p.totalPets + 1,
    moodHistory: [...p.moodHistory.slice(-11), computeMoodTier(p)],
    lastUpdatedAt: now,
  }));

  if (!pet.sick) {
    next = { ...next, coins: next.coins + BALANCE.PET_TOUCH_COINS };
  }
  next = bumpGoal(next, 'pet_5', 1);
  return next;
}

export function hirePetSitter(
  state: GameState,
  now = Date.now()
): { state: GameState; ok: boolean; reason?: string } {
  const synced = syncDailyResets(state, now);
  if (synced.sitter.hiresToday >= BALANCE.SITTER_MAX_HIRES_PER_DAY) {
    return { state: synced, ok: false, reason: 'Daily limit reached (3 hires/day).' };
  }
  if (synced.coins < BALANCE.SITTER_COST) {
    return { state: synced, ok: false, reason: `Need ${BALANCE.SITTER_COST} coins.` };
  }
  const baseMs = Math.max(now, synced.sitter.activeUntilMs ?? now);
  const activeUntilMs = baseMs + BALANCE.SITTER_DURATION_HOURS * 3600 * 1000;
  let next: GameState = {
    ...synced,
    coins: synced.coins - BALANCE.SITTER_COST,
    sitter: {
      ...synced.sitter,
      activeUntilMs,
      hiresToday: synced.sitter.hiresToday + 1,
      lastHireDateKey: getTodayKey(now),
    },
  };
  next = addJournal(next, {
    timestamp: now,
    petName: getActivePet(next).name,
    category: 'sitter',
    message: `Pet Sitter hired for 3 hours. All needs stay steady!`,
  });
  return { state: next, ok: true };
}

export function sendSitterHome(state: GameState): GameState {
  return {
    ...state,
    sitter: {
      ...state.sitter,
      activeUntilMs: null,
    },
  };
}

export function buyShopItem(
  state: GameState,
  kind: 'food' | 'theme' | 'bed' | 'decor',
  id: string,
  now = Date.now()
): { state: GameState; ok: boolean; reason?: string } {
  if (kind === 'food') {
    const item = getFoodItem(id);
    if (!item || item.free) return { state, ok: false, reason: 'Item unavailable.' };
    if (state.coins < item.price) return { state, ok: false, reason: `Need ${item.price} coins.` };
    let next: GameState = {
      ...state,
      coins: state.coins - item.price,
      inventory: {
        ...state.inventory,
        items: {
          ...state.inventory.items,
          [id]: (state.inventory.items[id] ?? 0) + 1,
        },
      },
    };
    next = addJournal(next, {
      timestamp: now,
      petName: getActivePet(next).name,
      category: 'shop',
      message: `Bought ${item.name} for ${item.price} coins.`,
    });
    return { state: next, ok: true };
  }

  if (kind === 'theme') {
    const theme = getRoomTheme(id);
    if (state.inventory.unlockedThemes.includes(theme.id)) {
      return { state: { ...state, activeTheme: theme.id }, ok: true };
    }
    if (state.coins < theme.price) return { state, ok: false, reason: `Need ${theme.price} coins.` };
    let next: GameState = {
      ...state,
      coins: state.coins - theme.price,
      activeTheme: theme.id,
      inventory: {
        ...state.inventory,
        unlockedThemes: [...state.inventory.unlockedThemes, theme.id],
      },
    };
    next = unlockAlbum(next, 'room_decorator');
    next = addJournal(next, {
      timestamp: now,
      petName: getActivePet(next).name,
      category: 'shop',
      message: `Unlocked room theme: ${theme.name}!`,
    });
    return { state: next, ok: true };
  }

  if (kind === 'bed') {
    const bed = PET_BEDS.find((b) => b.id === id);
    if (!bed) return { state, ok: false, reason: 'Bed not found.' };
    if (state.inventory.unlockedBeds.includes(bed.id)) {
      return { state: { ...state, activeBed: bed.id }, ok: true };
    }
    if (state.coins < bed.price) return { state, ok: false, reason: `Need ${bed.price} coins.` };
    let next: GameState = {
      ...state,
      coins: state.coins - bed.price,
      activeBed: bed.id,
      inventory: {
        ...state.inventory,
        unlockedBeds: [...state.inventory.unlockedBeds, bed.id],
      },
    };
    next = unlockAlbum(next, 'room_decorator');
    next = addJournal(next, {
      timestamp: now,
      petName: getActivePet(next).name,
      category: 'shop',
      message: `Unlocked bed: ${bed.name}!`,
    });
    return { state: next, ok: true };
  }

  const decor = ROOM_DECOR.find((d) => d.id === id);
  if (!decor) return { state, ok: false, reason: 'Decor not found.' };
  if (state.inventory.unlockedDecor.includes(decor.id)) {
    return { state: { ...state, activeDecor: decor.id }, ok: true };
  }
  if (state.coins < decor.price) return { state, ok: false, reason: `Need ${decor.price} coins.` };
  let next: GameState = {
    ...state,
    coins: state.coins - decor.price,
    activeDecor: decor.id,
    inventory: {
      ...state.inventory,
      unlockedDecor: [...state.inventory.unlockedDecor, decor.id],
    },
  };
  next = unlockAlbum(next, 'room_decorator');
  next = addJournal(next, {
    timestamp: now,
    petName: getActivePet(next).name,
    category: 'shop',
    message: `Unlocked room decor: ${decor.name}!`,
  });
  return { state: next, ok: true };
}

export function setActiveTheme(state: GameState, themeId: RoomThemeId): GameState {
  if (!state.inventory.unlockedThemes.includes(themeId)) return state;
  return { ...state, activeTheme: themeId };
}

export function setActiveBed(state: GameState, bedId: PetBedId): GameState {
  if (!state.inventory.unlockedBeds.includes(bedId)) return state;
  return { ...state, activeBed: bedId };
}

export function setActiveDecor(state: GameState, decorId: RoomDecorId): GameState {
  if (!state.inventory.unlockedDecor.includes(decorId)) return state;
  return { ...state, activeDecor: decorId };
}

export function claimGoal(state: GameState, goalId: string, now = Date.now()): { state: GameState; ok: boolean; reward: number } {
  const goal = state.dailyGoals.find((g) => g.id === goalId);
  if (!goal || goal.claimed || goal.progress < goal.target) return { state, ok: false, reward: 0 };
  let next: GameState = {
    ...state,
    coins: state.coins + goal.rewardCoins,
    dailyGoals: state.dailyGoals.map((g) => (g.id === goalId ? { ...g, claimed: true } : g)),
  };
  next = addJournal(next, {
    timestamp: now,
    petName: getActivePet(next).name,
    category: 'goal',
    message: `Claimed goal "${goal.title}" (+${goal.rewardCoins} coins).`,
  });
  return { state: next, ok: true, reward: goal.rewardCoins };
}

export function adoptPetInSlot(
  state: GameState,
  slotIndex: number,
  name: string,
  speciesId: SpeciesId = 'dog',
  now = Date.now()
): { state: GameState; ok: boolean; reason?: string } {
  if (slotIndex < 0 || slotIndex >= state.maxSlots) return { state, ok: false, reason: 'Invalid slot.' };
  if (state.pets.some((p) => p.slotIndex === slotIndex)) {
    return { state: { ...state, activeSlot: slotIndex }, ok: true };
  }
  const cost = BALANCE.ADOPT_SLOT_COSTS[slotIndex] ?? 100;
  if (state.coins < cost) return { state, ok: false, reason: `Need ${cost} coins to adopt.` };
  const newPet = createPet(slotIndex, name, speciesId, now);
  let next: GameState = {
    ...state,
    coins: state.coins - cost,
    activeSlot: slotIndex,
    pets: [...state.pets, newPet],
  };
  next = unlockAlbum(next, 'second_pet');
  next = addJournal(next, {
    timestamp: now,
    petName: newPet.name,
    category: 'adopt',
    message: `Adopted a new egg in Slot ${slotIndex + 1}: ${newPet.name}!`,
  });
  return { state: next, ok: true };
}

export function renameActivePet(state: GameState, newName: string): GameState {
  const clean = newName.trim().slice(0, 14);
  if (!clean) return state;
  const pet = getActivePet(state);
  return updatePet(state, pet.id, (p) => ({ ...p, name: clean }));
}

export function completeMiniGame(
  state: GameState,
  game: 'boneCatch' | 'fetchJump',
  score: number,
  now = Date.now()
): { state: GameState; coinsEarned: number; isNewBest: boolean } {
  const pet = getActivePet(state);
  const coinsEarned = Math.max(4, Math.min(45, Math.round(score * 2.5)));
  const happinessGain = Math.min(24, 6 + Math.round(score * 1.1));
  const energyCost = 6;
  const isNewBest = score > state.highScores[game];

  let next: GameState = {
    ...state,
    coins: state.coins + coinsEarned,
    highScores: {
      ...state.highScores,
      [game]: Math.max(state.highScores[game], score),
    },
  };

  next = updatePet(next, pet.id, (p) => ({
    ...p,
    happiness: clamp(p.happiness + happinessGain, BALANCE.FLOOR_HAPPINESS, 100),
    energy: clamp(p.energy - energyCost, BALANCE.FLOOR_ENERGY, 100),
    totalGamesPlayed: p.totalGamesPlayed + 1,
    currentWant: p.currentWant?.kind === 'play' ? null : p.currentWant,
    lastUpdatedAt: now,
  }));

  next = bumpGoal(next, 'play_1', 1);
  next = unlockAlbum(next, 'arcade_play');
  if (score >= 12) next = unlockAlbum(next, 'arcade_star');
  next = addJournal(next, {
    timestamp: now,
    petName: pet.name,
    category: 'game',
    message: `${game === 'boneCatch' ? 'Bone Catch' : 'Fetch Jump'}: scored ${score} (+${coinsEarned} coins)${isNewBest ? ' · New best!' : ''}`,
  });

  return { state: next, coinsEarned, isNewBest };
}

export function setQualityPreset(state: GameState, quality: QualityPreset): GameState {
  return {
    ...state,
    settings: {
      ...state.settings,
      quality,
    },
  };
}

export function updateSettings(
  state: GameState,
  patch: Partial<GameState['settings']>
): GameState {
  return {
    ...state,
    settings: {
      ...state.settings,
      ...patch,
    },
  };
}

export function triggerTestSickness(state: GameState, doses: 1 | 2 | 3 = 1, now = Date.now()): GameState {
  const pet = getActivePet(state);
  if (pet.stage === 'EGG') return state;
  const safeDoses: 1 | 2 | 3 = doses === 3 ? 3 : doses === 2 ? 2 : 1;
  let next = updatePet(state, pet.id, (p) => {
    const nextHealth = Math.max(BALANCE.FLOOR_HEALTH, Math.min(p.health, BALANCE.SICK_INITIAL_MAX_HEALTH));
    const updated: PetData = {
      ...p,
      sick: true,
      sickDosesRemaining: safeDoses,
      sickSinceMs: now,
      lastEscalationHours: 0,
      oldestPoopHours: 0,
      lowHungerHours: 0,
      health: nextHealth,
      lastUpdatedAt: now,
    };
    updated.currentWant = evaluatePetWant(updated, now);
    return updated;
  });
  next = addJournal(next, {
    timestamp: now,
    petName: pet.name,
    category: 'sick',
    message: `${pet.name} feels under the weather (${safeDoses} dose${safeDoses === 1 ? '' : 's'} needed).`,
  });
  return next;
}

export function curePetInstantly(state: GameState, now = Date.now()): GameState {
  const pet = getActivePet(state);
  return updatePet(state, pet.id, (p) => {
    const updated: PetData = {
      ...p,
      sick: false,
      sickDosesRemaining: 0,
      sickSinceMs: null,
      lastEscalationHours: 0,
      oldestPoopHours: 0,
      lowHungerHours: 0,
      health: 100,
      lastUpdatedAt: now,
    };
    updated.currentWant = p.currentWant?.kind === 'medicine' ? evaluatePetWant(updated, now) : p.currentWant;
    return updated;
  });
}

export function triggerTestPoop(state: GameState, now = Date.now()): GameState {
  const pet = getActivePet(state);
  if (pet.stage === 'EGG' || pet.poopCount >= BALANCE.MAX_POOPS) return state;
  return updatePet(state, pet.id, (p) => ({
    ...p,
    poopCount: p.poopCount + 1,
    poopPositions: [...p.poopPositions, randomPoopX(p.poopPositions)],
    hygiene: Math.min(p.hygiene, getHygieneCap(p.poopCount + 1)),
    lastUpdatedAt: now,
  }));
}

export function clearTestPoop(state: GameState, now = Date.now()): GameState {
  const pet = getActivePet(state);
  return updatePet(state, pet.id, (p) => ({
    ...p,
    poopCount: 0,
    poopPositions: [],
    oldestPoopHours: 0,
    currentWant: p.currentWant?.kind === 'clean' ? null : p.currentWant,
    lastUpdatedAt: now,
  }));
}

export function setActivePetStat(
  state: GameState,
  stat: 'hunger' | 'hygiene' | 'happiness' | 'energy' | 'health',
  value: number,
  now = Date.now()
): GameState {
  const pet = getActivePet(state);
  const clamped = clamp(Math.round(value), 0, 100);
  return updatePet(state, pet.id, (p) => ({
    ...p,
    [stat]: clamped,
    lowHungerHours: stat === 'hunger' && clamped >= BALANCE.LOW_HUNGER_THRESHOLD ? 0 : p.lowHungerHours,
    lastUpdatedAt: now,
  }));
}

export function setCoins(state: GameState, amount: number): GameState {
  return { ...state, coins: Math.max(0, Math.round(amount)) };
}

export function hatchActiveEggNow(state: GameState, now = Date.now()): GameState {
  const pet = getActivePet(state);
  if (pet.stage !== 'EGG') return state;
  let next = updatePet(state, pet.id, (p) => {
    const hatched: PetData = {
      ...p,
      stage: 'BABY',
      hatched: true,
      hatchedAtMs: now,
      eggElapsedSec: BALANCE.EGG_TOTAL_SECONDS,
      ageHours: 0,
      lastUpdatedAt: now,
    };
    hatched.currentWant = evaluatePetWant(hatched, now);
    return hatched;
  });
  next = unlockAlbum(next, 'first_hatch');
  return next;
}

export function setActivePetStage(
  state: GameState,
  stage: 'BABY' | 'TEEN' | 'ADULT',
  now = Date.now()
): GameState {
  const pet = getActivePet(state);
  return updatePet(state, pet.id, (p) => {
    const ageHours =
      stage === 'BABY'
        ? p.ageHours >= 0 && p.ageHours < BALANCE.TEEN_AGE_HOURS
          ? p.ageHours
          : 0
        : stage === 'TEEN'
          ? p.ageHours >= BALANCE.TEEN_AGE_HOURS && p.ageHours < BALANCE.ADULT_AGE_HOURS
            ? p.ageHours
            : BALANCE.TEEN_AGE_HOURS
          : Math.max(BALANCE.ADULT_AGE_HOURS, p.ageHours);
    const updated: PetData = {
      ...p,
      stage,
      hatched: true,
      hatchedAtMs: now - ageHours * 3600000,
      eggElapsedSec: BALANCE.EGG_TOTAL_SECONDS,
      ageHours,
      lastUpdatedAt: now,
    };
    updated.currentWant = evaluatePetWant(updated, now);
    return updated;
  });
}

export function resetSitterHireCount(state: GameState): GameState {
  return {
    ...state,
    sitter: {
      ...state.sitter,
      hiresToday: 0,
    },
  };
}

export function fastForwardHours(state: GameState, hours: number, now = Date.now()): GameState {
  const shiftMs = hours * 3600 * 1000;
  const shiftedSitterUntil =
    state.sitter.activeUntilMs !== null ? state.sitter.activeUntilMs - shiftMs : null;
  const shiftedState: GameState = {
    ...state,
    sitter: {
      ...state.sitter,
      activeUntilMs: shiftedSitterUntil,
    },
    pets: state.pets.map((p) =>
      p.hatched && p.stage !== 'EGG'
        ? {
            ...p,
            hatchedAtMs:
              (typeof p.hatchedAtMs === 'number' ? p.hatchedAtMs : now - Math.max(0, p.ageHours) * 3600000) -
              shiftMs,
          }
        : p
    ),
  };
  return advanceSimulation(shiftedState, hours * 3600, now, false).state;
}

export function rewardMusicMoment(state: GameState, now = Date.now()): GameState {
  const pet = getActivePet(state);
  if (pet.stage === 'EGG') return state;
  return updatePet(state, pet.id, (p) => ({
    ...p,
    happiness: clamp(p.happiness + (p.sick ? 1 : 4), BALANCE.FLOOR_HAPPINESS, 100),
    energy: p.sleeping ? clamp(p.energy + 3, BALANCE.FLOOR_ENERGY, 100) : p.energy,
    lastUpdatedAt: now,
  }));
}

