import { IPlatformAdapter } from '../platform/types';

const AGE_CONSENT_KEY = 'juicy_drop_age_consent_v1';

export interface AgeConsentState {
  readonly ageGroup: 'under13' | '13_17' | '18plus';
  readonly analyticsAllowed: boolean;
}

export function getAgeConsent(): AgeConsentState | null {
  try {
    const raw = localStorage.getItem(AGE_CONSENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AgeConsentState;
  } catch {
    return null;
  }
}

export function setAgeConsent(state: AgeConsentState): void {
  try {
    localStorage.setItem(AGE_CONSENT_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function clearAllLocalData(): void {
  try {
    const keys = Object.keys(localStorage);
    for (const k of keys) {
      if (k.startsWith('juicy_drop_')) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

/**
 * Lightweight privacy-safe Telemetry wrapper (Section 8.4 & P4-4):
 * Tracks gameplay milestones ONLY after explicit consent and age >= 13.
 */
export class Telemetry {
  private readonly platform: IPlatformAdapter;

  constructor(platform: IPlatformAdapter) {
    this.platform = platform;
  }

  public track(event: string, params?: Record<string, string | number | boolean>): void {
    try {
      const consent = getAgeConsent();
      if (!consent || consent.ageGroup === 'under13' || !consent.analyticsAllowed) {
        return;
      }
      this.platform.track(event, params);
    } catch {
      // never throw on analytics
    }
  }
}

