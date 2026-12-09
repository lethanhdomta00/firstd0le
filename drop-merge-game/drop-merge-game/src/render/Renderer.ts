import balance from '../config/balance.json';
import { getTierConfig } from '../config/tiers';
import { DangerState } from '../game/DangerLine';
import { MergeEvent } from '../game/MergeResolver';
import { FruitState } from '../game/PhysicsWorld';
import { FruitThemeId, JarFrameId } from '../game/MetaShop';
import { AssetLoader } from './AssetLoader';
import { FaceLayer, FaceMood } from './FaceLayer';
import { ParticleSystem } from './ParticleSystem';

export interface RenderSnapshot {
  readonly fruits: readonly FruitState[];
  readonly alpha: number;
  readonly currentTier: number;
  readonly currentIsWild?: boolean;
  readonly aimX: number;
  readonly dropY: number;
  readonly lookAtX: number;
  readonly lookAtY: number;
  readonly canDrop: boolean;
  readonly isGameOver: boolean;
  readonly score: number;
  readonly comboMultiplier: number;
  readonly danger: DangerState;
  readonly timeSec: number;
  readonly gameTimeSec: number;
  readonly showTierNumbers: boolean;
  readonly showAimGuide: boolean;
  readonly softBodyEnabled: boolean;
  readonly activeTheme?: FruitThemeId;
  readonly activeFrame?: JarFrameId;
  readonly feverActive: boolean;
  readonly megaBannerSec: number;
  readonly showTutorial: boolean;
  readonly tutorialHasDropped: boolean;
  readonly tutorialDragText: string;
  readonly tutorialMergeText: string;
}

interface PopEffect {
  x: number;
  y: number;
  ringX: number;
  ringY: number;
  radius: number;
  tier: number;
  color: string;
  outlineColor: string;
  scoreLabel: string;
  comboLabel: string;
  age: number;
  duration: number;
}

