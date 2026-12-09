export type FruitThemeId = 'fruits' | 'cosmic' | 'cats' | 'bakery' | 'gems';
export type JarFrameId = 'wood' | 'crystal' | 'marble' | 'neon';
export type AvatarFrameId = 'none' | 'gold' | 'cyan' | 'crimson' | 'rainbow';

export interface ShopItem<T extends string> {
  readonly id: T;
  readonly name: string;
  readonly icon: string;
  readonly price: number;
}

export const FRUIT_THEMES: readonly ShopItem<FruitThemeId>[] = [
  { id: 'fruits', name: 'Fresh Fruits', icon: '🍉', price: 0 },
  { id: 'cosmic', name: 'Cosmic Planets', icon: '🪐', price: 300 },
  { id: 'cats', name: 'Cute Cats', icon: '🐱', price: 450 },
  { id: 'bakery', name: 'Sweet Bakery', icon: '🧁', price: 600 },
  { id: 'gems', name: 'Crystal Gems', icon: '💎', price: 800 },
];

export const JAR_FRAMES: readonly ShopItem<JarFrameId>[] = [
  { id: 'wood', name: 'Honey Wood Jar', icon: '🍯', price: 0 },
  { id: 'crystal', name: 'Cream Crystal Jar', icon: '🧊', price: 300 },
  { id: 'marble', name: 'Golden Marble', icon: '🏛️', price: 500 },
  { id: 'neon', name: 'Neon Spaceship', icon: '🚀', price: 700 },
];

export const AVATAR_FRAMES: readonly ShopItem<AvatarFrameId>[] = [
  { id: 'none', name: 'Basic Border', icon: '⭕', price: 0 },
  { id: 'gold', name: 'Golden Aura', icon: '🌟', price: 200 },
  { id: 'cyan', name: 'Frost Neon', icon: '💠', price: 350 },
  { id: 'crimson', name: 'Crimson Flame', icon: '🔥', price: 500 },
  { id: 'rainbow', name: 'VIP Rainbow', icon: '🌈', price: 800 },
];

export interface DailyMission {
  readonly id: 'merge15' | 'fever1' | 'score2000';
  readonly title: string;
  readonly target: number;
  progress: number;
  readonly reward: number;
  claimed: boolean;
}

export interface MetaShopState {
  unlockedThemes: FruitThemeId[];
  activeTheme: FruitThemeId;
  unlockedFrames: JarFrameId[];
  activeFrame: JarFrameId;
  unlockedAvatarFrames: AvatarFrameId[];
  activeAvatarFrame: AvatarFrameId;
  lastDate: string;
  streakDays: number;
  streakClaimedToday: boolean;
  missions: DailyMission[];
}

const META_SHOP_KEY = 'juicy_drop_meta_shop_v1';

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createDefaultMissions(): DailyMission[] {
  return [
    { id: 'merge15', title: 'Merge fruits 15 times', target: 15, progress: 0, reward: 25, claimed: false },
    { id: 'fever1', title: 'Trigger Fever 1 time', target: 1, progress: 0, reward: 30, claimed: false },
    { id: 'score2000', title: 'Reach 2,000 points in 1 run', target: 2000, progress: 0, reward: 40, claimed: false },
  ];
}

export class MetaShopManager {
  private state: MetaShopState;

  constructor() {
    this.state = this.load();
    this.rolloverDayIfNeeded();
  }

  public getState(): Readonly<MetaShopState> {
    return {
      ...this.state,
      unlockedThemes: [...this.state.unlockedThemes],
      unlockedFrames: [...this.state.unlockedFrames],
      unlockedAvatarFrames: [...this.state.unlockedAvatarFrames],
      missions: this.state.missions.map((m) => ({ ...m })),
    };
  }

  private rolloverDayIfNeeded(): void {
    const today = todayKey();
    if (this.state.lastDate === today) return;

    const prev = this.state.lastDate;
    let nextStreak = 1;
    if (prev) {
      const prevMs = Date.parse(`${prev}T00:00:00Z`);
      const todayMs = Date.parse(`${today}T00:00:00Z`);
      const diffDays = Math.round((todayMs - prevMs) / 86400000);
      if (diffDays === 1) {
        nextStreak = (this.state.streakDays % 7) + 1;
      }
    }

    this.state.lastDate = today;
    this.state.streakDays = nextStreak;
    this.state.streakClaimedToday = false;
    this.state.missions = createDefaultMissions();
    this.save();
  }

