export type QualityLevel = 'high' | 'medium' | 'low';

export interface QualityFlags {
  readonly level: QualityLevel;
  readonly softBodyEnabled: boolean;
  readonly bokehEnabled: boolean;
  readonly maxDpr: number;
}

/**
 * Adaptive QualityManager (Section 3.4):
 * - Measures rolling frame time; if > 20ms for 2 consecutive seconds, steps down one level.
 * - Low quality automatically disables visual soft-body deformation & bokeh for weak devices.
 * - Supports manual user override (High / Medium / Low).
 */
export class QualityManager {
  private level: QualityLevel = 'high';
  private manualOverride = false;
  private slowAccumSec = 0;

  public getLevel(): QualityLevel {
    return this.level;
  }

  public setManualLevel(level: QualityLevel): void {
    this.level = level;
    this.manualOverride = true;
    this.slowAccumSec = 0;
  }

  public cycleLevel(): QualityLevel {
    const order: QualityLevel[] = ['high', 'medium', 'low'];
    const next = order[(order.indexOf(this.level) + 1) % order.length]!;
    this.setManualLevel(next);
    return next;
  }

  public getFlags(): QualityFlags {
    if (this.level === 'high') {
      return {
        level: 'high',
        softBodyEnabled: true,
        bokehEnabled: true,
        maxDpr: 2,
      };
    }
    if (this.level === 'medium') {
      return {
        level: 'medium',
        softBodyEnabled: true,
        bokehEnabled: false,
        maxDpr: 1.75,
      };
    }
    return {
      level: 'low',
      softBodyEnabled: false,
      bokehEnabled: false,
      maxDpr: 1.25,
    };
  }

  /**
   * Call once per rendered frame. Returns true if quality level downgraded.
   */
  public recordFrame(frameMs: number, dtSec: number): boolean {
    if (this.manualOverride || this.level === 'low') return false;

    if (frameMs > 20) {
      this.slowAccumSec += dtSec;
      if (this.slowAccumSec >= 2.0) {
        this.slowAccumSec = 0;
        this.level = this.level === 'high' ? 'medium' : 'low';
        return true;
      }
    } else {
      this.slowAccumSec = Math.max(0, this.slowAccumSec - dtSec * 0.5);
    }
    return false;
  }
}

