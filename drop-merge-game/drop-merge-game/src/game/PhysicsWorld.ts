import * as planck from 'planck';
import balance from '../config/balance.json';
import { getTierConfig } from '../config/tiers';
import { FaceMood } from '../render/FaceLayer';

export interface FruitState {
  readonly id: number;
  readonly tier: number;
  readonly radius: number;
  readonly isWild?: boolean;
  x: number;
  y: number;
  angle: number;
  prevX: number;
  prevY: number;
  prevAngle: number;
  vx: number; // logical px per 60Hz tick
  vy: number; // logical px per 60Hz tick
  speed: number; // logical px per 60Hz tick
  isSleeping: boolean;
  readonly spawnTimeSec: number;
  merged: boolean;
  happyUntilSec: number;
  hurtUntilSec: number; // Direct hard impact -> ouch/crying face
  angularSpeed: number; // |rad/s| -> dizzy face when spinning fast
  crushedByHeavier: boolean; // Smaller fruit trapped under heavier fruit -> annoyed face
  crushedTimerSec: number; // Continuous time spent crushed (debounces brief 1-frame grazing)
  sleepStartSec: number; // Timestamp when fruit went to sleep -> cozy sleepy face

  // Smoothed emotion state machine (prevents mood flickering!)
  mood: FaceMood;
  moodChangedAtSec: number;
  moodMinHoldUntilSec: number;
  smoothGazeX: number;
  smoothGazeY: number;

  // Visual Soft-Body: Impact Squish (damped spring, max ±14%)
  impactDeform: number;
  impactVel: number;
  impactAngle: number;
  impactOffsetX: number;
  impactOffsetY: number;

  // Visual Soft-Body: Static Squeeze (contact pressure, max 9.5%)
  squeezeAngle: number;
  targetSqueeze: number;
  currentSqueeze: number;

  // Per-tick scratch accumulators for O(contacts) stress tensor
  _stressCos2: number;
  _stressSin2: number;
  _stressTotal: number;
}

export interface CollisionPair {
  readonly idA: number;
  readonly idB: number;
}

export interface PhysicsStats {
  totalFruits: number;
  sleepingFruits: number;
  movingFruits: number;
  magnetActivePairs: number;
  magnetSuppressed: boolean;
  stepTimeMs: number;
}

const WALL_THICKNESS = 80;
const WALL_TOP_EXTENSION = 260;

// Soft-body visual tuning constants (plump, silky jelly feel — never harsh or distorted)
const MAX_IMPACT_DEFORM = 0.095; // tasteful ±9.5% peak on hard impact
const IMPACT_SPRING_K = 165; // smooth organic jelly bounce
const IMPACT_SPRING_DAMP = 13.5; // soft, non-twitchy settle
const MAX_STATIC_SQUEEZE = 0.055; // gentle 5.5% cushion squeeze under load
const SQUEEZE_LERP_RATE = 5.5; // ultra-smooth gradual transition

/**
 * Pure Planck.js (Box2D) Physics World with Visual Soft-Body Squish & Squeeze telemetry.
 * Colliders remain 100% rigid circles for rock-solid stacking stability.
 */
export class PhysicsWorld {
  private readonly width: number;
  private readonly height: number;
  private readonly fixedDtSec: number;
  private readonly scale: number;

  private world!: planck.World;
  private bodies = new Map<number, planck.Body>();

  private fruits: FruitState[] = [];
  private fruitMap = new Map<number, FruitState>();
  private nextId = 1;

  private pendingPairs: CollisionPair[] = [];

  public magnetEnabled: boolean;
  public softBodyEnabled = true;
  public onImpact: ((dv: number, tier: number) => void) | null = null;
  private magnetActivePairs = 0;
  private magnetSuppressed = false;
  private lastStepTimeMs = 0;
  private currentTimeSec = 0;

  constructor() {
    this.width = balance.board.logicalWidth;
    this.height = balance.board.logicalHeight;
    this.fixedDtSec = 1 / balance.physics.fixedHz;
    this.scale = balance.physics.scalePxPerMeter;
    this.magnetEnabled = balance.magnet.enabled;

    this.initWorld();
  }

  public getFruits(): readonly FruitState[] {
    return this.fruits;
  }

  public getFruitById(id: number): FruitState | undefined {
    return this.fruitMap.get(id);
  }

