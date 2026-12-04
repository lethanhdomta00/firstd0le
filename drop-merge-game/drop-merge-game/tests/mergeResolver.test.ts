import { describe, expect, it } from 'vitest';
import { MergeResolver } from '../src/game/MergeResolver';
import { PhysicsWorld } from '../src/game/PhysicsWorld';

describe('MergeResolver', () => {
  it('deduplicates 3-way same-tier collisions so no fruit merges twice', () => {
    const world = new PhysicsWorld();
    const resolver = new MergeResolver();

    const a = world.spawnFruit(1, 100, 300, 0);
    const b = world.spawnFruit(1, 136, 300, 0);
    const c = world.spawnFruit(1, 172, 300, 0);

    const events = resolver.resolve(
      world,
      [
        { idA: a.id, idB: b.id },
        { idA: b.id, idB: c.id },
        { idA: a.id, idB: c.id },
      ],
      1.0,
    );

    expect(events).toHaveLength(1);
    expect(events[0]!.fromTier).toBe(1);
    expect(events[0]!.toTier).toBe(2);
    // Remaining fruits: 1 untouched Tier 1 (c) + 1 newly spawned Tier 2
    expect(world.getFruits()).toHaveLength(2);
    const tiers = world.getFruits().map((f) => f.tier).sort((x, y) => x - y);
    expect(tiers).toEqual([1, 2]);
  });

  it('increments combo within 1.5s window and caps at x8', () => {
    const world = new PhysicsWorld();
    const resolver = new MergeResolver();

    for (let i = 0; i < 10; i++) {
      const a = world.spawnFruit(1, 80 + i * 20, 400, i * 0.1);
      const b = world.spawnFruit(1, 82 + i * 20, 400, i * 0.1);
      const evs = resolver.resolve(world, [{ idA: a.id, idB: b.id }], i * 0.1 + 0.05);
      expect(evs).toHaveLength(1);
      const expectedMult = Math.min(8, i + 1);
      expect(evs[0]!.comboMultiplier).toBe(expectedMult);
    }

    // Decay past 1.5s resets combo to x1
    resolver.tickCombo(1.6);
    expect(resolver.getComboMultiplier()).toBe(1);
  });

  it('explodes Mega Melon (11 + 11) removing both fruits and awarding +2048 base score', () => {
    const world = new PhysicsWorld();
    const resolver = new MergeResolver();

    const m1 = world.spawnFruit(11, 160, 400, 0);
    const m2 = world.spawnFruit(11, 260, 400, 0);

    const events = resolver.resolve(world, [{ idA: m1.id, idB: m2.id }], 2.0);
    expect(events).toHaveLength(1);
    expect(events[0]!.isMegaExplode).toBe(true);
    expect(events[0]!.toTier).toBeNull();
    expect(events[0]!.baseScore).toBe(2048);
    expect(world.getFruits()).toHaveLength(0);
  });
});

