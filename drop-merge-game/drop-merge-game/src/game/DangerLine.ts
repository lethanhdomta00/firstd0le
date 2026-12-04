import balance from '../config/balance.json';
import { FruitState } from './PhysicsWorld';

export interface DangerState {
  readonly isInDanger: boolean;
  readonly holdSec: number;
  readonly maxHoldSec: number;
  readonly countdownNumber: number; // 3, 2, 1 when in danger; 0 otherwise
  readonly progress: number; // 0..1
  readonly triggeredGameOver: boolean;
  readonly violatingIds: ReadonlySet<number>;
}

/**
 * Fair Danger Line (Section 2.5):
 * - Newly dropped fruits get 1.2s grace period
 * - Only settled / low-speed fruits (speed <= dangerMaxSpeed) above dangerLineY count
 * - Resets immediately if all violating fruits leave the danger zone
 * - Triggers Game Over after 3.0s continuous violation
 */
export class DangerLine {
  public readonly lineY = balance.board.dangerLineY;
  private readonly graceSec = balance.board.dangerGraceSec;
  private readonly holdSecLimit = balance.board.dangerHoldSec;
  private readonly maxSpeed = balance.board.dangerMaxSpeed;

  private holdSec = 0;
  private triggered = false;
  private violatingIds = new Set<number>();

  public reset(): void {
    this.holdSec = 0;
    this.triggered = false;
    this.violatingIds.clear();
  }

  public update(fruits: readonly FruitState[], gameTimeSec: number, dtSec: number): DangerState {
    this.violatingIds.clear();

    for (let i = 0; i < fruits.length; i++) {
      const f = fruits[i]!;
      if (f.merged) continue;
      if (gameTimeSec - f.spawnTimeSec < this.graceSec) continue;
      if (f.speed > this.maxSpeed) continue;
      if (f.y - f.radius < this.lineY) {
        this.violatingIds.add(f.id);
      }
    }

    const isInDanger = this.violatingIds.size > 0;
    if (isInDanger) {
      this.holdSec += dtSec;
      if (this.holdSec >= this.holdSecLimit) {
        this.holdSec = this.holdSecLimit;
        this.triggered = true;
      }
    } else {
      this.holdSec = 0;
    }

    const remaining = Math.max(0, this.holdSecLimit - this.holdSec);
    const countdownNumber = isInDanger ? Math.max(1, Math.ceil(remaining)) : 0;

    return {
      isInDanger,
      holdSec: this.holdSec,
      maxHoldSec: this.holdSecLimit,
      countdownNumber,
      progress: Math.min(1, this.holdSec / this.holdSecLimit),
      triggeredGameOver: this.triggered,
      violatingIds: this.violatingIds,
    };
  }
}

