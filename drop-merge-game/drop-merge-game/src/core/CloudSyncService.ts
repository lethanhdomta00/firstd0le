import { AuthUserProfile } from '../auth/AuthService';
import { FirebaseModules } from '../auth/firebaseSdk';
import { SavedMeta } from './StorageService';
import { AvatarFrameId, FruitThemeId, JarFrameId, MetaShopState } from '../game/MetaShop';

export type CloudSyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export type LeaderboardMode = 'classic' | 'blitz' | string;

export interface GlobalLeaderboardEntry {
  readonly rank: number;
  readonly uid: string;
  readonly displayName: string;
  readonly photoURL: string | null;
  readonly score: number;
  readonly megaMelonCount: number;
  readonly isCurrentUser: boolean;
}

export interface GlobalLeaderboardResult {
  readonly entries: readonly GlobalLeaderboardEntry[];
  readonly playerRank: number | null;
}

export interface CloudUserProgress {
  readonly displayName: string;
  readonly photoURL: string | null;
  readonly provider: string;
  readonly bestScore: number;
  readonly coins: number;
  readonly megaMelonCount: number;
  readonly runsCompleted: number;
  readonly highestTierEver: number;
  readonly hasReachedMega: boolean;
  readonly unlockedTiers: readonly number[];
  readonly unlockedSkins: readonly FruitThemeId[];
  readonly activeSkin: FruitThemeId;
  readonly unlockedFrames: readonly JarFrameId[];
  readonly activeFrame: JarFrameId;
  readonly unlockedAvatarFrames: readonly AvatarFrameId[];
  readonly activeAvatarFrame: AvatarFrameId;
  readonly dailyStreak: number;
  readonly lastDailyDate: string;
  readonly updatedAtMs: number;
}

export interface LocalProgressSnapshot {
  readonly meta: SavedMeta;
  readonly shop: MetaShopState;
  readonly updatedAtMs: number;
}

export interface MergedProgressResult {
  readonly meta: SavedMeta;
  readonly shopPatch: Partial<MetaShopState>;
  readonly cloudPayload: CloudUserProgress;
}

function uniqueSortedNumbers(a: readonly number[], b: readonly number[]): number[] {
  const set = new Set<number>();
  for (const n of a) {
    if (Number.isInteger(n) && n >= 1 && n <= 11) set.add(n);
  }
  for (const n of b) {
    if (Number.isInteger(n) && n >= 1 && n <= 11) set.add(n);
  }
  return Array.from(set).sort((x, y) => x - y);
}

function uniqueStrings<T extends string>(a: readonly T[], b: readonly T[], fallback: T): T[] {
  const set = new Set<T>([fallback]);
  for (const item of a) set.add(item);
  for (const item of b) set.add(item);
  return Array.from(set);
}

/**
 * Pure deterministic conflict-resolution function for Phase 3 Cloud Save:
 * - bestScore / highestTierEver / runsCompleted: max of local & cloud
 * - unlockedTiers & unlockedSkins/Frames: union set
 * - coins: newest by updatedAtMs (or max when merging a Guest session into an existing account)
 */