  public reset(): void {
    this.bodies.clear();
    this.fruits.length = 0;
    this.fruitMap.clear();
    this.pendingPairs.length = 0;
    this.nextId = 1;
    this.magnetActivePairs = 0;
    this.magnetSuppressed = false;
    this.currentTimeSec = 0;
    this.initWorld();
  }

  private initWorld(): void {
    const cfg = balance.physics;
    const s = this.scale;
    const world = new planck.World({
      gravity: planck.Vec2(0, cfg.gravityY),
      allowSleep: cfg.allowSleep,
    });

    const ground = world.createBody({ type: 'static' });
    const wallFix = {
      friction: cfg.friction,
      restitution: cfg.restitution,
    };

    const w = this.width / s;
    const h = this.height / s;
    const t = WALL_THICKNESS / s;
    const topExt = WALL_TOP_EXTENSION / s;
    const wallH = h + topExt + t;
    const wallCenterY = (h - topExt + t) / 2;

    // Floor
    ground.createFixture(
      planck.Box((w + t * 2) / 2, t / 2, planck.Vec2(w / 2, h + t / 2), 0),
      wallFix,
    );
    // Left wall
    ground.createFixture(
      planck.Box(t / 2, wallH / 2, planck.Vec2(-t / 2, wallCenterY), 0),
      wallFix,
    );
    // Right wall
    ground.createFixture(
      planck.Box(t / 2, wallH / 2, planck.Vec2(w + t / 2, wallCenterY), 0),
      wallFix,
    );

    world.on('begin-contact', (contact: planck.Contact) => {
      const idA = contact.getFixtureA().getBody().getUserData() as number | null;
      const idB = contact.getFixtureB().getBody().getUserData() as number | null;
      if (typeof idA !== 'number' || typeof idB !== 'number') return;
      const fruitA = this.fruitMap.get(idA);
      const fruitB = this.fruitMap.get(idB);
      if (!fruitA || !fruitB || fruitA.merged || fruitB.merged) return;
      if (fruitA.tier === fruitB.tier) {
        this.pendingPairs.push({ idA, idB });
      }
    });

    // Post-solve: capture exact normalImpulse & contact normal for Impact Squish + Static Squeeze
    world.on('post-solve', (contact: planck.Contact, impulse: planck.ContactImpulse) => {
      if (!this.softBodyEnabled) return;

      const normalImpulses = impulse.normalImpulses;
      let totalImpulse = 0;
      for (let i = 0; i < normalImpulses.length; i++) {
        totalImpulse += normalImpulses[i] ?? 0;
      }
      if (totalImpulse <= 0.0001) return;

      const bodyA = contact.getFixtureA().getBody();
      const bodyB = contact.getFixtureB().getBody();
      const idA = bodyA.getUserData() as number | null;
      const idB = bodyB.getUserData() as number | null;
      const fruitA = typeof idA === 'number' ? this.fruitMap.get(idA) : undefined;
      const fruitB = typeof idB === 'number' ? this.fruitMap.get(idB) : undefined;
      if (!fruitA && !fruitB) return;

      const wm = contact.getWorldManifold(null);
      if (!wm) return;
      const nx = wm.normal.x;
      const ny = wm.normal.y;
      const axisAngle = Math.atan2(ny, nx);
      const cos2 = Math.cos(2 * axisAngle);
      const sin2 = Math.sin(2 * axisAngle);

      if (fruitA && !fruitA.merged) {
        this.applyPostSolveToFruit(fruitA, bodyA, totalImpulse, nx, ny, axisAngle, cos2, sin2);
      }
      if (fruitB && !fruitB.merged) {
        this.applyPostSolveToFruit(fruitB, bodyB, totalImpulse, -nx, -ny, axisAngle, cos2, sin2);
      }
    });

    this.world = world;
  }

