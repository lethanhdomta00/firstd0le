import balance from '../config/balance.json';

export interface FeverState {
  readonly active: boolean;
  readonly chargePercent: number; // 0..100
  readonly remainingSec: number; // 0..10
  readonly durationSec: number;
  readonly scoreMultiplier: number; // 2 when active, 1 otherwise
}

/**
 * Fever Mode Manager (Section 2.2 & 2.4):
 * - Each merge adds +4% * (tier / 2) to Fever gauge
 * - Reaching 100% triggers 10s of Fever Mode: score x2, upbeat BGM, golden sparks & night sky!
 */
export class FeverManager {
  private readonly chargeBase = balance.fever.chargeBasePercent;
  private readonly tierDivisor = balance.fever.chargeTierDivisor;
  private readonly durationSec = balance.fever.durationSec;
  private readonly feverMultiplier = balance.fever.scoreMultiplier;

  private chargePercent = 0;
  private remainingSec = 0;
  private active = false;

  public reset(): void {
    this.chargePercent = 0;
    this.remainingSec = 0;
    this.active = false;
  }

  public restore(chargePercent: number, remainingSec: number): void {
    this.chargePercent = Math.max(0, Math.min(100, chargePercent));
    this.remainingSec = Math.max(0, Math.min(this.durationSec, remainingSec));
    this.active = this.remainingSec > 0;
  }

  /**
   * Adds Fever charge from a merge. Returns true if Fever Mode JUST triggered!
   */
  public onMerge(tier: number): boolean {
    if (this.active) {
      // Small extension cap during Fever? Keep strict 10s per spec (do not overcharge)
      return false;
    }
    const gain = this.chargeBase * (tier / this.tierDivisor);
    this.chargePercent = Math.min(100, this.chargePercent + gain);
    if (this.chargePercent >= 100) {
      this.active = true;
      this.remainingSec = this.durationSec;
      this.chargePercent = 100;
      return true;
    }
    return false;
  }

  /**
   * Advances Fever timer. Returns true if Fever Mode JUST ended.
   */
  public tick(dtSec: number): boolean {
    if (!this.active) return false;
    this.remainingSec -= dtSec;
    if (this.remainingSec <= 0) {
      this.remainingSec = 0;
      this.chargePercent = 0;
      this.active = false;
      return true;
    }
    this.chargePercent = (this.remainingSec / this.durationSec) * 100;
    return false;
  }

  public boostOrExtend(extendSec = 5): 'triggered' | 'extended' {
    if (this.active) {
      this.remainingSec = Math.min(this.durationSec + extendSec, this.remainingSec + extendSec);
      this.chargePercent = Math.min(100, (this.remainingSec / this.durationSec) * 100);
      return 'extended';
    }
    this.active = true;
    this.remainingSec = this.durationSec;
    this.chargePercent = 100;
    return 'triggered';
  }

  public getState(): FeverState {
    return {
      active: this.active,
      chargePercent: this.chargePercent,
      remainingSec: this.remainingSec,
      durationSec: this.durationSec,
      scoreMultiplier: this.active ? this.feverMultiplier : 1,
    };
  }
}

