export type EvolutionStage = 'EGG' | 'BABY' | 'TEEN' | 'ADULT';

export type SpeciesId = 'dog';

export type MoodTier =
  | 'SLEEPING'
  | 'SICK'
  | 'LOW_ENERGY'
  | 'UNHAPPY'
  | 'NEUTRAL'
  | 'HAPPY';

export type AnimClipId =
  | 'WALK'
  | 'HAPPY_JUMP'
  | 'HUNGRY'
  | 'SICK'
  | 'IDLE_SITTING'
  | 'SLEEPING_FRAME';

export type BehaviorState =
  | 'IDLE_SITTING'
  | 'WALK'
  | 'HAPPY_JUMP'
  | 'HUNGRY'
  | 'SICK'
  | 'SLEEPING'
  | 'GREETING'
  | 'TAP_REACT'
  | 'LOOK_AROUND'
  | 'STRETCH'
  | 'SCRATCH'
  | 'PLAYING';

export type QualityPreset = 'LOW' | 'MEDIUM' | 'HIGH';

export type ConsoleIconId =
  | 'FEED'
  | 'PLAY'
  | 'LEARN'
  | 'MUSIC'
  | 'SHOP'
  | 'HEALTH'
  | 'CLEAN'
  | 'STATS'
  | 'SLEEP'
  | 'SITTER';

export type ConsoleMode =
  | 'HOME'
  | 'FEED'
  | 'PLAY'
  | 'LEARN'
  | 'MUSIC'
  | 'SHOP'
  | 'HEALTH'
  | 'STATS'
  | 'SITTER';

export type TrickId = 'sit' | 'wave' | 'spin' | 'bow';

export type MusicTrackId = 'meadow' | 'lullaby' | 'paws' | 'rain';

export type ActiveScreen =
  | 'HABITAT'
  | 'STATS'
  | 'SHOP'
  | 'ARCADE'
  | 'GOALS'
  | 'JOURNAL'
  | 'ALBUM'
  | 'SETTINGS';

export type CareActionType =
  | 'FEED'
  | 'SLEEP'
  | 'PLAY'
  | 'MEDICINE'
  | 'CLEAN'
  | 'STATS'
  | 'SHOP';

export type RoomThemeId = 'meadow' | 'bedroom' | 'park' | 'cabin';

export type PetBedId = 'none' | 'cushion' | 'basket' | 'cloud' | 'castle';

export type RoomDecorId = 'none' | 'plant' | 'lamp' | 'toybox' | 'bookshelf';

export type FoodCategory = 'snack' | 'drink';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  restore: number;
  price: number;
  free: boolean;
  happinessBonus: number;
  energyBonus: number;
  description: string;
}

export interface RoomTheme {
  id: RoomThemeId;
  name: string;
  price: number;
  description: string;
  skyTop: string;
  skyBottom: string;
  floorTop: string;
  floorBottom: string;
  accent: string;
  nightSkyTop: string;
  nightSkyBottom: string;
}

export interface PetBedDef {
  id: PetBedId;
  name: string;
  price: number;
  description: string;
}

export interface RoomDecorDef {
  id: RoomDecorId;
  name: string;
  price: number;
  description: string;
}

export interface PetWant {
  id: string;
  kind: 'snack' | 'drink' | 'clean' | 'medicine' | 'sleep' | 'play';
  label: string;
  targetItemId?: string;
  createdAt: number;
  rewardCoins: number;
}

export interface PetStats {
  hunger: number;     // 0..100
  hygiene: number;    // 0..100
  happiness: number;  // 0..100
  energy: number;     // 0..100
  health: number;     // 0..100
}

export interface PetData extends PetStats {
  id: string;
  slotIndex: number;
  name: string;
  speciesId: SpeciesId;
  stage: EvolutionStage;
  createdAt: number;
  lastUpdatedAt: number;
  ageHours: number;          // Active real-world hours after hatching (24h = 1 game year)
  eggElapsedSec: number;     // 0..15s (10s wait + 5s crack/hatch)
  hatched: boolean;
  hatchedAtMs?: number | null; // Wall-clock timestamp of hatch (birthday occurs each day at this time)

