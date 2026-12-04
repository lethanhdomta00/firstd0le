import balance from '../config/balance.json';
import { getTierConfig, MAX_TIER } from '../config/tiers';
import { CollisionPair, FruitState, PhysicsWorld } from './PhysicsWorld';

export interface MergeEvent {
  readonly x: number;
  readonly y: number;
  readonly fromTier: number;
  readonly toTier: number | null; // null when 2x Tier 11 (Mega Melon) explode
  readonly baseScore: number;
  readonly scoreAwarded: number;
  readonly comboMultiplier: number;
  readonly isMegaExplode: boolean;
}

interface CandidateMerge {
  readonly fruitA: FruitState;
  readonly fruitB: FruitState;
  readonly tier: number;
  readonly minId: number;
  readonly maxId: number;
}

export class MergeResolver {
  private comboCount = 0;
  private comboTimerSec = 0;
  private totalMerges = 0;
  private highestTierReached = 1;
  private megaMelonCount = 0;

  private readonly comboWindowSec = balance.combo.windowSec;
  private readonly maxComboMultiplier = balance.combo.maxMultiplier;

  public reset(): void {
    this.comboCount = 0;
    this.comboTimerSec = 0;
    this.totalMerges = 0;
    this.highestTierReached = 1;
    this.megaMelonCount = 0;
  }

  public tickCombo(dtSec: number): void {
    if (this.comboTimerSec > 0) {
      this.comboTimerSec -= dtSec;
      if (this.comboTimerSec <= 0) {
        this.comboTimerSec = 0;
        this.comboCount = 0;
      }
    }
  }

  public getComboMultiplier(): number {
    if (this.comboCount <= 1) return 1;
    return Math.min(this.maxComboMultiplier, this.comboCount);
  }

  public getTotalMerges(): number {
    return this.totalMerges;
  }

  public getHighestTier(): number {
    return this.highestTierReached;
  }

  public getMegaMelonCount(): number {
    return this.megaMelonCount;
  }

  /**
   * Process collision pairs AFTER physics step.
   * Deduplicates strictly so each fruit participates in at most one merge per step.
   * Stable deterministic ordering: higher tier first, then lower id.
   */
  public resolve(
    world: PhysicsWorld,
    rawPairs: readonly CollisionPair[],
    gameTimeSec: number,
  ): MergeEvent[] {
    if (rawPairs.length === 0) return [];

    const candidates: CandidateMerge[] = [];
    for (let i = 0; i < rawPairs.length; i++) {
      const pair = rawPairs[i]!;
      if (pair.idA === pair.idB) continue;
      const a = world.getFruitById(pair.idA);
      const b = world.getFruitById(pair.idB);
      if (!a || !b || a.merged || b.merged) continue;
      let mergeTier = a.tier;
      if (a.isWild || b.isWild) {
        const normalTier = a.isWild && b.isWild ? Math.max(a.tier, b.tier) : a.isWild ? b.tier : a.tier;
        if (normalTier >= MAX_TIER) continue;
        mergeTier = normalTier;
      } else if (a.tier !== b.tier) {
        continue;
      }

      candidates.push({
        fruitA: a,
        fruitB: b,
        tier: mergeTier,
        minId: a.id < b.id ? a.id : b.id,
        maxId: a.id < b.id ? b.id : a.id,
      });
    }

    if (candidates.length === 0) return [];

    // Stable order: higher tier first, then minId, then maxId
    candidates.sort((c1, c2) => {
      if (c2.tier !== c1.tier) return c2.tier - c1.tier;
      if (c1.minId !== c2.minId) return c1.minId - c2.minId;
      return c1.maxId - c2.maxId;
    });

    const usedIds = new Set<number>();
    const events: MergeEvent[] = [];

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i]!;
      if (usedIds.has(c.fruitA.id) || usedIds.has(c.fruitB.id)) continue;
      if (c.fruitA.merged || c.fruitB.merged) continue;

      usedIds.add(c.fruitA.id);
      usedIds.add(c.fruitB.id);
      c.fruitA.merged = true;
      c.fruitB.merged = true;

      const midX = (c.fruitA.x + c.fruitB.x) * 0.5;
      const midY = (c.fruitA.y + c.fruitB.y) * 0.5;
      const avgVx = (c.fruitA.vx + c.fruitB.vx) * 0.175;
      const avgVy = (c.fruitA.vy + c.fruitB.vy) * 0.175;

      world.removeFruit(c.fruitA.id);
      world.removeFruit(c.fruitB.id);

      // Update combo
      this.comboCount = this.comboTimerSec > 0 ? this.comboCount + 1 : 1;
      this.comboTimerSec = this.comboWindowSec;
      const comboMult = this.getComboMultiplier();
      this.totalMerges++;

      if (c.tier >= MAX_TIER) {
        // Mega Melon (11 + 11): both vanish, +2048 base score, game continues!
        const baseScore = getTierConfig(MAX_TIER).mergeScore;
        const scoreAwarded = baseScore * comboMult;
        this.megaMelonCount++;
        this.highestTierReached = MAX_TIER;
        world.applyMergePop(midX, midY, getTierConfig(MAX_TIER).radius * 1.15);

        events.push({
          x: midX,
          y: midY,
          fromTier: c.tier,
          toTier: null,
          baseScore,
          scoreAwarded,
          comboMultiplier: comboMult,
          isMegaExplode: true,
        });
      } else {
        const nextTier = c.tier + 1;
        const nextCfg = getTierConfig(nextTier);
        const spawned = world.spawnFruit(nextTier, midX, midY, gameTimeSec, avgVx, avgVy, 1.35);
        world.applyMergePop(spawned.x, spawned.y, nextCfg.radius, spawned.id);

        if (nextTier > this.highestTierReached) {
          this.highestTierReached = nextTier;
        }

        const baseScore = getTierConfig(c.tier).mergeScore;
        const scoreAwarded = baseScore * comboMult;

        events.push({
          x: spawned.x,
          y: spawned.y,
          fromTier: c.tier,
          toTier: nextTier,
          baseScore,
          scoreAwarded,
          comboMultiplier: comboMult,
          isMegaExplode: false,
        });
      }
    }

    return events;
  }
}

