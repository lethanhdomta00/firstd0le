import {
  AuthService,
  AuthUserProfile,
  classifyAuthError,
  extractFirebaseAuthErrorCode,
  OAuthProviderType,
} from '../auth/AuthService';
import { AudioManager } from '../audio/AudioManager';
import balance from '../config/balance.json';
import { getFruitName, getStrings, LanguageCode } from '../config/i18n';
import { getTierConfig, MAX_TIER } from '../config/tiers';
import { CloudSyncService, CloudSyncState, GlobalLeaderboardResult } from '../core/CloudSyncService';
import { QualityLevel, QualityManager } from '../core/QualityManager';
import { SettingsManager, UserSettings } from '../core/SettingsManager';
import { SAVE_SCHEMA_VERSION, SavedFruit, ScoreHistoryEntry, StorageService } from '../core/StorageService';
import { Telemetry } from '../core/Telemetry';
import { IPlatformAdapter } from '../platform/types';
import { AssetLoader } from '../render/AssetLoader';
import { BackgroundLayer } from '../render/Background';
import { Renderer } from '../render/Renderer';
import { DangerLine, DangerState } from './DangerLine';
import { FeverManager, FeverState } from './FeverManager';
import {
  buildMatchComparison,
  generateRandomPlayerName,
  MatchComparisonResult,
} from './LeaderboardSimulator';
import { MergeResolver } from './MergeResolver';
import { PhysicsStats, PhysicsWorld } from './PhysicsWorld';
import { PowerUpId, PowerUpManager, PowerUpState, ShakeCostMode } from './PowerUpManager';
import { ProgressionManager } from './ProgressionManager';
import { AvatarFrameId, DailyMission, FruitThemeId, JarFrameId, MetaShopManager, MetaShopState } from './MetaShop';
import { SpawnBag } from './SpawnBag';

export type GameMode = 'classic' | 'blitz' | 'daily' | 'challenge';

export interface ChallengeConfig {
  readonly kind: 'time' | 'target';
  readonly value: number;
  readonly betCoins: number;
}

export type OpponentDifficulty = string;

export interface ChallengeState {
  readonly kind: 'time' | 'target';
  readonly targetValue: number;
  readonly betCoins: number;
  readonly timeLeftSec: number;
  readonly opponentName: string;
  readonly opponentAvatar: string;
  readonly opponentDifficulty: OpponentDifficulty;
  readonly opponentScore: number;
  readonly result: 'playing' | 'win' | 'lose' | 'draw';
}

export interface HudSnapshot {
  readonly fps: number;
  readonly gameMode: GameMode;
  readonly challenge: ChallengeState;
  readonly blitzTimeLeftSec: number;
  readonly dropsUsedInRun: number;
  readonly dailyMaxDrops: number;
  readonly dailyTargetTier: number;
  readonly dailyCompleted: boolean;
  readonly floatingGiftVisible: boolean;
  readonly currentIsWild: boolean;
  readonly dangerFreezeSec: number;
  readonly echoScoreSec: number;
  readonly discoveredTiers: readonly number[];
  readonly tierMergeCounts: Record<string, number>;
  readonly metaShop: Readonly<MetaShopState>;
  readonly playerName: string;
  readonly score: number;
  readonly bestScore: number;
  readonly runsCompleted: number;
  readonly highestTierEver: number;
  readonly coins: number;
  readonly lastEndGameCoins: number;
  readonly scoreHistory: readonly ScoreHistoryEntry[];
  readonly lastMatchComparison: MatchComparisonResult | null;
  readonly comboMultiplier: number;
  readonly currentTier: number;
  readonly nextTier: number;
  readonly afterNextTier: number;
  readonly highestTier: number;
  readonly isGameOver: boolean;
  readonly isPaused: boolean;
  readonly fever: FeverState;
  readonly powerUps: PowerUpState;
  readonly shakeCostMode: ShakeCostMode;
  readonly rewardedAvailable: boolean;
  readonly settings: Readonly<UserSettings>;
  readonly physics: PhysicsStats;
  readonly danger: DangerState;
  readonly toastMessage: string | null;
  readonly supportsExternalLogin: boolean;
  readonly authConfigured: boolean;
  readonly authUser: AuthUserProfile | null;
  readonly cloudSyncState: CloudSyncState;
}

export class GameEngine {
  private readonly platform: IPlatformAdapter;
  private readonly telemetry: Telemetry;
  private readonly storage = new StorageService();
  private readonly authService = new AuthService();
  private readonly cloudSync = new CloudSyncService();
  private readonly settingsMgr: SettingsManager;
  private readonly progression = new ProgressionManager();
  private readonly metaShop = new MetaShopManager();
  private readonly powerUps = new PowerUpManager();
  private readonly world = new PhysicsWorld();
  private readonly mergeResolver = new MergeResolver();
  private readonly spawnBag = new SpawnBag();
  private readonly dangerLine = new DangerLine();
  private readonly fever = new FeverManager();
  private readonly audio = new AudioManager();
  private readonly quality = new QualityManager();
  private readonly renderer: Renderer;
  private readonly background: BackgroundLayer;
  private readonly onHudUpdate: (snap: HudSnapshot) => void;

  private readonly fixedDtSec = 1 / balance.physics.fixedHz;
  private readonly maxSubSteps = balance.physics.maxSubSteps;
  private readonly dropCooldownLimit = balance.spawn.dropCooldownSec;
  private readonly dropY = 56;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private accumulatorSec = 0;
  private gameTimeSec = 0;
  private ambientTimeSec = 0;
  private isPausedByVisibility = false;
  private isPausedByModal = false;
  private isPausedByAd = false;
  private isGameOver = false;

  private playerName = '';
  private score = 0;
  private bestScore = 0;
  private runsCompleted = 0;
  private gameMode: GameMode = 'classic';
  private challengeCfg: ChallengeConfig = { kind: 'time', value: 60, betCoins: 0 };
  private challengeTimeLeftSec = 60;
  private opponentName = 'Bot';
  private opponentAvatar = '🤖';
  private opponentDifficulty: OpponentDifficulty = 'Medium';
  private opponentSpeedMult = 1.0;
  private opponentScore = 0;
  private opponentTickSec = 1.5;
  private challengeResult: 'playing' | 'win' | 'lose' | 'draw' = 'playing';
  private blitzTimeLeftSec = 120;
  private dropsUsedInRun = 0;
  private readonly dailyMaxDrops = 45;
  private readonly dailyTargetTier = 7;
  private dailyCompleted = false;
  private lastEndGameCoins = 0;
  private scoreHistory: ScoreHistoryEntry[] = [];
  private lastMatchComparison: MatchComparisonResult | null = null;
  private runRecordedInHistory = false;
  private highestTierInRun = 1;
  private highestTierEver = 1;
  private hasReachedMegaEver = false;
  private megaBannerShownInRun = false;
  private megaBannerTimerSec = 0;

  private tutorialCompleted = false;
  private tutorialHasDropped = false;

  private currentTier = 1;
  private currentIsWild = false;
  private nextTier = 1;
  private afterNextTier = 1;
  private dropCooldownSec = 0;
  private dropInputQueue: number[] = [];
  private floatingGiftVisible = false;
  private floatingGiftTimerSec = 35;
  private floatingGiftDespawnSec = 0;
  private dangerFreezeSec = 0;
  private echoScoreSec = 0;
  private aimX = balance.board.logicalWidth * 0.5;
  private lookAtX = balance.board.logicalWidth * 0.5;
  private lookAtY = balance.board.logicalHeight * 0.5;

  private fpsSamples: number[] = [];
  private currentFps = 60;
  private lastHudEmitMs = 0;
  private lastModalRenderMs = 0;
  private pendingAutoSave = false;
  private autoSaveDelaySec = 0;

  private toastMessage: string | null = null;
  private toastTimerSec = 0;

  private latestDanger: DangerState = {
    isInDanger: false,
    holdSec: 0,
    maxHoldSec: balance.board.dangerHoldSec,
    countdownNumber: 0,
    progress: 0,
    triggeredGameOver: false,
    violatingIds: new Set<number>(),
  };

