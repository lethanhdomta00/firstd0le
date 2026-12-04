import { detectBrowserLanguage, LanguageCode } from '../config/i18n';
import { IPlatformAdapter } from './types';

interface CrazyGamesSDK {
  init(): Promise<void>;
  game: {
    sdkGameLoadingStart(): void;
    sdkGameLoadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    happytime(): void;
  };
  ad: {
    requestAd(
      type: 'midgame' | 'rewarded',
      callbacks?: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (error: unknown) => void;
      },
    ): void;
  };
  data?: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
  }
}

export class CrazyGamesAdapter implements IPlatformAdapter {
  public readonly id = 'crazygames' as const;
  private sdk: CrazyGamesSDK | null = null;
  private pauseListeners: Array<() => void> = [];
  private resumeListeners: Array<() => void> = [];

  public async init(): Promise<void> {
    const sdk = window.CrazyGames?.SDK;
    if (!sdk) {
      throw new Error('CrazyGames SDK v3 not found on window');
    }
    await sdk.init();
    this.sdk = sdk;
  }

  public loadingStart(): void {
    this.sdk?.game.sdkGameLoadingStart();
  }

  public loadingStop(): void {
    this.sdk?.game.sdkGameLoadingStop();
  }

  public markReady(): void {
    this.sdk?.game.sdkGameLoadingStop();
  }

  public gameplayStart(): void {
    this.sdk?.game.gameplayStart();
  }

  public gameplayStop(): void {
    this.sdk?.game.gameplayStop();
  }

  public isRewardedAvailable(): boolean {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return Boolean(this.sdk?.ad);
  }

  public async showMidgameAd(): Promise<void> {
    if (!this.sdk?.ad) return;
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
        this.sdk!.ad.requestAd('midgame', {
          adFinished: () => finish(),
          adError: () => finish(),
        });
      } catch {
        finish();
      }
    });
  }

  public async showRewardedAd(): Promise<boolean> {
    if (!this.isRewardedAvailable() || !this.sdk?.ad) return false;
    return new Promise<boolean>((resolve) => {
      let done = false;
      const finish = (rewarded: boolean) => {
        if (done) return;
        done = true;
        this.emitResume();
        resolve(rewarded);
      };
      this.emitPause();
      try {
        this.sdk!.ad.requestAd('rewarded', {
          adFinished: () => finish(true),
          adError: () => finish(false),
        });
      } catch {
        finish(false);
      }
    });
  }

  public async saveData(key: string, data: string): Promise<void> {
    try {
      this.sdk?.data?.setItem(key, data);
    } catch {
      // ignore
    }
  }

  public async loadData(key: string): Promise<string | null> {
    try {
      return this.sdk?.data?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  public getLanguage(): LanguageCode {
    return detectBrowserLanguage();
  }

  public onPause(cb: () => void): void {
    this.pauseListeners.push(cb);
  }

  public onResume(cb: () => void): void {
    this.resumeListeners.push(cb);
  }

  public track(event: string, _params?: Record<string, string | number | boolean>): void {
    if (event === 'mega_melon_reached') {
      this.sdk?.game.happytime();
    }
  }

  private emitPause(): void {
    for (const cb of this.pauseListeners) cb();
  }

  private emitResume(): void {
    for (const cb of this.resumeListeners) cb();
  }
}