  private applyPostSolveToFruit(
    fruit: FruitState,
    body: planck.Body,
    normalImpulse: number,
    nx: number,
    ny: number,
    axisAngle: number,
    cos2: number,
    sin2: number,
  ): void {
    const mass = Math.max(0.08, body.getMass());
    // Delta-v equivalent in m/s (normalizes small Blueberry vs giant Mega Melon)
    const dv = normalImpulse / mass;

    // 1. Static squeeze stress tensor accumulation (weighted by force relative to own weight)
    // Gravity weight per 60Hz step is mass * gravityY * dt
    const ownWeightImpulse = mass * balance.physics.gravityY * this.fixedDtSec;
    const pressureRatio = normalImpulse / Math.max(0.001, ownWeightImpulse);
    fruit._stressCos2 += pressureRatio * cos2;
    fruit._stressSin2 += pressureRatio * sin2;
    fruit._stressTotal += pressureRatio;

    // 2. Impact Squish spring kick (velocity-only impulse so squish eases smoothly from 0 -> peak -> 0!)
    if (dv > 1.25) {
      this.onImpact?.(dv, fruit.tier);
      const kick = Math.min(MAX_IMPACT_DEFORM, (dv - 1.15) * 0.018);
      if (kick > Math.abs(fruit.impactDeform) * 0.5) {
        fruit.impactAngle = axisAngle;
      }
      fruit.impactVel = Math.min(2.2, fruit.impactVel + kick * 14.5);

      // Gentle 0.5–1.2px visual indent shift away from contact
      const shiftPx = Math.min(1.2, kick * 10);
      fruit.impactOffsetX = Math.max(-1.4, Math.min(1.4, fruit.impactOffsetX - nx * shiftPx));
      fruit.impactOffsetY = Math.max(-1.4, Math.min(1.4, fruit.impactOffsetY - ny * shiftPx));

      // 3. Direct hard bonk triggers cute ouch / crying expression!
      if (dv > 2.55) {
        const cryDur = dv > 4.2 ? 1.25 : 0.85;
        const until = this.currentTimeSec + cryDur;
        if (until > fruit.hurtUntilSec) {
          fruit.hurtUntilSec = until;
        }
      }
    }
  }

  public spawnFruit(
    tier: number,
    x: number,
    y: number,
    spawnTimeSec: number,
    initialVx = 0,
    initialVy = 0,
    happyDurationSec = 0,
    initialAngle = 0,
    isWild = false,
  ): FruitState {
    const tierCfg = getTierConfig(tier);
    const radius = tierCfg.radius;
    const clampedX = Math.max(radius + 1, Math.min(this.width - radius - 1, x));
    const clampedY = Math.min(this.height - radius - 1, y);
    const id = this.nextId++;

    const state: FruitState = {
      id,
      tier,
      radius,
      isWild,
      x: clampedX,
      y: clampedY,
      angle: initialAngle,
      prevX: clampedX,
      prevY: clampedY,
      prevAngle: initialAngle,
      vx: initialVx,
      vy: initialVy,
      speed: Math.hypot(initialVx, initialVy),
      isSleeping: false,
      spawnTimeSec,
      merged: false,
      happyUntilSec: happyDurationSec > 0 ? spawnTimeSec + happyDurationSec : 0,
      hurtUntilSec: 0,
      angularSpeed: 0,
      crushedByHeavier: false,
      crushedTimerSec: 0,
      sleepStartSec: -1,
      mood: happyDurationSec > 0 ? 'happy' : 'idle',
      moodChangedAtSec: spawnTimeSec,
      moodMinHoldUntilSec: happyDurationSec > 0 ? spawnTimeSec + happyDurationSec : 0,
      smoothGazeX: 0,
      smoothGazeY: 0,
      impactDeform: happyDurationSec > 0 ? -0.1 : 0, // Freshly merged fruit pops in with elastic bounce!
      impactVel: happyDurationSec > 0 ? 1.8 : 0,
      impactAngle: Math.PI * 0.5,
      impactOffsetX: 0,
      impactOffsetY: 0,
      squeezeAngle: Math.PI * 0.5,
      targetSqueeze: 0,
      currentSqueeze: 0,
      _stressCos2: 0,
      _stressSin2: 0,
      _stressTotal: 0,
    };

    const cfg = balance.physics;
    const s = this.scale;
    const body = this.world.createDynamicBody({
      position: planck.Vec2(clampedX / s, clampedY / s),
      angle: initialAngle,
      linearDamping: cfg.linearDamping,
      angularDamping: cfg.angularDamping,
      bullet: true,
      userData: id,
    });
    body.createFixture(planck.Circle(radius / s), {
      density: 1.0 + tier * 0.12,
      friction: cfg.friction,
      restitution: cfg.restitution,
    });
    if (initialVx !== 0 || initialVy !== 0) {
      body.setLinearVelocity(
        planck.Vec2((initialVx * cfg.fixedHz) / s, (initialVy * cfg.fixedHz) / s),
      );
    }

    this.bodies.set(id, body);
    this.fruits.push(state);
    this.fruitMap.set(id, state);
    return state;
  }

