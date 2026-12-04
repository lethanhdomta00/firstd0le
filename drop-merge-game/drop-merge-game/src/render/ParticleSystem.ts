/**
 * Object-pooled VFX ParticleSystem (Section 6.6):
 * - Zero GC allocations per frame
 * - Juice splash droplets on merge
 * - Golden Fever sparks
 * - Festive Mega Melon confetti burst
 * - Particle cap adapts automatically to QualityManager level
 */
type ParticleKind = 'drop' | 'spark' | 'confetti';

interface Particle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  angle: number;
  vAngle: number;
  age: number;
  life: number;
  gravity: number;
}

const POOL_SIZE = 180;
const CONFETTI_COLORS = ['#FF6B6B', '#FFE066', '#51CF66', '#4DABF7', '#FF87AB', '#FAB005', '#CC5DE8'];

export class ParticleSystem {
  private readonly pool: Particle[];
  private activeCount = 0;
  private maxParticles = POOL_SIZE;

  constructor() {
    this.pool = Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      kind: 'drop',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#FFFFFF',
      angle: 0,
      vAngle: 0,
      age: 0,
      life: 0.5,
      gravity: 420,
    }));
  }

  public setMaxParticles(limit: number): void {
    this.maxParticles = Math.max(20, Math.min(POOL_SIZE, limit));
  }

  public clear(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i]!.active = false;
    }
    this.activeCount = 0;
  }

  private acquire(): Particle | null {
    if (this.activeCount >= this.maxParticles) return null;
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i]!;
      if (!p.active) {
        p.active = true;
        this.activeCount++;
        return p;
      }
    }
    return null;
  }

  public emitJuiceSplash(x: number, y: number, radius: number, color: string, tier: number): void {
    const count = Math.min(20, 7 + tier);
    for (let i = 0; i < count; i++) {
      const p = this.acquire();
      if (!p) break;
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 95 + Math.random() * (130 + tier * 14);
      p.kind = 'drop';
      p.x = x + Math.cos(ang) * radius * 0.45;
      p.y = y + Math.sin(ang) * radius * 0.45;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 45;
      p.size = 3.2 + Math.random() * Math.min(6, 2.5 + tier * 0.35);
      p.color = color;
      p.angle = ang;
      p.vAngle = 0;
      p.age = 0;
      p.life = 0.42 + Math.random() * 0.25;
      p.gravity = 480;
    }
  }

  public emitFeverSpark(boardWidth: number, boardHeight: number): void {
    const p = this.acquire();
    if (!p) return;
    p.kind = 'spark';
    p.x = 18 + Math.random() * (boardWidth - 36);
    p.y = boardHeight - 10 - Math.random() * 140;
    p.vx = (Math.random() - 0.5) * 32;
    p.vy = -70 - Math.random() * 95;
    p.size = 3 + Math.random() * 3.5;
    p.color = Math.random() > 0.4 ? '#FFE066' : '#FFF3BF';
    p.angle = Math.random() * Math.PI;
    p.vAngle = (Math.random() - 0.5) * 5;
    p.age = 0;
    p.life = 0.7 + Math.random() * 0.55;
    p.gravity = -25;
  }

  public emitMegaConfetti(x: number, y: number): void {
    for (let i = 0; i < 65; i++) {
      const p = this.acquire();
      if (!p) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 290;
      p.kind = 'confetti';
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 160;
      p.size = 5 + Math.random() * 5;
      p.color = CONFETTI_COLORS[i % CONFETTI_COLORS.length]!;
      p.angle = Math.random() * Math.PI * 2;
      p.vAngle = (Math.random() - 0.5) * 14;
      p.age = 0;
      p.life = 1.4 + Math.random() * 0.9;
      p.gravity = 320;
    }
  }

  public updateAndDraw(ctx: CanvasRenderingContext2D, dtSec: number): void {
    if (this.activeCount === 0) return;

    ctx.save();
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i]!;
      if (!p.active) continue;

      p.age += dtSec;
      if (p.age >= p.life) {
        p.active = false;
        this.activeCount--;
        continue;
      }

      p.vy += p.gravity * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.angle += p.vAngle * dtSec;

      const t = p.age / p.life;
      const alpha = 1 - t * t;
      ctx.globalAlpha = Math.max(0, alpha);

      if (p.kind === 'drop') {
        const r = p.size * (1 - t * 0.45);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        const s = p.size * (1 - t * 0.35);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.35, -s * 0.35);
        ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.35, s * 0.35);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.35, s * 0.35);
        ctx.lineTo(-s, 0);
        ctx.lineTo(-s * 0.35, -s * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        // Confetti ribbon
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

