import balance from '../config/balance.json';
import { Rng } from '../core/Rng';

/**
 * Shuffle-bag spawner (Section 2.4):
 * - First 3 drops: only tiers 1–2
 * - Subsequent drops: weighted shuffle bag of size 20 to avoid unfair streaks
 */
export class SpawnBag {
  private rng: Rng;
  private bag: number[] = [];
  private dropsSoFar = 0;

  private readonly openingDropsCount = balance.spawn.openingDropsCount;
  private readonly openingAllowedTiers = balance.spawn.openingAllowedTiers;
  private readonly bagSize = balance.spawn.shuffleBagSize;
  private readonly weights = balance.spawn.weightsByTier as Record<string, number>;

  constructor(seed?: number) {
    this.rng = new Rng(seed);
  }

  public reset(seed?: number): void {
    this.rng = new Rng(seed);
    this.bag.length = 0;
    this.dropsSoFar = 0;
  }

  public nextTier(): number {
    this.dropsSoFar++;
    if (this.dropsSoFar <= this.openingDropsCount) {
      const idx = Math.floor(this.rng.next() * this.openingAllowedTiers.length);
      return this.openingAllowedTiers[idx] ?? 1;
    }

    if (this.bag.length === 0) {
      this.refillBag();
    }
    return this.bag.pop() ?? 1;
  }

  private refillBag(): void {
    const entries = Object.entries(this.weights)
      .map(([tierStr, weight]) => ({ tier: Number(tierStr), weight }))
      .filter((e) => e.weight > 0);

    const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
    if (totalWeight <= 0) {
      this.bag.push(1);
      return;
    }

    // Allocate counts proportionally with minimum 1 for each weighted tier
    const allocations = entries.map((e) => {
      const exact = (e.weight / totalWeight) * this.bagSize;
      const base = Math.max(1, Math.floor(exact));
      return { tier: e.tier, count: base, remainder: exact - Math.floor(exact) };
    });

    let sum = allocations.reduce((acc, a) => acc + a.count, 0);

    // Trim or add to hit exact bagSize
    while (sum > this.bagSize) {
      allocations.sort((a, b) => b.count - a.count);
      const top = allocations[0]!;
      if (top.count > 1) {
        top.count--;
        sum--;
      } else {
        break;
      }
    }
    while (sum < this.bagSize) {
      allocations.sort((a, b) => b.remainder - a.remainder);
      allocations[0]!.count++;
      allocations[0]!.remainder = -1;
      sum++;
    }

    for (const a of allocations) {
      for (let i = 0; i < a.count; i++) {
        this.bag.push(a.tier);
      }
    }
    this.rng.shuffle(this.bag);
  }
}

