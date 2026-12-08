import { LanguageCode } from '../config/i18n';

export type PlatformId = 'mock' | 'yandex' | 'gd' | 'crazygames';

export interface LeaderboardEntry {
  readonly rank: number;
  readonly name: string;
  readonly score: number;
}

export interface IPlatformAdapter {
  readonly id: PlatformId;
  readonly supportsExternalLogin: boolean;
  init(): Promise<void>;
  loadingStart(): void;
  loadingStop(): void;
  markReady(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  showMidgameAd(): Promise<void>;
  isRewardedAvailable(): boolean;
  showRewardedAd(placement?: 'revive' | 'double_coins' | 'shake' | 'chest'): Promise<boolean>;
  saveData(key: string, data: string): Promise<void>;
  loadData(key: string): Promise<string | null>;
  getLanguage(): LanguageCode;
  onPause(cb: () => void): void;
  onResume(cb: () => void): void;
  submitScore?(score: number): Promise<void>;
  getLeaderboard?(): Promise<readonly LeaderboardEntry[]>;
  track(event: string, params?: Record<string, string | number | boolean>): void;
}

