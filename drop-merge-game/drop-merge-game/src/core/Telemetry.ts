import { IPlatformAdapter } from '../platform/types';

/**
 * Lightweight privacy-safe Telemetry wrapper (Section 8.4):
 * Tracks gameplay milestones without collecting personal data.
 */
export class Telemetry {
  private readonly platform: IPlatformAdapter;

  constructor(platform: IPlatformAdapter) {
    this.platform = platform;
  }

  public track(event: string, params?: Record<string, string | number | boolean>): void {
    try {
      this.platform.track(event, params);
    } catch {
      // never throw on analytics
    }
  }
}