  constructor(
    gameCanvas: HTMLCanvasElement,
    bgCanvas: HTMLCanvasElement,
    assets: AssetLoader,
    platform: IPlatformAdapter,
    onHudUpdate: (snap: HudSnapshot) => void,
  ) {
    this.platform = platform;
    this.telemetry = new Telemetry(platform);
    this.settingsMgr = new SettingsManager(this.storage, platform.getLanguage());
    this.renderer = new Renderer(gameCanvas, assets);
    this.background = new BackgroundLayer(bgCanvas, assets);
    this.onHudUpdate = onHudUpdate;

    // Platform lifecycle pause/resume (ads, tab switch, SDK overlay)
    this.platform.onPause(() => {
      this.isPausedByAd = true;
      this.audio.setExternalMute(true);
    });
    this.platform.onResume(() => {
      this.isPausedByAd = false;
      this.audio.setExternalMute(false);
      this.lastFrameMs = performance.now();
      this.accumulatorSec = 0;
    });

    const meta = this.storage.loadMeta();
    this.playerName = meta.playerName;
    this.bestScore = meta.bestScore;
    this.runsCompleted = meta.runsCompleted;
    this.highestTierEver = meta.highestTierEver;
    this.tutorialCompleted = meta.tutorialCompleted;
    this.hasReachedMegaEver = meta.hasReachedMega;
    this.scoreHistory = [...meta.scoreHistory];
    this.progression.hydrate(meta.coins, meta.discoveredTiers, meta.tierMergeCounts ?? {});
    this.powerUps.setLoadout(meta.equippedPowerUps);

    this.applySettings(this.settingsMgr.get());

    this.world.onImpact = (dv, tier) => {
      this.audio.playImpact(dv, tier);
    };

    if (!this.tryRestoreSavedRun()) {
      this.startNewRun(false);
    }

    this.bindVisibilityHandler();
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
    this.platform.gameplayStart();
    this.telemetry.track('game_start', { platform: this.platform.id });
    void this.syncCloudMeta();
    void this.initAuthAndCloudSync();
  }

  private authUser: AuthUserProfile | null = null;
  private cloudSyncState: CloudSyncState = 'idle';
  private pendingGuestMerge = false;
  private metaUpdatedAtMs = Date.now();

  private async initAuthAndCloudSync(): Promise<void> {
    if (!this.platform.supportsExternalLogin) return;

    this.cloudSync.onStateChange((state) => {
      this.cloudSyncState = state;
      this.emitHudNow();
    });

    this.authService.onChange((user) => {
      this.authUser = user;
      if (user) {
        void this.performFirebaseSync(user);
      } else {
        this.cloudSyncState = 'idle';
      }
      this.emitHudNow();
    });

    await this.authService.init(this.platform.supportsExternalLogin);
  }