const FRAME_WALL = 14;
const PAD_X = 14;
const PAD_TOP = 6;
const PAD_BOTTOM = 14;
const JAR_CORNER_R = 22;

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly assets: AssetLoader;
  private readonly faceLayer = new FaceLayer();
  private readonly particles = new ParticleSystem();

  public readonly logicalWidth = balance.board.logicalWidth;
  public readonly logicalHeight = balance.board.logicalHeight;
  public readonly canvasLogicalWidth = this.logicalWidth + PAD_X * 2;
  public readonly canvasLogicalHeight = this.logicalHeight + PAD_TOP + PAD_BOTTOM;

  private dpr = 1;
  private cachedFrame: JarFrameId = 'wood';
  private popEffects: PopEffect[] = [];
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeTimer = 0;
  private previewGazeX = 0;
  private previewGazeY = 0;
  private smoothAimX = balance.board.logicalWidth * 0.5;
  private lastPreviewTier = -1;
  private previewPopAge = 1;

  // Cached static 3-layer Honey Wood jar layers + pre-baked shadow & aura sprites (0 gradient allocs/frame!)
  private backLayerCache: HTMLCanvasElement | null = null;
  private frontLayerCache: HTMLCanvasElement | null = null;
  private shadowSpriteCache: HTMLCanvasElement | null = null;
  private auraSpriteCache: HTMLCanvasElement | null = null;

  constructor(canvas: HTMLCanvasElement, assets: AssetLoader) {
    this.canvas = canvas;
    this.assets = assets;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.buildReusableEffectSprites();
    this.resize();
  }

  private buildReusableEffectSprites(): void {
    // 1. Pre-baked soft warm-umber contact shadow (replaces per-fruit createRadialGradient!)
    const sSize = 128;
    const sc = document.createElement('canvas');
    sc.width = sSize;
    sc.height = sSize;
    const sg = sc.getContext('2d');
    if (sg) {
      const half = sSize * 0.5;
      const grad = sg.createRadialGradient(half, half, half * 0.4, half, half, half);
      grad.addColorStop(0, 'rgba(92, 46, 12, 0.24)');
      grad.addColorStop(0.68, 'rgba(92, 46, 12, 0.11)');
      grad.addColorStop(1, 'rgba(92, 46, 12, 0)');
      sg.fillStyle = grad;
      sg.fillRect(0, 0, sSize, sSize);
      this.shadowSpriteCache = sc;
    }

    // 2. Pre-baked golden festive aura for tiers 8..11
    const ac = document.createElement('canvas');
    ac.width = sSize;
    ac.height = sSize;
    const ag = ac.getContext('2d');
    if (ag) {
      const half = sSize * 0.5;
      const grad = ag.createRadialGradient(half, half, half * 0.62, half, half, half);
      grad.addColorStop(0, 'rgba(255, 224, 102, 1)');
      grad.addColorStop(0.65, 'rgba(255, 243, 191, 0.45)');
      grad.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ag.fillStyle = grad;
      ag.fillRect(0, 0, sSize, sSize);
      this.auraSpriteCache = ac;
    }
  }

  public resize(maxDpr = 2): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.round(this.canvasLogicalWidth * this.dpr);
    this.canvas.height = Math.round(this.canvasLogicalHeight * this.dpr);
    this.rebuildStaticFrameCaches();
  }

  public setMaxParticles(limit: number): void {
    this.particles.setMaxParticles(limit);
  }

  public clearEffects(): void {
    this.popEffects.length = 0;
    this.particles.clear();
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
  }

  public triggerShake(intensityPx: number, durationSec = 0.18): void {
    if (intensityPx >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = intensityPx;
      this.shakeDuration = durationSec;
      this.shakeTimer = durationSec;
    }
  }

  public pushMergeEffect(event: MergeEvent): void {
    if (this.popEffects.length >= 24) {
      this.popEffects.shift();
    }
    const tierCfg = getTierConfig(event.toTier ?? event.fromTier);
    const scoreLabel = event.isMegaExplode
      ? `MEGA +${event.scoreAwarded}!`
      : `+${event.scoreAwarded}`;
    const comboLabel = event.comboMultiplier > 1 ? `COMBO x${event.comboMultiplier}!` : '';

    // Clamp horizontally inside jar so text never clips against wooden walls
    const marginX = 56;
    const textX = Math.max(marginX, Math.min(this.logicalWidth - marginX, event.x));
    let textY = Math.max(64, event.y - 14);

    // Anti-overlap de-confliction: stack cleanly above any nearby active popup
    for (let pass = 0; pass < 4; pass++) {
      let shifted = false;
      for (let i = 0; i < this.popEffects.length; i++) {
        const other = this.popEffects[i]!;
        const otherT = Math.min(1, other.age / other.duration);
        const otherFloatY = other.y - (1 - Math.pow(1 - otherT, 3)) * 68;
        if (Math.abs(other.x - textX) < 76 && Math.abs(otherFloatY - textY) < 42) {
          textY = Math.max(46, otherFloatY - 44);
          shifted = true;
        }
      }
      if (!shifted) break;
    }

    this.popEffects.push({
      x: textX,
      y: textY,
      ringX: event.x,
      ringY: event.y,
      radius: tierCfg.radius,
      tier: tierCfg.tier,
      color: tierCfg.color,
      outlineColor: tierCfg.outlineColor,
      scoreLabel,
      comboLabel,
      age: 0,
      duration: event.isMegaExplode ? 2.1 : 1.55,
    });

    // Juice splash droplets or Mega Melon confetti burst!
    if (event.isMegaExplode) {
      this.particles.emitMegaConfetti(event.x, event.y);
    } else {
      this.particles.emitJuiceSplash(event.x, event.y, tierCfg.radius, tierCfg.color, tierCfg.tier);
    }
  }

  public emitMegaCelebration(x: number, y: number): void {
    this.particles.emitMegaConfetti(x, y);
  }

  public clientToLogicalX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return this.logicalWidth * 0.5;
    const canvasX = ((clientX - rect.left) / rect.width) * this.canvasLogicalWidth;
    return canvasX - PAD_X;
  }

  public clientToLogicalY(clientY: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.height <= 0) return this.logicalHeight * 0.5;
    const canvasY = ((clientY - rect.top) / rect.height) * this.canvasLogicalHeight;
    return canvasY - PAD_TOP;
  }

  private rebuildStaticFrameCaches(frameId: JarFrameId = this.cachedFrame): void {
    this.cachedFrame = frameId;
    const cw = Math.round(this.canvasLogicalWidth * this.dpr);
    const ch = Math.round(this.canvasLogicalHeight * this.dpr);

    // 1. Back frosted glass interior cache
    const back = document.createElement('canvas');
    back.width = cw;
    back.height = ch;
    const bctx = back.getContext('2d')!;
    bctx.scale(this.dpr, this.dpr);
    this.drawJarBackLayer(bctx);
    this.backLayerCache = back;

    // 2. Front glass sheen + beveled frame cache
    const front = document.createElement('canvas');
    front.width = cw;
    front.height = ch;
    const fctx = front.getContext('2d')!;
    fctx.scale(this.dpr, this.dpr);
    this.drawJarFrontLayer(fctx, frameId);
    this.frontLayerCache = front;
  }

  private traceInnerCavityPath(ctx: CanvasRenderingContext2D): void {
    const x = PAD_X;
    const y = PAD_TOP + 22;
    const w = this.logicalWidth;
    const h = this.logicalHeight - 22;
    const r = JAR_CORNER_R - 4;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.closePath();
  }

  private drawJarBackLayer(ctx: CanvasRenderingContext2D): void {
    const x = PAD_X;
    const y = PAD_TOP + 22;
    const w = this.logicalWidth;
    const h = this.logicalHeight - 22;

    ctx.save();
    // Soft drop shadow behind jar
    ctx.shadowColor = 'rgba(104, 54, 12, 0.24)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;

    this.traceInnerCavityPath(ctx);
    const bgGrad = ctx.createLinearGradient(0, y, 0, y + h);
    bgGrad.addColorStop(0, 'rgba(255, 250, 240, 0.66)');
    bgGrad.addColorStop(0.55, 'rgba(255, 245, 228, 0.76)');
    bgGrad.addColorStop(1, 'rgba(252, 232, 200, 0.86)');
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.restore();

    // Subtle inner depth shadow along side walls & bottom
    ctx.save();
    this.traceInnerCavityPath(ctx);
    ctx.clip();

    const leftShade = ctx.createLinearGradient(x, 0, x + 22, 0);
    leftShade.addColorStop(0, 'rgba(148, 86, 26, 0.16)');
    leftShade.addColorStop(1, 'rgba(148, 86, 26, 0)');
    ctx.fillStyle = leftShade;
    ctx.fillRect(x, y, 22, h);

    const rightShade = ctx.createLinearGradient(x + w - 22, 0, x + w, 0);
    rightShade.addColorStop(0, 'rgba(148, 86, 26, 0)');
    rightShade.addColorStop(1, 'rgba(148, 86, 26, 0.14)');
    ctx.fillStyle = rightShade;
    ctx.fillRect(x + w - 22, y, 22, h);

    const floorShade = ctx.createLinearGradient(0, y + h - 26, 0, y + h);
    floorShade.addColorStop(0, 'rgba(148, 86, 26, 0)');
    floorShade.addColorStop(1, 'rgba(148, 86, 26, 0.18)');
    ctx.fillStyle = floorShade;
    ctx.fillRect(x, y + h - 26, w, 26);
    ctx.restore();
  }

  private drawJarFrontLayer(ctx: CanvasRenderingContext2D, frameId: JarFrameId = 'wood'): void {
    const x = PAD_X;
    const y = PAD_TOP + 22;
    const w = this.logicalWidth;
    const h = this.logicalHeight - 22;

    // 1. Diagonal glass sheen across front pane (opacity 0.12 per ART_BIBLE.md)
    ctx.save();
    this.traceInnerCavityPath(ctx);
    ctx.clip();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.moveTo(x - 40, y + 110);
    ctx.lineTo(x + w * 0.52, y - 20);
    ctx.lineTo(x + w * 0.72, y - 20);
    ctx.lineTo(x - 40, y + 230);
    ctx.closePath();
    ctx.fill();

    // Secondary thinner glass glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(x - 40, y + 265);
    ctx.lineTo(x + w * 0.82, y - 20);
    ctx.lineTo(x + w * 0.9, y - 20);
    ctx.lineTo(x - 40, y + 305);
    ctx.closePath();
    ctx.fill();

    // Subtle glass rim reflection along bottom inside
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + h - 2);
    ctx.lineTo(x + w - 20, y + h - 2);
    ctx.stroke();
    ctx.restore();

    // 2. Honey Wood U-shaped 2.5D Beveled Frame (14px thick)
    const wall = FRAME_WALL;
    const halfW = wall * 0.5;
    const leftCx = x - halfW;
    const rightCx = x + w + halfW;
    const bottomCy = y + h + halfW;
    const topEndY = y + 2;
    const cornerR = JAR_CORNER_R;

    const traceWoodStroke = () => {
      ctx.beginPath();
      ctx.moveTo(leftCx, topEndY);
      ctx.lineTo(leftCx, bottomCy - cornerR);
      ctx.quadraticCurveTo(leftCx, bottomCy, leftCx + cornerR, bottomCy);
      ctx.lineTo(rightCx - cornerR, bottomCy);
      ctx.quadraticCurveTo(rightCx, bottomCy, rightCx, bottomCy - cornerR);
      ctx.lineTo(rightCx, topEndY);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const framePalettes: Record<JarFrameId, { outer: string; c0: string; c1: string; c2: string }> = {
      wood: { outer: '#7A3E0E', c0: '#E99E44', c1: '#D9822B', c2: '#C9721F' },
      crystal: { outer: '#0E7490', c0: '#A5F3FC', c1: '#38BDF8', c2: '#0284C7' },
      marble: { outer: '#92400E', c0: '#FEF3C7', c1: '#FBBF24', c2: '#D97706' },
      neon: { outer: '#312E81', c0: '#C084FC', c1: '#6366F1', c2: '#22D3EE' },
    };
    const fp = framePalettes[frameId] ?? framePalettes.wood;

    // Outer soft outline
    traceWoodStroke();
    ctx.strokeStyle = fp.outer;
    ctx.lineWidth = wall + 4;
    ctx.stroke();

    // Base frame body gradient
    const woodGrad = ctx.createLinearGradient(leftCx - halfW, 0, rightCx + halfW, 0);
    woodGrad.addColorStop(0, fp.c0);
    woodGrad.addColorStop(0.12, fp.c1);
    woodGrad.addColorStop(0.5, fp.c2);
    woodGrad.addColorStop(0.88, fp.c1);
    woodGrad.addColorStop(1, fp.c0);
    traceWoodStroke();
    ctx.strokeStyle = woodGrad;
    ctx.lineWidth = wall;
    ctx.stroke();

    // Inner bright honey bevel highlight (top-left lit 2.5D feel)
    ctx.save();
    ctx.translate(-1.5, -1.5);
    traceWoodStroke();
    ctx.strokeStyle = 'rgba(255, 224, 163, 0.62)';
    ctx.lineWidth = wall * 0.34;
    ctx.stroke();
    ctx.restore();

    // Subtle wood grain lines along left/right pillars and bottom beam
    ctx.strokeStyle = 'rgba(138, 68, 14, 0.22)';
    ctx.lineWidth = 1.2;
    for (let gy = y + 40; gy < y + h - 30; gy += 64) {
      ctx.beginPath();
      ctx.moveTo(leftCx - 3, gy);
      ctx.quadraticCurveTo(leftCx + 2, gy + 22, leftCx - 2, gy + 44);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightCx + 2, gy + 12);
      ctx.quadraticCurveTo(rightCx - 2, gy + 34, rightCx + 2, gy + 54);
      ctx.stroke();
    }
    for (let gx = x + 36; gx < x + w - 40; gx += 78) {
      ctx.beginPath();
      ctx.moveTo(gx, bottomCy - 2);
      ctx.quadraticCurveTo(gx + 26, bottomCy + 2, gx + 54, bottomCy - 1);
      ctx.stroke();
    }

    // Cute honey-gold wooden cap highlight knobs on top-left & top-right rims
    for (const cx of [leftCx, rightCx]) {
      ctx.beginPath();
      ctx.arc(cx, topEndY, halfW + 1.5, 0, Math.PI * 2);
      ctx.fillStyle = '#F3B562';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7A3E0E';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx - 2, topEndY - 2, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 247, 224, 0.78)';
      ctx.fill();
    }

    ctx.restore();
  }

  public render(snap: RenderSnapshot, frameDtSec: number): void {
    const nextFrame = snap.activeFrame ?? 'wood';
    if (nextFrame !== this.cachedFrame) {
      this.rebuildStaticFrameCaches(nextFrame);
    }
    const ctx = this.ctx;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Subtle merge screen shake (decays smoothly)
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - frameDtSec);
      const decay = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
      const mag = this.shakeIntensity * decay * this.dpr;
      shakeX = (Math.random() * 2 - 1) * mag;
      shakeY = (Math.random() * 2 - 1) * mag;
      ctx.translate(shakeX, shakeY);
    }

    // LAYER 1: Cached frosted glass back + shadow
    if (this.backLayerCache) {
      ctx.drawImage(this.backLayerCache, 0, 0);
    }

    // Enter logical gameplay coordinate space (0..420 x 0..620)
    ctx.scale(this.dpr, this.dpr);
    ctx.translate(PAD_X, PAD_TOP);

    const w = this.logicalWidth;
    const h = this.logicalHeight;
    const dangerY = balance.board.dangerLineY;

    // Subtle ambient aura reacting to highest fruit tier currently on board (Phase 4)
    let maxBoardTier = 0;
    for (let i = 0; i < snap.fruits.length; i++) {
      const ft = snap.fruits[i]!.tier;
      if (ft > maxBoardTier) maxBoardTier = ft;
    }
    if (maxBoardTier >= 4) {
      const auraColor = getTierConfig(maxBoardTier).color;
      const strength = Math.min(0.18, 0.06 + (maxBoardTier - 3) * 0.015);
      const ax = w * (0.5 + 0.18 * Math.sin(snap.timeSec * 0.55));
      const ay = h * (0.58 + 0.12 * Math.cos(snap.timeSec * 0.42));
      ctx.save();
      ctx.globalAlpha = strength;
      const grad = ctx.createRadialGradient(ax, ay, 12, ax, ay, w * 0.58);
      grad.addColorStop(0, auraColor);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 22, w, h - 22);
      ctx.restore();
    }

    // Danger zone tint & dashed ribbon
    if (snap.danger.isInDanger) {
      const pulse = 0.08 + 0.11 * Math.abs(Math.sin(snap.timeSec * 8));
      ctx.fillStyle = `rgba(224, 49, 49, ${pulse.toFixed(3)})`;
      ctx.fillRect(0, 22, w, dangerY - 22);
    }

    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = snap.danger.isInDanger ? 2.8 : 1.6;
    ctx.strokeStyle = snap.danger.isInDanger
      ? `rgba(224, 49, 49, ${(0.72 + 0.28 * Math.sin(snap.timeSec * 12)).toFixed(3)})`
      : 'rgba(217, 102, 54, 0.42)';
    ctx.beginPath();
    ctx.moveTo(6, dangerY);
    ctx.lineTo(w - 6, dangerY);
    ctx.stroke();
    ctx.restore();

    if (snap.danger.isInDanger && snap.danger.progress > 0) {
      ctx.fillStyle = '#E03131';
      ctx.fillRect(4, dangerY - 2, (w - 8) * snap.danger.progress, 4);
    }

    // Aim guide + silky smoothed held preview fruit
    if (!snap.isGameOver) {
      const previewCfg = getTierConfig(snap.currentTier);
      const targetAimX = Math.max(previewCfg.radius + 1, Math.min(w - previewCfg.radius - 1, snap.aimX));
      const aimLerp = 1 - Math.exp(-32 * frameDtSec);
      this.smoothAimX += (targetAimX - this.smoothAimX) * aimLerp;
      const aimX = Math.max(previewCfg.radius + 1, Math.min(w - previewCfg.radius - 1, this.smoothAimX));

      if (snap.currentTier !== this.lastPreviewTier) {
        this.lastPreviewTier = snap.currentTier;
        this.previewPopAge = 0;
      } else if (this.previewPopAge < 0.22) {
        this.previewPopAge += frameDtSec;
      }
      const popFrac = Math.min(1, this.previewPopAge / 0.22);
      const popScale = 0.65 + 0.35 * (1 - Math.pow(1 - popFrac, 3)) + Math.sin(popFrac * Math.PI) * 0.08;
      const hoverY = snap.dropY + Math.sin(snap.timeSec * 3.0) * 1.6;

      const pdx = snap.lookAtX - aimX;
      const pdy = snap.lookAtY - hoverY;
      const pdist = Math.hypot(pdx, pdy);
      const tGx = pdist > 1 ? pdx / pdist : 0;
      const tGy = pdist > 1 ? pdy / pdist : 0.3;
      const gazeLerp = 1 - Math.exp(-12 * frameDtSec);
      this.previewGazeX += (tGx - this.previewGazeX) * gazeLerp;
      this.previewGazeY += (tGy - this.previewGazeY) * gazeLerp;

      if (snap.showAimGuide !== false) {
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = snap.canDrop ? 'rgba(181, 97, 23, 0.42)' : 'rgba(181, 97, 23, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(aimX, hoverY + previewCfg.radius * 0.9);
        ctx.lineTo(aimX, h - 6);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = snap.canDrop ? 1.0 : 0.5;
      if (snap.activeTheme && snap.activeTheme !== 'fruits') {
        ctx.filter = this.getThemeFilter(snap.activeTheme);
      }
      if (snap.currentIsWild) {
        this.drawWildAura(ctx, aimX, hoverY, previewCfg.radius, snap.timeSec);
      }
      ctx.translate(aimX, hoverY);
      ctx.scale(popScale, popScale);
      ctx.translate(-aimX, -hoverY);
      this.drawFruitVisual(
        ctx,
        aimX,
        hoverY,
        0,
        snap.currentTier,
        0,
        'aiming',
        1.0,
        snap.timeSec,
        this.previewGazeX,
        this.previewGazeY,
        false,
        snap.showTierNumbers,
        false,
        0,
        0,
        0,
        0,
        0,
        0,
      );
      ctx.restore();
    }

    // LAYER 2: Fruits — Pass A: Soft Contact Shadows using pre-baked sprite (10x faster on mobile!)
    const alpha = snap.alpha;
    const fruits = snap.fruits;
    if (this.shadowSpriteCache) {
      for (let i = 0; i < fruits.length; i++) {
        const f = fruits[i]!;
        const x = f.prevX + (f.x - f.prevX) * alpha;
        const y = f.prevY + (f.y - f.prevY) * alpha;
        const sr = f.radius * 1.12;
        ctx.drawImage(this.shadowSpriteCache, x + 2.5 - sr, y + 4.5 - sr, sr * 2, sr * 2);
      }
    }

    // LAYER 2: Fruits — Pass B: Rotated 2.5D Sprites + Upright Interactive FaceLayer
    const gazeLerp = 1 - Math.exp(-8.5 * frameDtSec);
    for (let i = 0; i < fruits.length; i++) {
      const f = fruits[i]!;
      const x = f.prevX + (f.x - f.prevX) * alpha;
      const y = f.prevY + (f.y - f.prevY) * alpha;
      const angle = f.prevAngle + (f.angle - f.prevAngle) * alpha;
      const isViolating = snap.danger.violatingIds.has(f.id);
      const isNearDanger = f.y - f.radius < dangerY + 26 && snap.gameTimeSec - f.spawnTimeSec >= 1.0;

      // Smoothed emotion state machine with hysteresis + minimum hold time (zero flickering!)
      const desiredMood = this.evaluateDesiredMood(f, isViolating, isNearDanger, snap);
      if (desiredMood !== f.mood) {
        const isHighPriority =
          desiredMood === 'panic' || desiredMood === 'happy' || desiredMood === 'crying';
        if (isHighPriority || snap.gameTimeSec >= f.moodMinHoldUntilSec) {
          f.mood = desiredMood;
          f.moodChangedAtSec = snap.gameTimeSec;
          const minHold =
            desiredMood === 'crying'
              ? 0.65
              : desiredMood === 'dizzy'
                ? 0.45
                : desiredMood === 'annoyed'
                  ? 0.55
                  : desiredMood === 'squished'
                    ? 0.4
                    : 0.25;
          f.moodMinHoldUntilSec = snap.gameTimeSec + minHold;
        }
      }

      // Smooth per-fruit eye gaze tracking toward cursor/aim
      const gdx = snap.lookAtX - x;
      const gdy = snap.lookAtY - y;
      const gdist = Math.hypot(gdx, gdy);
      const targetGx = gdist > 1 ? gdx / gdist : 0;
      const targetGy = gdist > 1 ? gdy / gdist : 0;
      f.smoothGazeX += (targetGx - f.smoothGazeX) * gazeLerp;
      f.smoothGazeY += (targetGy - f.smoothGazeY) * gazeLerp;

      const moodAgeSec = Math.max(0, snap.gameTimeSec - f.moodChangedAtSec);
      const useSoft = snap.softBodyEnabled;
      if (f.isWild) {
        this.drawWildAura(ctx, x, y, f.radius, snap.timeSec);
      }
      ctx.save();
      if (snap.activeTheme && snap.activeTheme !== 'fruits') {
        ctx.filter = this.getThemeFilter(snap.activeTheme);
      }
      this.drawFruitVisual(
        ctx,
        x,
        y,
        angle,
        f.tier,
        f.id,
        f.mood,
        moodAgeSec,
        snap.timeSec,
        f.smoothGazeX,
        f.smoothGazeY,
        isViolating,
        snap.showTierNumbers,
        true,
        useSoft ? f.impactDeform : 0,
        useSoft ? f.impactAngle : 0,
        useSoft ? f.currentSqueeze : 0,
        useSoft ? f.squeezeAngle : 0,
        useSoft ? f.impactOffsetX : 0,
        useSoft ? f.impactOffsetY : 0,
      );
      ctx.restore();
    }

    // Fever Mode golden rising sparks inside jar
    if (snap.feverActive && Math.random() < frameDtSec * 14) {
      this.particles.emitFeverSpark(w, h);
    }

    // Object-pooled juice splash / Fever sparks / Mega confetti
    this.particles.updateAndDraw(ctx, frameDtSec);

    // Merge pop effects
    this.updateAndDrawEffects(ctx, frameDtSec);

    // Lightweight First-Run Tutorial Hint (auto-dismisses after first merge!)
    if (snap.showTutorial && !snap.isGameOver) {
      this.drawTutorialHint(ctx, snap, w);
    }

    // Mega Melon celebration banner
    if (snap.megaBannerSec > 0) {
      this.drawMegaBanner(ctx, w, h, snap.megaBannerSec, snap.timeSec);
    }

    // Danger countdown overlay (3... 2... 1)
    if (snap.danger.isInDanger && !snap.isGameOver) {
      ctx.save();
      ctx.font = '900 48px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#E03131';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      const text = String(snap.danger.countdownNumber);
      ctx.strokeText(text, w * 0.5, dangerY - 34);
      ctx.fillText(text, w * 0.5, dangerY - 34);
      ctx.restore();
    }

    // LAYER 3: Cached glass sheen + Honey Wood 2.5D beveled frame on top
    ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
    if (this.frontLayerCache) {
      ctx.drawImage(this.frontLayerCache, 0, 0);
    }

    // Fever Mode pulsing golden aura around jar rim
    if (snap.feverActive) {
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.translate(PAD_X, PAD_TOP);
      const glowAlpha = 0.35 + 0.25 * Math.sin(snap.timeSec * 8);
      ctx.strokeStyle = `rgba(255, 212, 59, ${glowAlpha.toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(-2, 20, w + 4, h - 18, [4, 4, 22, 22]);
      ctx.stroke();
      ctx.restore();
    }

    // Game Over overlay
    if (snap.isGameOver) {
      ctx.scale(this.dpr, this.dpr);
      ctx.translate(PAD_X, PAD_TOP);
      ctx.fillStyle = 'rgba(54, 28, 10, 0.62)';
      ctx.beginPath();
      ctx.roundRect(0, 22, w, h - 22, [0, 0, 18, 18]);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFF9F0';
      ctx.font = '900 38px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillText('GAME OVER', w * 0.5, h * 0.44);

      ctx.font = '800 24px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = '#FFE066';
      ctx.fillText(`Score: ${snap.score}`, w * 0.5, h * 0.52);

      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255, 249, 240, 0.9)';
      ctx.fillText('Press R or tap Restart to play again', w * 0.5, h * 0.59);
    }

    ctx.restore();
  }

  private evaluateDesiredMood(
    f: FruitState,
    isViolating: boolean,
    isNearDanger: boolean,
    snap: RenderSnapshot,
  ): FaceMood {
    if (isViolating || (snap.danger.isInDanger && isNearDanger)) {
      return 'panic';
    }
    if (snap.gameTimeSec < f.happyUntilSec) {
      return 'happy';
    }
    if (snap.gameTimeSec < f.hurtUntilSec) {
      return 'crying';
    }
    // Hysteresis for dizzy: enter at > 5.0 rad/s, exit only below 2.2 rad/s
    if (f.mood === 'dizzy' ? f.angularSpeed > 2.2 : f.angularSpeed > 5.0) {
      return 'dizzy';
    }
    // Debounced annoyed: require 0.14s of being crushed under heavier fruit (no 1-frame graze flashes)
    if (f.crushedByHeavier && f.crushedTimerSec >= 0.14) {
      return 'annoyed';
    }
    // Hysteresis for squished: enter at > 0.036, exit below 0.02
    if (snap.softBodyEnabled && (f.mood === 'squished' ? f.currentSqueeze > 0.02 : f.currentSqueeze > 0.036)) {
      return 'squished';
    }
    if (f.isSleeping && f.sleepStartSec >= 0 && snap.gameTimeSec - f.sleepStartSec > 2.8) {
      return 'sleepy';
    }
    return 'idle';
  }

  private getThemeFilter(theme: FruitThemeId): string {
    switch (theme) {
      case 'cosmic':
        return 'hue-rotate(190deg) saturate(1.25)';
      case 'cats':
        return 'sepia(0.18) saturate(1.15) brightness(1.04)';
      case 'bakery':
        return 'hue-rotate(-18deg) saturate(1.1) brightness(1.03)';
      case 'gems':
        return 'contrast(1.12) saturate(1.45)';
      default:
        return 'none';
    }
  }

  private drawWildAura(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    timeSec: number,
  ): void {
    const hue = (timeSec * 140) % 360;
    ctx.save();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = `hsl(${hue}, 92%, 58%)`;
    ctx.shadowColor = `hsl(${(hue + 60) % 360}, 95%, 65%)`;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x, y, radius + 4 + Math.sin(timeSec * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawFruitVisual(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    tier: number,
    seedId: number,
    mood: FaceMood,
    moodAgeSec: number,
    timeSec: number,
    lookX: number,
    lookY: number,
    isViolatingDanger: boolean,
    showTierNumbers: boolean,
    allowAura: boolean,
    impactDeform: number,
    impactAngle: number,
    staticSqueeze: number,
    squeezeAngle: number,
    offsetX: number,
    offsetY: number,
  ): void {
    const cfg = getTierConfig(tier);
    const r = cfg.radius;
    const drawSize = r * 2 * cfg.spriteScale;
    const atlasSrc = this.assets.getFruitAtlasSource(cfg.atlasCol, cfg.atlasRow, drawSize * this.dpr);
    const drawX = x + offsetX;
    const drawY = y + offsetY;

    // Subtle festive aura for tiers 8–11 using pre-baked sprite (zero gradient allocs!)
    if (allowAura && tier >= 8 && this.auraSpriteCache) {
      const pulse = (tier >= 11 ? 0.28 : 0.16) + 0.08 * Math.sin(timeSec * 4.2);
      const ar = r * 1.18;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.drawImage(this.auraSpriteCache, drawX - ar, drawY - ar, ar * 2, ar * 2);
      ctx.restore();
    }

    // Apply unified, capped Visual Soft-Body Squish & Squeeze (plump jelly, never distorted)
    const clampedSqueeze = Math.min(0.055, staticSqueeze);
    const remainingBudget = Math.max(0, 0.105 - clampedSqueeze);
    const clampedImpact = Math.max(-remainingBudget, Math.min(remainingBudget, impactDeform));

    ctx.save();
    ctx.translate(drawX, drawY);

    if (clampedSqueeze > 0.002) {
      ctx.rotate(squeezeAngle);
      ctx.scale(1 - clampedSqueeze, 1 + clampedSqueeze * 0.92);
      ctx.rotate(-squeezeAngle);
    }

    if (Math.abs(clampedImpact) > 0.002) {
      ctx.rotate(impactAngle);
      ctx.scale(1 - clampedImpact, 1 + clampedImpact * 0.92);
      ctx.rotate(-impactAngle);
    }

    if (atlasSrc) {
      const spOffsetY = cfg.spriteOffsetY * r;
      ctx.rotate(angle);
      ctx.drawImage(
        atlasSrc.image,
        atlasSrc.sx,
        atlasSrc.sy,
        atlasSrc.sw,
        atlasSrc.sh,
        -drawSize * 0.5,
        -drawSize * 0.5 + spOffsetY,
        drawSize,
        drawSize,
      );
    } else {
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.08, 0, 0, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.18, cfg.color);
      grad.addColorStop(0.82, cfg.color);
      grad.addColorStop(1, cfg.outlineColor);

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 2.6;
      ctx.strokeStyle = cfg.outlineColor;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(
        -r * 0.34,
        -r * 0.34,
        Math.max(3, r * 0.22),
        Math.max(2, r * 0.13),
        -Math.PI / 4,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fill();
    }

    ctx.restore();

    // Pulsing danger highlight ring if violating line
    if (isViolatingDanger) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(drawX, drawY, r + 2, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(224, 49, 49, ${(0.55 + 0.45 * Math.sin(timeSec * 14)).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // UPRIGHT Interactive FaceLayer with subtle 35% jelly follow so face feels attached to fruit!
    ctx.save();
    const faceDeform = (clampedSqueeze + clampedImpact) * 0.35;
    if (Math.abs(faceDeform) > 0.002) {
      const fAngle = Math.abs(clampedImpact) >= clampedSqueeze ? impactAngle : squeezeAngle;
      ctx.translate(drawX, drawY);
      ctx.rotate(fAngle);
      ctx.scale(1 - faceDeform, 1 + faceDeform * 0.9);
      ctx.rotate(-fAngle);
      ctx.translate(-drawX, -drawY);
    }
    this.faceLayer.draw(ctx, {
      x: drawX,
      y: drawY,
      radius: r,
      seedId,
      mood,
      moodAgeSec,
      timeSec,
      lookX,
      lookY,
    });
    ctx.restore();

    // Optional accessibility tier number badge (bottom-center subtle pill)
    if (showTierNumbers) {
      ctx.save();
      const fontSize = Math.max(10, Math.min(18, Math.round(r * 0.34)));
      ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = cfg.outlineColor;
      ctx.lineWidth = 3;
      const ny = drawY + r * 0.56;
      ctx.strokeText(String(tier), drawX, ny);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(String(tier), drawX, ny);
      ctx.restore();
    }
  }

  private updateAndDrawEffects(ctx: CanvasRenderingContext2D, dtSec: number): void {
    for (let i = this.popEffects.length - 1; i >= 0; i--) {
      const e = this.popEffects[i]!;
      e.age += dtSec;
      if (e.age >= e.duration) {
        this.popEffects.splice(i, 1);
        continue;
      }

      const t = e.age / e.duration;
      // 1. Expanding merge splash ring (finishes crisply in first 45% of popup life)
      const ringT = Math.min(1, t / 0.45);
      if (ringT < 1) {
        const ringAlpha = (1 - ringT) * 0.85;
        const ringRadius = e.radius * (0.9 + (1 - Math.pow(1 - ringT, 2)) * 0.72);
        ctx.save();
        ctx.globalAlpha = ringAlpha;
        ctx.beginPath();
        ctx.arc(e.ringX, e.ringY, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = Math.max(1.5, 5.5 * (1 - ringT));
        ctx.stroke();
        ctx.restore();
      }

      // 2. Smooth floating score & combo text (100% opaque for ~1.05s, then silky fade-out)
      const easeOutCubic = 1 - Math.pow(1 - t, 3);
      const textAlpha = t < 0.68 ? 1 : Math.max(0, 1 - (t - 0.68) / 0.32);
      const smoothAlpha = textAlpha * textAlpha * (3 - 2 * textAlpha); // smoothstep fade

      // Smooth elastic pop-in over first 0.22s
      const popT = Math.min(1, e.age / 0.22);
      const popScale =
        popT < 0.65
          ? 0.55 + (popT / 0.65) * 0.59
          : 1.14 - ((popT - 0.65) / 0.35) * 0.14;

      const baseFontSize = Math.min(46, 30 + Math.floor(e.tier * 1.4));
      const floatY = e.y - easeOutCubic * 68;

      ctx.save();
      ctx.globalAlpha = smoothAlpha;
      ctx.translate(e.x, floatY);
      ctx.scale(popScale, popScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      // Main +Score line (tier-colored with crisp double halo)
      ctx.font = `900 ${baseFontSize}px "Fredoka", "Nunito", system-ui, sans-serif`;
      ctx.strokeStyle = e.outlineColor;
      ctx.lineWidth = 9;
      ctx.strokeText(e.scoreLabel, 0, 2);

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5.5;
      ctx.strokeText(e.scoreLabel, 0, 0);

      ctx.fillStyle = e.color;
      ctx.fillText(e.scoreLabel, 0, 0);

      // Separate cleanly stacked COMBO sub-line below (zero horizontal cramping!)
      if (e.comboLabel) {
        const comboY = baseFontSize * 0.68;
        ctx.font = '900 15px "Fredoka", "Nunito", system-ui, sans-serif';
        ctx.strokeStyle = '#7A3E0E';
        ctx.lineWidth = 5;
        ctx.strokeText(e.comboLabel, 0, comboY + 1);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.strokeText(e.comboLabel, 0, comboY);
        ctx.fillStyle = '#FAB005';
        ctx.fillText(e.comboLabel, 0, comboY);
      }

      ctx.restore();
    }
  }

  private drawTutorialHint(ctx: CanvasRenderingContext2D, snap: RenderSnapshot, w: number): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (!snap.tutorialHasDropped) {
      // Animated sliding hand guiding first drop
      const swayX = w * 0.5 + Math.sin(snap.timeSec * 2.4) * 70;
      const handY = snap.dropY + 56 + Math.sin(snap.timeSec * 5) * 4;

      ctx.font = '32px system-ui, sans-serif';
      ctx.fillText('👆', swayX, handY);

      ctx.font = '800 15px "Nunito", ui-rounded, system-ui, sans-serif';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.strokeText(snap.tutorialDragText, w * 0.5, handY + 34);
      ctx.fillStyle = '#7A3E0E';
      ctx.fillText(snap.tutorialDragText, w * 0.5, handY + 34);
    } else {
      let target: FruitState | null = null;
      for (let i = 0; i < snap.fruits.length; i++) {
        if (snap.fruits[i]!.tier === snap.currentTier) {
          target = snap.fruits[i]!;
          break;
        }
      }
      if (target) {
        const bob = Math.sin(snap.timeSec * 5) * 5;
        const arrowY = target.y - target.radius - 28 + bob;
        ctx.font = '24px system-ui, sans-serif';
        ctx.fillText('⬇️', target.x, arrowY);

        const labelX = Math.max(92, Math.min(w - 92, target.x));
        ctx.font = '800 14px "Nunito", ui-rounded, system-ui, sans-serif';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.strokeText(snap.tutorialMergeText, labelX, arrowY - 22);
        ctx.fillStyle = '#B8640B';
        ctx.fillText(snap.tutorialMergeText, labelX, arrowY - 22);
      }
    }
    ctx.restore();
  }

  private drawMegaBanner(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    remainingSec: number,
    timeSec: number,
  ): void {
    const fade = Math.min(1, remainingSec / 0.5);
    const pulse = 1 + Math.sin(timeSec * 9) * 0.04;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(w * 0.5, h * 0.3);
    ctx.scale(pulse, pulse);

    ctx.font = '900 34px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#165222';
    ctx.lineWidth = 9;
    ctx.strokeText('🍉 MEGA MELON! 🍉', 0, 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.strokeText('🍉 MEGA MELON! 🍉', 0, 0);
    ctx.fillStyle = '#FFE066';
    ctx.fillText('🍉 MEGA MELON! 🍉', 0, 0);
    ctx.restore();
  }
}
