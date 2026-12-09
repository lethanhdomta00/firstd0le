/**
 * Safe versioned StorageService (Section 3.5 & 5.6):
 * - Always stores schemaVersion so future migrations never break old saves.
 * - Fallback chain: localStorage -> in-memory map (never throws in private Safari / sandboxed iframes).
 */
export interface SavedFruit {
  readonly tier: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

export interface SavedRunState {
  readonly schemaVersion: number;
  readonly score: number;
  readonly bestScore: number;
  readonly highestTier: number;
  readonly currentTier: number;
  readonly nextTier: number;
  readonly afterNextTier: number;
  readonly feverCharge: number;
  readonly feverRemainingSec: number;
  readonly megaBannerShown: boolean;
  readonly tutorialCompleted: boolean;
  readonly freeShakesLeft?: number;
  readonly revivesUsed?: number;
  readonly fruits: readonly SavedFruit[];
}

export const SAVE_SCHEMA_VERSION = 1;
const RUN_KEY = 'juicy_drop_run_v1';
const META_KEY = 'juicy_drop_meta_v1';

export interface ScoreHistoryEntry {
  readonly score: number;
  readonly highestTier: number;
  readonly timestamp: number;
}

export interface SavedMeta {
  readonly schemaVersion: number;
  readonly playerName: string;
  readonly bestScore: number;
  readonly coins: number;
  readonly discoveredTiers: readonly number[];
  readonly tierMergeCounts?: Record<string, number>;
  readonly equippedPowerUps?: readonly string[];
  readonly runsCompleted: number;
  readonly highestTierEver: number;
  readonly tutorialCompleted: boolean;
  readonly hasReachedMega: boolean;
  readonly scoreHistory: readonly ScoreHistoryEntry[];
}

export class StorageService {
  private readonly memoryFallback = new Map<string, string>();
  private readonly localStorageAvailable: boolean;

  constructor() {
    this.localStorageAvailable = this.probeLocalStorage();
  }

  private probeLocalStorage(): boolean {
    try {
      const testKey = '__jd_probe__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  public getRaw(key: string): string | null {
    if (this.localStorageAvailable) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        // fall through to memory
      }
    }
    return this.memoryFallback.get(key) ?? null;
  }

  public setRaw(key: string, value: string): void {
    this.memoryFallback.set(key, value);
    if (this.localStorageAvailable) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // quota exceeded or blocked — safely kept in memoryFallback
      }
    }
  }

  public removeRaw(key: string): void {
    this.memoryFallback.delete(key);
    if (this.localStorageAvailable) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // ignore
      }
    }
  }

  public saveRun(state: SavedRunState): void {
    try {
      this.setRaw(RUN_KEY, JSON.stringify(state));
    } catch {
      // never crash on serialization
    }
  }

  public loadRun(): SavedRunState | null {
    const raw = this.getRaw(RUN_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<SavedRunState>;
      if (parsed.schemaVersion !== SAVE_SCHEMA_VERSION) return null;
      if (!Array.isArray(parsed.fruits) || typeof parsed.score !== 'number') return null;
      return parsed as SavedRunState;
    } catch {
      return null;
    }
  }

  public clearRun(): void {
    this.removeRaw(RUN_KEY);
  }

  public saveMeta(meta: SavedMeta): void {
    try {
      this.setRaw(META_KEY, JSON.stringify(meta));
    } catch {
      // ignore
    }
  }

  public loadMeta(): SavedMeta {
    const fallback: SavedMeta = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      playerName: '',
      bestScore: 0,
      coins: 0,
      discoveredTiers: [],
      tierMergeCounts: {},
      equippedPowerUps: ['shake', 'bomb', 'upgrade', 'freeze', 'wild'],
      runsCompleted: 0,
      highestTierEver: 1,
      tutorialCompleted: false,
      hasReachedMega: false,
      scoreHistory: [],
    };
    const raw = this.getRaw(META_KEY);
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw) as Partial<SavedMeta>;
      if (parsed.schemaVersion !== SAVE_SCHEMA_VERSION) return fallback;
      const history = Array.isArray(parsed.scoreHistory)
        ? parsed.scoreHistory.filter(
            (e): e is ScoreHistoryEntry =>
              typeof e?.score === 'number' &&
              typeof e?.highestTier === 'number' &&
              typeof e?.timestamp === 'number',
          )
        : [];
      const discovered = Array.isArray(parsed.discoveredTiers)
        ? parsed.discoveredTiers.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 11)
        : [];
      const tierMergeCounts: Record<string, number> = {};
      if (parsed.tierMergeCounts && typeof parsed.tierMergeCounts === 'object') {
        for (const [k, v] of Object.entries(parsed.tierMergeCounts)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            tierMergeCounts[k] = Math.floor(v);
          }
        }
      }
      const equippedPowerUps = Array.isArray(parsed.equippedPowerUps)
        ? parsed.equippedPowerUps.filter((x): x is string => typeof x === 'string').slice(0, 5)
        : ['shake', 'bomb', 'upgrade', 'freeze', 'wild'];
      return {
        schemaVersion: SAVE_SCHEMA_VERSION,
        playerName: typeof parsed.playerName === 'string' ? parsed.playerName.trim().slice(0, 16) : '',
        bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
        coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0,
        discoveredTiers: discovered,
        tierMergeCounts,
        equippedPowerUps,
        runsCompleted: typeof parsed.runsCompleted === 'number' && parsed.runsCompleted >= 0 ? Math.floor(parsed.runsCompleted) : 0,
        highestTierEver: typeof parsed.highestTierEver === 'number' ? parsed.highestTierEver : 1,
        tutorialCompleted: Boolean(parsed.tutorialCompleted),
        hasReachedMega: Boolean(parsed.hasReachedMega),
        scoreHistory: history,
      };
    } catch {
      return fallback;
    }
  }
}

