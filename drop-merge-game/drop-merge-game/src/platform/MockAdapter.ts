import { detectBrowserLanguage, getStrings, LanguageCode } from '../config/i18n';
import { IPlatformAdapter } from './types';

/**
 * MockAdapter for Local Dev & Cloudflare Web Demo:
 * - Simulates Rewarded Ad with interactive Complete / Close Early test overlay
 * - Simulates brief Midgame Interstitial Ad with proper pause/resume lifecycle
 * - Safely respects offline state (`navigator.onLine === false` -> ad unavailable)
 */
export class MockAdapter implements IPlatformAdapter {
  public readonly id = 'mock' as const;
  public readonly supportsExternalLogin = true;
  private pauseListeners: Array<() => void> = [];
  private resumeListeners: Array<() => void> = [];
  private lang: LanguageCode = 'en';

  public async init(): Promise<void> {
    this.lang = detectBrowserLanguage();
  }

  public loadingStart(): void {
    // no-op in mock
  }

  public loadingStop(): void {
    // no-op in mock
  }

  public markReady(): void {
    // no-op in mock
  }

  public gameplayStart(): void {
    // no-op in mock
  }

  public gameplayStop(): void {
    // no-op in mock
  }

  public isRewardedAvailable(): boolean {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return false;
    }
    return true;
  }

  public async showMidgameAd(): Promise<void> {
    if (!this.isRewardedAvailable()) return;
    this.emitPause();
    await new Promise<void>((resolve) => {
      window.setTimeout(() => resolve(), 350);
    });
    this.emitResume();
  }

  public async showRewardedAd(placement: 'revive' | 'double_coins' | 'shake' | 'chest' = 'shake'): Promise<boolean> {
    if (!this.isRewardedAvailable()) return false;
    this.emitPause();

    const juicyAds = (window as unknown as {
      JuicyAds?: {
        showRewardedAd: (
          p: string,
          cb: { onReward?: () => void; onClose?: () => void; onError?: () => void },
        ) => void;
      };
    }).JuicyAds;

    if (juicyAds && typeof juicyAds.showRewardedAd === 'function') {
      const result = await new Promise<boolean>((resolve) => {
        juicyAds.showRewardedAd(placement, {
          onReward: () => resolve(true),
          onClose: () => resolve(false),
          onError: () => resolve(false),
        });
      });
      this.emitResume();
      return result;
    }

    const result = await new Promise<boolean>((resolve) => {
      const s = getStrings(this.lang);
      const overlay = document.createElement('div');
      overlay.className = 'modal-backdrop';
      overlay.style.zIndex = '9999';
      overlay.innerHTML = `
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner modal-center">
            <div class="modal-title">🎬 ${s.mockAdTitle}</div>
            <div class="welcome-sub">${s.mockAdSub}</div>
            <div class="welcome-actions">
              <button id="mock-ad-skip" class="wood-btn wood-btn--soft" type="button">${s.mockAdCloseEarly}</button>
              <button id="mock-ad-ok" class="wood-btn wood-btn--primary" type="button">✨ ${s.mockAdComplete}</button>
            </div>
          </div>
        </div>
      `;

      const cleanup = (rewarded: boolean) => {
        overlay.remove();
        resolve(rewarded);
      };

      overlay.querySelector('#mock-ad-skip')?.addEventListener('click', () => cleanup(false));
      overlay.querySelector('#mock-ad-ok')?.addEventListener('click', () => cleanup(true));
      document.body.appendChild(overlay);
    });

    this.emitResume();
    return result;
  }

  public async saveData(key: string, data: string): Promise<void> {
    try {
      window.localStorage.setItem(key, data);
    } catch {
      // ignore if blocked
    }
  }

  public async loadData(key: string): Promise<string | null> {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  public getLanguage(): LanguageCode {
    return this.lang;
  }

  public onPause(cb: () => void): void {
    this.pauseListeners.push(cb);
  }

  public onResume(cb: () => void): void {
    this.resumeListeners.push(cb);
  }

  public track(event: string, params?: Record<string, string | number | boolean>): void {
    if (import.meta.env.DEV) {
      console.debug('[Telemetry]', event, params ?? {});
    }
  }

  private emitPause(): void {
    for (const cb of this.pauseListeners) cb();
  }

  private emitResume(): void {
    for (const cb of this.resumeListeners) cb();
  }
}

