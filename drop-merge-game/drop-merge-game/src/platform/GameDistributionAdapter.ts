import { detectBrowserLanguage, LanguageCode } from '../config/i18n';
import { IPlatformAdapter } from './types';

interface GdSdk {
  showAd(type?: 'rewarded' | 'interstitial'): Promise<void>;
  preloadAd?(type: 'rewarded' | 'interstitial'): Promise<void>;
}

declare global {
  interface Window {
    gdsdk?: GdSdk;
    GD_OPTIONS?: {
      gameId?: string;
      onEvent?: (event: { name: string }) => void;
    };
  }
}

export class GameDistributionAdapter implements IPlatformAdapter {
  public readonly id = 'gd' as const;
  public readonly supportsExternalLogin = false;
  private pauseListeners: Array<() => void> = [];
  private resumeListeners: Array<() => void> = [];
  private rewardedReady = false;
  private rewardedWatchedFlag = false;

  public async init(): Promise<void> {
    if (!window.gdsdk) {
      throw new Error('GameDistribution gdsdk not available');
    }

    const prevHandler = window.GD_OPTIONS?.onEvent;
    window.GD_OPTIONS = {
      ...(window.GD_OPTIONS ?? {}),
      onEvent: (ev) => {
        prevHandler?.(ev);
        if (ev.name === 'SDK_GAME_PAUSE') this.emitPause();
        if (ev.name === 'SDK_GAME_START') this.emitResume();
        if (ev.name === 'SDK_REWARDED_WATCH_COMPLETE') this.rewardedWatchedFlag = true;
      },
    };

    try {
      await window.gdsdk.preloadAd?.('rewarded');
      this.rewardedReady = true;
    } catch {
      this.rewardedReady = false;
    }
  }

  public loadingStart(): void {}
  public loadingStop(): void {}
  public markReady(): void {}
  public gameplayStart(): void {}
  public gameplayStop(): void {}

  public isRewardedAvailable(): boolean {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return Boolean(window.gdsdk) && this.rewardedReady;
  }

  public async showMidgameAd(): Promise<void> {
    if (!window.gdsdk) return;
    this.emitPause();
    try {
      await window.gdsdk.showAd();
    } catch {
      // ignore ad errors
    } finally {
      this.emitResume();
    }
  }

  public async showRewardedAd(): Promise<boolean> {
    if (!this.isRewardedAvailable() || !window.gdsdk) return false;
    this.rewardedWatchedFlag = false;
    this.emitPause();
    try {
      await window.gdsdk.showAd('rewarded');
      return this.rewardedWatchedFlag;
    } catch {
      return false;
    } finally {
      this.emitResume();
      window.gdsdk.preloadAd?.('rewarded').then(
        () => { this.rewardedReady = true; },
        () => { this.rewardedReady = false; },
      );
    }
  }

  public async saveData(_key: string, _data: string): Promise<void> {}
  public async loadData(_key: string): Promise<string | null> {
    return null;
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

  public track(_event: string, _params?: Record<string, string | number | boolean>): void {}

  private emitPause(): void {
    for (const cb of this.pauseListeners) cb();
  }

  private emitResume(): void {
    for (const cb of this.resumeListeners) cb();
  }
}

