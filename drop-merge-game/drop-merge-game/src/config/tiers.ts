export interface TierConfig {
  readonly tier: number;
  readonly name: string;
  readonly color: string;
  readonly outlineColor: string;
  readonly textColor: string;
  readonly radius: number;
  readonly mergeScore: number;
  readonly spawnable: boolean;
  readonly atlasCol: number;
  readonly atlasRow: number;
  /** Multiplier relative to diameter (2 * radius) so sphere aligns cleanly with collider */
  readonly spriteScale: number;
  /** Vertical offset in units of radius (negative shifts sprite up so stems/leaves extend above sphere) */
  readonly spriteOffsetY: number;
}

/**
 * 11 tiers chốt từ DROP_MERGE_GAME_PLAN_V2.md (Mục 2.3)
 * Khung hộp chuẩn: 420x620 logical units.
 * Đóng gói 100% trong WebP Texture Atlas (4x3 grid, 512px cells + 256px mipmap).
 */
export const TIERS: readonly TierConfig[] = [
  {
    tier: 1,
    name: 'Blueberry',
    color: '#4263EB',
    outlineColor: '#253991',
    textColor: '#FFFFFF',
    radius: 18,
    mergeScore: 2,
    spawnable: true,
    atlasCol: 0,
    atlasRow: 0,
    spriteScale: 1.12,
    spriteOffsetY: -0.04,
  },
  {
    tier: 2,
    name: 'Cherry',
    color: '#E03131',
    outlineColor: '#8C1B1B',
    textColor: '#FFFFFF',
    radius: 24,
    mergeScore: 4,
    spawnable: true,
    atlasCol: 1,
    atlasRow: 0,
    spriteScale: 1.24,
    spriteOffsetY: -0.14,
  },
  {
    tier: 3,
    name: 'Kiwi',
    color: '#5C940D',
    outlineColor: '#365906',
    textColor: '#FFFFFF',
    radius: 32,
    mergeScore: 8,
    spawnable: true,
    atlasCol: 2,
    atlasRow: 0,
    spriteScale: 1.11,
    spriteOffsetY: 0,
  },
  {
    tier: 4,
    name: 'Lemon',
    color: '#FFE066',
    outlineColor: '#A6891B',
    textColor: '#2B2405',
    radius: 40,
    mergeScore: 16,
    spawnable: true,
    atlasCol: 3,
    atlasRow: 0,
    spriteScale: 1.13,
    spriteOffsetY: 0,
  },
  {
    tier: 5,
    name: 'Plum',
    color: '#9C36B5',
    outlineColor: '#5D1E6E',
    textColor: '#FFFFFF',
    radius: 50,
    mergeScore: 32,
    spawnable: true,
    atlasCol: 0,
    atlasRow: 1,
    spriteScale: 1.18,
    spriteOffsetY: -0.09,
  },
  {
    tier: 6,
    name: 'Orange',
    color: '#F76707',
    outlineColor: '#993D00',
    textColor: '#FFFFFF',
    radius: 62,
    mergeScore: 64,
    spawnable: false,
    atlasCol: 1,
    atlasRow: 1,
    spriteScale: 1.17,
    spriteOffsetY: -0.08,
  },
  {
    tier: 7,
    name: 'Peach',
    color: '#FF87AB',
    outlineColor: '#A84866',
    textColor: '#2B0D17',
    radius: 75,
    mergeScore: 128,
    spawnable: false,
    atlasCol: 2,
    atlasRow: 1,
    spriteScale: 1.17,
    spriteOffsetY: -0.07,
  },
  {
    tier: 8,
    name: 'Green Pear',
    color: '#69DB7C',
    outlineColor: '#2F8A3F',
    textColor: '#0E2E14',
    radius: 88,
    mergeScore: 256,
    spawnable: false,
    atlasCol: 3,
    atlasRow: 1,
    spriteScale: 1.19,
    spriteOffsetY: -0.1,
  },
  {
    tier: 9,
    name: 'Pineapple',
    color: '#FAB005',
    outlineColor: '#9C6B00',
    textColor: '#2B1D00',
    radius: 104,
    mergeScore: 512,
    spawnable: false,
    atlasCol: 0,
    atlasRow: 2,
    spriteScale: 1.24,
    spriteOffsetY: -0.14,
  },
  {
    tier: 10,
    name: 'Coconut',
    color: '#8D5524',
    outlineColor: '#523012',
    textColor: '#FFFFFF',
    radius: 122,
    mergeScore: 1024,
    spawnable: false,
    atlasCol: 1,
    atlasRow: 2,
    spriteScale: 1.12,
    spriteOffsetY: 0,
  },
  {
    tier: 11,
    name: 'Mega Melon',
    color: '#2B8A3E',
    outlineColor: '#165222',
    textColor: '#FFFFFF',
    radius: 142,
    mergeScore: 2048,
    spawnable: false,
    atlasCol: 2,
    atlasRow: 2,
    spriteScale: 1.21,
    spriteOffsetY: -0.1,
  },
] as const;

export const MAX_TIER = 11;

export function getTierConfig(tier: number): TierConfig {
  const index = Math.max(0, Math.min(TIERS.length - 1, tier - 1));
  return TIERS[index]!;
}
