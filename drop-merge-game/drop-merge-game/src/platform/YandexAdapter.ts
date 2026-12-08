import { detectBrowserLanguage, LanguageCode, normalizeLanguage } from '../config/i18n';
import { IPlatformAdapter, LeaderboardEntry } from './types';

interface YandexPlayer {
  setData(data: Record<string, string>, flush?: boolean): Promise<void>;
  getData(keys?: string[]): Promise<Record<string, string>>;
}

interface YandexSDK {
  features?: {
    LoadingAPI?: { ready(): void };
    GameplayAPI?: { start(): void; stop(): void };
  };
  environment?: { i18n?: { lang?: string } };
  adv?: {
    showFullscreenAdv(opts: {
      callbacks?: { onOpen?: () => void; onClose?: (wasShown: boolean) => void; onError?: () => void };
    }): void;
    showRewardedVideo(opts: {
      callbacks?: {
        onOpen?: () => void;
        onRewarded?: () => void;
        onClose?: () => void;
        onError?: () => void;
      };
    }): void;
  };
  getPlayer?(opts?: { scopes?: boolean }): Promise<YandexPlayer>;
  getLeaderboards?(): Promise<{
    setLeaderboardScore(name: string, score: number): Promise<void>;
    getLeaderboardEntries(name: string, opts?: { quantityTop?: number }): Promise<{
      entries?: Array<{ rank: number; score: number; player?: { publicName?: string } }>;
    }>;
  }>;
  on?(event: string, cb: () => void): void;
}

declare global {
  interface Window {
    YaGames?: { init(): Promise<YandexSDK> };
  }
}

const LEADERBOARD_NAME = 'juicy_drop_classic';

export class YandexAdapter implements IPlatformAdapter {
  public readonly id = 'yandex' as const;
  public readonly supportsExternalLogin = false;
  private ysdk: YandexSDK | null = null;
  private player: YandexPlayer | null = null;
  private pauseListeners: Array<() => void> = [];
  private resumeListeners: Array<() => void> = [];

  public async init(): Promise<void> {
    if (!window.YaGames) {
      throw new Error('YaGames SDK not found on window');
    }
    this.ysdk = await window.YaGames.init();

    this.ysdk.on?.('game_api_pause', () => this.emitPause());
    this.ysdk.on?.('game_api_resume', () => this.emitResume());

    try {
      this.player = (await this.ysdk.getPlayer?.({ scopes: false })) ?? null;
    } catch {
      this.player = null;
    }
  }

  public loadingStart(): void {
    // Yandex tracks loading automatically until LoadingAPI.ready()
  }

  public loadingStop(): void {
    // handled by markReady()
  }

  public markReady(): void {
    this.ysdk?.features?.LoadingAPI?.ready();
  }

  public gameplayStart(): void {
    this.ysdk?.features?.GameplayAPI?.start();
  }

  public gameplayStop(): void {
    this.ysdk?.features?.GameplayAPI?.stop();
  }

  public isRewardedAvailable(): boolean {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return Boolean(this.ysdk?.adv?.showRewardedVideo);
  }

  public async showMidgameAd(): Promise<void> {
    if (!this.ysdk?.adv?.showFullscreenAdv) return;
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        this.emitResume();
        resolve();
      };
      this.emitPause();
      try {
        this.ysdk!.adv!.showFullscreenAdv({
          callbacks: {
            onClose: () => finish(),
            onError: () => finish(),
          },
        });
      } catch {
        finish();
      }
    });
  }

  public async showRewardedAd(): Promise<boolean> {
    if (!this.isRewardedAvailable() || !this.ysdk?.adv?.showRewardedVideo) return false;
    return new Promise<boolean>((resolve) => {
      let rewarded = false;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        this.emitResume();
        resolve(rewarded);
      };
      this.emitPause();
      try {
        this.ysdk!.adv!.showRewardedVideo({
          callbacks: {
            onRewarded: () => {
              rewarded = true;
            },
            onClose: () => finish(),
            onError: () => finish(),
          },
        });
      } catch {
        finish();
      }
    });
  }

  public async saveData(key: string, data: string): Promise<void> {
    try {
      await this.player?.setData({ [key]: data }, true);
    } catch {
      // cloud save failed; StorageService keeps localStorage/memory copy
    }
  }

  public async loadData(key: string): Promise<string | null> {
    try {
      const res = await this.player?.getData([key]);
      return res?.[key] ?? null;
    } catch {
      return null;
    }
  }

  public getLanguage(): LanguageCode {
    const sdkLang = this.ysdk?.environment?.i18n?.lang;
    return sdkLang ? normalizeLanguage(sdkLang) : detectBrowserLanguage();
  }

  public onPause(cb: () => void): void {
    this.pauseListeners.push(cb);
  }

  public onResume(cb: () => void): void {
    this.resumeListeners.push(cb);
  }

  public async submitScore(score: number): Promise<void> {
    try {
      const lb = await this.ysdk?.getLeaderboards?.();
      await lb?.setLeaderboardScore(LEADERBOARD_NAME, Math.floor(score));
    } catch {
      // ignore leaderboard errors
    }
  }

  public async getLeaderboard(): Promise<readonly LeaderboardEntry[]> {
    try {
      const lb = await this.ysdk?.getLeaderboards?.();
      const res = await lb?.getLeaderboardEntries(LEADERBOARD_NAME, { quantityTop: 10 });
      return (res?.entries ?? []).map((e) => ({
        rank: e.rank,
        name: e.player?.publicName || 'Player',
        score: e.score,
      }));
    } catch {
      return [];
    }
  }

  public track(_event: string, _params?: Record<string, string | number | boolean>): void {
    // Yandex Games analytics handled via platform dashboard
  }

  private emitPause(): void {
    for (const cb of this.pauseListeners) cb();
  }

  private emitResume(): void {
    for (const cb of this.resumeListeners) cb();
  }
}

