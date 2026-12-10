import { describe, expect, it } from 'vitest';
import { DangerLine } from '../src/game/DangerLine';
import { FeverManager } from '../src/game/FeverManager';
import {
  ALL_POWERUP_IDS,
  DEFAULT_LOADOUT,
  MAX_LOADOUT_SIZE,
  PowerUpManager,
  sanitizeLoadout,
} from '../src/game/PowerUpManager';
import { PhysicsWorld, type FruitState } from '../src/game/PhysicsWorld';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';

function makeFruit(overrides: Partial<FruitState> = {}): FruitState {
  return {
    id: 1,
    tier: 2,
    x: 210,
    y: 95,
    radius: 24,
    angle: 0,
    speed: 0.1,
    spawnTimeSec: 0,
    isSleeping: false,
    merged: false,
    ...overrides,
  };
}

describe('PowerUpManager', () => {
  it('gives 1 free shake per run then falls back to coins or ad', () => {
    const pm = new PowerUpManager();
    expect(pm.getShakeCostMode(0)).toBe('free');
    expect(pm.consumeFreeShake()).toBe(true);
    expect(pm.consumeFreeShake()).toBe(false);
    expect(pm.getShakeCostMode(100)).toBe('coins');
    expect(pm.getShakeCostMode(20)).toBe('ad');
  });

  it('supports 17 power-ups and enforces max 5 unique items in loadout', () => {
    expect(ALL_POWERUP_IDS.length).toBe(17);
    expect(MAX_LOADOUT_SIZE).toBe(5);
    expect(sanitizeLoadout([])).toEqual(DEFAULT_LOADOUT);
    expect(sanitizeLoadout(['invalid', 'snipe', 'snipe', 'vortex', 'clone', 'fever', 'purge', 'swap'])).toEqual([
      'snipe',
      'vortex',
      'clone',
      'fever',
      'purge',
    ]);

    const pm = new PowerUpManager();
    pm.setLoadout(['snipe', 'fever', 'purge']);
    expect(pm.getLoadout()).toEqual(['snipe', 'fever', 'purge']);
    expect(pm.isEquipped('snipe')).toBe(true);
    expect(pm.isEquipped('shake')).toBe(false);
    expect(pm.getPrice('snipe')).toBe(65);
    expect(pm.getPrice('vortex')).toBe(75);
    expect(pm.getPrice('clone')).toBe(95);
    expect(pm.getPrice('fever')).toBe(110);
    expect(pm.getPrice('purge')).toBe(130);
  });
});

describe('FeverManager & PhysicsWorld new Power-Ups', () => {
  it('boostOrExtend triggers Fever Mode and extends duration when already active', () => {
    const fm = new FeverManager();
    expect(fm.getState().active).toBe(false);
    expect(fm.boostOrExtend(5)).toBe('triggered');
    expect(fm.getState().active).toBe(true);
    expect(fm.getState().remainingSec).toBe(10);
    fm.tick(4);
    expect(fm.boostOrExtend(5)).toBe('extended');
    expect(fm.getState().remainingSec).toBeCloseTo(11, 1);
  });

  it('snipe, vortex, and purge operate accurately on PhysicsWorld fruits', () => {
    const world = new PhysicsWorld();
    world.spawnFruit(1, 100, 450, 0);
    world.spawnFruit(1, 220, 450, 0);
    world.spawnFruit(2, 160, 200, 0); // highest small fruit (y=200)
    world.spawnFruit(7, 300, 500, 0);

    expect(world.applyVortexPull()).toBeGreaterThanOrEqual(2);

    const sniped = world.snipeHighestSmallFruit(5);
    expect(sniped?.tier).toBe(2);
    expect(world.getFruits().length).toBe(3);

    const purged = world.purgeLowestTierFruits();
    expect(purged).toEqual({ tier: 1, removed: 2 });
    expect(world.getFruits().length).toBe(1);
    expect(world.getFruits()[0]?.tier).toBe(7);
  });

  it('supports 17 power-ups and executes gravity, crown, prism, and shield mechanics', () => {
    expect(ALL_POWERUP_IDS.length).toBe(17);
    const mgr = new PowerUpManager();
    expect(mgr.getPrice('gravity')).toBe(80);
    expect(mgr.getPrice('crown')).toBe(140);
    expect(mgr.getPrice('prism')).toBe(110);
    expect(mgr.getPrice('echo')).toBe(95);
    expect(mgr.getPrice('shield')).toBe(100);

    const world = new PhysicsWorld();
    world.spawnFruit(1, 100, 110, 0);
    world.spawnFruit(2, 180, 300, 0);
    world.spawnFruit(8, 250, 480, 0);
    world.spawnFruit(9, 320, 500, 0);

    expect(world.applyGravityCrush()).toBe(4);
    expect(world.pushDownDangerFruits(120)).toBe(1);

    const upgraded = world.upgradeTopFruits(1, 2);
    expect(upgraded).toBe(2);
    const tiersAfterCrown = world.getFruits().map((f) => f.tier).sort((a, b) => a - b);
    expect(tiersAfterCrown).toEqual([1, 2, 9, 10]);

    const shifted = world.transmuteSmallFruitsToTier(4, 2, 3);
    expect(shifted).toBe(2);
    expect(world.getFruits().filter((f) => f.tier === 4).length).toBe(2);
  });
});

