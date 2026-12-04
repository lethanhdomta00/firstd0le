import { describe, expect, it } from 'vitest';
import { SpawnBag } from '../src/game/SpawnBag';

describe('SpawnBag', () => {
  it('only spawns tiers 1-2 on the first 3 drops', () => {
    const bag = new SpawnBag(123456);
    for (let i = 0; i < 3; i++) {
      const tier = bag.nextTier();
      expect([1, 2]).toContain(tier);
    }
  });

  it('produces deterministic sequences with the same seed', () => {
    const bagA = new SpawnBag(20261203);
    const bagB = new SpawnBag(20261203);
    const seqA = Array.from({ length: 30 }, () => bagA.nextTier());
    const seqB = Array.from({ length: 30 }, () => bagB.nextTier());
    expect(seqA).toEqual(seqB);
  });

  it('includes all 5 spawnable tiers within a full 20-item shuffle bag', () => {
    const bag = new SpawnBag(42);
    // Skip 3 opening drops
    for (let i = 0; i < 3; i++) bag.nextTier();
    const fullBag = Array.from({ length: 20 }, () => bag.nextTier());
    const unique = new Set(fullBag);
    expect(unique.has(1)).toBe(true);
    expect(unique.has(2)).toBe(true);
    expect(unique.has(3)).toBe(true);
    expect(unique.has(4)).toBe(true);
    expect(unique.has(5)).toBe(true);
  });
});