  public claimStreak(): number {
    this.rolloverDayIfNeeded();
    if (this.state.streakClaimedToday) return 0;
    this.state.streakClaimedToday = true;
    const reward = this.state.streakDays >= 7 ? 150 : 30;
    this.save();
    return reward;
  }

  public recordMerge(count = 1): void {
    const m = this.state.missions.find((x) => x.id === 'merge15');
    if (m && !m.claimed) {
      m.progress = Math.min(m.target, m.progress + count);
      this.save();
    }
  }

  public recordFever(): void {
    const m = this.state.missions.find((x) => x.id === 'fever1');
    if (m && !m.claimed) {
      m.progress = Math.min(m.target, m.progress + 1);
      this.save();
    }
  }

  public recordScore(score: number): void {
    const m = this.state.missions.find((x) => x.id === 'score2000');
    if (m && !m.claimed && score > m.progress) {
      m.progress = Math.min(m.target, score);
      this.save();
    }
  }

  public claimMission(id: DailyMission['id']): number {
    const m = this.state.missions.find((x) => x.id === id);
    if (!m || m.claimed || m.progress < m.target) return 0;
    m.claimed = true;
    this.save();
    return m.reward;
  }

  public selectOrBuyTheme(
    id: FruitThemeId,
    spendCoins: (cost: number) => boolean,
  ): { ok: boolean; purchased: boolean } {
    if (this.state.unlockedThemes.includes(id)) {
      this.state.activeTheme = id;
      this.save();
      return { ok: true, purchased: false };
    }
    const item = FRUIT_THEMES.find((t) => t.id === id);
    if (!item || !spendCoins(item.price)) return { ok: false, purchased: false };
    this.state.unlockedThemes.push(id);
    this.state.activeTheme = id;
    this.save();
    return { ok: true, purchased: true };
  }

  public selectOrBuyFrame(
    id: JarFrameId,
    spendCoins: (cost: number) => boolean,
  ): { ok: boolean; purchased: boolean } {
    if (this.state.unlockedFrames.includes(id)) {
      this.state.activeFrame = id;
      this.save();
      return { ok: true, purchased: false };
    }
    const item = JAR_FRAMES.find((f) => f.id === id);
    if (!item || !spendCoins(item.price)) return { ok: false, purchased: false };
    this.state.unlockedFrames.push(id);
    this.state.activeFrame = id;
    this.save();
    return { ok: true, purchased: true };
  }

  public selectOrBuyAvatarFrame(
    id: AvatarFrameId,
    spendCoins: (cost: number) => boolean,
  ): { ok: boolean; purchased: boolean } {
    if (this.state.unlockedAvatarFrames.includes(id)) {
      this.state.activeAvatarFrame = id;
      this.save();
      return { ok: true, purchased: false };
    }
    const item = AVATAR_FRAMES.find((f) => f.id === id);
    if (!item || !spendCoins(item.price)) return { ok: false, purchased: false };
    this.state.unlockedAvatarFrames.push(id);
    this.state.activeAvatarFrame = id;
    this.save();
    return { ok: true, purchased: true };
  }

  public applyCloudPatch(patch: Partial<MetaShopState>): void {
    this.state = {
      ...this.state,
      ...patch,
    };
    this.save();
  }

  private load(): MetaShopState {
    const defaults: MetaShopState = {
      unlockedThemes: ['fruits'],
      activeTheme: 'fruits',
      unlockedFrames: ['wood'],
      activeFrame: 'wood',
      unlockedAvatarFrames: ['none'],
      activeAvatarFrame: 'none',
      lastDate: todayKey(),
      streakDays: 1,
      streakClaimedToday: false,
      missions: createDefaultMissions(),
    };
    try {
      const raw = localStorage.getItem(META_SHOP_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<MetaShopState>;
      return {
        ...defaults,
        ...parsed,
        unlockedThemes: Array.isArray(parsed.unlockedThemes) ? parsed.unlockedThemes : ['fruits'],
        unlockedFrames: Array.isArray(parsed.unlockedFrames) ? parsed.unlockedFrames : ['wood'],
        unlockedAvatarFrames: Array.isArray(parsed.unlockedAvatarFrames) ? parsed.unlockedAvatarFrames : ['none'],
        activeAvatarFrame: parsed.activeAvatarFrame ?? 'none',
        missions: Array.isArray(parsed.missions) && parsed.missions.length === 3 ? parsed.missions : createDefaultMissions(),
      };
    } catch {
      return defaults;
    }
  }

  private save(): void {
    try {
      localStorage.setItem(META_SHOP_KEY, JSON.stringify(this.state));
    } catch {
      // ignore
    }
  }
}
