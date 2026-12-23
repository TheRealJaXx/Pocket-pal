import type {
  DailyGoalProgress,
  EvolutionStage,
  FoodItem,
  PetBedDef,
  QualityPreset,
  RoomDecorDef,
  RoomTheme,
} from './types';

export const BALANCE = {
  SAVE_VERSION: 1,
  SAVE_KEY: 'pocketpal_save_v1',

  // Time & Offline Simulation Caps
  MAX_OFFLINE_HOURS: 24,
  TICK_INTERVAL_MS: 1000,

  // Egg Stage
  EGG_WAIT_SECONDS: 10,
  EGG_HATCH_ANIM_SECONDS: 5,
  EGG_TOTAL_SECONDS: 15,

  // Aging & Evolution thresholds (real-world hours since hatch; 1 day = 1 game year)
  HOURS_PER_YEAR: 24,
  TEEN_AGE_HOURS: 6 * 24,       // 6 real-world days (Baby -> Teen)
  ADULT_AGE_HOURS: (6 + 8) * 24, // +8 more real-world days = 14 total (Teen -> Adult)

  // Hunger decay per hour
  HUNGER_DECAY_PER_HOUR: {
    EGG: 0,
    BABY: 10.0,
    TEEN: 8.0,
    ADULT: 6.0,
  } as Record<EvolutionStage, number>,
  SLEEP_HUNGER_MULTIPLIER: 0.6,

  // Other stat decay / recovery per hour
  HYGIENE_DECAY_PER_HOUR: 2.5,
  HAPPINESS_DECAY_PER_HOUR: 2.5,
  ENERGY_DECAY_PER_HOUR: 3.0,
  SLEEP_ENERGY_RECOVERY_PER_HOUR: 18.0,
  SICK_HEALTH_DECAY_PER_HOUR: 3.0,

  // Stat Floors
  FLOOR_HUNGER: 0,
  FLOOR_HYGIENE: 10,
  FLOOR_HAPPINESS: 15,
  FLOOR_ENERGY: 10,
  FLOOR_HEALTH: 15,

  // Poop System
  POOP_MIN_HOURS: 5,
  POOP_MAX_HOURS: 7,
  MAX_POOPS: 4,
  POOP_HYGIENE_CAP_PENALTY: 15,
  FIRST_CLEAN_HAPPINESS_BONUS: 10,

  // Sickness & Medicine
  POOP_SICK_HOURS: 1.5, // 90 minutes
  LOW_HUNGER_THRESHOLD: 40,
  LOW_HUNGER_SICK_HOURS: 3.0,
  SICK_INITIAL_MAX_HEALTH: 45,
  SICK_ESCALATION_DOSE_2_HOURS: 6,
  SICK_ESCALATION_DOSE_3_HOURS: 24,
  MAX_SICK_DOSES: 3,
  MEDICINE_HEALTH_RESTORE: 25,
  MEDICINE_ENERGY_RESTORE: 10,
  MEDICINE_COST: 0, // Always accessible in care kit so player never gets soft-locked

  // Stage food multipliers
  FOOD_STAGE_MULTIPLIER: {
    EGG: 1.0,
    BABY: 1.45,
    TEEN: 1.25,
    ADULT: 1.1,
  } as Record<EvolutionStage, number>,

  // Pet Sitter
  SITTER_COST: 40,
  SITTER_DURATION_HOURS: 3,
  SITTER_MAX_HIRES_PER_DAY: 3,

  // Slots & Adoption
  MAX_PET_SLOTS: 3,
  ADOPT_SLOT_COSTS: [0, 80, 140],

  // Pet interaction rewards
  PET_TOUCH_HAPPINESS: 6,
  PET_TOUCH_COINS: 1,
  WANT_FULFILL_BONUS_HAPPINESS: 8,

  // Starting economy
  STARTING_COINS: 120,
} as const;

export const QUALITY_PRESETS: Record<
  QualityPreset,
  {
    label: string;
    shortLabel: string;
    description: string;
    spriteFps: number;
    canvasFpsCap: number;
    particleMultiplier: number;
    enableBreathing: boolean;
    enableBounce: boolean;
    enableDust: boolean;
  }