  sick: boolean;
  sickDosesRemaining: number; // 0..3
  sickSinceMs: number | null;
  lastEscalationHours: number;

  sleeping: boolean;
  poopCount: number;         // 0..4
  poopPositions: number[];   // Normalized x positions (0.14..0.86)
  nextPoopInHours: number;   // 5..7h timer
  oldestPoopHours: number;   // Triggers sickness at 1.5h (90 min)
  lowHungerHours: number;    // Triggers sickness at 3.0h (< 40)

  ownedCareCount: number;
  currentWant: PetWant | null;
  lastGreetingAt: number;
  moodHistory: MoodTier[];
  totalFeeds: number;
  totalCleans: number;
  totalPets: number;
  totalGamesPlayed: number;
  learnedTricks?: TrickId[];
  intelligence?: number;
}

export interface JournalEntry {
  id: string;
  timestamp: number;
  petName: string;
  category: 'hatch' | 'evolve' | 'care' | 'sick' | 'game' | 'shop' | 'sitter' | 'adopt' | 'goal';
  message: string;
}

export interface DailyGoalProgress {
  id: string;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface SettingsState {
  quality: QualityPreset;
  soundEnabled: boolean;
  reducedMotion: boolean;
  showThoughtBubbles: boolean;
}

export interface InventoryState {
  items: Record<string, number>;       // Paid food/drink stock
  unlockedThemes: RoomThemeId[];
  unlockedBeds: PetBedId[];
  unlockedDecor: RoomDecorId[];
}

export interface SitterState {
  activeUntilMs: number | null;
  hiresToday: number;
  lastHireDateKey: string;
}

export interface GameState {
  version: number;
  coins: number;
  activeSlot: number;
  maxSlots: number;
  pets: PetData[];
  activeTheme: RoomThemeId;
  activeBed: PetBedId;
  activeDecor: RoomDecorId;
  inventory: InventoryState;
  sitter: SitterState;
  goalsDateKey: string;
  dailyGoals: DailyGoalProgress[];
  checkInStreak: number;
  lastCheckInDateKey: string;
  unlockedAlbumIds: string[];
  journal: JournalEntry[];
  settings: SettingsState;
  highScores: {
    boneCatch: number;
    fetchJump: number;
  };
  lastSavedAt: number;
}

export interface SpriteCellRect {
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number; // Ground anchor x (in sheet pixels)
  ay: number; // Ground anchor y (in sheet pixels)
}

export interface AnimationClipDef {
  id: AnimClipId;
  row: number;
  sequence: number[]; // Explicit sequence — NEVER ping-pong WALK
  fpsScale: number;   // Multiplier relative to quality preset sprite FPS
  loop: boolean;
}

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  tagline: string;
  styleLabel?: string;
  previewUrl?: string;
  available: boolean;
  adoptCost: number;
  baseColor: string;
  accentColor: string;
  spriteSheetUrl: string | null;
  cellRects: SpriteCellRect[][] | null;
  clips: Record<AnimClipId, AnimationClipDef>;
  stageNames: Record<EvolutionStage, string>;
}

export interface ActiveOverlayEffect {
  id: string;
  type: 'mop' | 'syringe' | 'food' | 'heart' | 'hatch_burst' | 'level_up';
  subtype?: 'eat' | 'drink';
  startedAt: number;
  durationMs: number;
  label?: string;
}

export interface BehaviorSnapshot {
  state: BehaviorState;
  clip: AnimClipId;
  frameIndex: number;
  colIndex: number;
  rowIndex: number;
  x: number;               // Normalized 0.14..0.86
  facing: 1 | -1;          // 1 = right, -1 = left (locked per walk leg)
  bobY: number;            // Vertical secondary motion in logical pixels
  jumpOffsetY: number;     // Parabolic jump arc offset (<= 0)
  scaleX: number;
  scaleY: number;
  mood: MoodTier;
  isMoving: boolean;
  stateElapsedSec: number;
}

export interface OfflineSummary {
  elapsedHours: number;
  cappedHours: number;
  sitterPaused: boolean;
  hungerLost: number;
  poopSpawned: number;
  becameSick: boolean;
  escalatedDoses: number;
  energyRecovered: number;
}