export function mergeCloudAndLocalProgress(
  local: LocalProgressSnapshot,
  cloud: Partial<CloudUserProgress> | null,
  options: { mergeGuestCoins?: boolean; displayName?: string; photoURL?: string | null; provider?: string } = {},
): MergedProgressResult {
  const cloudUpdatedAt = typeof cloud?.updatedAtMs === 'number' ? cloud.updatedAtMs : 0;
  const preferCloud = cloud !== null && cloudUpdatedAt > local.updatedAtMs;

  const bestScore = Math.max(local.meta.bestScore, typeof cloud?.bestScore === 'number' ? cloud.bestScore : 0);
  const highestTierEver = Math.max(
    local.meta.highestTierEver,
    typeof cloud?.highestTierEver === 'number' ? cloud.highestTierEver : 1,
  );
  const runsCompleted = Math.max(
    local.meta.runsCompleted,
    typeof cloud?.runsCompleted === 'number' ? cloud.runsCompleted : 0,
  );
  const hasReachedMega = local.meta.hasReachedMega || Boolean(cloud?.hasReachedMega) || highestTierEver >= 11;

  const discoveredTiers = uniqueSortedNumbers(
    local.meta.discoveredTiers,
    Array.isArray(cloud?.unlockedTiers) ? cloud.unlockedTiers : [],
  );

  const unlockedThemes = uniqueStrings<FruitThemeId>(
    local.shop.unlockedThemes,
    Array.isArray(cloud?.unlockedSkins) ? cloud.unlockedSkins : [],
    'fruits',
  );
  const unlockedFrames = uniqueStrings<JarFrameId>(
    local.shop.unlockedFrames,
    Array.isArray(cloud?.unlockedFrames) ? cloud.unlockedFrames : [],
    'wood',
  );
  const unlockedAvatarFrames = uniqueStrings<AvatarFrameId>(
    local.shop.unlockedAvatarFrames,
    Array.isArray(cloud?.unlockedAvatarFrames) ? cloud.unlockedAvatarFrames : [],
    'none',
  );

  const cloudCoins = typeof cloud?.coins === 'number' && cloud.coins >= 0 ? Math.floor(cloud.coins) : 0;
  let coins: number;
  if (options.mergeGuestCoins && cloud !== null) {
    coins = Math.max(local.meta.coins, cloudCoins);
  } else if (preferCloud) {
    coins = cloudCoins;
  } else {
    coins = local.meta.coins;
  }

  const candidateTheme = preferCloud && cloud?.activeSkin ? cloud.activeSkin : local.shop.activeTheme;
  const activeTheme = unlockedThemes.includes(candidateTheme) ? candidateTheme : 'fruits';

  const candidateFrame = preferCloud && cloud?.activeFrame ? cloud.activeFrame : local.shop.activeFrame;
  const activeFrame = unlockedFrames.includes(candidateFrame) ? candidateFrame : 'wood';

  const candidateAvatarFrame =
    preferCloud && cloud?.activeAvatarFrame ? cloud.activeAvatarFrame : local.shop.activeAvatarFrame;
  const activeAvatarFrame = unlockedAvatarFrames.includes(candidateAvatarFrame) ? candidateAvatarFrame : 'none';

  const cloudDate = typeof cloud?.lastDailyDate === 'string' ? cloud.lastDailyDate : '';
  const useCloudDaily = cloudDate > local.shop.lastDate;
  const dailyStreak = useCloudDaily && typeof cloud?.dailyStreak === 'number'
    ? cloud.dailyStreak
    : Math.max(local.shop.streakDays, typeof cloud?.dailyStreak === 'number' && cloudDate === local.shop.lastDate ? cloud.dailyStreak : 0);
  const lastDailyDate = useCloudDaily ? cloudDate : local.shop.lastDate;

  const resolvedName =
    options.displayName?.trim() ||
    local.meta.playerName ||
    cloud?.displayName?.trim() ||
    '';

  const mergedMeta: SavedMeta = {
    ...local.meta,
    playerName: resolvedName.slice(0, 16),
    bestScore,
    coins,
    discoveredTiers,
    runsCompleted,
    highestTierEver,
    hasReachedMega,
  };

  const shopPatch: Partial<MetaShopState> = {
    unlockedThemes,
    activeTheme,
    unlockedFrames,
    activeFrame,
    unlockedAvatarFrames,
    activeAvatarFrame,
    streakDays: dailyStreak,
    lastDate: lastDailyDate,
  };

  const megaMelonCount = Math.max(
    hasReachedMega ? 1 : 0,
    typeof cloud?.megaMelonCount === 'number' ? cloud.megaMelonCount : 0,
  );

  const cloudPayload: CloudUserProgress = {
    displayName: resolvedName || 'Player',
    photoURL: options.photoURL ?? cloud?.photoURL ?? null,
    provider: options.provider ?? cloud?.provider ?? 'anonymous',
    bestScore,
    coins,
    megaMelonCount,
    runsCompleted,
    highestTierEver,
    hasReachedMega,
    unlockedTiers: discoveredTiers,
    unlockedSkins: unlockedThemes,
    activeSkin: activeTheme,
    unlockedFrames,
    activeFrame,
    unlockedAvatarFrames,
    activeAvatarFrame,
    dailyStreak,
    lastDailyDate,
    updatedAtMs: Math.max(local.updatedAtMs, cloudUpdatedAt, Date.now()),
  };

  return { meta: mergedMeta, shopPatch, cloudPayload };
}

