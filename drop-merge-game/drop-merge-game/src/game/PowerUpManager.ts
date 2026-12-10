import balance from '../config/balance.json';

export type ShakeCostMode = 'free' | 'coins' | 'ad';

export type PowerUpId =
  | 'shake'
  | 'bomb'
  | 'upgrade'
  | 'freeze'
  | 'wild'
  | 'swap'
  | 'magnet'
  | 'snipe'
  | 'vortex'
  | 'clone'
  | 'fever'
  | 'purge'
  | 'gravity'
  | 'crown'
  | 'prism'
  | 'echo'
  | 'shield';

export const MAX_LOADOUT_SIZE = 5;

export const ALL_POWERUP_IDS: readonly PowerUpId[] = [
  'shake',
  'bomb',
  'upgrade',
  'freeze',
  'wild',
  'swap',
  'magnet',
  'snipe',
  'vortex',
  'clone',
  'fever',
  'purge',
  'gravity',
  'crown',
  'prism',
  'echo',
  'shield',
];

export const DEFAULT_LOADOUT: readonly PowerUpId[] = ['shake', 'bomb', 'upgrade', 'freeze', 'wild'];

const VALID_POWERUP_SET = new Set<string>(ALL_POWERUP_IDS);

export function sanitizeLoadout(ids?: readonly string[] | null): PowerUpId[] {
  if (!Array.isArray(ids)) return [...DEFAULT_LOADOUT];
  const out: PowerUpId[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (typeof id === 'string' && VALID_POWERUP_SET.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id as PowerUpId);
      if (out.length >= MAX_LOADOUT_SIZE) break;
    }
  }
  return out.length > 0 ? out : [...DEFAULT_LOADOUT];
}

export interface PowerUpState {
  readonly freeShakesLeft: number;
  readonly shakePrice: number;
  readonly bombPrice: number;
  readonly upgradePrice: number;
  readonly wildPrice: number;
  readonly freezePrice: number;
  readonly swapPrice: number;
  readonly magnetPrice: number;
  readonly snipePrice: number;
  readonly vortexPrice: number;
  readonly clonePrice: number;
  readonly feverPrice: number;
  readonly purgePrice: number;
  readonly gravityPrice: number;
  readonly crownPrice: number;
  readonly prismPrice: number;
  readonly echoPrice: number;
  readonly shieldPrice: number;
  readonly equippedPowerUps: readonly PowerUpId[];
  readonly revivesLeft: number;
  readonly reviveClearRatio: number;
  readonly endCoinsDoubled: boolean;
}

/**
 * PowerUpManager (Section 7 & 8.1):
 * - Shake: 1st use per run is FREE; subsequent uses cost 60 Juicy Coins OR Rewarded Ad.
 * - 12 total support items, player can equip up to 5 items in Loadout per run.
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
  private readonly swapPrice = 40;
  private readonly magnetPrice = 90;
  private readonly snipePrice = 65;
  private readonly vortexPrice = 75;
  private readonly clonePrice = 95;
  private readonly feverPrice = 110;
  private readonly purgePrice = 130;
  private readonly gravityPrice = 80;
  private readonly crownPrice = 140;
  private readonly prismPrice = 110;
  private readonly echoPrice = 95;
  private readonly shieldPrice = 100;
  private readonly maxRevivePerRun = balance.economy.maxRevivePerRun;
  private readonly reviveClearRatio = balance.economy.reviveClearTopRatio;

  private freeShakesLeft = this.freeShakePerRun;
  private revivesUsed = 0;
  private endCoinsDoubled = false;
  private equippedPowerUps: PowerUpId[] = [...DEFAULT_LOADOUT];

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

  public setLoadout(ids?: readonly string[] | null): readonly PowerUpId[] {
    this.equippedPowerUps = sanitizeLoadout(ids);
    return this.getLoadout();
  }

  public getLoadout(): readonly PowerUpId[] {
    return [...this.equippedPowerUps];
  }

  public isEquipped(id: PowerUpId): boolean {
    return this.equippedPowerUps.includes(id);
  }

  public getPrice(id: PowerUpId): number {
    switch (id) {
      case 'shake':
        return this.shakePrice;
      case 'bomb':
        return this.bombPrice;
      case 'upgrade':
        return this.upgradePrice;
      case 'freeze':
        return this.freezePrice;
      case 'wild':
        return this.wildPrice;
      case 'swap':
        return this.swapPrice;
      case 'magnet':
        return this.magnetPrice;
      case 'snipe':
        return this.snipePrice;
      case 'vortex':
        return this.vortexPrice;
      case 'clone':
        return this.clonePrice;
      case 'fever':
        return this.feverPrice;
      case 'purge':
        return this.purgePrice;
      case 'gravity':
        return this.gravityPrice;
      case 'crown':
        return this.crownPrice;
      case 'prism':
        return this.prismPrice;
      case 'echo':
        return this.echoPrice;
      case 'shield':
        return this.shieldPrice;
    }
  }

  public getState(): PowerUpState {
    return {
      freeShakesLeft: this.freeShakesLeft,
      shakePrice: this.shakePrice,
      bombPrice: this.bombPrice,
      upgradePrice: this.upgradePrice,
      wildPrice: this.wildPrice,
      freezePrice: this.freezePrice,
      swapPrice: this.swapPrice,
      magnetPrice: this.magnetPrice,
      snipePrice: this.snipePrice,
      vortexPrice: this.vortexPrice,
      clonePrice: this.clonePrice,
      feverPrice: this.feverPrice,
      purgePrice: this.purgePrice,
      gravityPrice: this.gravityPrice,
      crownPrice: this.crownPrice,
      prismPrice: this.prismPrice,
      echoPrice: this.echoPrice,
      shieldPrice: this.shieldPrice,
      equippedPowerUps: [...this.equippedPowerUps],
      revivesLeft: Math.max(0, this.maxRevivePerRun - this.revivesUsed),
      reviveClearRatio: this.reviveClearRatio,
      endCoinsDoubled: this.endCoinsDoubled,
    };
  }
}