  private buildLocalSnapshot() {
    const meta = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      playerName: this.playerName,
      bestScore: this.bestScore,
      coins: this.progression.getCoins(),
      discoveredTiers: this.progression.getDiscoveredTiers(),
      tierMergeCounts: this.progression.getTierMergeCounts(),
      equippedPowerUps: [...this.powerUps.getLoadout()],
      runsCompleted: this.runsCompleted,
      highestTierEver: this.highestTierEver,
      tutorialCompleted: this.tutorialCompleted,
      hasReachedMega: this.hasReachedMegaEver,
      scoreHistory: this.scoreHistory,
    };
    return {
      meta,
      shop: this.metaShop.getState(),
      updatedAtMs: this.metaUpdatedAtMs,
    };
  }

  private async performFirebaseSync(user: AuthUserProfile): Promise<void> {
    const modules = this.authService.getModules();
    if (!modules) return;
    const merged = await this.cloudSync.syncOnSignIn(modules, user, this.buildLocalSnapshot(), {
      mergeGuestCoins: this.pendingGuestMerge,
    });
    this.pendingGuestMerge = false;
    if (!merged) return;

    this.bestScore = merged.meta.bestScore;
    this.progression.hydrate(merged.meta.coins, merged.meta.discoveredTiers);
    this.highestTierEver = merged.meta.highestTierEver;
    this.hasReachedMegaEver = merged.meta.hasReachedMega;
    if (merged.meta.playerName) {
      this.playerName = merged.meta.playerName;
    }
    this.metaShop.applyCloudPatch(merged.shopPatch);
    this.storage.saveMeta(merged.meta);
    this.emitHudNow();
  }

  public async signInWithProvider(provider: OAuthProviderType): Promise<void> {
    if (!this.platform.supportsExternalLogin) return;
    const str = getStrings(this.getLanguage());
    try {
      const outcome = await this.authService.signInWithProvider(provider);
      if (!outcome) return;
      this.pendingGuestMerge = outcome.mergedFromGuest;
      this.showToast(str.toastSignedIn(outcome.user.displayName), 2.5);
    } catch (err) {
      const code = extractFirebaseAuthErrorCode(err);
      const kind = classifyAuthError(err);
      console.warn('[Auth] Sign-in error:', provider, code, err);
      const msg =
        kind === 'account_exists'
          ? str.toastAuthAccountExists
          : kind === 'unauthorized_domain'
            ? str.toastAuthUnauthorizedDomain
            : kind === 'provider_disabled'
              ? str.toastAuthProviderDisabled
              : kind === 'popup_closed'
                ? str.toastAuthPopupClosed
                : str.toastAuthError;
      this.showToast(msg, 3.4);
    }
  }

  public async signInAsGuest(): Promise<void> {
    if (!this.platform.supportsExternalLogin) return;
    const str = getStrings(this.getLanguage());
    try {
      const user = await this.authService.signInAsGuest();
      if (user) {
        this.showToast(str.toastSignedIn(str.guestBadge), 2.5);
      }
    } catch (err) {
      console.warn('[Auth] Guest sign-in error:', err);
      this.showToast(str.toastAuthError, 2.8);
    }
  }

  public async signOutAccount(): Promise<void> {
    if (!this.platform.supportsExternalLogin) return;
    const str = getStrings(this.getLanguage());
    await this.authService.signOut();
    this.showToast(str.toastSignedOut, 2.2);
  }

  public async fetchGlobalLeaderboard(mode?: GameMode): Promise<GlobalLeaderboardResult> {
    if (!this.platform.supportsExternalLogin) {
      return { entries: [], playerRank: null };
    }
    const targetMode = mode ?? (this.gameMode === 'blitz' ? 'blitz' : 'classic');
    return this.cloudSync.fetchGlobalLeaderboard(
      this.authService.getModules(),
      targetMode,
      this.authUser?.uid ?? null,
    );
  }

  private async syncCloudMeta(): Promise<void> {
    try {
      const raw = await this.platform.loadData('juicy_drop_meta_v1');
      if (!raw) return;
      const cloud = JSON.parse(raw) as Partial<{
        playerName: string;
        bestScore: number;
        coins: number;
        discoveredTiers: number[];
        runsCompleted: number;
        highestTierEver: number;
        tutorialCompleted: boolean;
        hasReachedMega: boolean;
      }>;
      let changed = false;
      if (typeof cloud.bestScore === 'number' && cloud.bestScore > this.bestScore) {
        this.bestScore = cloud.bestScore;
        changed = true;
      }
      if (typeof cloud.coins === 'number' && cloud.coins > this.progression.getCoins()) {
        this.progression.addCoins(cloud.coins - this.progression.getCoins());
        changed = true;
      }
      if (Array.isArray(cloud.discoveredTiers)) {
        for (const t of cloud.discoveredTiers) {
          if (typeof t === 'number') this.progression.checkDiscovery(t);
        }
      }
      if (typeof cloud.highestTierEver === 'number' && cloud.highestTierEver > this.highestTierEver) {
        this.highestTierEver = cloud.highestTierEver;
        changed = true;
      }
      if (cloud.hasReachedMega && !this.hasReachedMegaEver) {
        this.hasReachedMegaEver = true;
        changed = true;
      }
      if (cloud.tutorialCompleted && !this.tutorialCompleted) {
        this.tutorialCompleted = true;
        changed = true;
      }
      if (!this.playerName && typeof cloud.playerName === 'string' && cloud.playerName.trim()) {
        this.playerName = cloud.playerName.trim();
        changed = true;
      }
      if (changed) {
        this.saveMeta();
        this.emitHudNow();
      }
    } catch {
      // ignore malformed cloud save
    }
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.platform.gameplayStop();
  }

  public resize(): void {
    const flags = this.quality.getFlags();
    this.renderer.resize(flags.maxDpr);
    this.background.resize();
  }

  public needsPlayerName(): boolean {
    return this.playerName.trim().length === 0;
  }

  public getPlayerName(): string {
    return this.playerName;
  }

  public setPlayerName(rawName: string): string {
    const cleaned = rawName.trim().slice(0, 16);
    this.playerName = cleaned.length > 0 ? cleaned : generateRandomPlayerName();
    this.saveMeta();
    this.emitHudNow();
    return this.playerName;
  }

  public setPaused(paused: boolean): void {
    this.isPausedByModal = paused;
    if (paused) {
      this.platform.gameplayStop();
    } else if (!this.isGameOver) {
      this.platform.gameplayStart();
    }
    this.lastFrameMs = performance.now();
    this.accumulatorSec = 0;
    this.emitHudNow();
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public playUiClick(): void {
    this.audio.playUiClick();
  }

  public getSettings(): Readonly<UserSettings> {
    return this.settingsMgr.get();
  }

  public getLanguage(): LanguageCode {
    return this.settingsMgr.get().language;
  }

  public updateSettings(patch: Partial<Omit<UserSettings, 'schemaVersion'>>): void {
    const next = this.settingsMgr.update(patch);
    this.applySettings(next);
    this.emitHudNow();
  }

  private applySettings(s: Readonly<UserSettings>): void {
    this.audio.configure(s.sfxEnabled, s.bgmEnabled, s.sfxVolume, s.bgmVolume);
    this.world.magnetEnabled = s.magnetEnabled;
    this.quality.setManualLevel(s.quality);
    this.applyQualityFlags();
  }

  private applyQualityFlags(): void {
    const flags = this.quality.getFlags();
    this.world.softBodyEnabled = flags.softBodyEnabled;
    this.renderer.setMaxParticles(flags.level === 'high' ? 180 : flags.level === 'medium' ? 95 : 40);
    this.renderer.resize(flags.maxDpr);
  }

  public setQuality(level: QualityLevel): void {
    this.updateSettings({ quality: level });
  }

  private showToast(msg: string, durationSec = 2.4): void {
    this.toastMessage = msg;
    this.toastTimerSec = durationSec;
    this.emitHudNow();
  }

  /**
   * Play Again from Game Over:
   * - Triggers Interstitial Ad at natural break, skipping the very first run (Section 8.2)
   */
  public async restartAfterGameOver(): Promise<void> {
    this.telemetry.track('restart', { fromGameOver: true, runsCompleted: this.runsCompleted });
    const skipFirst = balance.ads.skipInterstitialFirstRun && this.runsCompleted <= 1;
    if (!skipFirst) {
      try {
        await this.platform.showMidgameAd();
      } catch {
        // never block restart on ad error
      }
    }
    this.startNewRun(true);
    this.platform.gameplayStart();
  }

  /**
   * Rewarded Ad #1: Shake Power-Up
   * - 1st use per run is FREE; subsequent uses spend 60 Juicy Coins OR watch Rewarded Ad.
   */
  public async useShakePowerUp(): Promise<void> {
    if (this.isGameOver || this.isPausedByModal || this.isPausedByAd) return;
    if (this.world.getFruits().length === 0) return;

    const mode = this.powerUps.getShakeCostMode(this.progression.getCoins());
    const str = getStrings(this.getLanguage());

    if (mode === 'free') {
      this.powerUps.consumeFreeShake();
      this.executeShakeEffect();
      this.telemetry.track('shake_used', { mode: 'free' });
      return;
    }

    if (mode === 'coins') {
      if (this.progression.spendCoins(this.powerUps.getState().shakePrice)) {
        this.saveMeta();
        this.executeShakeEffect();
        this.telemetry.track('shake_used', { mode: 'coins' });
      }
      return;
    }

    // Mode: Rewarded Ad
    if (!this.platform.isRewardedAvailable()) {
      this.showToast(str.adUnavailable);
      return;
    }

    this.telemetry.track('rewarded_clicked', { type: 'shake' });
    const ok = await this.platform.showRewardedAd('shake');
    if (!ok) {
      this.showToast(str.adSkipped);
      return;
    }
    this.telemetry.track('rewarded_completed', { type: 'shake' });
    this.executeShakeEffect();
  }

  private executeShakeEffect(): void {
    this.world.applyJarShake();
    this.audio.playShake();
    if (!this.settingsMgr.get().reduceShake) {
      this.renderer.triggerShake(8.5, 0.35);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([20, 25, 25]);
      }
    }
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.5;
    this.emitHudNow();
  }

  /**
   * Bomb Power-Up (Plan V2 Section 7.1): spends 100 Juicy Coins to clear small/clogged fruits.
   */
  public useBombPowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length === 0) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getState().bombPrice;
    if (!this.progression.spendCoins(price)) {
      this.showToast(str.toastNeedCoinsBomb(price));
      return;
    }
    const removed = this.world.clearSmallestFruits(3, 5);
    this.saveMeta();
    this.audio.playShake();
    if (!this.settingsMgr.get().reduceShake) {
      this.renderer.triggerShake(10, 0.4);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([30, 20, 40]);
      }
    }
    this.telemetry.track('bomb_used', { removed });
    this.showToast(str.toastBombCleared(removed));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Upgrade Power-Up (Plan V2): spends 80 Juicy Coins to upgrade highest fruit < 11 by +1 tier.
   */
  public useUpgradePowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length === 0) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getState().upgradePrice;
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsUpgrade(price));
      return;
    }
    const res = this.world.upgradeBestFruit(this.gameTimeSec);
    if (!res) {
      this.showToast(str.toastNoFruitToUpgrade);
      return;
    }
    this.progression.spendCoins(price);
    this.progression.recordMerge(res.toTier);
    const discovery = this.progression.checkDiscovery(res.toTier);
    if (discovery) {
      this.audio.playCoin();
    }
    this.saveMeta();
    this.audio.playMerge(res.toTier, 2);
    this.showToast(str.toastUpgradedTier(res.toTier));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Swap Power-Up (Phase 4): spends 40 Juicy Coins to swap held fruit with next (or reroll if equal).
   */
  public useSwapPowerUp(): void {
    if (this.isGameOver) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getState().swapPrice;
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsSwap(price));
      return;
    }
    this.progression.spendCoins(price);
    const prev = this.currentTier;
    if (this.nextTier !== prev) {
      this.currentTier = this.nextTier;
      this.nextTier = prev;
    } else {
      let rerolled = this.spawnBag.nextTier();
      for (let i = 0; i < 4 && rerolled === prev; i++) {
        rerolled = this.spawnBag.nextTier();
      }
      this.currentTier = rerolled;
    }
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastSwapUsed);
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Magnet Power-Up (Phase 4): spends 90 Juicy Coins to instantly pull & merge the closest same-tier pair.
   */
  public useMagnetPowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length < 2) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getState().magnetPrice;
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsMagnet(price));
      return;
    }
    const res = this.world.magnetMergeNearestPair(this.gameTimeSec);
    if (!res) {
      this.showToast(str.toastNoMagnetPair);
      return;
    }
    this.progression.spendCoins(price);
    this.progression.recordMerge(res.toTier);
    const pts = getTierConfig(res.toTier).mergeScore;
    this.score += pts;
    this.metaShop.recordScore(this.score);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    if (res.toTier > this.highestTierInRun) {
      this.highestTierInRun = res.toTier;
      if (res.toTier > this.highestTierEver) {
        this.highestTierEver = res.toTier;
      }
    }
    const discovery = this.progression.checkDiscovery(res.toTier);
    if (discovery) {
      this.audio.playCoin();
    }
    this.saveMeta();
    this.audio.playMerge(res.toTier, 2);
    if (!this.settingsMgr.get().reduceShake) {
      this.renderer.triggerShake(6, 0.22);
    }
    this.showToast(str.toastMagnetMerged(getFruitName(this.getLanguage(), res.toTier)));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  public async openRewardChestAd(): Promise<void> {
    const str = getStrings(this.getLanguage());
    if (!this.platform.isRewardedAvailable()) {
      this.showToast(str.adUnavailable);
      return;
    }
    this.telemetry.track('rewarded_clicked', { type: 'chest' });
    const ok = await this.platform.showRewardedAd('chest');
    if (!ok) {
      this.showToast(str.adSkipped);
      return;
    }
    this.telemetry.track('rewarded_completed', { type: 'chest' });
    this.progression.addCoins(50);
    this.audio.playCoin();
    this.saveMeta();
    this.showToast(str.toastChestOpened, 2.8);
    this.emitHudNow();
  }

  public claimFloatingGift(): void {
    if (!this.floatingGiftVisible || this.isGameOver) return;
    this.floatingGiftVisible = false;
    this.floatingGiftTimerSec = 45;
    this.floatingGiftDespawnSec = 0;
    this.progression.addCoins(20);
    this.audio.playCoin();
    this.saveMeta();
    this.showToast(getStrings(this.getLanguage()).toastFloatingGift, 2.6);
    this.emitHudNow();
  }

  /**
   * Wild Orb Power-Up: turns current held fruit into a Rainbow Wild Orb (120 Xu).
   */
  public useWildOrbPowerUp(): void {
    if (this.isGameOver) return;
    const str = getStrings(this.getLanguage());
    if (this.currentIsWild) {
      this.showToast(str.toastAlreadyWild);
      return;
    }
    const price = this.powerUps.getState().wildPrice;
    if (!this.progression.spendCoins(price)) {
      this.showToast(str.toastNeedCoinsWild(price));
      return;
    }
    this.currentIsWild = true;
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastWildActivated, 2.6);
    this.emitHudNow();
  }

  /**
   * Freeze Danger Line Power-Up: freezes Danger Line countdown for 12s (70 Xu).
   */
  public useFreezePowerUp(): void {
    if (this.isGameOver) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getState().freezePrice;
    if (!this.progression.spendCoins(price)) {
      this.showToast(str.toastNeedCoinsFreeze(price));
      return;
    }
    this.dangerFreezeSec = 12;
    this.dangerLine.reset();
    this.latestDanger = {
      isInDanger: false,
      holdSec: 0,
      maxHoldSec: balance.board.dangerHoldSec,
      countdownNumber: 0,
      progress: 0,
      triggeredGameOver: false,
      violatingIds: new Set<number>(),
    };
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastFreezeActivated, 2.6);
    this.emitHudNow();
  }

  public setLoadout(ids: readonly string[]): void {
    this.powerUps.setLoadout(ids);
    this.saveMeta();
    this.emitHudNow();
  }

  public usePowerUp(id: PowerUpId): void {
    switch (id) {
      case 'shake':
        void this.useShakePowerUp();
        break;
      case 'bomb':
        this.useBombPowerUp();
        break;
      case 'upgrade':
        this.useUpgradePowerUp();
        break;
      case 'freeze':
        this.useFreezePowerUp();
        break;
      case 'wild':
        this.useWildOrbPowerUp();
        break;
      case 'swap':
        this.useSwapPowerUp();
        break;
      case 'magnet':
        this.useMagnetPowerUp();
        break;
      case 'snipe':
        this.useSnipePowerUp();
        break;
      case 'vortex':
        this.useVortexPowerUp();
        break;
      case 'clone':
        this.useClonePowerUp();
        break;
      case 'fever':
        this.useFeverPowerUp();
        break;
      case 'purge':
        this.usePurgePowerUp();
        break;
      case 'gravity':
        this.useGravityPowerUp();
        break;
      case 'crown':
        this.useCrownPowerUp();
        break;
      case 'prism':
        this.usePrismPowerUp();
        break;
      case 'echo':
        this.useEchoPowerUp();
        break;
      case 'shield':
        this.useShieldPowerUp();
        break;
    }
  }

  /**
   * Snipe Power-Up (65 Xu): removes the highest-positioned small fruit (tier <= 5).
   */
  public useSnipePowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length === 0) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('snipe');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    const target = this.world.snipeHighestSmallFruit(5);
    if (!target) return;
    this.progression.spendCoins(price);
    this.saveMeta();
    this.audio.playShake();
    this.showToast(str.toastSnipeUsed(getFruitName(this.getLanguage(), target.tier)));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Vortex Power-Up (75 Xu): pulls same-tier fruits toward each other to spark natural combos.
   */
  public useVortexPowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length < 2) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('vortex');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    const pulled = this.world.applyVortexPull();
    if (pulled <= 0) {
      this.showToast(str.toastNoVortexPair);
      return;
    }
    this.progression.spendCoins(price);
    this.saveMeta();
    this.audio.playShake();
    if (!this.settingsMgr.get().reduceShake) {
      this.renderer.triggerShake(5, 0.25);
    }
    this.showToast(str.toastVortexUsed);
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Clone Power-Up (95 Xu): matches held fruit to the highest fruit tier (< 11) in the jar.
   */
  public useClonePowerUp(): void {
    if (this.isGameOver) return;
    const str = getStrings(this.getLanguage());
    const fruits = this.world.getFruits().filter((f) => !f.merged && !f.isWild && f.tier < 11);
    if (fruits.length === 0) {
      this.showToast(str.toastNoFruitToClone);
      return;
    }
    const price = this.powerUps.getPrice('clone');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    let highestTier = 1;
    for (let i = 0; i < fruits.length; i++) {
      if (fruits[i]!.tier > highestTier) {
        highestTier = fruits[i]!.tier;
      }
    }
    this.progression.spendCoins(price);
    this.currentTier = highestTier;
    this.currentIsWild = false;
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastCloneUsed(getFruitName(this.getLanguage(), highestTier)));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Fever Boost Power-Up (110 Xu): triggers Fever Mode immediately or extends it by 5s.
   */
  public useFeverPowerUp(): void {
    if (this.isGameOver) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('fever');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    this.progression.spendCoins(price);
    const mode = this.fever.boostOrExtend(5);
    if (mode === 'triggered') {
      this.audio.playFeverStart();
      this.audio.setFeverMode(true);
    }
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(mode === 'triggered' ? str.toastFeverTriggered : str.toastFeverExtended, 2.5);
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Purge Power-Up (130 Xu): clears ALL fruits of the lowest tier currently in the jar.
   */
  public usePurgePowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length === 0) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('purge');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    const res = this.world.purgeLowestTierFruits();
    if (!res) return;
    this.progression.spendCoins(price);
    this.saveMeta();
    this.audio.playShake();
    if (!this.settingsMgr.get().reduceShake) {
      this.renderer.triggerShake(8, 0.35);
    }
    this.showToast(str.toastPurgeUsed(res.removed, getFruitName(this.getLanguage(), res.tier)));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Gravity Crush Power-Up (80 Xu): packs gaps by driving fruits sharply downward.
   */
  public useGravityPowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length === 0) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('gravity');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    const affected = this.world.applyGravityCrush();
    if (affected <= 0) return;
    this.progression.spendCoins(price);
    this.saveMeta();
    this.audio.playShake();
    if (!this.settingsMgr.get().reduceShake) {
      this.renderer.triggerShake(6, 0.25);
    }
    this.showToast(str.toastGravityUsed);
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Crown Power-Up (140 Xu): upgrades up to 2 highest-tier fruits (< 11) by +1 tier.
   */
  public useCrownPowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length === 0) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('crown');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    const count = this.world.upgradeTopFruits(this.gameTimeSec, 2);
    if (count <= 0) {
      this.showToast(str.toastNoCrownTarget);
      return;
    }
    this.progression.spendCoins(price);
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastCrownUsed(count));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Prism Power-Up (110 Xu): transmutes up to 3 small fruits (tier <= 4) to match held fruit tier.
   */
  public usePrismPowerUp(): void {
    if (this.isGameOver || this.world.getFruits().length === 0) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('prism');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    const targetTier = Math.max(1, Math.min(6, this.currentTier));
    const count = this.world.transmuteSmallFruitsToTier(targetTier, this.gameTimeSec, 3);
    if (count <= 0) {
      this.showToast(str.toastNoPrismTarget);
      return;
    }
    this.progression.spendCoins(price);
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastPrismUsed(count, getFruitName(this.getLanguage(), targetTier)));
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Echo Score Power-Up (95 Xu): doubles merge score for 10 seconds (stacks with Fever).
   */
  public useEchoPowerUp(): void {
    if (this.isGameOver) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('echo');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    this.progression.spendCoins(price);
    this.echoScoreSec = Math.max(this.echoScoreSec, 10);
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastEchoUsed, 2.6);
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  /**
   * Shield Power-Up (100 Xu): pushes top fruits down and protects the danger line for 12s.
   */
  public useShieldPowerUp(): void {
    if (this.isGameOver) return;
    const str = getStrings(this.getLanguage());
    const price = this.powerUps.getPrice('shield');
    if (!this.progression.canAfford(price)) {
      this.showToast(str.toastNeedCoinsGeneric(price));
      return;
    }
    this.progression.spendCoins(price);
    this.world.pushDownDangerFruits(balance.board.dangerLineY);
    this.dangerFreezeSec = Math.max(this.dangerFreezeSec, 12);
    this.latestDanger = {
      isInDanger: false,
      holdSec: 0,
      maxHoldSec: balance.board.dangerHoldSec,
      countdownNumber: 0,
      progress: 0,
      triggeredGameOver: false,
      violatingIds: new Set<number>(),
    };
    this.saveMeta();
    this.audio.playCoin();
    this.showToast(str.toastShieldUsed, 2.6);
    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.25;
    this.emitHudNow();
  }

  public claimDailyStreak(): void {
    const reward = this.metaShop.claimStreak();
    if (reward <= 0) return;
    this.progression.addCoins(reward);
    this.audio.playCoin();
    this.saveMeta();
    this.showToast(getStrings(this.getLanguage()).toastStreakClaimed(reward), 2.6);
    this.emitHudNow();
  }

  public claimDailyMission(id: DailyMission['id']): void {
    const reward = this.metaShop.claimMission(id);
    if (reward <= 0) return;
    this.progression.addCoins(reward);
    this.audio.playCoin();
    this.saveMeta();
    this.showToast(getStrings(this.getLanguage()).toastMissionClaimed(reward), 2.6);
    this.emitHudNow();
  }

  public selectOrBuyTheme(id: FruitThemeId): void {
    const str = getStrings(this.getLanguage());
    const res = this.metaShop.selectOrBuyTheme(id, (cost) => this.progression.spendCoins(cost));
    if (!res.ok) {
      this.showToast(str.toastNeedCoinsTheme);
      return;
    }
    this.audio.playCoin();
    this.saveMeta();
    this.showToast(res.purchased ? str.toastThemeBought : str.toastThemeChanged);
    this.emitHudNow();
  }

  public selectOrBuyFrame(id: JarFrameId): void {
    const str = getStrings(this.getLanguage());
    const res = this.metaShop.selectOrBuyFrame(id, (cost) => this.progression.spendCoins(cost));
    if (!res.ok) {
      this.showToast(str.toastNeedCoinsFrame);
      return;
    }
    this.audio.playCoin();
    this.saveMeta();
    this.showToast(res.purchased ? str.toastFrameBought : str.toastFrameChanged);
    this.emitHudNow();
  }

  public selectOrBuyAvatarFrame(id: AvatarFrameId): void {
    const str = getStrings(this.getLanguage());
    const res = this.metaShop.selectOrBuyAvatarFrame(id, (cost) => this.progression.spendCoins(cost));
    if (!res.ok) {
      this.showToast(str.toastNeedCoinsAvatar);
      return;
    }
    this.audio.playCoin();
    this.saveMeta();
    this.showToast(res.purchased ? str.toastAvatarBought : str.toastAvatarChanged);
    this.emitHudNow();
  }

  /**
   * Rewarded Ad #2: Revive on Game Over (up to 2x per run)
   * - Clears top 40% of fruits, keeps exact score & Fever, resets Danger Line!
   */
  public async useReviveAd(): Promise<void> {
    if (!this.isGameOver || !this.powerUps.canRevive()) return;
    const str = getStrings(this.getLanguage());

    if (!this.platform.isRewardedAvailable()) {
      this.showToast(str.adUnavailable);
      return;
    }

    this.telemetry.track('rewarded_clicked', { type: 'revive' });
    const ok = await this.platform.showRewardedAd('revive');
    if (!ok) {
      this.showToast(str.adSkipped);
      return;
    }

    this.telemetry.track('rewarded_completed', { type: 'revive' });
    this.telemetry.track('revive_used', { revivesUsed: this.powerUps.getRevivesUsed() + 1 });

    this.powerUps.consumeRevive();
    this.world.clearTopFruits(this.powerUps.getState().reviveClearRatio);
    this.dangerLine.reset();
    this.isGameOver = false;
    this.runRecordedInHistory = false;
    this.lastMatchComparison = null;
    this.latestDanger = {
      isInDanger: false,
      holdSec: 0,
      maxHoldSec: balance.board.dangerHoldSec,
      countdownNumber: 0,
      progress: 0,
      triggeredGameOver: false,
      violatingIds: new Set<number>(),
    };

    this.audio.playFeverStart();
    this.platform.gameplayStart();
    this.saveCurrentRun();
    this.emitHudNow();
  }

  /**
   * Rewarded Ad #3: x2 End-of-Game Coins
   */
  public async useDoubleCoinsAd(): Promise<void> {
    if (!this.isGameOver || !this.powerUps.canDoubleEndCoins() || this.lastEndGameCoins <= 0) return;
    const str = getStrings(this.getLanguage());

    if (!this.platform.isRewardedAvailable()) {
      this.showToast(str.adUnavailable);
      return;
    }

    this.telemetry.track('rewarded_clicked', { type: 'x2_coins' });
    const ok = await this.platform.showRewardedAd('double_coins');
    if (!ok) {
      this.showToast(str.adSkipped);
      return;
    }

    this.telemetry.track('rewarded_completed', { type: 'x2_coins' });
    this.powerUps.markEndCoinsDoubled();
    this.progression.addCoins(this.lastEndGameCoins);
    this.lastEndGameCoins *= 2;
    this.audio.playCoin();
    this.saveMeta();
    this.emitHudNow();
  }

  public setGameMode(mode: GameMode, challengeCfg?: ChallengeConfig): void {
    const str = getStrings(this.getLanguage());
    this.gameMode = mode;
    if (challengeCfg) {
      let bet = Math.max(0, challengeCfg.betCoins);
      if (mode === 'challenge' && bet > 0 && !this.progression.spendCoins(bet)) {
        bet = 0;
        this.showToast(str.toastBetFallback);
      }
      this.challengeCfg = { ...challengeCfg, betCoins: bet };
      if (mode === 'challenge' && bet > 0) {
        this.saveMeta();
      }
    }
    this.startNewRun(true);
    if (mode === 'challenge') {
      const betTxt = this.challengeCfg.betCoins > 0 ? str.betTextFormat(this.challengeCfg.betCoins) : '';
      this.showToast(str.toastDuelStart(this.opponentAvatar, this.opponentName, this.opponentDifficulty, betTxt), 3.0);
    }
  }

  private getDailySeed(): number {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    return y * 10000 + m * 100 + d;
  }

  public startNewRun(clearSave = true): void {
    if (clearSave && this.score > 0 && !this.runRecordedInHistory) {
      this.recordRunToHistory();
    }
    if (clearSave) {
      this.storage.clearRun();
    }
    this.runRecordedInHistory = false;
    this.world.reset();
    this.mergeResolver.reset();
    this.spawnBag.reset(this.gameMode === 'daily' ? this.getDailySeed() : undefined);
    this.dangerLine.reset();
    this.fever.reset();
    this.powerUps.resetForNewRun();
    this.renderer.clearEffects();
    this.audio.setFeverMode(false);

    this.gameTimeSec = 0;
    this.blitzTimeLeftSec = 120;
    this.challengeTimeLeftSec = this.challengeCfg.kind === 'time' ? this.challengeCfg.value : 0;
    this.opponentScore = 0;
    this.opponentTickSec = 1.2;
    this.challengeResult = 'playing';
    const str = getStrings(this.getLanguage());
    const opponents: readonly { idx: number; icon: string; diffIdx: 0 | 1 | 2 | 3; mult: number }[] = [
      { idx: 0, icon: '🐼', diffIdx: 0, mult: 0.65 },
      { idx: 1, icon: '🐸', diffIdx: 0, mult: 0.72 },
      { idx: 2, icon: '🐝', diffIdx: 0, mult: 0.78 },
      { idx: 3, icon: '🦊', diffIdx: 1, mult: 1.0 },
      { idx: 4, icon: '🐱', diffIdx: 1, mult: 1.05 },
      { idx: 5, icon: '🦈', diffIdx: 1, mult: 1.12 },
      { idx: 6, icon: '🦁', diffIdx: 2, mult: 1.32 },
      { idx: 7, icon: '🥷', diffIdx: 2, mult: 1.42 },
      { idx: 8, icon: '🐦‍🔥', diffIdx: 2, mult: 1.5 },
      { idx: 9, icon: '🐉', diffIdx: 3, mult: 1.75 },
      { idx: 10, icon: '👾', diffIdx: 3, mult: 1.85 },
      { idx: 11, icon: '🤖', diffIdx: 3, mult: 2.0 },
    ];
    const opp = opponents[Math.floor(Math.random() * opponents.length)] ?? opponents[3]!;
    this.opponentName = str.botNames[opp.idx] ?? `Bot #${opp.idx + 1}`;
    this.opponentAvatar = opp.icon;
    this.opponentDifficulty = str.duelDifficulties[opp.diffIdx];
    this.opponentSpeedMult = opp.mult;
    this.dropsUsedInRun = 0;
    this.dailyCompleted = false;
    this.accumulatorSec = 0;
    this.isGameOver = false;
    this.isPausedByModal = false;
    this.lastMatchComparison = null;
    this.score = 0;
    this.lastEndGameCoins = 0;
    this.highestTierInRun = 1;
    this.megaBannerShownInRun = false;
    this.megaBannerTimerSec = 0;
    this.currentIsWild = false;
    this.floatingGiftVisible = false;
    this.floatingGiftTimerSec = 35;
    this.floatingGiftDespawnSec = 0;
    this.dangerFreezeSec = 0;
    this.echoScoreSec = 0;
    this.tutorialHasDropped = false;
    this.dropCooldownSec = 0;
    this.dropInputQueue.length = 0;
    this.aimX = balance.board.logicalWidth * 0.5;
    this.lookAtX = this.aimX;
    this.lookAtY = balance.board.logicalHeight * 0.4;

    this.currentTier = this.spawnBag.nextTier();
    this.nextTier = this.spawnBag.nextTier();
    this.afterNextTier = this.spawnBag.nextTier();

    this.background.updateTargetByProgress(1, false);

    this.latestDanger = {
      isInDanger: false,
      holdSec: 0,
      maxHoldSec: balance.board.dangerHoldSec,
      countdownNumber: 0,
      progress: 0,
      triggeredGameOver: false,
      violatingIds: new Set<number>(),
    };

    this.emitHudNow();
  }

  private tryRestoreSavedRun(): boolean {
    try {
      const saved = this.storage.loadRun();
      if (!saved || saved.fruits.length === 0) return false;

      this.world.reset();
      this.mergeResolver.reset();
      this.spawnBag.reset();
      this.dangerLine.reset();
      this.renderer.clearEffects();

      this.score = Number.isFinite(saved.score) ? saved.score : 0;
      this.bestScore = Math.max(this.bestScore, Number.isFinite(saved.bestScore) ? saved.bestScore : 0);
      this.highestTierInRun = Math.max(1, Math.min(MAX_TIER, saved.highestTier || 1));
      this.currentTier = Math.max(1, Math.min(5, saved.currentTier || 1));
      this.nextTier = Math.max(1, Math.min(5, saved.nextTier || 1));
      this.afterNextTier = Math.max(1, Math.min(5, saved.afterNextTier || 1));
      this.megaBannerShownInRun = Boolean(saved.megaBannerShown);
      if (saved.tutorialCompleted) {
        this.tutorialCompleted = true;
      }
      this.tutorialHasDropped = saved.fruits.length > 0;

      this.powerUps.restore(
        saved.freeShakesLeft ?? balance.economy.freeShakePerRun,
        saved.revivesUsed ?? 0,
      );

      this.fever.restore(saved.feverCharge || 0, saved.feverRemainingSec || 0);
      const fState = this.fever.getState();
      this.audio.setFeverMode(fState.active);

      for (let i = 0; i < saved.fruits.length; i++) {
        const sf = saved.fruits[i]!;
        if (
          !Number.isFinite(sf.x) ||
          !Number.isFinite(sf.y) ||
          !Number.isFinite(sf.tier) ||
          sf.tier < 1 ||
          sf.tier > MAX_TIER
        ) {
          continue;
        }
        this.world.spawnFruit(
          sf.tier,
          sf.x,
          sf.y,
          -2,
          0,
          0,
          0,
          Number.isFinite(sf.angle) ? sf.angle : 0,
        );
      }

      this.background.updateTargetByProgress(this.highestTierInRun, fState.active);
      this.emitHudNow();
      return true;
    } catch {
      this.storage.clearRun();
      return false;
    }
  }

  private saveCurrentRun(): void {
    if (this.isGameOver) {
      this.storage.clearRun();
      return;
    }
    const fruits: SavedFruit[] = this.world.getFruits().map((f) => ({
      tier: f.tier,
      x: Math.round(f.x * 10) / 10,
      y: Math.round(f.y * 10) / 10,
      angle: Math.round(f.angle * 1000) / 1000,
    }));
    const fState = this.fever.getState();
    const pState = this.powerUps.getState();
    this.storage.saveRun({
      schemaVersion: SAVE_SCHEMA_VERSION,
      score: this.score,
      bestScore: this.bestScore,
      highestTier: this.highestTierInRun,
      currentTier: this.currentTier,
      nextTier: this.nextTier,
      afterNextTier: this.afterNextTier,
      feverCharge: fState.chargePercent,
      feverRemainingSec: fState.remainingSec,
      megaBannerShown: this.megaBannerShownInRun,
      tutorialCompleted: this.tutorialCompleted,
      freeShakesLeft: pState.freeShakesLeft,
      revivesUsed: this.powerUps.getRevivesUsed(),
      fruits,
    });
  }

  private recordRunToHistory(): void {
    if (this.score <= 0 || this.runRecordedInHistory) return;
    this.runRecordedInHistory = true;
    this.scoreHistory.push({
      score: this.score,
      highestTier: this.highestTierInRun,
      timestamp: Date.now(),
    });
    this.scoreHistory.sort((a, b) => b.score - a.score || b.timestamp - a.timestamp);
    if (this.scoreHistory.length > 8) {
      this.scoreHistory.length = 8;
    }
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      void this.platform.submitScore?.(this.bestScore);
    }
    if (this.platform.supportsExternalLogin && this.authUser && this.score > 0) {
      const lbMode = this.gameMode === 'blitz' ? 'blitz' : 'classic';
      void this.cloudSync.submitLeaderboardScore(
        this.authService.getModules(),
        this.authUser,
        lbMode,
        this.score,
        this.hasReachedMegaEver ? 1 : 0,
      );
    }
    this.saveMeta();
  }

  private saveMeta(): void {
    const meta = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      playerName: this.playerName,
      bestScore: this.bestScore,
      coins: this.progression.getCoins(),
      discoveredTiers: this.progression.getDiscoveredTiers(),
      tierMergeCounts: this.progression.getTierMergeCounts(),
      equippedPowerUps: [...this.powerUps.getLoadout()],
      runsCompleted: this.runsCompleted,
      highestTierEver: this.highestTierEver,
      tutorialCompleted: this.tutorialCompleted,
      hasReachedMega: this.hasReachedMegaEver,
      scoreHistory: this.scoreHistory,
    };
    this.metaUpdatedAtMs = Date.now();
    this.storage.saveMeta(meta);
    void this.platform.saveData('juicy_drop_meta_v1', JSON.stringify(meta));
    if (this.platform.supportsExternalLogin && this.authUser) {
      void this.cloudSync.pushProgress(this.authService.getModules(), this.authUser, {
        meta,
        shop: this.metaShop.getState(),
        updatedAtMs: this.metaUpdatedAtMs,
      });
    }
  }

  public setPointerFromClient(clientX: number, clientY: number, isTouch = false): void {
    const lx = this.renderer.clientToLogicalX(clientX);
    const ly = this.renderer.clientToLogicalY(clientY);
    this.setAimLogicalX(lx);
    this.lookAtX = lx;
    this.lookAtY = isTouch ? Math.max(40, ly - 55) : ly;
  }

  public nudgeAim(deltaX: number): void {
    this.setAimLogicalX(this.aimX + deltaX);
    this.lookAtX = this.aimX;
    this.lookAtY = this.dropY + 140;
  }

  public setAimLogicalX(lx: number): void {
    const r = getTierConfig(this.currentTier).radius;
    this.aimX = Math.max(r + 2, Math.min(balance.board.logicalWidth - r - 2, lx));
  }

  public tryDrop(): boolean {
    if (this.isGameOver || this.isPausedByModal || this.isPausedByAd) {
      return false;
    }
    if (this.dropCooldownSec > 0) {
      if (this.dropInputQueue.length < 10) {
        this.dropInputQueue.push(this.aimX);
      }
      return true;
    }
    const tier = this.currentTier;
    const r = getTierConfig(tier).radius;
    const jitterX = (Math.random() - 0.5) * 1.6;
    const jitterVx = (Math.random() - 0.5) * 0.35;
    const jitterAngle = (Math.random() - 0.5) * 0.18;
    const clampedX = Math.max(r + 2, Math.min(balance.board.logicalWidth - r - 2, this.aimX + jitterX));
    this.world.spawnFruit(tier, clampedX, this.dropY, this.gameTimeSec, jitterVx, 1.8, 0, jitterAngle, this.currentIsWild);
    this.dropsUsedInRun++;
    this.currentIsWild = this.dropsUsedInRun % 25 === 0;
    this.audio.playDrop();

    if (!this.tutorialHasDropped) {
      this.tutorialHasDropped = true;
    }

    this.currentTier = this.nextTier;
    this.nextTier = this.afterNextTier;
    this.afterNextTier = this.spawnBag.nextTier();
    this.setAimLogicalX(this.aimX);
    this.dropCooldownSec = this.dropCooldownLimit;

    this.pendingAutoSave = true;
    this.autoSaveDelaySec = 0.35;
    this.emitHudNow();
    return true;
  }

  private bindVisibilityHandler(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.isPausedByVisibility = true;
        if (!this.isGameOver) {
          this.saveCurrentRun();
        }
      } else {
        this.isPausedByVisibility = false;
        this.lastFrameMs = performance.now();
        this.accumulatorSec = 0;
      }
    });
  }

  private readonly loop = (nowMs: number): void => {
    this.rafId = requestAnimationFrame(this.loop);

    if (this.isPausedByVisibility || this.isPausedByAd) {
      this.lastFrameMs = nowMs;
      return;
    }

    const rawDtMs = nowMs - this.lastFrameMs;
    this.lastFrameMs = nowMs;
    const clampedDtSec = Math.min(rawDtMs / 1000, this.fixedDtSec * this.maxSubSteps);
    this.ambientTimeSec += clampedDtSec;

    if (this.toastTimerSec > 0) {
      this.toastTimerSec -= clampedDtSec;
      if (this.toastTimerSec <= 0) {
        this.toastTimerSec = 0;
        this.toastMessage = null;
        this.emitHudNow();
      }
    }

    if (!this.isPausedByModal && rawDtMs > 0 && rawDtMs < 1000) {
      this.fpsSamples.push(rawDtMs);
      if (this.fpsSamples.length > 45) this.fpsSamples.shift();
      let sum = 0;
      for (let i = 0; i < this.fpsSamples.length; i++) sum += this.fpsSamples[i]!;
      const avgMs = sum / this.fpsSamples.length;
      this.currentFps = Math.round(1000 / Math.max(1, avgMs));

      if (this.quality.recordFrame(avgMs, clampedDtSec)) {
        this.applyQualityFlags();
      }
    }

    if (!this.isPausedByModal) {
      this.accumulatorSec += clampedDtSec;
      let steps = 0;
      while (this.accumulatorSec >= this.fixedDtSec && steps < this.maxSubSteps) {
        this.fixedUpdate(this.fixedDtSec);
        this.accumulatorSec -= this.fixedDtSec;
        steps++;
      }
      if (steps >= this.maxSubSteps) {
        this.accumulatorSec = 0;
      }
    }

    if (this.isPausedByModal && nowMs - this.lastModalRenderMs < 250) {
      return;
    }
    this.lastModalRenderMs = nowMs;

    const alpha = this.isPausedByModal ? 1 : this.accumulatorSec / this.fixedDtSec;
    const qFlags = this.quality.getFlags();
    const feverState = this.fever.getState();
    const str = getStrings(this.getLanguage());

    const ambientOn = this.settingsMgr.get().ambientEffects !== false;
    this.background.render(this.ambientTimeSec, clampedDtSec, ambientOn, feverState.active);

    this.renderer.render(
      {
        fruits: this.world.getFruits(),
        alpha,
        currentTier: this.currentTier,
        currentIsWild: this.currentIsWild,
        aimX: this.aimX,
        dropY: this.dropY,
        lookAtX: this.lookAtX,
        lookAtY: this.lookAtY,
        canDrop: this.dropCooldownSec <= 0,
        isGameOver: this.isGameOver,
        score: this.score,
        comboMultiplier: this.mergeResolver.getComboMultiplier(),
        danger: this.latestDanger,
        timeSec: this.ambientTimeSec,
        gameTimeSec: this.gameTimeSec,
        showTierNumbers: this.settingsMgr.get().showTierNumbers,
        showAimGuide: this.settingsMgr.get().showAimGuide !== false,
        softBodyEnabled: qFlags.softBodyEnabled,
        activeTheme: this.metaShop.getState().activeTheme,
        activeFrame: this.metaShop.getState().activeFrame,
        feverActive: feverState.active,
        megaBannerSec: this.megaBannerTimerSec,
        showTutorial: !this.tutorialCompleted,
        tutorialHasDropped: this.tutorialHasDropped,
        tutorialDragText: str.tutorialDrag,
        tutorialMergeText: str.tutorialMerge,
      },
      clampedDtSec,
    );

    if (!this.isPausedByModal && nowMs - this.lastHudEmitMs >= 100) {
      this.lastHudEmitMs = nowMs;
      this.emitHudNow();
    }
  };

  private fixedUpdate(dtSec: number): void {
    if (this.isGameOver) return;

    this.gameTimeSec += dtSec;

    if (this.gameMode === 'blitz') {
      this.blitzTimeLeftSec = Math.max(0, this.blitzTimeLeftSec - dtSec);
      if (this.blitzTimeLeftSec <= 0) {
        this.triggerGameOver('blitz_timeout');
        return;
      }
    }

    if (this.gameMode === 'challenge') {
      this.opponentTickSec -= dtSec;
      if (this.opponentTickSec <= 0) {
        this.opponentTickSec = (0.95 + Math.random() * 1.0) / this.opponentSpeedMult;
        const base = Math.random() < 0.25 ? 24 + Math.floor(Math.random() * 34) : 6 + Math.floor(Math.random() * 18);
        this.opponentScore += Math.round(base * this.opponentSpeedMult);
      }

      if (this.challengeCfg.kind === 'time') {
        this.challengeTimeLeftSec = Math.max(0, this.challengeTimeLeftSec - dtSec);
        if (this.challengeTimeLeftSec <= 0) {
          this.finishChallengeMatch();
          return;
        }
      } else {
        if (this.score >= this.challengeCfg.value || this.opponentScore >= this.challengeCfg.value) {
          this.finishChallengeMatch();
          return;
        }
      }
    }

    if (this.dropCooldownSec > 0) {
      this.dropCooldownSec = Math.max(0, this.dropCooldownSec - dtSec);
    }
    if (this.dropCooldownSec <= 0 && this.dropInputQueue.length > 0) {
      const queuedX = this.dropInputQueue.shift();
      if (typeof queuedX === 'number') {
        this.aimX = queuedX;
        this.tryDrop();
      }
    }

    if (this.megaBannerTimerSec > 0) {
      this.megaBannerTimerSec = Math.max(0, this.megaBannerTimerSec - dtSec);
    }

    if (this.dangerFreezeSec > 0) {
      this.dangerFreezeSec = Math.max(0, this.dangerFreezeSec - dtSec);
    }
    if (this.echoScoreSec > 0) {
      this.echoScoreSec = Math.max(0, this.echoScoreSec - dtSec);
    }

    if (this.floatingGiftVisible) {
      this.floatingGiftDespawnSec -= dtSec;
      if (this.floatingGiftDespawnSec <= 0) {
        this.floatingGiftVisible = false;
        this.floatingGiftTimerSec = 45;
      }
    } else {
      this.floatingGiftTimerSec -= dtSec;
      if (this.floatingGiftTimerSec <= 0) {
        this.floatingGiftVisible = true;
        this.floatingGiftDespawnSec = 9;
      }
    }

    const feverJustEnded = this.fever.tick(dtSec);
    if (feverJustEnded) {
      this.audio.setFeverMode(false);
      this.background.updateTargetByProgress(this.highestTierInRun, false);
    }

    this.mergeResolver.tickCombo(dtSec);

    const rawPairs = this.world.step(this.gameTimeSec);
    const mergeEvents = this.mergeResolver.resolve(this.world, rawPairs, this.gameTimeSec);

    if (mergeEvents.length > 0) {
      if (!this.tutorialCompleted) {
        this.tutorialCompleted = true;
        this.saveMeta();
      }

      const settings = this.settingsMgr.get();
      const lang = settings.language;
      const str = getStrings(lang);
      this.metaShop.recordMerge(mergeEvents.length);

      for (let i = 0; i < mergeEvents.length; i++) {
        const ev = mergeEvents[i]!;
        const tierLevel = ev.toTier ?? ev.fromTier;

        const feverTriggered = this.fever.onMerge(tierLevel);
        if (this.gameMode === 'blitz') {
          this.fever.onMerge(Math.max(1, Math.floor(tierLevel * 0.5)));
        }
        const fState = this.fever.getState();
        const modeMult = this.gameMode === 'blitz' ? 1.5 : 1;
        const echoMult = this.echoScoreSec > 0 ? 2 : 1;
        const finalPoints = Math.round(ev.scoreAwarded * fState.scoreMultiplier * modeMult * echoMult);

        if (this.gameMode === 'daily' && !this.dailyCompleted && tierLevel >= this.dailyTargetTier) {
          this.dailyCompleted = true;
          this.progression.addCoins(50);
          this.audio.playCoin();
          this.showToast(str.toastDailyCompleted, 3.2);
          this.saveMeta();
        }

        this.score += finalPoints;
        this.metaShop.recordScore(this.score);
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          this.saveMeta();
        }

        // First-time Discovery Coin bonus & merge count tracking (Phase 4)
        this.progression.recordMerge(tierLevel);
        const discovery = this.progression.checkDiscovery(tierLevel);
        if (discovery) {
          this.audio.playCoin();
          this.showToast(`✨ ${str.discoveryNew(getFruitName(lang, discovery.tier), discovery.bonusCoins)}`, 2.8);
          this.saveMeta();
        }

        if (tierLevel > this.highestTierInRun) {
          this.highestTierInRun = tierLevel;
          if (tierLevel > this.highestTierEver) {
            this.highestTierEver = tierLevel;
            this.saveMeta();
          }
          this.background.updateTargetByProgress(this.highestTierInRun, fState.active);
        }

        if (feverTriggered) {
          this.audio.playFeverStart();
          this.audio.setFeverMode(true);
          this.metaShop.recordFever();
          this.currentIsWild = true;
          this.showToast(str.toastWildSpawned, 2.6);
          this.background.updateTargetByProgress(this.highestTierInRun, true);
          this.telemetry.track('fever_triggered', { score: this.score });
        }

        if ((tierLevel === MAX_TIER && !this.megaBannerShownInRun) || ev.isMegaExplode) {
          this.megaBannerShownInRun = true;
          this.megaBannerTimerSec = 3.2;
          this.hasReachedMegaEver = true;
          this.saveMeta();
          this.renderer.emitMegaCelebration(ev.x, ev.y);
          this.telemetry.track('mega_melon_reached', { explode: ev.isMegaExplode });
          if (!ev.isMegaExplode) {
            this.audio.playMegaFanfare();
          }
        }

        this.renderer.pushMergeEffect({
          ...ev,
          scoreAwarded: finalPoints,
        });

        this.audio.playMerge(tierLevel, ev.comboMultiplier, ev.isMegaExplode);

        if (!settings.reduceShake) {
          const shakePx = ev.isMegaExplode
            ? 7.5
            : Math.min(5.5, 1.8 + tierLevel * 0.28 + (ev.comboMultiplier - 1) * 0.35);
          this.renderer.triggerShake(shakePx, ev.isMegaExplode ? 0.3 : 0.16);

          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(ev.isMegaExplode ? [24, 30, 36] : Math.min(28, 10 + tierLevel * 2));
          }
        }
      }

      this.pendingAutoSave = true;
      this.autoSaveDelaySec = 0.4;
      this.emitHudNow();
    }

    if (this.pendingAutoSave) {
      this.autoSaveDelaySec -= dtSec;
      if (this.autoSaveDelaySec <= 0) {
        this.pendingAutoSave = false;
        this.saveCurrentRun();
      }
    }

    if (this.dangerFreezeSec > 0) {
      this.latestDanger = {
        isInDanger: false,
        holdSec: 0,
        maxHoldSec: balance.board.dangerHoldSec,
        countdownNumber: 0,
        progress: 0,
        triggeredGameOver: false,
        violatingIds: new Set<number>(),
      };
    } else {
      this.latestDanger = this.dangerLine.update(this.world.getFruits(), this.gameTimeSec, dtSec);
      if (this.latestDanger.triggeredGameOver) {
        this.triggerGameOver('danger');
        return;
      }
    }

    if (this.gameMode === 'daily' && !this.dailyCompleted && this.dropsUsedInRun > this.dailyMaxDrops) {
      this.triggerGameOver('daily_limit');
    }
  }

  private finishChallengeMatch(): void {
    if (this.isGameOver) return;
    if (this.challengeCfg.kind === 'target') {
      this.challengeResult = this.score >= this.challengeCfg.value ? 'win' : 'lose';
    } else {
      this.challengeResult =
        this.score > this.opponentScore ? 'win' : this.score < this.opponentScore ? 'lose' : 'draw';
    }
    const str = getStrings(this.getLanguage());
    const bet = this.challengeCfg.betCoins;
    if (this.challengeResult === 'win') {
      const winCoins = bet > 0 ? bet * 2 : 60;
      this.progression.addCoins(winCoins);
      this.audio.playCoin();
      this.showToast(str.toastDuelWin(this.opponentAvatar, this.opponentName, winCoins), 3.2);
    } else if (this.challengeResult === 'draw') {
      const drawCoins = bet > 0 ? bet : 25;
      this.progression.addCoins(drawCoins);
      this.showToast(str.toastDuelDraw(this.opponentAvatar, this.opponentName, drawCoins), 3.0);
    } else {
      this.showToast(str.toastDuelLose(this.opponentAvatar, this.opponentName, this.opponentDifficulty), 3.0);
    }
    this.triggerGameOver('challenge_end');
  }

  private triggerGameOver(reason: 'danger' | 'blitz_timeout' | 'daily_limit' | 'challenge_end'): void {
    if (this.isGameOver) return;
    if (this.gameMode === 'challenge' && reason === 'danger' && this.challengeResult === 'playing') {
      this.challengeResult = 'lose';
    }
    this.isGameOver = true;
    this.runsCompleted++;
    this.platform.gameplayStop();
    this.audio.setFeverMode(false);
    this.audio.playGameOver();
    this.storage.clearRun();

    // Award end-of-game Juicy Coins (Section 7.1)
    this.lastEndGameCoins = this.progression.computeEndGameCoins(this.score);
    this.progression.addCoins(this.lastEndGameCoins);

    this.recordRunToHistory();
    const displayName = this.playerName || generateRandomPlayerName();
    this.lastMatchComparison = buildMatchComparison(displayName, this.score, this.highestTierInRun);

    this.telemetry.track('game_over_score', {
      reason,
      gameMode: this.gameMode,
      score: this.score,
      highestTier: this.highestTierInRun,
      mergeCount: this.mergeResolver.getTotalMerges(),
      coinsEarned: this.lastEndGameCoins,
    });

    this.emitHudNow();
  }

  private emitHudNow(): void {
    this.onHudUpdate({
      fps: this.currentFps,
      gameMode: this.gameMode,
      challenge: {
        kind: this.challengeCfg.kind,
        targetValue: this.challengeCfg.value,
        betCoins: this.challengeCfg.betCoins,
        timeLeftSec: this.challengeTimeLeftSec,
        opponentName: this.opponentName,
        opponentAvatar: this.opponentAvatar,
        opponentDifficulty: this.opponentDifficulty,
        opponentScore: this.opponentScore,
        result: this.challengeResult,
      },
      blitzTimeLeftSec: this.blitzTimeLeftSec,
      dropsUsedInRun: this.dropsUsedInRun,
      dailyMaxDrops: this.dailyMaxDrops,
      dailyTargetTier: this.dailyTargetTier,
      dailyCompleted: this.dailyCompleted,
      floatingGiftVisible: this.floatingGiftVisible,
      currentIsWild: this.currentIsWild,
      dangerFreezeSec: this.dangerFreezeSec,
      echoScoreSec: this.echoScoreSec,
      discoveredTiers: this.progression.getDiscoveredTiers(),
      tierMergeCounts: this.progression.getTierMergeCounts(),
      metaShop: this.metaShop.getState(),
      playerName: this.playerName,
      score: this.score,
      bestScore: this.bestScore,
      runsCompleted: this.runsCompleted,
      highestTierEver: this.highestTierEver,
      coins: this.progression.getCoins(),
      lastEndGameCoins: this.lastEndGameCoins,
      scoreHistory: this.scoreHistory,
      lastMatchComparison: this.lastMatchComparison,
      comboMultiplier: this.mergeResolver.getComboMultiplier(),
      currentTier: this.currentTier,
      nextTier: this.nextTier,
      afterNextTier: this.afterNextTier,
      highestTier: this.highestTierInRun,
      isGameOver: this.isGameOver,
      isPaused: this.isPausedByModal || this.isPausedByAd,
      fever: this.fever.getState(),
      powerUps: this.powerUps.getState(),
      shakeCostMode: this.powerUps.getShakeCostMode(this.progression.getCoins()),
      rewardedAvailable: this.platform.isRewardedAvailable(),
      settings: this.settingsMgr.get(),
      physics: this.world.getStats(),
      danger: this.latestDanger,
      toastMessage: this.toastMessage,
      supportsExternalLogin: this.platform.supportsExternalLogin,
      authConfigured: this.authService.isConfigured(),
      authUser: this.authUser,
      cloudSyncState: this.cloudSyncState,
    });
  }
}