  public removeFruit(id: number): void {
    const fruit = this.fruitMap.get(id);
    if (!fruit) return;

    this.fruitMap.delete(id);
    const idx = this.fruits.indexOf(fruit);
    if (idx !== -1) {
      const last = this.fruits[this.fruits.length - 1]!;
      this.fruits[idx] = last;
      this.fruits.pop();
    }

    const body = this.bodies.get(id);
    if (body) {
      this.world.destroyBody(body);
      this.bodies.delete(id);
    }
  }

  public clearTopFruits(ratio: number): number {
    if (this.fruits.length === 0) return 0;
    const sorted = [...this.fruits].sort((a, b) => a.y - b.y);
    const removeCount = Math.max(1, Math.ceil(sorted.length * Math.max(0.1, Math.min(0.8, ratio))));
    const toRemove = sorted.slice(0, removeCount);
    for (let i = 0; i < toRemove.length; i++) {
      this.removeFruit(toRemove[i]!.id);
    }
    // Wake remaining fruits so none stay floating in mid-air
    for (let i = 0; i < this.fruits.length; i++) {
      const body = this.bodies.get(this.fruits[i]!.id);
      body?.setAwake(true);
    }
    return toRemove.length;
  }

  /**
   * Bomb Power-Up: removes up to maxCount smallest fruits (tier <= maxTier),
   * or falls back to top 25% fruits if no small fruits exist.
   */
  public clearSmallestFruits(maxTier = 3, maxCount = 5): number {
    if (this.fruits.length === 0) return 0;
    const small = this.fruits
      .filter((f) => f.tier <= maxTier)
      .sort((a, b) => a.tier - b.tier || a.y - b.y)
      .slice(0, maxCount);
    if (small.length === 0) {
      return this.clearTopFruits(0.25);
    }
    for (let i = 0; i < small.length; i++) {
      this.removeFruit(small[i]!.id);
    }
    for (let i = 0; i < this.fruits.length; i++) {
      const body = this.bodies.get(this.fruits[i]!.id);
      body?.setAwake(true);
    }
    return small.length;
  }

  /**
   * Upgrade Power-Up: upgrades the highest fruit below tier 11 by +1 tier.
   */
  public upgradeBestFruit(spawnTimeSec: number): { fromTier: number; toTier: number; x: number; y: number } | null {
    const upgradable = this.fruits
      .filter((f) => !f.merged && !f.isWild && f.tier < 11)
      .sort((a, b) => b.tier - a.tier || a.y - b.y);
    const target = upgradable[0];
    if (!target) return null;
    const fromTier = target.tier;
    const toTier = fromTier + 1;
    const x = target.x;
    const y = target.y;
    this.removeFruit(target.id);
    this.spawnFruit(toTier, x, y, spawnTimeSec, 0, -1, 1.0);
    for (let i = 0; i < this.fruits.length; i++) {
      this.bodies.get(this.fruits[i]!.id)?.setAwake(true);
    }
    return { fromTier, toTier, x, y };
  }

