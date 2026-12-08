import { detectBrowserLanguage, LanguageCode } from '../config/i18n';
import { IPlatformAdapter } from './types';

interface CrazyGamesSDK {
  init(): Promise<void>;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    sdkGameLoadingStart?: () => void;
    sdkGameLoadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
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
    getItem(key: string): string | null | Promise<string | null>;
    setItem(key: string, value: string): void | Promise<void>;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
  }
}

export class CrazyGamesAdapter implements IPlatformAdapter {
  public readonly id = 'crazygames' as const;
  public readonly supportsExternalLogin = false;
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
    try {
      if (typeof this.sdk?.game?.loadingStart === 'function') {
        this.sdk.game.loadingStart();
      } else {
        this.sdk?.game?.sdkGameLoadingStart?.();
      }
    } catch {
      // ignore in basic launch
    }
  }

  public loadingStop(): void {
    try {
      if (typeof this.sdk?.game?.loadingStop === 'function') {
        this.sdk.game.loadingStop();
      } else {
        this.sdk?.game?.sdkGameLoadingStop?.();
      }
    } catch {
      // ignore in basic launch
    }
  }

  public markReady(): void {
    this.loadingStop();
  }

  public gameplayStart(): void {
    try {
      this.sdk?.game?.gameplayStart?.();
    } catch {
      // ignore
    }
  }

  public gameplayStop(): void {
    try {
      this.sdk?.game?.gameplayStop?.();
    } catch {
      // ignore
    }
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
          adStarted: () => this.emitPause(),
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
          adStarted: () => this.emitPause(),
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
      await Promise.resolve(this.sdk?.data?.setItem(key, data));
    } catch {
      // ignore
    }
  }

  public async loadData(key: string): Promise<string | null> {
    try {
      const val = await Promise.resolve(this.sdk?.data?.getItem(key));
      return typeof val === 'string' ? val : null;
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
      try {
        this.sdk?.game?.happytime?.();
      } catch {
        // ignore
      }
    }
  }

  private emitPause(): void {
    for (const cb of this.pauseListeners) cb();
  }

  private emitResume(): void {
    for (const cb of this.resumeListeners) cb();
  }
}