describe('DangerLine', () => {
  it('respects 1.2s grace period and triggers game over after 3s continuous violation', () => {
    const dl = new DangerLine();
    const fruit = makeFruit({ spawnTimeSec: 0, y: 90, radius: 24, speed: 0.1 });

    // Within 1.2s grace period -> not in danger
    const s1 = dl.update([fruit], 0.8, 0.5);
    expect(s1.isInDanger).toBe(false);
    expect(s1.triggeredGameOver).toBe(false);

    // Past grace period -> accumulates holdSec up to 3.0s
    const s2 = dl.update([fruit], 2.0, 1.5);
    expect(s2.isInDanger).toBe(true);
    expect(s2.triggeredGameOver).toBe(false);

    const s3 = dl.update([fruit], 3.6, 1.6);
    expect(s3.triggeredGameOver).toBe(true);
  });

  it('resets hold timer immediately when violating fruit leaves danger zone', () => {
    const dl = new DangerLine();
    const violating = makeFruit({ y: 90, speed: 0.1 });
    const safe = makeFruit({ y: 400, speed: 0.1 });

    expect(dl.update([violating], 2.0, 1.5).isInDanger).toBe(true);
    const cleared = dl.update([safe], 2.5, 0.5);
    expect(cleared.isInDanger).toBe(false);
    expect(cleared.holdSec).toBe(0);
  });
});

describe('CrazyGamesAdapter (Full Launch SDK v3)', () => {
  it('pauses on adStarted, resumes on adFinished/adError, and syncs data', async () => {
    const store = new Map<string, string>();
    let pausedCount = 0;
    let resumedCount = 0;
    (globalThis as unknown as { window?: unknown }).window = {
      CrazyGames: {
        SDK: {
          init: async () => {},
          game: { loadingStart: () => {}, loadingStop: () => {}, gameplayStart: () => {}, gameplayStop: () => {}, happytime: () => {} },
          ad: {
            requestAd: (
              type: 'midgame' | 'rewarded',
              cb?: { adStarted?: () => void; adFinished?: () => void; adError?: (e: unknown) => void },
            ) => {
              cb?.adStarted?.();
              if (type === 'rewarded') cb?.adFinished?.();
              else cb?.adError?.(new Error('no_fill'));
            },
          },
          data: {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => { store.set(k, v); },
          },
        },
      },
    };

    const adapter = new CrazyGamesAdapter();
    adapter.onPause(() => pausedCount++);
    adapter.onResume(() => resumedCount++);
    await adapter.init();

    const ok = await adapter.showRewardedAd();
    expect(ok).toBe(true);
    expect(pausedCount).toBeGreaterThanOrEqual(1);
    expect(resumedCount).toBe(1);

    await adapter.showMidgameAd();
    expect(resumedCount).toBe(2);

    await adapter.saveData('k1', 'v1');
    expect(await adapter.loadData('k1')).toBe('v1');
  });
});
