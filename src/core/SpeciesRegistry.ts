import type { AnimClipId, AnimationClipDef, SpeciesDef, SpeciesId, SpriteCellRect } from './types';

export const BABY_DOG_CELL_RECTS: SpriteCellRect[][] = [
  [
    { x: 15, y: 68, w: 141, h: 113, ax: 71, ay: 178 },
    { x: 183, y: 59, w: 146, h: 119, ax: 241, ay: 175 },
    { x: 354, y: 56, w: 148, h: 122, ax: 413, ay: 175 },
    { x: 527, y: 58, w: 148, h: 120, ax: 586, ay: 175 },
    { x: 694, y: 54, w: 148, h: 123, ax: 751, ay: 174 },
    { x: 870, y: 60, w: 142, h: 118, ax: 926, ay: 175 },
  ],
  [
    { x: 14, y: 278, w: 144, h: 114, ax: 75, ay: 389 },
    { x: 187, y: 254, w: 134, h: 141, ax: 232, ay: 392 },
    { x: 357, y: 236, w: 136, h: 149, ax: 403, ay: 382 },
    { x: 533, y: 230, w: 136, h: 154, ax: 580, ay: 381 },
    { x: 695, y: 262, w: 146, h: 114, ax: 757, ay: 373 },
    { x: 865, y: 277, w: 146, h: 118, ax: 928, ay: 392 },
  ],
  [
    { x: 18, y: 468, w: 125, h: 136, ax: 71, ay: 601 },
    { x: 190, y: 467, w: 122, h: 136, ax: 243, ay: 600 },
    { x: 355, y: 466, w: 126, h: 137, ax: 412, ay: 600 },
    { x: 531, y: 415, w: 145, h: 190, ax: 584, ay: 602 },
    { x: 702, y: 415, w: 146, h: 189, ax: 755, ay: 601 },
    { x: 873, y: 415, w: 144, h: 189, ax: 926, ay: 601 },
  ],
  [
    { x: 9, y: 701, w: 150, h: 87, ax: 74, ay: 785 },
    { x: 182, y: 704, w: 148, h: 86, ax: 254, ay: 787 },
    { x: 351, y: 700, w: 149, h: 91, ax: 417, ay: 788 },
    { x: 515, y: 714, w: 148, h: 76, ax: 586, ay: 787 },
    { x: 683, y: 663, w: 150, h: 127, ax: 757, ay: 787 },
    { x: 855, y: 679, w: 151, h: 111, ax: 929, ay: 787 },
  ],
  [
    { x: 11, y: 877, w: 136, h: 128, ax: 66, ay: 1002 },
    { x: 181, y: 876, w: 139, h: 130, ax: 236, ay: 1003 },
    { x: 352, y: 866, w: 138, h: 139, ax: 409, ay: 1002 },
    { x: 523, y: 867, w: 135, h: 138, ax: 580, ay: 1002 },
    { x: 688, y: 867, w: 142, h: 138, ax: 751, ay: 1002 },
    { x: 866, y: 869, w: 136, h: 137, ax: 923, ay: 1003 },
  ],
];

export const STANDARD_6X5_CLIPS: Record<AnimClipId, AnimationClipDef> = {
  WALK: { id: 'WALK', row: 0, sequence: [0, 1, 2, 3, 4, 5], fpsScale: 0.42, loop: true },
  HAPPY_JUMP: { id: 'HAPPY_JUMP', row: 1, sequence: [0, 1, 2, 3, 4, 5], fpsScale: 0.42, loop: true },
  HUNGRY: { id: 'HUNGRY', row: 2, sequence: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1], fpsScale: 0.25, loop: true },
  SICK: { id: 'SICK', row: 3, sequence: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1], fpsScale: 0.18, loop: true },
  IDLE_SITTING: { id: 'IDLE_SITTING', row: 4, sequence: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1], fpsScale: 0.22, loop: true },
  SLEEPING_FRAME: { id: 'SLEEPING_FRAME', row: 3, sequence: [3], fpsScale: 0.1, loop: true },
};

// Pluggable SpeciesRegistry — currently only Dog is active while we polish all core features
// in our chosen 16-bit pixel art style (inspired by the Calico Cat style test).
const REGISTRY: Record<SpeciesId, SpeciesDef> = {
  dog: {
    id: 'dog',
    name: 'Pup',
    styleLabel: 'Original 6×5 Sheet',
    tagline: 'Cozy pup animated straight from the attached 6×5 sprite sheet.',
    available: true,
    adoptCost: 0,
    baseColor: '#df7d2e',
    accentColor: '#c92e24',
    spriteSheetUrl: '/assets/aistudio/1797837358305_3e4a96a5.png',
    cellRects: BABY_DOG_CELL_RECTS,
    clips: STANDARD_6X5_CLIPS,
    stageNames: {
      EGG: 'Spotted Egg',
      BABY: 'Baby Pup',
      TEEN: 'Junior Hound',
      ADULT: 'Golden Companion',
    },
  },
};

export const SpeciesRegistry = {
  get(id: SpeciesId): SpeciesDef {
    return REGISTRY[id] ?? REGISTRY.dog;
  },
  listAll(): SpeciesDef[] {
    return Object.values(REGISTRY);
  },
  listAvailable(): SpeciesDef[] {
    return Object.values(REGISTRY).filter((s) => s.available);
  },
  register(def: SpeciesDef): void {
    REGISTRY[def.id] = def;
  },
};
