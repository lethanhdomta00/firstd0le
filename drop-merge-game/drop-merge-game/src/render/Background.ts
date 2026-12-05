import { AssetLoader, BackgroundTheme } from './AssetLoader';

interface BokehParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  alpha: number;
}

interface CloudPuff {
  x: number;
  y: number;
  scale: number;
  speedX: number;
  alpha: number;
}

interface StarDot {
  x: number;
  y: number;
  size: number;
  phase: number;
}

/**
 * High-performance full-viewport ambient background canvas:
 * - Pre-baked offscreen bokeh orb sprite (zero createRadialGradient per frame!)
 * - Pre-baked vignette cache (rebuilt only on resize)
 * - Smart 30Hz ambient cadence (cuts mobile GPU fill-rate by 50–75% while staying silky smooth!)
 * - Smooth cross-fade between Morning (T1–7), Sunset (T8–9), and Starry Night (T10–11 & Fever)
 */
export class BackgroundLayer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly assets: AssetLoader;

  private dpr = 1;
  private width = 1;
  private height = 1;

  private bokehSprite: HTMLCanvasElement | null = null;
  private vignetteCache: HTMLCanvasElement | null = null;
  private frameAccumSec = 1; // force first frame draw

  private weights: Record<BackgroundTheme, number> = {
    morning: 1,
    sunset: 0,
    night: 0,
  };
  private targetTheme: BackgroundTheme = 'morning';

  private readonly bokeh: BokehParticle[];
  private readonly clouds: CloudPuff[];
  private readonly stars: StarDot[];

  constructor(canvas: HTMLCanvasElement, assets: AssetLoader) {
    this.canvas = canvas;
    this.assets = assets;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Failed to get background 2D context');
    this.ctx = ctx;

    this.bokeh = Array.from({ length: 16 }, (_, i) => ({
      x: (i * 0.173 + 0.07) % 1,
      y: (i * 0.291 + 0.13) % 1,
      radius: 10 + (i % 5) * 8,
      speedY: 0.008 + (i % 4) * 0.004,
      driftPhase: i * 1.1,
      alpha: 0.12 + (i % 4) * 0.055,
    }));

    this.clouds = [
      { x: 0.15, y: 0.1, scale: 1.0, speedX: 0.006, alpha: 0.2 },
      { x: 0.62, y: 0.16, scale: 1.35, speedX: 0.0045, alpha: 0.16 },
      { x: 0.88, y: 0.08, scale: 0.85, speedX: 0.0075, alpha: 0.18 },
    ];

    this.stars = Array.from({ length: 30 }, (_, i) => ({
      x: (i * 0.237 + 0.03) % 1,
      y: (i * 0.193 + 0.04) % 0.48,
      size: 1.2 + (i % 3) * 0.9,
      phase: i * 0.9,
    }));

    this.buildBokehSprite();
    this.resize();
  }

  private buildBokehSprite(): void {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return;
    const half = size * 0.5;
    const rg = g.createRadialGradient(half, half, 0, half, half, half);
    rg.addColorStop(0, 'rgba(255, 246, 200, 1)');
    rg.addColorStop(0.55, 'rgba(255, 216, 95, 0.45)');
    rg.addColorStop(1, 'rgba(255, 216, 95, 0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, size, size);
    this.bokehSprite = c;
  }

  private rebuildVignetteCache(): void {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(this.width * 0.5));
    c.height = Math.max(1, Math.round(this.height * 0.5));
    const g = c.getContext('2d');
    if (!g) return;
    const w = c.width;
    const h = c.height;
    const vig = g.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78,
    );
    vig.addColorStop(0, 'rgba(255, 248, 236, 0.05)');
    vig.addColorStop(0.7, 'rgba(130, 74, 24, 0.08)');
    vig.addColorStop(1, 'rgba(92, 48, 12, 0.24)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
    this.vignetteCache = c;
  }

  public updateTargetByProgress(highestTier: number, feverActive: boolean): void {
    if (highestTier >= 6) {
      this.assets.ensureBackgroundLazy('sunset');
    }
    if (highestTier >= 8 || feverActive) {
      this.assets.ensureBackgroundLazy('night');
    }

    if (feverActive || highestTier >= 10) {
      this.targetTheme = 'night';
    } else if (highestTier >= 8) {
      this.targetTheme = 'sunset';
    } else {
      this.targetTheme = 'morning';
    }
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.rebuildVignetteCache();
    this.frameAccumSec = 1; // force immediate repaint on resize
  }

  private drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, alpha: number): void {
    if (alpha <= 0.005 || img.naturalWidth === 0) return;
    const w = this.width;
    const h = this.height;
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    ctx.restore();
  }

  public render(timeSec: number, dtSec: number, bokehEnabled = true, feverActive = false): void {
    // 30Hz ambient cadence: indistinguishable visually for slow clouds/bokeh, huge mobile GPU savings!
    this.frameAccumSec += dtSec;
    if (this.frameAccumSec < 0.032) return;
    const stepDt = this.frameAccumSec;
    this.frameAccumSec = 0;

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    const blendRate = 1 - Math.exp(-2.2 * stepDt);
    const themes: BackgroundTheme[] = ['morning', 'sunset', 'night'];
    for (const t of themes) {
      const goal = t === this.targetTheme ? 1 : 0;
      this.weights[t] += (goal - this.weights[t]) * blendRate;
    }

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Base pastel fill fallback
    ctx.fillStyle = '#FFEFD9';
    ctx.fillRect(0, 0, w, h);

    // 2. Cross-faded 2.5D illustrated orchard backgrounds
    const imgMorning = this.assets.getBackground('morning');
    if (imgMorning) this.drawCover(ctx, imgMorning, 1);

    const imgSunset = this.assets.getBackground('sunset');
    if (imgSunset && this.weights.sunset > 0.01) {
      this.drawCover(ctx, imgSunset, this.weights.sunset);
    }

    const imgNight = this.assets.getBackground('night');
    if (imgNight && this.weights.night > 0.01) {
      this.drawCover(ctx, imgNight, this.weights.night);
    }

    // 3. Soft drifting clouds
    const dayWeight = Math.max(0, 1 - this.weights.night * 0.85);
    if (dayWeight > 0.05) {
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i]!;
        c.x += c.speedX * stepDt;
        if (c.x > 1.25) c.x = -0.25;
        const cx = c.x * w;
        const cy = c.y * h;
        const r = 42 * c.scale;

        ctx.fillStyle = `rgba(255, 252, 245, ${(c.alpha * dayWeight).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.85, cy + r * 0.12, r * 0.78, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.8, cy + r * 0.16, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Twinkling stars in Night / Fever mode
    if (this.weights.night > 0.08) {
      for (let i = 0; i < this.stars.length; i++) {
        const st = this.stars[i]!;
        const twinkle = 0.45 + 0.55 * Math.sin(timeSec * 2.8 + st.phase);
        ctx.fillStyle = `rgba(255, 249, 210, ${(twinkle * this.weights.night).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Floating golden bokeh using pre-baked sprite (zero radial gradient allocations!)
    if (bokehEnabled && this.bokehSprite) {
      const feverBoost = feverActive ? 1.55 : 1.0;
      for (let i = 0; i < this.bokeh.length; i++) {
        const b = this.bokeh[i]!;
        b.y -= b.speedY * (feverActive ? 1.8 : 1.0) * stepDt;
        if (b.y < -0.08) b.y = 1.08;

        const bx = (b.x + Math.sin(timeSec * 0.6 + b.driftPhase) * 0.018) * w;
        const by = b.y * h;
        const pulse = Math.min(0.65, b.alpha * feverBoost * (0.75 + 0.25 * Math.sin(timeSec * 1.8 + b.driftPhase)));
        const d = b.radius * 2;
        ctx.globalAlpha = pulse;
        ctx.drawImage(this.bokehSprite, bx - b.radius, by - b.radius, d, d);
      }
      ctx.globalAlpha = 1;

      // Gentle drifting orchard leaves/petals outside the jar
      for (let i = 0; i < 8; i++) {
        const lx = ((i * 0.137 + timeSec * 0.015 + Math.sin(timeSec * 0.9 + i) * 0.025) % 1.1) * w;
        const ly = ((i * 0.193 + timeSec * 0.028) % 1.1) * h;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(timeSec * 1.4 + i);
        ctx.fillStyle = feverActive ? 'rgba(253, 224, 71, 0.55)' : 'rgba(245, 158, 11, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 6. Cached vignette (zero gradient allocation per frame)
    if (this.vignetteCache) {
      ctx.drawImage(this.vignetteCache, 0, 0, w, h);
    }

    ctx.restore();
  }
}
