import { describe, expect, it } from 'vitest';
import { DangerLine } from '../src/game/DangerLine';
import { PowerUpManager } from '../src/game/PowerUpManager';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import type { FruitState } from '../src/game/PhysicsWorld';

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