> = {
  LOW: {
    label: 'Battery Saver',
    shortLabel: 'Low',
    description: '15 FPS sprite playback · 30 FPS screen cap · minimal particles',
    spriteFps: 15,
    canvasFpsCap: 30,
    particleMultiplier: 0.2,
    enableBreathing: false,
    enableBounce: false,
    enableDust: false,
  },
  MEDIUM: {
    label: 'Balanced',
    shortLabel: 'Medium',
    description: '24 FPS sprite playback · 45 FPS screen · soft dust & emotes',
    spriteFps: 24,
    canvasFpsCap: 45,
    particleMultiplier: 0.65,
    enableBreathing: true,
    enableBounce: true,
    enableDust: true,
  },
  HIGH: {
    label: 'Smooth',
    shortLabel: 'High',
    description: 'Full 60 FPS · rich particles, breathing, and bounce arcs',
    spriteFps: 24, // Smooth animation speed rendered on a 60 FPS compositor
    canvasFpsCap: 60,
    particleMultiplier: 1.0,
    enableBreathing: true,
    enableBounce: true,
    enableDust: true,
  },
};

export const FOOD_CATALOG: FoodItem[] = [
  // Snacks
  {
    id: 'plain_cracker',
    name: 'Plain Cracker',
    category: 'snack',
    restore: 10,
    price: 0,
    free: true,
    happinessBonus: 2,
    energyBonus: 0,
    description: 'Simple crunchy bite. Always free in your pouch.',
  },
  {
    id: 'chicken',
    name: 'Chicken',
    category: 'snack',
    restore: 42,
    price: 24,
    free: false,
    happinessBonus: 12,
    energyBonus: 6,
    description: 'Savory roast drumstick. Huge hunger boost.',
  },
  {
    id: 'rice_ball',
    name: 'Rice Ball',
    category: 'snack',
    restore: 36,
    price: 18,
    free: false,
    happinessBonus: 8,
    energyBonus: 5,
    description: 'Warm, filling pocket meal wrapped in crisp nori.',
  },
  {
    id: 'berry_tart',
    name: 'Berry Tart',
    category: 'snack',
    restore: 32,
    price: 20,
    free: false,
    happinessBonus: 16,
    energyBonus: 4,
    description: 'Sweet orchard pastry that lifts moods fast.',
  },
  // Drinks
  {
    id: 'plain_water',
    name: 'Plain Water',
    category: 'drink',
    restore: 8,
    price: 0,
    free: true,
    happinessBonus: 2,
    energyBonus: 2,
    description: 'Fresh cool bowl of water. Always free.',
  },
  {
    id: 'warm_milk',
    name: 'Warm Milk',
    category: 'drink',
    restore: 34,
    price: 16,
    free: false,
    happinessBonus: 10,
    energyBonus: 8,
    description: 'Cozy creamy mug that helps little pups rest.',
  },
  {
    id: 'berry_juice',
    name: 'Berry Juice',
    category: 'drink',
    restore: 30,
    price: 14,
    free: false,
    happinessBonus: 12,
    energyBonus: 6,
    description: 'Tangy pressed berries with a lively sparkle.',
  },
  {
    id: 'herbal_tea',
    name: 'Herbal Tea',
    category: 'drink',
    restore: 28,
    price: 15,
    free: false,
    happinessBonus: 8,
    energyBonus: 12,
    description: 'Soothing chamomile blend for gentle recovery.',
  },
];

export const ROOM_THEMES: RoomTheme[] = [
  {
    id: 'meadow',
    name: 'Sunny Meadow',
    price: 0,
    description: 'Classic sage LCD sky with soft rolling clover hills.',
    skyTop: '#d7e7c5',
    skyBottom: '#eef3da',
    floorTop: '#9fc07e',
    floorBottom: '#7ea25e',
    accent: '#5b8259',
    nightSkyTop: '#24322e',
    nightSkyBottom: '#354841',
  },
  {
    id: 'bedroom',
    name: 'Cozy Bedroom',
    price: 60,
    description: 'Warm buttercream wallpaper, braided rug, and window sill.',
    skyTop: '#f3e3ca',
    skyBottom: '#faf1df',
    floorTop: '#cfa47a',
    floorBottom: '#b0845d',
    accent: '#c86a43',
    nightSkyTop: '#2c2633',
    nightSkyBottom: '#43384c',
  },
  {
    id: 'park',
    name: 'Pixel Park',
    price: 85,
    description: 'Morning pond breeze, picket fence, and park lanterns.',
    skyTop: '#c4e2e8',
    skyBottom: '#e7f4f0',
    floorTop: '#8db979',
    floorBottom: '#6a9659',
    accent: '#3e8491',
    nightSkyTop: '#1d2d3a',
    nightSkyBottom: '#2d4455',
  },
  {
    id: 'cabin',
    name: 'Autumn Cabin',
    price: 110,
    description: 'Amber pine paneling, hearth glow, and woven mats.',
    skyTop: '#ebd3bc',
    skyBottom: '#f7e6d2',
    floorTop: '#a67b56',
    floorBottom: '#825b3b',
    accent: '#a95134',
    nightSkyTop: '#2d221c',
    nightSkyBottom: '#47332a',
  },
];

