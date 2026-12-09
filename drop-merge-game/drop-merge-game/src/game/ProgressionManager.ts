import balance from '../config/balance.json';

export interface DiscoveryReward {
  readonly tier: number;
  readonly bonusCoins: number;
}

/**
 * ProgressionManager (Section 7):
 * - Manages Juicy Coins balance
 * - Awards one-time Discovery bonuses when first merging tiers 6..11 (20/30/50/80/120/200)
 * - Computes end-of-game coin reward (~score / 50, min 5)
 */
export class ProgressionManager {
  private coins = 0;
  private discoveredTiers = new Set<number>();
  private tierMergeCounts: Record<string, number> = {};
  private readonly discoveryBonusMap = balance.economy.discoveryBonusByTier as Record<string, number>;
  private readonly scorePerCoin = balance.economy.endGameScorePerCoin;
  private readonly minEndCoins = balance.economy.endGameMinCoins;

  public hydrate(
    coins: number,
    discoveredTiers: readonly number[],
    tierMergeCounts: Record<string, number> = {},
  ): void {
    this.coins = Math.max(0, Math.floor(coins));
    this.discoveredTiers = new Set<number>(discoveredTiers);
    this.tierMergeCounts = { ...tierMergeCounts };
  }

  public getCoins(): number {
    return this.coins;
  }

  public getDiscoveredTiers(): number[] {
    return Array.from(this.discoveredTiers).sort((a, b) => a - b);
  }

  public recordMerge(tier: number): void {
    const key = String(tier);
    this.tierMergeCounts[key] = (this.tierMergeCounts[key] ?? 0) + 1;
  }

  public getTierMergeCounts(): Record<string, number> {
    return { ...this.tierMergeCounts };
  }

  public getDiscoveryBonus(tier: number): number {
    return this.discoveryBonusMap[String(tier)] ?? 0;
  }

  public addCoins(amount: number): number {
    if (amount <= 0) return this.coins;
    this.coins += Math.floor(amount);
    return this.coins;
  }

  public canAfford(cost: number): boolean {
    return this.coins >= cost;
  }

  public spendCoins(cost: number): boolean {
    if (cost <= 0 || this.coins < cost) return false;
    this.coins -= cost;
    return true;
  }

  /**
   * Checks if reaching `tier` triggers a first-time Discovery bonus (tiers 6..11).
   */
  public checkDiscovery(tier: number): DiscoveryReward | null {
    if (this.discoveredTiers.has(tier)) return null;
    this.discoveredTiers.add(tier);
    const bonus = this.discoveryBonusMap[String(tier)] ?? 0;
    if (bonus > 0) {
      this.coins += bonus;
      return { tier, bonusCoins: bonus };
    }
    return null;
  }

  public computeEndGameCoins(score: number): number {
    if (score <= 0) return this.minEndCoins;
    return Math.max(this.minEndCoins, Math.floor(score / this.scorePerCoin));
  }
}

