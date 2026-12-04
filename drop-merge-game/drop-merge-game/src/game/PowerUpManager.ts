import balance from '../config/balance.json';

export type ShakeCostMode = 'free' | 'coins' | 'ad';

export interface PowerUpState {
  readonly freeShakesLeft: number;
  readonly shakePrice: number;
  readonly bombPrice: number;
  readonly upgradePrice: number;
  readonly wildPrice: number;
  readonly freezePrice: number;
  readonly revivesLeft: number;
  readonly reviveClearRatio: number;
  readonly endCoinsDoubled: boolean;
}

/**
 * PowerUpManager (Section 7 & 8.1):
 * - Shake: 1st use per run is FREE; subsequent uses cost 60 Juicy Coins OR Rewarded Ad.
 * - Revive: up to 2 per run via Rewarded Ad; clears top 40% of fruits, keeps score.
 * - x2 Coins: once per finished run via Rewarded Ad.
 */
export class PowerUpManager {
  private readonly freeShakePerRun = balance.economy.freeShakePerRun;
  private readonly shakePrice = balance.economy.powerUpPrices.shake;
  private readonly bombPrice = balance.economy.powerUpPrices.bomb;
  private readonly upgradePrice = 80;
  private readonly wildPrice = 120;
  private readonly freezePrice = 70;
  private readonly maxRevivePerRun = balance.economy.maxRevivePerRun;
  private readonly reviveClearRatio = balance.economy.reviveClearTopRatio;

  private freeShakesLeft = this.freeShakePerRun;
  private revivesUsed = 0;
  private endCoinsDoubled = false;

  public resetForNewRun(): void {
    this.freeShakesLeft = this.freeShakePerRun;
    this.revivesUsed = 0;
    this.endCoinsDoubled = false;
  }

  public restore(freeShakesLeft: number, revivesUsed: number): void {
    this.freeShakesLeft = Math.max(0, Math.min(this.freeShakePerRun, freeShakesLeft));
    this.revivesUsed = Math.max(0, Math.min(this.maxRevivePerRun, revivesUsed));
    this.endCoinsDoubled = false;
  }

  public getShakeCostMode(playerCoins: number): ShakeCostMode {
    if (this.freeShakesLeft > 0) return 'free';
    if (playerCoins >= this.shakePrice) return 'coins';
    return 'ad';
  }

  public consumeFreeShake(): boolean {
    if (this.freeShakesLeft <= 0) return false;
    this.freeShakesLeft--;
    return true;
  }

  public canRevive(): boolean {
    return this.revivesUsed < this.maxRevivePerRun;
  }

  public consumeRevive(): boolean {
    if (!this.canRevive()) return false;
    this.revivesUsed++;
    return true;
  }

  public canDoubleEndCoins(): boolean {
    return !this.endCoinsDoubled;
  }

  public markEndCoinsDoubled(): void {
    this.endCoinsDoubled = true;
  }

  public getRevivesUsed(): number {
    return this.revivesUsed;
  }

  public getState(): PowerUpState {
    return {
      freeShakesLeft: this.freeShakesLeft,
      shakePrice: this.shakePrice,
      bombPrice: this.bombPrice,
      upgradePrice: this.upgradePrice,
      wildPrice: this.wildPrice,
      freezePrice: this.freezePrice,
      revivesLeft: Math.max(0, this.maxRevivePerRun - this.revivesUsed),
      reviveClearRatio: this.reviveClearRatio,
      endCoinsDoubled: this.endCoinsDoubled,
    };
  }
}