export const PET_BEDS: PetBedDef[] = [
  { id: 'none', name: 'No Bed', price: 0, description: 'Open floor space for stretching out.' },
  { id: 'cushion', name: 'Plush Cushion', price: 35, description: 'Soft quilted terracotta floor pillow.' },
  { id: 'basket', name: 'Wicker Basket', price: 55, description: 'Cozy woven dog basket with cream blanket.' },
  { id: 'cloud', name: 'Cloud Pillow', price: 80, description: 'Dreamy puffy sky-blue sleeper bed.' },
  { id: 'castle', name: 'Royal Canopy', price: 110, description: 'Velvet cushion framed in golden trim.' },
];

export const ROOM_DECOR: RoomDecorDef[] = [
  { id: 'none', name: 'No Decor', price: 0, description: 'Minimal open corner beside your pup.' },
  { id: 'plant', name: 'Potted Plant', price: 30, description: 'Leafy houseplant in a clay pot.' },
  { id: 'lamp', name: 'Floor Lamp', price: 45, description: 'Warm shade lamp that glows softly at night.' },
  { id: 'toybox', name: 'Toy Basket', price: 50, description: 'Wooden crate packed with a bone and ball.' },
  { id: 'bookshelf', name: 'Mini Shelf', price: 70, description: 'Cozy wooden shelf with tiny books.' },
];

export interface AlbumMilestone {
  id: string;
  title: string;
  description: string;
  category: 'Evolution' | 'Care' | 'Arcade' | 'Collection';
}

export const ALBUM_MILESTONES: AlbumMilestone[] = [
  { id: 'first_hatch', title: 'First Crack', description: 'Hatch your very first PocketPal egg.', category: 'Evolution' },
  { id: 'reach_teen', title: 'Growing Paws', description: 'Raise a pal to the Teen stage.', category: 'Evolution' },
  { id: 'reach_adult', title: 'Best Friend', description: 'Reach the Adult evolution stage.', category: 'Evolution' },
  { id: 'first_clean', title: 'Spotless Room', description: 'Clean up your first mess with the mop.', category: 'Care' },
  { id: 'first_treat', title: 'Gourmet Snack', description: 'Serve a shop snack or warm drink.', category: 'Care' },
  { id: 'first_cure', title: 'Little Doctor', description: 'Cure a sick pal with medicine.', category: 'Care' },
  { id: 'arcade_play', title: 'Arcade Rookie', description: 'Finish a mini-game in the Arcade.', category: 'Arcade' },
  { id: 'arcade_star', title: 'Golden Fetch', description: 'Score 12+ points in either mini-game.', category: 'Arcade' },
  { id: 'second_pet', title: 'Full House', description: 'Adopt a second PocketPal.', category: 'Collection' },
  { id: 'room_decorator', title: 'Home Stylist', description: 'Unlock a new room theme, bed, or decor.', category: 'Collection' },
];

export function createDailyGoals(): DailyGoalProgress[] {
  return [
    { id: 'feed_3', title: 'Serve 3 snacks or drinks', target: 3, progress: 0, rewardCoins: 20, claimed: false },
    { id: 'pet_5', title: 'Pat your pal 5 times', target: 5, progress: 0, rewardCoins: 15, claimed: false },
    { id: 'play_1', title: 'Finish 1 Arcade mini-game', target: 1, progress: 0, rewardCoins: 25, claimed: false },
    { id: 'clean_1', title: 'Keep room tidy or clean once', target: 1, progress: 0, rewardCoins: 15, claimed: false },
  ];
}

export function getFoodItem(id: string): FoodItem | undefined {
  return FOOD_CATALOG.find((item) => item.id === id);
}

export function getRoomTheme(id: string): RoomTheme {
  return ROOM_THEMES.find((t) => t.id === id) ?? ROOM_THEMES[0];
}

export function getEffectiveFoodRestore(item: FoodItem, stage: EvolutionStage): number {
  return Math.round(item.restore * BALANCE.FOOD_STAGE_MULTIPLIER[stage]);
}

export function getTodayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