function toMs(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (raw && typeof (raw as { toMillis?: () => number }).toMillis === 'function') {
    return (raw as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export class CloudSyncService {
  private state: CloudSyncState = 'idle';
  private lastSyncedAt: number | null = null;
  private listeners: Array<(state: CloudSyncState, lastSyncedAt: number | null) => void> = [];

  public getState(): CloudSyncState {
    return this.state;
  }

  public getLastSyncedAt(): number | null {
    return this.lastSyncedAt;
  }

  public onStateChange(cb: (state: CloudSyncState, lastSyncedAt: number | null) => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((fn) => fn !== cb);
    };
  }

  private setState(next: CloudSyncState): void {
    this.state = next;
    if (next === 'synced') {
      this.lastSyncedAt = Date.now();
    }
    for (const cb of this.listeners) {
      cb(this.state, this.lastSyncedAt);
    }
  }

  public async syncOnSignIn(
    modules: FirebaseModules | null,
    user: AuthUserProfile,
    local: LocalProgressSnapshot,
    options: { mergeGuestCoins?: boolean } = {},
  ): Promise<MergedProgressResult | null> {
    if (!modules) return null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setState('offline');
      return null;
    }

    this.setState('syncing');
    try {
      const { doc, getDoc, setDoc, serverTimestamp } = modules.firestoreApi;
      const userRef = doc(modules.db, 'users', user.uid);
      const snap = await getDoc(userRef);
      const raw = snap.exists() ? snap.data() : null;

      const cloudProgress: Partial<CloudUserProgress> | null = raw
        ? {
            ...(raw as Partial<CloudUserProgress>),
            updatedAtMs: toMs(raw.updatedAt) || (typeof raw.updatedAtMs === 'number' ? raw.updatedAtMs : 0),
          }
        : null;

      const merged = mergeCloudAndLocalProgress(local, cloudProgress, {
        mergeGuestCoins: options.mergeGuestCoins,
        displayName: user.displayName,
        photoURL: user.photoURL,
        provider: user.providerId,
      });

      await setDoc(
        userRef,
        {
          ...merged.cloudPayload,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      this.setState('synced');
      return merged;
    } catch (err) {
      console.warn('[CloudSync] syncOnSignIn failed:', err);
      this.setState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
      return null;
    }
  }

  public async pushProgress(
    modules: FirebaseModules | null,
    user: AuthUserProfile | null,
    local: LocalProgressSnapshot,
  ): Promise<void> {
    if (!modules || !user) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setState('offline');
      return;
    }

    this.setState('syncing');
    try {
      const { doc, setDoc, serverTimestamp } = modules.firestoreApi;
      const userRef = doc(modules.db, 'users', user.uid);
      const merged = mergeCloudAndLocalProgress(local, null, {
        displayName: user.displayName,
        photoURL: user.photoURL,
        provider: user.providerId,
      });

      await setDoc(
        userRef,
        {
          ...merged.cloudPayload,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      this.setState('synced');
    } catch (err) {
      console.warn('[CloudSync] pushProgress failed:', err);
      this.setState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
    }
  }

  public async submitLeaderboardScore(
    modules: FirebaseModules | null,
    user: AuthUserProfile | null,
    mode: LeaderboardMode,
    score: number,
    megaMelonCount: number,
  ): Promise<void> {
    if (!modules || !user || score <= 0) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const clampedScore = Math.min(500_000, Math.max(0, Math.floor(score)));
    try {
      const { doc, getDoc, setDoc, serverTimestamp } = modules.firestoreApi;
      const entryRef = doc(modules.db, 'leaderboards', mode, 'entries', user.uid);
      const existing = await getDoc(entryRef);
      const prevScore = existing.exists() && typeof existing.data()?.score === 'number'
        ? (existing.data()!.score as number)
        : 0;
      if (clampedScore < prevScore) return;

      await setDoc(
        entryRef,
        {
          uid: user.uid,
          displayName: user.displayName || 'Player',
          photoURL: user.photoURL ?? null,
          score: clampedScore,
          megaMelonCount: Math.max(0, Math.floor(megaMelonCount)),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      console.warn('[CloudSync] submitLeaderboardScore failed:', err);
    }
  }

  public async fetchGlobalLeaderboard(
    modules: FirebaseModules | null,
    mode: LeaderboardMode,
    currentUid?: string | null,
    topLimit = 50,
  ): Promise<GlobalLeaderboardResult> {
    if (!modules) return { entries: [], playerRank: null };
    try {
      const { collection, query, orderBy, limit, getDocs } = modules.firestoreApi;
      const colRef = collection(modules.db, 'leaderboards', mode, 'entries');
      const q = query(colRef, orderBy('score', 'desc'), limit(topLimit));
      const snap = await getDocs(q);

      const entries: GlobalLeaderboardEntry[] = snap.docs.map((d, idx) => {
        const data = d.data();
        const uid = typeof data.uid === 'string' ? data.uid : d.id;
        return {
          rank: idx + 1,
          uid,
          displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
          score: typeof data.score === 'number' ? data.score : 0,
          megaMelonCount: typeof data.megaMelonCount === 'number' ? data.megaMelonCount : 0,
          isCurrentUser: Boolean(currentUid && uid === currentUid),
        };
      });

      const found = entries.find((e) => e.isCurrentUser);
      return { entries, playerRank: found ? found.rank : null };
    } catch (err) {
      console.warn('[CloudSync] fetchGlobalLeaderboard failed:', err);
      return { entries: [], playerRank: null };
    }
  }
}