  /**
   * Magnet Power-Up: finds the closest same-tier pair (< 11) and merges them at their midpoint.
   */
  public magnetMergeNearestPair(
    spawnTimeSec: number,
  ): { fromTier: number; toTier: number; x: number; y: number } | null {
    const candidates = this.fruits.filter((f) => !f.merged && !f.isWild && f.tier < 11);
    let bestA: (typeof candidates)[number] | null = null;
    let bestB: (typeof candidates)[number] | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const a = candidates[i]!;
      for (let j = i + 1; j < candidates.length; j++) {
        const b = candidates[j]!;
        if (a.tier !== b.tier) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestA = a;
          bestB = b;
        }
      }
    }

    if (!bestA || !bestB) return null;
    const fromTier = bestA.tier;
    const toTier = fromTier + 1;
    const midX = (bestA.x + bestB.x) * 0.5;
    const midY = (bestA.y + bestB.y) * 0.5;

    this.removeFruit(bestA.id);
    this.removeFruit(bestB.id);
    this.spawnFruit(toTier, midX, midY, spawnTimeSec, 0, -1.2, 1.0);
    for (let i = 0; i < this.fruits.length; i++) {
      this.bodies.get(this.fruits[i]!.id)?.setAwake(true);
    }
    return { fromTier, toTier, x: midX, y: midY };
  }

  /**
   * Physical Jar Shake Power-Up: wakes all fruits and applies lively upward + lateral impulses
   * to unstick near-merges without launching fruits out of the jar!
   */
  public applyJarShake(): void {
    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i]!;
      const body = this.bodies.get(f.id);
      if (!body) continue;
      body.setAwake(true);
      const vx = (Math.random() - 0.5) * 6.5;
      const vy = -(3.2 + Math.random() * 2.8);
      const cur = body.getLinearVelocity();
      body.setLinearVelocity(planck.Vec2(cur.x + vx, cur.y + vy));
    }
  }

  /**
   * Snipe Power-Up: removes the highest-positioned small fruit (tier <= maxTier),
   * or the highest-positioned fruit overall if none <= maxTier exist.
   */
  public snipeHighestSmallFruit(maxTier = 5): { tier: number; x: number; y: number } | null {
    if (this.fruits.length === 0) return null;
    const candidates = this.fruits.filter((f) => !f.merged && !f.isWild && f.tier <= maxTier);
    const pool = candidates.length > 0 ? candidates : this.fruits.filter((f) => !f.merged);
    if (pool.length === 0) return null;
    const sorted = [...pool].sort((a, b) => a.y - b.y || a.tier - b.tier);
    const target = sorted[0]!;
    const result = { tier: target.tier, x: target.x, y: target.y };
    this.removeFruit(target.id);
    for (let i = 0; i < this.fruits.length; i++) {
      this.bodies.get(this.fruits[i]!.id)?.setAwake(true);
    }
    return result;
  }

  /**
   * Vortex Power-Up: pulls same-tier fruits toward each other with a gentle swirl
   * to trigger natural chain merges without forcing an instant merge.
   */
  public applyVortexPull(): number {
    if (this.fruits.length < 2) return 0;
    let pulled = 0;
    for (let i = 0; i < this.fruits.length; i++) {
      const a = this.fruits[i]!;
      const bodyA = this.bodies.get(a.id);
      if (!bodyA) continue;
      let nearest: (typeof this.fruits)[number] | null = null;
      let bestDistSq = Infinity;
      for (let j = 0; j < this.fruits.length; j++) {
        if (i === j) continue;
        const b = this.fruits[j]!;
        if (b.tier !== a.tier) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          nearest = b;
        }
      }
      if (!nearest || bestDistSq < 1) continue;
      const dist = Math.sqrt(bestDistSq);
      const dx = (nearest.x - a.x) / dist;
      const dy = (nearest.y - a.y) / dist;
      bodyA.setAwake(true);
      const cur = bodyA.getLinearVelocity();
      bodyA.setLinearVelocity(planck.Vec2(cur.x + dx * 4.5, cur.y + dy * 3.5 + 0.8));
      pulled++;
    }
    return pulled;
  }

  /**
   * Purge Power-Up: removes all fruits of the lowest tier currently present in the jar.
   */
  public purgeLowestTierFruits(): { tier: number; removed: number } | null {
    const active = this.fruits.filter((f) => !f.merged && !f.isWild);
    if (active.length === 0) return null;
    let minTier = active[0]!.tier;
    for (let i = 1; i < active.length; i++) {
      if (active[i]!.tier < minTier) {
        minTier = active[i]!.tier;
      }
    }
    const targets = active.filter((f) => f.tier === minTier);
    for (let i = 0; i < targets.length; i++) {
      this.removeFruit(targets[i]!.id);
    }
    for (let i = 0; i < this.fruits.length; i++) {
      this.bodies.get(this.fruits[i]!.id)?.setAwake(true);
    }
    return { tier: minTier, removed: targets.length };
  }

  /**
   * Gravity Crush Power-Up: wakes all fruits and drives them sharply downward to pack gaps.
   */
  public applyGravityCrush(): number {
    let affected = 0;
    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i]!;
      if (f.merged) continue;
      const body = this.bodies.get(f.id);
      if (!body) continue;
      body.setAwake(true);
      const vx = (Math.random() - 0.5) * 0.9;
      body.applyLinearImpulse(planck.Vec2(vx, 8.5 + f.radius * 0.14), body.getWorldCenter(), true);
      affected++;
    }
    return affected;
  }

  /**
   * Crown Power-Up: upgrades up to `count` highest-tier fruits (< 11) by +1 tier.
   */
  public upgradeTopFruits(spawnTimeSec: number, count = 2): number {
    const upgradable = this.fruits
      .filter((f) => !f.merged && !f.isWild && f.tier < 11)
      .sort((a, b) => b.tier - a.tier || a.y - b.y)
      .slice(0, count);

    if (upgradable.length === 0) return 0;
    for (let i = 0; i < upgradable.length; i++) {
      const t = upgradable[i]!;
      this.removeFruit(t.id);
      this.spawnFruit(t.tier + 1, t.x, t.y, spawnTimeSec, 0, -1, 1.0);
    }
    for (let i = 0; i < this.fruits.length; i++) {
      this.bodies.get(this.fruits[i]!.id)?.setAwake(true);
    }
    return upgradable.length;
  }

  /**
   * Prism Power-Up: transmutes up to `maxCount` small fruits (tier <= 4) to `targetTier` (capped at 6).
   */
  public transmuteSmallFruitsToTier(targetTier: number, spawnTimeSec: number, maxCount = 3): number {
    const clampedTarget = Math.max(1, Math.min(6, targetTier));
    const candidates = this.fruits
      .filter((f) => !f.merged && !f.isWild && f.tier <= 4 && f.tier !== clampedTarget)
      .sort((a, b) => a.y - b.y)
      .slice(0, maxCount);

    if (candidates.length === 0) return 0;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i]!;
      this.removeFruit(c.id);
      this.spawnFruit(clampedTarget, c.x, c.y, spawnTimeSec, 0, -0.8, 1.0);
    }
    for (let i = 0; i < this.fruits.length; i++) {
      this.bodies.get(this.fruits[i]!.id)?.setAwake(true);
    }
    return candidates.length;
  }

  /**
   * Shield Power-Up: nudges fruits near/above the danger line downward into safe space.
   */
  public pushDownDangerFruits(dangerLineY: number): number {
    let pushed = 0;
    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i]!;
      if (f.merged) continue;
      if (f.y - f.radius <= dangerLineY + 60) {
        const body = this.bodies.get(f.id);
        if (!body) continue;
        body.setAwake(true);
        body.applyLinearImpulse(planck.Vec2(0, 6.0), body.getWorldCenter(), true);
        pushed++;
      }
    }
    return pushed;
  }

  public applyMergePop(centerX: number, centerY: number, effectRadius: number, excludeId?: number): void {
    const maxDist = effectRadius * 2.15;
    const maxDistSq = maxDist * maxDist;
    const hz = balance.physics.fixedHz;

    for (let i = 0; i < this.fruits.length; i++) {
      const fruit = this.fruits[i]!;
      if (fruit.id === excludeId) continue;
      const dx = fruit.x - centerX;
      const dy = fruit.y - centerY;
      const distSq = dx * dx + dy * dy;
      if (distSq > maxDistSq || distSq < 0.0001) continue;

      const dist = Math.sqrt(distSq);
      const falloff = 1 - dist / maxDist;
      const nx = dx / dist;
      const ny = dy / dist;

      const body = this.bodies.get(fruit.id);
      if (!body) continue;
      body.setAwake(true);
      const vel = body.getLinearVelocity();
      const impulseMeters = (1.6 * falloff * hz) / this.scale;
      const liftMeters = (0.35 * falloff * hz) / this.scale;
      body.setLinearVelocity(
        planck.Vec2(vel.x + nx * impulseMeters, vel.y + ny * impulseMeters - liftMeters),
      );
    }
  }

  public step(gameTimeSec = 0): readonly CollisionPair[] {
    const t0 = performance.now();
    this.currentTimeSec = gameTimeSec;
    this.pendingPairs.length = 0;

    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i]!;
      f.prevX = f.x;
      f.prevY = f.y;
      f.prevAngle = f.angle;
      f._stressCos2 = 0;
      f._stressSin2 = 0;
      f._stressTotal = 0;
    }

    this.applySmartMagneticNudge();

    const cfg = balance.physics;
    this.world.step(this.fixedDtSec, cfg.velocityIterations, cfg.positionIterations);
    this.collectActiveContacts();
    this.syncFromWorld();

    if (this.softBodyEnabled) {
      this.updateSoftBodyDeformation(this.fixedDtSec);
    }

    this.lastStepTimeMs = performance.now() - t0;
    return this.pendingPairs;
  }

  /**
   * Updates damped-spring Impact Squish & O(contacts) Static Squeeze.
   * Sleeping fruits retain their current settled squeeze with zero per-frame contact scanning!
   */
  private updateSoftBodyDeformation(dt: number): void {
    const lerpFactor = 1 - Math.exp(-SQUEEZE_LERP_RATE * dt);
    const offsetDecay = Math.exp(-16 * dt);

    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i]!;

      // 1. Damped harmonic oscillator for Impact Squish (runs until settled)
      if (Math.abs(f.impactDeform) > 0.0008 || Math.abs(f.impactVel) > 0.004) {
        const accel = -IMPACT_SPRING_K * f.impactDeform - IMPACT_SPRING_DAMP * f.impactVel;
        f.impactVel += accel * dt;
        f.impactDeform += f.impactVel * dt;

        if (f.impactDeform > MAX_IMPACT_DEFORM) {
          f.impactDeform = MAX_IMPACT_DEFORM;
          if (f.impactVel > 0) f.impactVel *= -0.3;
        } else if (f.impactDeform < -MAX_IMPACT_DEFORM) {
          f.impactDeform = -MAX_IMPACT_DEFORM;
          if (f.impactVel < 0) f.impactVel *= -0.3;
        }
      } else {
        f.impactDeform = 0;
        f.impactVel = 0;
      }

      if (Math.abs(f.impactOffsetX) > 0.05 || Math.abs(f.impactOffsetY) > 0.05) {
        f.impactOffsetX *= offsetDecay;
        f.impactOffsetY *= offsetDecay;
      } else {
        f.impactOffsetX = 0;
        f.impactOffsetY = 0;
      }

      // 2. Static Squeeze: skip recomputation for sleeping fruits to save CPU!
      if (f.isSleeping) {
        continue;
      }

      const body = this.bodies.get(f.id);
      if (!body) continue;

      // O(contacts) inspection of this body's contact edges only (never O(N^2))
      let touchingCount = 0;
      let hasHeavierAbove = false;
      for (let edge = body.getContactList(); edge; edge = edge.next) {
        if (!edge.contact.isTouching()) continue;
        touchingCount++;
        const otherId = edge.other?.getUserData() as number | null;
        if (typeof otherId === 'number') {
          const otherFruit = this.fruitMap.get(otherId);
          if (otherFruit && otherFruit.tier > f.tier && otherFruit.y < f.y - f.radius * 0.15) {
            hasHeavierAbove = true;
          }
        }
      }
      f.crushedByHeavier = hasHeavierAbove;
      if (hasHeavierAbove) {
        f.crushedTimerSec = Math.min(2.0, f.crushedTimerSec + dt);
      } else {
        f.crushedTimerSec = Math.max(0, f.crushedTimerSec - dt * 2.5);
      }

      if (touchingCount >= 2 && f._stressTotal > 1.4) {
        const dirMag = Math.hypot(f._stressCos2, f._stressSin2);
        const excessLoad = Math.max(0, dirMag - 1.3);
        f.targetSqueeze = Math.min(MAX_STATIC_SQUEEZE, excessLoad * 0.014);

        if (dirMag > 0.05) {
          const desiredAngle = 0.5 * Math.atan2(f._stressSin2, f._stressCos2);
          // Smooth shortest-angle blend (modulo PI since compression axis is bidirectional)
          let diff = desiredAngle - f.squeezeAngle;
          while (diff > Math.PI * 0.5) diff -= Math.PI;
          while (diff < -Math.PI * 0.5) diff += Math.PI;
          f.squeezeAngle += diff * lerpFactor;
        }
      } else {
        f.targetSqueeze = 0;
      }

      f.currentSqueeze += (f.targetSqueeze - f.currentSqueeze) * lerpFactor;
      if (f.currentSqueeze < 0.001 && f.targetSqueeze === 0) {
        f.currentSqueeze = 0;
      }
    }
  }

  private applySmartMagneticNudge(): void {
    this.magnetActivePairs = 0;
    this.magnetSuppressed = false;

    if (!this.magnetEnabled || this.fruits.length < 2) return;

    const cfg = balance.magnet;
    let movingCount = 0;
    for (let i = 0; i < this.fruits.length; i++) {
      if (!this.fruits[i]!.isSleeping) {
        movingCount++;
      }
    }
    if (movingCount > cfg.disableWhenMovingCountOver) {
      this.magnetSuppressed = true;
      return;
    }

    const maxGap = cfg.maxSurfaceGapPx;
    const maxForce = cfg.maxForce;
    const count = this.fruits.length;

    for (let i = 0; i < count; i++) {
      const a = this.fruits[i]!;
      if (a.isSleeping || a.merged) continue;

      for (let j = i + 1; j < count; j++) {
        const b = this.fruits[j]!;
        if (b.isSleeping || b.merged || a.tier !== b.tier) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const maxDist = minDist + maxGap;
        const distSq = dx * dx + dy * dy;

        if (distSq >= maxDist * maxDist || distSq <= minDist * minDist) continue;

        const dist = Math.sqrt(distSq);
        const surfaceGap = dist - minDist;
        const t = surfaceGap / maxGap;
        const forceMag = maxForce * Math.sin(t * Math.PI);
        if (forceMag <= 0) continue;

        const bodyA = this.bodies.get(a.id);
        const bodyB = this.bodies.get(b.id);
        if (!bodyA || !bodyB) continue;

        const nx = dx / dist;
        const ny = dy / dist;
        this.magnetActivePairs++;

        const planckForce = (forceMag / 0.00035) * 2.4 * Math.min(bodyA.getMass(), 3.0);
        const fx = nx * planckForce;
        const fy = ny * planckForce;
        bodyA.applyForceToCenter(planck.Vec2(fx, fy), false);
        bodyB.applyForceToCenter(planck.Vec2(-fx, -fy), false);
      }
    }
  }

  private collectActiveContacts(): void {
    for (let c = this.world.getContactList(); c; c = c.getNext()) {
      if (!c.isTouching()) continue;
      const idA = c.getFixtureA().getBody().getUserData() as number | null;
      const idB = c.getFixtureB().getBody().getUserData() as number | null;
      if (typeof idA !== 'number' || typeof idB !== 'number') continue;
      const fruitA = this.fruitMap.get(idA);
      const fruitB = this.fruitMap.get(idB);
      if (!fruitA || !fruitB || fruitA.merged || fruitB.merged) continue;
      if (fruitA.tier === fruitB.tier) {
        this.pendingPairs.push({ idA, idB });
      }
    }
  }

  private syncFromWorld(): void {
    const s = this.scale;
    const invHz = 1 / balance.physics.fixedHz;
    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i]!;
      const body = this.bodies.get(f.id);
      if (!body) continue;
      const pos = body.getPosition();
      const vel = body.getLinearVelocity();
      f.x = pos.x * s;
      f.y = pos.y * s;
      f.angle = body.getAngle();
      f.vx = vel.x * s * invHz;
      f.vy = vel.y * s * invHz;
      f.speed = Math.hypot(f.vx, f.vy);
      f.angularSpeed = Math.abs(body.getAngularVelocity());
      const nowSleeping = !body.isAwake();
      if (nowSleeping && !f.isSleeping) {
        f.sleepStartSec = this.currentTimeSec;
      } else if (!nowSleeping) {
        f.sleepStartSec = -1;
      }
      f.isSleeping = nowSleeping;
    }
  }

  public getStats(): PhysicsStats {
    let sleeping = 0;
    const total = this.fruits.length;
    for (let i = 0; i < total; i++) {
      if (this.fruits[i]!.isSleeping) sleeping++;
    }
    return {
      totalFruits: total,
      sleepingFruits: sleeping,
      movingFruits: total - sleeping,
      magnetActivePairs: this.magnetActivePairs,
      magnetSuppressed: this.magnetSuppressed,
      stepTimeMs: this.lastStepTimeMs,
    };
  }
}
