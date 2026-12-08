import { describe, expect, it } from 'vitest';
import { AuthService } from '../src/auth/AuthService';
import { mergeCloudAndLocalProgress } from '../src/core/CloudSyncService';
import { SAVE_SCHEMA_VERSION } from '../src/core/StorageService';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import { GameDistributionAdapter } from '../src/platform/GameDistributionAdapter';
import { MockAdapter } from '../src/platform/MockAdapter';
import { YandexAdapter } from '../src/platform/YandexAdapter';

describe('Phase 3: Platform Login Isolation & Cloud Sync Merge', () => {
  it('enables external login only on MockAdapter (web/mobile) and hides it on portals', () => {
    expect(new MockAdapter().supportsExternalLogin).toBe(true);
    expect(new CrazyGamesAdapter().supportsExternalLogin).toBe(false);
    expect(new YandexAdapter().supportsExternalLogin).toBe(false);
    expect(new GameDistributionAdapter().supportsExternalLogin).toBe(false);
  });

  it('keeps AuthService disabled when supportsExternalLogin is false', async () => {
    const auth = new AuthService();
    await auth.init(false);
    expect(auth.isAvailable()).toBe(false);
    expect(auth.getCurrentUser()).toBeNull();
  });

  it('merges local and cloud progress without losing bestScore, tiers, skins, or coins', () => {
    const local = {
      updatedAtMs: 1000,
      meta: {
        schemaVersion: SAVE_SCHEMA_VERSION,
        playerName: 'LocalHero',
        bestScore: 12000,
        coins: 350,
        discoveredTiers: [1, 2, 3, 6],
        runsCompleted: 4,
        highestTierEver: 6,
        tutorialCompleted: true,
        hasReachedMega: false,
        scoreHistory: [],
      },
      shop: {
        unlockedThemes: ['fruits' as const, 'cosmic' as const],
        activeTheme: 'cosmic' as const,
        unlockedFrames: ['wood' as const],
        activeFrame: 'wood' as const,
        unlockedAvatarFrames: ['none' as const],
        activeAvatarFrame: 'none' as const,
        lastDate: '2026-12-08',
        streakDays: 2,
        streakClaimedToday: false,
        missions: [],
      },
    };

    const cloud = {
      displayName: 'CloudStar',
      bestScore: 24500,
      coins: 900,
      runsCompleted: 9,
      highestTierEver: 11,
      hasReachedMega: true,
      unlockedTiers: [1, 4, 7, 11],
      unlockedSkins: ['fruits' as const, 'bakery' as const],
      activeSkin: 'bakery' as const,
      unlockedFrames: ['wood' as const, 'neon' as const],
      activeFrame: 'neon' as const,
      dailyStreak: 5,
      lastDailyDate: '2026-12-08',
      updatedAtMs: 2000,
    };

    const res = mergeCloudAndLocalProgress(local, cloud, {
      displayName: 'CloudStar',
      provider: 'google.com',
    });

    expect(res.meta.bestScore).toBe(24500);
    expect(res.meta.highestTierEver).toBe(11);
    expect(res.meta.hasReachedMega).toBe(true);
    expect(res.meta.discoveredTiers).toEqual([1, 2, 3, 4, 6, 7, 11]);
    expect(res.meta.coins).toBe(900);
    expect(res.shopPatch.unlockedThemes).toEqual(['fruits', 'cosmic', 'bakery']);
    expect(res.shopPatch.unlockedFrames).toEqual(['wood', 'neon']);
    expect(res.shopPatch.activeTheme).toBe('bakery');
    expect(res.shopPatch.activeFrame).toBe('neon');
    expect(res.shopPatch.streakDays).toBe(5);
  });

  it('preserves higher guest coins when merging into an existing account', () => {
    const local = {
      updatedAtMs: 1000,
      meta: {
        schemaVersion: SAVE_SCHEMA_VERSION,
        playerName: 'Guest',
        bestScore: 500,
        coins: 1200,
        discoveredTiers: [1, 2],
        runsCompleted: 2,
        highestTierEver: 2,
        tutorialCompleted: true,
        hasReachedMega: false,
        scoreHistory: [],
      },
      shop: {
        unlockedThemes: ['fruits' as const],
        activeTheme: 'fruits' as const,
        unlockedFrames: ['wood' as const],
        activeFrame: 'wood' as const,
        unlockedAvatarFrames: ['none' as const],
        activeAvatarFrame: 'none' as const,
        lastDate: '2026-12-08',
        streakDays: 1,
        streakClaimedToday: false,
        missions: [],
      },
    };

    const res = mergeCloudAndLocalProgress(
      local,
      { coins: 400, updatedAtMs: 5000 },
      { mergeGuestCoins: true },
    );

    expect(res.meta.coins).toBe(1200);
  });
});
