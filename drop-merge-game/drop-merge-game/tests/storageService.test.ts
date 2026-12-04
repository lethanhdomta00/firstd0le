import { describe, expect, it, vi } from 'vitest';
import { SAVE_SCHEMA_VERSION, StorageService } from '../src/core/StorageService';

describe('StorageService', () => {
  it('round-trips run state and safely rejects mismatched schemaVersion', () => {
    const storage = new StorageService();
    storage.saveRun({
      schemaVersion: SAVE_SCHEMA_VERSION,
      score: 420,
      bestScore: 999,
      highestTier: 6,
      currentTier: 2,
      nextTier: 1,
      afterNextTier: 3,
      feverCharge: 44,
      feverRemainingSec: 0,
      megaBannerShown: false,
      tutorialCompleted: true,
      freeShakesLeft: 1,
      revivesUsed: 0,
      fruits: [{ tier: 6, x: 200, y: 500, angle: 0.25 }],
    });

    const loaded = storage.loadRun();
    expect(loaded).not.toBeNull();
    expect(loaded!.score).toBe(420);
    expect(loaded!.fruits).toHaveLength(1);

    // Simulate incompatible old/future schema version
    storage.setRaw('juicy_drop_run_v1', JSON.stringify({ schemaVersion: 999, score: 100, fruits: [] }));
    expect(storage.loadRun()).toBeNull();
  });

  it('falls back to in-memory storage without crashing when localStorage throws', () => {
    const mockWindow = {
      localStorage: {
        setItem: vi.fn(() => {
          throw new Error('SecurityError: blocked');
        }),
        getItem: vi.fn(() => {
          throw new Error('SecurityError: blocked');
        }),
        removeItem: vi.fn(() => {
          throw new Error('SecurityError: blocked');
        }),
      },
    };
    vi.stubGlobal('window', mockWindow);

    const storage = new StorageService();
    expect(() => storage.setRaw('k', 'v')).not.toThrow();
    expect(storage.getRaw('k')).toBe('v');

    vi.unstubAllGlobals();
  });
});

