import { OAuthProviderType } from '../auth/AuthService';
import {
  getFruitName,
  getStrings,
  LanguageCode,
  SUPPORTED_LANGUAGES,
} from '../config/i18n';
import { getTierConfig, TIERS } from '../config/tiers';
import { CloudSyncState, GlobalLeaderboardResult } from '../core/CloudSyncService';
import { QualityLevel } from '../core/QualityManager';
import { UserSettings } from '../core/SettingsManager';
import { ScoreHistoryEntry } from '../core/StorageService';
import { GameMode, ChallengeConfig, HudSnapshot } from '../game/GameEngine';
import {
  ALL_POWERUP_IDS,
  DEFAULT_LOADOUT,
  MAX_LOADOUT_SIZE,
  PowerUpId,
  PowerUpState,
  sanitizeLoadout,
} from '../game/PowerUpManager';
import { clearAllLocalData, getAgeConsent, setAgeConsent } from '../core/Telemetry';
import { AVATAR_FRAMES, AvatarFrameId, DailyMission, FRUIT_THEMES, FruitThemeId, JAR_FRAMES, JarFrameId } from '../game/MetaShop';
import { generateRandomPlayerName, MatchComparisonResult } from '../game/LeaderboardSimulator';

const OAUTH_ICONS = {
  google: `<span class="oauth-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/><path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.21 7.24 24 12 24Z"/><path fill="#FBBC05" d="M5.02 14.03c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.17H1.01A11.98 11.98 0 0 0 0 11.67c0 1.93.46 3.76 1.01 5.5l4.01-3.14Z"/><path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.79 1.01 6.83l4.01 3.14C6 7.01 8.75 4.75 12 4.75Z"/></svg></span>`,
  facebook: `<span class="oauth-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path fill="#FFFFFF" d="M16.671 15.469l.532-3.469h-3.328V9.749c0-.949.465-1.874 1.956-1.874h1.513V4.922s-1.373-.234-2.686-.234c-2.741 0-4.533 1.661-4.533 4.669v2.643H7.08v3.469h3.045V23.85a12.1 12.1 0 0 0 3.75 0v-8.381h2.796Z"/></svg></span>`,
  twitter: `<span class="oauth-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></span>`,
  apple: `<span class="oauth-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/></svg></span>`,
  guest: `<span class="oauth-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17"><path fill="currentColor" d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12Zm0 2.25c-4.14 0-7.5 2.02-7.5 4.5V20.5a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-1.75c0-2.48-3.36-4.5-7.5-4.5Z"/></svg></span>`,
} as const;

const AVATARS = [
  { id: 'fox', icon: '🦊', bg: 'linear-gradient(135deg, #f97316, #ef4444)', ring: '#fb923c' },
  { id: 'dragon', icon: '🐉', bg: 'linear-gradient(135deg, #10b981, #059669)', ring: '#34d399' },
  { id: 'wolf', icon: '🐺', bg: 'linear-gradient(135deg, #6366f1, #312e81)', ring: '#818cf8' },
  { id: 'lion', icon: '🦁', bg: 'linear-gradient(135deg, #f59e0b, #b45309)', ring: '#fbbf24' },
  { id: 'ninja', icon: '🥷', bg: 'linear-gradient(135deg, #334155, #0f172a)', ring: '#94a3b8' },
  { id: 'robot', icon: '🤖', bg: 'linear-gradient(135deg, #06b6d4, #2563eb)', ring: '#22d3ee' },
  { id: 'tiger', icon: '🐯', bg: 'linear-gradient(135deg, #ea580c, #eab308)', ring: '#facc15' },
  { id: 'alien', icon: '👾', bg: 'linear-gradient(135deg, #a855f7, #ec4899)', ring: '#e879f9' },
  { id: 'eagle', icon: '🦅', bg: 'linear-gradient(135deg, #0284c7, #1e3a8a)', ring: '#38bdf8' },
  { id: 'mage', icon: '🧙', bg: 'linear-gradient(135deg, #7c3aed, #4c1d95)', ring: '#c084fc' },
  { id: 'unicorn', icon: '🦄', bg: 'linear-gradient(135deg, #f472b6, #a855f7)', ring: '#f9a8d4' },
  { id: 'panda', icon: '🐼', bg: 'linear-gradient(135deg, #475569, #1e293b)', ring: '#cbd5e1' },
  { id: 'phoenix', icon: '🐦‍🔥', bg: 'linear-gradient(135deg, #dc2626, #f59e0b)', ring: '#fbbf24' },
  { id: 'shark', icon: '🦈', bg: 'linear-gradient(135deg, #0ea5e9, #0369a1)', ring: '#7dd3fc' },
  { id: 'trex', icon: '🦖', bg: 'linear-gradient(135deg, #16a34a, #15803d)', ring: '#4ade80' },
  { id: 'cat', icon: '🐱', bg: 'linear-gradient(135deg, #fb923c, #f43f5e)', ring: '#fda4af' },
  { id: 'owl', icon: '🦉', bg: 'linear-gradient(135deg, #78350f, #b45309)', ring: '#fcd34d' },
  { id: 'octopus', icon: '🐙', bg: 'linear-gradient(135deg, #ec4899, #9333ea)', ring: '#f472b6' },
  { id: 'bee', icon: '🐝', bg: 'linear-gradient(135deg, #eab308, #713f12)', ring: '#fde047' },
  { id: 'butterfly', icon: '🦋', bg: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', ring: '#93c5fd' },
  { id: 'crown', icon: '👑', bg: 'linear-gradient(135deg, #fbbf24, #d97706)', ring: '#fef08a' },
  { id: 'lightning', icon: '⚡', bg: 'linear-gradient(135deg, #facc15, #2563eb)', ring: '#fde047' },
  { id: 'flame', icon: '🔥', bg: 'linear-gradient(135deg, #ef4444, #f97316)', ring: '#fca5a5' },
  { id: 'crystal', icon: '💎', bg: 'linear-gradient(135deg, #22d3ee, #6366f1)', ring: '#67e8f9' },
  { id: 'astro', icon: '🧑‍🚀', bg: 'linear-gradient(135deg, #1e1b4b, #4338ca)', ring: '#a5b4fc' },
  { id: 'vampire', icon: '🧛', bg: 'linear-gradient(135deg, #881337, #4c0519)', ring: '#fb7185' },
  { id: 'pirate', icon: '🏴‍☠️', bg: 'linear-gradient(135deg, #27272a, #09090b)', ring: '#a1a1aa' },
  { id: 'samurai', icon: '👹', bg: 'linear-gradient(135deg, #b91c1c, #450a0a)', ring: '#f87171' },
  { id: 'raccoon', icon: '🦝', bg: 'linear-gradient(135deg, #64748b, #334155)', ring: '#cbd5e1' },
  { id: 'frog', icon: '🐸', bg: 'linear-gradient(135deg, #22c55e, #15803d)', ring: '#86efac' },
] as const;

const AVATAR_KEY = 'juicy_drop_avatar_v1';

const COIN_SVG = `<svg class="coin-svg" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#fbbf24" stroke="#b45309" stroke-width="1.6"/><circle cx="10" cy="10" r="5.6" fill="none" stroke="#fef08a" stroke-width="1.2"/><text x="10" y="13.5" text-anchor="middle" font-size="9" font-weight="900" fill="#78350f">$</text></svg>`;

interface PowerUpUiMeta {
  readonly emoji: string;
  readonly svg: string;
  readonly name: string;
  readonly title: string;
  readonly desc: string;
  readonly price: number;
}

function getPowerUpUiMeta(
  id: PowerUpId,
  str: ReturnType<typeof getStrings>,
  p?: PowerUpState,
): PowerUpUiMeta {
  switch (id) {
    case 'shake':
      return {
        emoji: '⚡',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="#fef3c7"/></svg>`,
        name: str.shake,
        title: str.shake,
        desc: str.powerShakeDesc,
        price: p?.shakePrice ?? 60,
      };
    case 'bomb':
      return {
        emoji: '💣',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#92400e" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="14" r="7" fill="#fef3c7"/><path d="M15.5 9.5L18 7"/><path d="M19 4l1 1m-2-2v2m3 0h-2" stroke="#ea580c"/></svg>`,
        name: str.powerBomb,
        title: str.powerBombTitle,
        desc: str.powerBombDesc,
        price: p?.bombPrice ?? 100,
      };
    case 'upgrade':
      return {
        emoji: '⬆️',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#15803d" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="#dcfce7" stroke="#16a34a" stroke-width="1.6"/><path d="M12 16V8m-3.5 3.5L12 8l3.5 3.5"/></svg>`,
        name: str.powerUpgrade,
        title: str.powerUpgradeTitle,
        desc: str.powerUpgradeDesc,
        price: p?.upgradePrice ?? 80,
      };
    case 'freeze':
      return {
        emoji: '❄️',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#0284c7" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.5"/><path d="M12 6v12M6.8 9l10.4 6M17.2 9L6.8 15"/></svg>`,
        name: str.powerFreeze,
        title: str.powerFreezeTitle,
        desc: str.powerFreezeDesc,
        price: p?.freezePrice ?? 70,
      };
    case 'wild':
      return {
        emoji: '🌈',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke-width="2.1" stroke-linecap="round"><path d="M4 16a8 8 0 0 1 16 0" stroke="#ef4444"/><path d="M7 16a5 5 0 0 1 10 0" stroke="#f59e0b"/><path d="M10 16a2 2 0 0 1 4 0" stroke="#3b82f6"/></svg>`,
        name: str.powerWild,
        title: str.powerWildTitle,
        desc: str.powerWildDesc,
        price: p?.wildPrice ?? 120,
      };
    case 'swap':
      return {
        emoji: '🔄',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#7c3aed" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="#ede9fe" stroke="#8b5cf6" stroke-width="1.5"/><path d="M8 10h8l-2.5-2.5M16 14H8l2.5 2.5"/></svg>`,
        name: str.powerSwap,
        title: str.powerSwapTitle,
        desc: str.powerSwapDesc,
        price: p?.swapPrice ?? 40,
      };
    case 'magnet':
      return {
        emoji: '🧲',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7v5a6 6 0 0 0 12 0V7" fill="#fee2e2"/><path d="M6 7h3v5a3 3 0 0 0 6 0V7h3" stroke="#b91c1c"/><path d="M6 7h3M15 7h3" stroke="#64748b" stroke-width="2.6"/></svg>`,
        name: str.powerMagnet,
        title: str.powerMagnetTitle,
        desc: str.powerMagnetDesc,
        price: p?.magnetPrice ?? 90,
      };
    case 'snipe':
      return {
        emoji: '🎯',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#e11d48" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5" fill="#ffe4e6" stroke="#fb7185" stroke-width="1.5"/><circle cx="12" cy="12" r="4.2" stroke="#e11d48"/><circle cx="12" cy="12" r="1.4" fill="#e11d48" stroke="none"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg>`,
        name: str.powerSnipe,
        title: str.powerSnipeTitle,
        desc: str.powerSnipeDesc,
        price: p?.snipePrice ?? 65,
      };
    case 'vortex':
      return {
        emoji: '🌀',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#0d9488" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9" fill="#ccfbf1" stroke="#5eead4" stroke-width="1.4"/><path d="M12 12c1.5 0 2.5-1.2 2.5-2.5 0-2-2-3.2-4-3.2-3 0-4.8 2.4-4.8 5.2 0 3.6 3 6 6.5 6 3 0 5.3-1.8 6-4.5"/></svg>`,
        name: str.powerVortex,
        title: str.powerVortexTitle,
        desc: str.powerVortexDesc,
        price: p?.vortexPrice ?? 75,
      };
    case 'clone':
      return {
        emoji: '🪞',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="10" height="12" rx="3" fill="#dbeafe" stroke="#60a5fa"/><rect x="10" y="4" width="10" height="12" rx="3" fill="#eff6ff" stroke="#2563eb"/><path d="M13 10h4M15 8v4"/></svg>`,
        name: str.powerClone,
        title: str.powerCloneTitle,
        desc: str.powerCloneDesc,
        price: p?.clonePrice ?? 95,
      };
    case 'fever':
      return {
        emoji: '🔥',
        svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 3c.5 3.2-2 4.8-2 7.5 0 1.4 1 2.5 2.4 2.5 1.8 0 2.8-1.7 2.4-3.7 2.2 1.7 3.2 4.1 2.5 6.8-.8 3-3.4 4.9-6.3 4.9-3.6 0-6.2-2.7-6.2-6.4 0-3.4 2.4-6.3 4.8-8.7.9-.9 1.8-1.9 2.4-2.9z" fill="#ffedd5"/></svg>`,
        name: str.powerFever,
        title: str.powerFeverTitle,
        desc: str.powerFeverDesc,
        price: p?.feverPrice ?? 110,
      };
      case 'purge':
        return {
          emoji: '✨',
          svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#9333ea" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 6.2L20.5 11l-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-1.8L12 3z" fill="#f3e8ff"/><circle cx="18.5" cy="5.5" r="1.2" fill="#c084fc" stroke="none"/><circle cx="5.5" cy="18.5" r="1" fill="#c084fc" stroke="none"/></svg>`,
          name: str.powerPurge,
          title: str.powerPurgeTitle,
          desc: str.powerPurgeDesc,
          price: p?.purgePrice ?? 130,
        };
      case 'gravity':
        return {
          emoji: '⬇️',
          svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#0284c7" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4" fill="#e0f2fe" stroke="#7dd3fc"/><path d="M12 7v8m0 0l-3.5-3.5M12 15l3.5-3.5M7 18h10"/></svg>`,
          name: str.powerGravity,
          title: str.powerGravityTitle,
          desc: str.powerGravityDesc,
          price: p?.gravityPrice ?? 80,
        };
      case 'crown':
        return {
          emoji: '👑',
          svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#d97706" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l-1-9 5.5 4L12 6l3.5 6L21 8l-1 9H4z" fill="#fef3c7"/><path d="M5 19.5h14"/></svg>`,
          name: str.powerCrown,
          title: str.powerCrownTitle,
          desc: str.powerCrownDesc,
          price: p?.crownPrice ?? 140,
        };
      case 'prism':
        return {
          emoji: '🔮',
          svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#7c3aed" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L4 17h16L12 3z" fill="#ede9fe"/><path d="M12 3v14M8.5 11.5L16 17" stroke="#a78bfa"/></svg>`,
          name: str.powerPrism,
          title: str.powerPrismTitle,
          desc: str.powerPrismDesc,
          price: p?.prismPrice ?? 110,
        };
      case 'echo':
        return {
          emoji: '🔊',
          svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#db2777" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5" fill="#fce7f3" stroke="#f472b6"/><path d="M8.5 10l3 4m0-4l-3 4M13.5 10.2c.4-.7 1.1-1.2 2-1.2 1.1 0 1.8.8 1.8 1.8 0 1.3-1.4 2-3.3 3.4h3.5"/></svg>`,
          name: str.powerEcho,
          title: str.powerEchoTitle,
          desc: str.powerEchoDesc,
          price: p?.echoPrice ?? 95,
        };
      case 'shield':
        return {
          emoji: '🛡️',
          svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#059669" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" fill="#d1fae5"/><path d="M9.5 12l2 2 3.5-4"/></svg>`,
          name: str.powerShield,
          title: str.powerShieldTitle,
          desc: str.powerShieldDesc,
          price: p?.shieldPrice ?? 100,
        };
    }
  }

export interface HudCallbacks {
  onRestart: () => void;
  onPlayAgainAfterGameOver: () => void;
  onUseShake: () => void;
  onUseBomb: () => void;
  onUseUpgrade: () => void;
  onUseWild: () => void;
  onUseFreeze: () => void;
  onUseSwap: () => void;
  onUseMagnet: () => void;
  onUsePowerUp: (id: PowerUpId) => void;
  onSetLoadout: (ids: readonly PowerUpId[]) => void;
  onClaimFloatingGift: () => void;
  onOpenChestAd: () => void;
  onSelectGameMode: (mode: GameMode, challengeCfg?: ChallengeConfig) => void;
  onClaimStreak: () => void;
  onClaimMission: (id: DailyMission['id']) => void;
  onSelectTheme: (id: FruitThemeId) => void;
  onSelectFrame: (id: JarFrameId) => void;
  onSelectAvatarFrame: (id: AvatarFrameId) => void;
  onUseRevive: () => void;
  onUseDoubleCoins: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onUpdateSettings: (patch: Partial<Omit<UserSettings, 'schemaVersion'>>) => void;
  onSetPlayerName: (name: string) => void;
  onSignInProvider: (provider: OAuthProviderType) => void;
  onSignInGuest: () => void;
  onSignOut: () => void;
  onFetchGlobalLeaderboard: (mode?: GameMode) => Promise<GlobalLeaderboardResult>;
  onUiClick: () => void;
}

function atlasIconStyle(tier: number): string {
  const cfg = getTierConfig(tier);
  const posX = (cfg.atlasCol / 3) * 100;
  const posY = (cfg.atlasRow / 2) * 100;
  return `background-image:url('./assets/sprites/fruits-atlas-sm.webp');background-size:400% 300%;background-position:${posX}% ${posY}%`;
}

export class HudOverlay {
  public readonly gameCanvas: HTMLCanvasElement;
  public readonly bgCanvas: HTMLCanvasElement;

  private readonly elShell: HTMLElement;
  private readonly elToast: HTMLElement;
  private readonly elScore: HTMLElement;
  private readonly elBest: HTMLElement;
  private readonly elCoins: HTMLElement;
  private readonly elComboBadge: HTMLElement;
  private readonly elNext1: HTMLElement;
  private readonly elNext1Name: HTMLElement;
  private readonly elNext2: HTMLElement;
  private readonly elFeverFill: HTMLElement;
  private readonly elFeverLabel: HTMLElement;
  private readonly elFeverCard: HTMLElement;
  private readonly elItemsBar: HTMLElement;
  private readonly itemButtons = new Map<PowerUpId, { btn: HTMLButtonElement; cost: HTMLElement }>();
  private lastLoadoutKey = '';
  private draftLoadout: PowerUpId[] = [...DEFAULT_LOADOUT];
  private latestPowerUpsState: PowerUpState | null = null;
  private readonly elLoadoutModal: HTMLElement;
  private readonly elLoadoutGrid: HTMLElement;
  private readonly elLoadoutCount: HTMLElement;
  private readonly elLoadoutHint: HTMLElement;
  private readonly elFloatingGift: HTMLButtonElement;
  private readonly elModeHudPill: HTMLElement;
  private selectedGameMode: GameMode = 'classic';
  private selectedChallengeCfg: ChallengeConfig = { kind: 'time', value: 60, betCoins: 0 };
  private exitedToMenu = false;
  private readonly elEvoItems: HTMLElement[];

  // Modals
  private readonly elWelcomeModal: HTMLElement;
  private readonly inWelcomeName: HTMLInputElement;
  private readonly elWelcomeAvatar: HTMLElement;
  private readonly elSettingsAvatar: HTMLElement;
  private readonly elHudAvatar: HTMLElement;
  private readonly elAvatarModal: HTMLElement;
  private readonly elAvatarGrid: HTMLElement;
  private readonly elPlayerBadge: HTMLElement;
  private avatarId: string;
  private readonly elSettingsModal: HTMLElement;
  private readonly inSettingsName: HTMLInputElement;
  private readonly elHistoryModal: HTMLElement;
  private readonly elHistoryList: HTMLElement;
  private readonly elHistoryTabs: HTMLElement;
  private activeHistoryTab: 'local' | 'global' = 'local';
  private globalLeaderboardCache: GlobalLeaderboardResult | null = null;
  private readonly elBtnAccount: HTMLButtonElement;
  private readonly elWelcomeAuthBox: HTMLElement | null;
  private readonly elWelcomeAuthGuest: HTMLElement | null;
  private readonly elBtnWelcomeAccount: HTMLButtonElement | null;
  private readonly elAccountModal: HTMLElement;
  private readonly elAccountBody: HTMLElement;
  private readonly elMetaModal: HTMLElement;
  private readonly elMetaBody: HTMLElement;
  private activeMetaTab: 'shop' | 'missions' | 'book' | 'guide' = 'shop';
  private latestSnap: HudSnapshot | null = null;
  private readonly metaCallbacks: HudCallbacks;
  private readonly elGameOverModal: HTMLElement;
  private readonly elGoScore: HTMLElement;
  private readonly elGoBest: HTMLElement;
  private readonly elGoCoins: HTMLElement;
  private readonly elGoFruitIcon: HTMLElement;
  private readonly elGoFruitName: HTMLElement;
  private readonly elGoTopBadge: HTMLElement;
  private readonly elGoRivalHint: HTMLElement;
  private readonly elGoCompareList: HTMLElement;
  private readonly elBtnRevive: HTMLButtonElement;
  private readonly elBtnDoubleCoins: HTMLButtonElement;

  // Settings inputs
  private readonly inSfxToggle: HTMLInputElement;
  private readonly inBgmToggle: HTMLInputElement;
  private readonly inSfxVol: HTMLInputElement;
  private readonly inBgmVol: HTMLInputElement;
  private readonly inNumbers: HTMLInputElement;
  private readonly inAimGuide: HTMLInputElement;
  private readonly inReduceShake: HTMLInputElement;
  private readonly inLeftHanded: HTMLInputElement;
  private readonly inMagnet: HTMLInputElement;
  private readonly inAmbientEffects: HTMLInputElement;
  private readonly qualityButtons: HTMLButtonElement[];
  private readonly langButtons: HTMLButtonElement[];

  // Localized text targets
  private readonly root: HTMLElement;

  // Cached values
  private lastScore = -1;
  private lastBest = -1;
  private lastCoins = -1;
  private lastCombo = -1;
  private lastNextTier = -1;
  private lastAfterNextTier = -1;
  private lastHighestTier = -1;
  private lastGameOver = false;
  private lastLeftHanded = false;
  private lastPlayerName = '';
  private lastLang: LanguageCode | null = null;
  private lastToast: string | null = null;
  private lastFeverKey = '';
  private lastShakeKey = '';
  private lastItemsStateKey = '';
  private latestHistory: readonly ScoreHistoryEntry[] = [];
  private latestLang: LanguageCode = 'en';

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    const evoHtml = TIERS.map(
      (t) =>
        `<div class="evo-item" data-tier="${t.tier}">
          <span class="evo-sprite" style="${atlasIconStyle(t.tier)}"></span>
        </div>`,
    ).join('');

    const langBtnsHtml = SUPPORTED_LANGUAGES.map(
      (l) => `<button class="wood-btn lang-btn" data-lang="${l.code}" type="button">${l.label}</button>`,
    ).join('');

    root.innerHTML = `
      <canvas id="bg-canvas"></canvas>
      <div id="toast-banner" class="toast-banner" style="display:none"></div>

      <div id="game-shell" class="game-shell">
        <!-- Left column on PC / Top bar on Mobile -->
        <aside class="hud-left">
          <div class="brand-block">
            <div class="game-logo">Juicy Drop</div>
            <div class="badge-row">
              <span class="badge badge--amber">FEVER MERGE</span>
              <span id="player-name-badge" class="badge badge--green">Player</span>
            </div>
          </div>

          <div id="btn-score-card" class="wood-card score-card score-card--clickable">
            <div class="wood-card__inner">
              <div class="score-head">
                <div class="score-title-wrap">
                  <button id="hud-avatar-btn" class="cool-avatar cool-avatar--xs" type="button" title="Change Avatar">🦊</button>
                  <span class="card-kicker" data-i18n="score">SCORE</span>
                </div>
                <span class="coin-pill">${COIN_SVG} <strong id="val-coins">0</strong></span>
              </div>
              <div class="score-line">
                <span id="val-score" class="score-num">0</span>
                <span id="combo-badge" class="badge badge--amber" style="display:none">x2</span>
              </div>
              <div class="best-line"><span data-i18n="best">Best</span>: <strong id="val-best">0</strong></div>
            </div>
          </div>

          <div id="fever-card" class="wood-card fever-card">
            <div class="wood-card__inner fever-inner">
              <div class="fever-top">
                <span class="card-kicker" data-i18n="fever">FEVER</span>
                <span id="fever-label" class="badge badge--amber">0%</span>
              </div>
              <div class="fever-track">
                <div id="fever-fill" class="fever-fill"></div>
              </div>
              <div id="mode-hud-pill" class="mode-hud-pill" style="display:none"></div>
            </div>
          </div>

          <div class="wood-card next-card">
            <div class="wood-card__inner next-inner">
              <div class="card-kicker" data-i18n="next">NEXT</div>
              <div class="next-queue">
                <div class="next-slot">
                  <div id="next-preview-1" class="next-orb next-orb--lg"></div>
                  <span id="next-name-1" class="next-name">Blueberry</span>
                </div>
                <span class="next-arrow">→</span>
                <div class="next-slot">
                  <div id="next-preview-2" class="next-orb next-orb--sm"></div>
                  <span class="next-sub" data-i18n="then">Then</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <!-- Center Stage: Honey Wood Jar -->
        <main class="jar-stage">
          <button id="btn-floating-gift" class="floating-gift-btn" type="button" style="display:none" data-i18n="floatingGiftBadge">
            🎁 +20 Coins
          </button>
          <div class="jar-wrapper">
            <canvas id="game-canvas"></canvas>
          </div>
        </main>

        <!-- Support Items (Left bottom on PC / Right middle column on Mobile, up to 5 equipped) -->
        <div id="items-bar" class="action-bar action-bar--items"></div>

        <!-- Right column on PC / Bottom bar on Mobile -->
        <aside class="hud-right">
          <div class="wood-card evo-card">
            <div class="wood-card__inner evo-inner">
              <div class="card-kicker" data-i18n="evolution">EVOLUTION</div>
              <div class="evo-ring">${evoHtml}</div>
            </div>
          </div>

          <div class="action-bar action-bar--utils">
            <button id="btn-account" class="wood-btn" type="button" style="display:none" title="Account">👤</button>
            <button id="btn-loadout" class="wood-btn" type="button" title="Item Loadout">🎒</button>
            <button id="btn-meta" class="wood-btn" type="button" title="Shop, Missions, Book &amp; Guide">🛍️</button>
            <button id="btn-history" class="wood-btn" type="button">🏆<span class="btn-label-sm" data-i18n="topHistory">Top</span></button>
            <button id="btn-settings" class="wood-btn" type="button">⚙️</button>
            <button id="btn-restart" class="wood-btn wood-btn--soft" type="button">↻</button>
          </div>
        </aside>
      </div>

      <!-- Settings Modal -->
      <div id="settings-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner">
            <div class="modal-head">
              <h2 class="modal-title">⚙️ <span data-i18n="settings">Settings</span></h2>
              <button id="btn-close-settings" class="wood-btn wood-btn--icon" type="button">✕</button>
            </div>

            <div class="modal-scroll-body">

            <div class="setting-row">
              <span class="setting-label">👤 <span data-i18n="playerName">Player Name</span></span>
              <div class="settings-identity">
                <button id="settings-avatar-badge" class="cool-avatar cool-avatar--sm" type="button" title="Click to randomize Avatar">🦊</button>
                <input id="in-settings-name" type="text" maxlength="16" class="name-input name-input--sm" />
              </div>
            </div>

            <div class="setting-block">
              <div class="card-kicker" data-i18n="language">Language</div>
              <div class="lang-row">${langBtnsHtml}</div>
            </div>

            <div class="setting-row">
              <label class="setting-label">
                <input id="in-sfx" type="checkbox" />
                <span data-i18n="sfx">Sound (SFX)</span>
              </label>
              <input id="in-sfx-vol" type="range" min="0" max="1" step="0.05" class="slider" />
            </div>

            <div class="setting-row">
              <label class="setting-label">
                <input id="in-bgm" type="checkbox" />
                <span data-i18n="bgm">Music (BGM)</span>
              </label>
              <input id="in-bgm-vol" type="range" min="0" max="1" step="0.05" class="slider" />
            </div>

            <div class="setting-block">
              <div class="card-kicker" data-i18n="quality">Graphics Quality</div>
              <div class="quality-row">
                <button class="wood-btn q-btn" data-q="high" type="button" data-i18n="qualityHigh">High</button>
                <button class="wood-btn q-btn" data-q="medium" type="button" data-i18n="qualityMed">Med</button>
                <button class="wood-btn q-btn" data-q="low" type="button" data-i18n="qualityLow">Low</button>
              </div>
            </div>

            <div class="setting-toggles">
              <label class="setting-label">
                <input id="in-numbers" type="checkbox" />
                <span data-i18n="showTierNumbers">Show Tier Numbers</span>
              </label>
              <label class="setting-label">
                <input id="in-aim-guide" type="checkbox" />
                <span data-i18n="aimGuide">Aim Guide Line</span>
              </label>
              <label class="setting-label">
                <input id="in-ambient-effects" type="checkbox" />
                <span data-i18n="ambientEffects">Background Effects</span>
              </label>
              <label class="setting-label">
                <input id="in-reduce-shake" type="checkbox" />
                <span data-i18n="reduceShake">Reduce Screen Shake</span>
              </label>
              <label class="setting-label">
                <input id="in-left-handed" type="checkbox" />
                <span data-i18n="leftHanded">Left-Handed Layout</span>
              </label>
              <label class="setting-label">
                <input id="in-magnet" type="checkbox" />
                <span data-i18n="smartMagnet">Smart Magnetic Nudge</span>
              </label>
            </div>
            <div class="submode-row" style="margin-top:6px">
              <button id="btn-legal-privacy" class="wood-btn" type="button" data-i18n="btnLegalPrivacy">🔒 Privacy &amp; Terms</button>
              <button id="btn-delete-data" class="wood-btn wood-btn--soft" type="button" data-i18n="btnDeleteData">🗑️ Erase Data</button>
            </div>
            </div>

            <div class="modal-actions-row">
              <button id="btn-done-settings" class="wood-btn wood-btn--primary" type="button" data-i18n="continuePlay">
                Continue
              </button>
              <button id="btn-exit-to-menu" class="wood-btn wood-btn--soft" type="button" data-i18n="exitToMenu">
                🚪 Exit
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Age Gate & Consent Modal (P4-4) -->
      <div id="age-modal" class="modal-backdrop" style="display:none;z-index:30">
        <div class="wood-card modal-card modal-card--sm">
          <div class="wood-card__inner modal-inner modal-center">
            <h2 class="modal-title" id="age-modal-title">🎂 Age Verification</h2>
            <p class="welcome-sub" id="age-modal-sub">Select your age group for a safe &amp; compliant experience.</p>
            <div class="submode-row" style="width:100%">
              <button class="wood-btn age-btn" data-age="under13" type="button">&lt; 13</button>
              <button class="wood-btn age-btn" data-age="13_17" type="button">13 – 17</button>
              <button class="wood-btn age-btn is-active" data-age="18plus" type="button">18+</button>
            </div>
            <label class="setting-label" style="font-size:12px">
              <input id="in-consent-analytics" type="checkbox" checked />
              <span id="age-consent-label">Allow anonymous gameplay analytics</span>
            </label>
            <button id="btn-confirm-age" class="wood-btn wood-btn--primary" style="width:100%" type="button">Continue</button>
          </div>
        </div>
      </div>

      <!-- Legal Privacy & Terms Modal (P4-4) -->
      <div id="legal-modal" class="modal-backdrop" style="display:none;z-index:35">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner">
            <div class="modal-head">
              <h2 class="modal-title" data-i18n="legalTitle">🔒 Privacy &amp; Terms</h2>
              <button id="btn-close-legal" class="wood-btn wood-btn--icon" type="button">✕</button>
            </div>
            <div class="modal-scroll-body" style="font-size:12px;line-height:1.5">
              <p data-i18n="privacyText"></p>
              <p data-i18n="termsText"></p>
            </div>
            <button id="btn-done-legal" class="wood-btn wood-btn--primary" type="button" data-i18n="close">Close</button>
          </div>
        </div>
      </div>

      <!-- Item Detail & Confirm Modal -->
      <div id="item-confirm-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card modal-card--sm">
          <div class="wood-card__inner modal-inner modal-center">
            <div id="item-modal-icon" class="item-modal-icon">⚡</div>
            <h2 id="item-modal-title" class="modal-title">Shake</h2>
            <p id="item-modal-desc" class="welcome-sub">Shake the jar to help stuck fruits merge.</p>
            <div id="item-modal-cost" class="badge badge--amber">FREE</div>
            <div class="modal-actions-row" style="width:100%">
              <button id="btn-item-confirm" class="wood-btn wood-btn--primary" type="button" data-i18n="btnUseNow">Use Now</button>
              <button id="btn-item-cancel" class="wood-btn" type="button" data-i18n="close">Close</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Loadout Modal (Equip up to 5 of 17 Power-Ups) -->
      <div id="loadout-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card modal-card--wide">
          <div class="wood-card__inner modal-inner">
            <div class="modal-head">
              <h2 class="modal-title">🎒 <span data-i18n="loadoutTitle">Item Loadout</span></h2>
              <div style="display:flex;align-items:center;gap:8px">
                <span id="loadout-count" class="badge badge--amber">5/5</span>
                <button id="btn-close-loadout" class="wood-btn wood-btn--icon" type="button">✕</button>
              </div>
            </div>
            <p class="welcome-sub" data-i18n="loadoutSubtitle" style="margin:0 0 6px">Choose up to 5 support items to bring into every match.</p>
            <p id="loadout-hint" class="loadout-hint" style="display:none"></p>
            <div id="loadout-grid" class="loadout-grid modal-scroll-body"></div>
            <div class="modal-actions-row">
              <button id="btn-loadout-reset" class="wood-btn" type="button" data-i18n="loadoutReset">Default (5)</button>
              <button id="btn-loadout-save" class="wood-btn wood-btn--primary" type="button" data-i18n="loadoutSave">Save Loadout</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Avatar Picker Modal (30 Avatars) -->
      <div id="avatar-modal" class="modal-backdrop" style="display:none;z-index:35">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner">
            <div class="modal-head">
              <h2 class="modal-title" data-i18n="avatarPickerTitle">🎭 Choose Avatar (30)</h2>
              <button id="btn-close-avatar" class="wood-btn wood-btn--icon" type="button">✕</button>
            </div>
            <div id="avatar-grid" class="avatar-grid modal-scroll-body"></div>
            <div class="modal-actions-row">
              <button id="btn-avatar-random" class="wood-btn wood-btn--primary" type="button" data-i18n="btnRandom">🎲 Random</button>
              <button id="btn-done-avatar" class="wood-btn" type="button" data-i18n="close">Close</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Meta Shop / Missions / Discovery Modal -->
      <div id="meta-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner">
            <div class="modal-head">
              <h2 class="modal-title" data-i18n="metaModalTitle">🛍️ Shop &amp; Book</h2>
              <button id="btn-close-meta" class="wood-btn wood-btn--icon" type="button">✕</button>
            </div>
            <div class="meta-tabs">
              <button class="wood-btn meta-tab-btn is-active" data-metatab="shop" type="button" data-i18n="tabSkin">🛍️ Skins</button>
              <button class="wood-btn meta-tab-btn" data-metatab="missions" type="button" data-i18n="tabMissions">🎯 Missions</button>
              <button class="wood-btn meta-tab-btn" data-metatab="book" type="button" data-i18n="tabBook">📖 Book</button>
              <button class="wood-btn meta-tab-btn" data-metatab="guide" type="button" data-i18n="tabGuide">❓ Guide</button>
            </div>
            <div id="meta-body" class="modal-scroll-body"></div>
          </div>
        </div>
      </div>

      <!-- High Score History Modal -->
      <div id="history-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner">
            <div class="modal-head">
              <h2 class="modal-title">🏆 <span data-i18n="historyTitle">High Score History</span></h2>
              <button id="btn-close-history" class="wood-btn wood-btn--icon" type="button">✕</button>
            </div>
            <div id="history-tabs" class="meta-tabs" style="display:none">
              <button class="wood-btn meta-tab-btn is-active" data-historytab="local" type="button" data-i18n="tabLocalTop">🏆 Local</button>
              <button class="wood-btn meta-tab-btn" data-historytab="global" type="button" data-i18n="tabGlobalTop">🌍 Global Top 50</button>
            </div>
            <div id="history-list" class="history-list"></div>
            <button id="btn-done-history" class="wood-btn wood-btn--primary" type="button" data-i18n="close">Close</button>
          </div>
        </div>
      </div>

      <!-- Cloud Account & Sign-In Modal (Only shown when supportsExternalLogin === true) -->
      <div id="account-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner">
            <div class="modal-head">
              <h2 class="modal-title">☁️ <span data-i18n="signInTitle">Cloud Account &amp; Sync</span></h2>
              <button id="btn-close-account" class="wood-btn wood-btn--icon" type="button">✕</button>
            </div>
            <div id="account-body" class="modal-scroll-body"></div>
          </div>
        </div>
      </div>

      <!-- Welcome Name Entry Modal -->
      <div id="welcome-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner modal-center">
            <div class="modal-title modal-title--lg">🍉 Juicy Drop</div>
            <div class="welcome-sub" data-i18n="welcomeSub">Enter your name!</div>
            <div class="avatar-picker-row">
              <div id="welcome-avatar-badge" class="cool-avatar cool-avatar--lg">🦊</div>
              <button id="btn-random-avatar" class="wood-btn" type="button">🎭 Avatar</button>
            </div>
            <input
              id="in-welcome-name"
              type="text"
              maxlength="16"
              autocomplete="nickname"
              class="name-input"
            />
            <div class="mode-block">
              <div class="card-kicker" id="lbl-game-mode">GAME MODE</div>
              <div id="welcome-auth-box" class="welcome-auth-box" style="display:none">
                <div id="welcome-auth-guest" class="welcome-auth-guest">
                  <div class="welcome-auth-hint" data-i18n="welcomeCloudCta">Sign in to restore &amp; save cloud progress</div>
                  <div class="welcome-oauth-row">
                    <button class="wood-btn welcome-oauth-pill" data-welcome-oauth="google" type="button" title="Google">${OAUTH_ICONS.google}</button>
                    <button class="wood-btn welcome-oauth-pill" data-welcome-oauth="facebook" type="button" title="Facebook">${OAUTH_ICONS.facebook}</button>
                    <button class="wood-btn welcome-oauth-pill" data-welcome-oauth="twitter" type="button" title="X (Twitter)">${OAUTH_ICONS.twitter}</button>
                    <button class="wood-btn welcome-oauth-pill" data-welcome-oauth="apple" type="button" title="Apple">${OAUTH_ICONS.apple}</button>
                  </div>
                </div>
                <button id="btn-welcome-account" class="wood-btn welcome-cloud-btn" type="button" style="display:none"></button>
              </div>
              <div class="submode-row submode-row--4">
                <button class="wood-btn submode-btn is-active" data-submode="classic" type="button">♾️ Classic</button>
                <button class="wood-btn submode-btn" data-submode="blitz" type="button">⚡ Blitz 2m</button>
                <button class="wood-btn submode-btn" data-submode="daily" type="button">📅 Daily</button>
                <button class="wood-btn submode-btn" data-submode="challenge" type="button">⚔️ Duel</button>
              </div>
              <div id="challenge-config-box" class="challenge-config-box" style="display:none">
                <div class="submode-row">
                  <button class="wood-btn ch-kind-btn is-active" data-chkind="time" type="button">⏱️ Time</button>
                  <button class="wood-btn ch-kind-btn" data-chkind="target" type="button">🎯 Target</button>
                </div>
                <div id="challenge-val-row" class="submode-row">
                  <button class="wood-btn ch-val-btn" data-chval="45" type="button">45s</button>
                  <button class="wood-btn ch-val-btn is-active" data-chval="60" type="button">60s</button>
                  <button class="wood-btn ch-val-btn" data-chval="90" type="button">90s</button>
                </div>
                <div class="submode-row submode-row--4">
                  <button class="wood-btn ch-bet-btn is-active" data-chbet="0" type="button">Free</button>
                  <button class="wood-btn ch-bet-btn" data-chbet="50" type="button">${COIN_SVG} 50</button>
                  <button class="wood-btn ch-bet-btn" data-chbet="100" type="button">${COIN_SVG} 100</button>
                  <button class="wood-btn ch-bet-btn" data-chbet="250" type="button">${COIN_SVG} 250</button>
                </div>
              </div>
            </div>
            <div class="welcome-actions">
              <button id="btn-random-name" class="wood-btn" type="button">🎲 <span data-i18n="randomName">Random</span></button>
              <button id="btn-start-play" class="wood-btn wood-btn--primary" type="button">🍉 <span data-i18n="startPlay">Play</span></button>
            </div>
          </div>
        </div>
      </div>

      <!-- Game Over Summary Modal (Revive + x2 Coins + Random Rivals + Play Again) -->
      <div id="gameover-modal" class="modal-backdrop" style="display:none">
        <div class="wood-card modal-card">
          <div class="wood-card__inner modal-inner modal-center">
            <div class="go-header-row">
              <div class="modal-title modal-title--lg" data-i18n="gameOver">GAME OVER</div>
              <div class="go-header-actions">
                <span id="go-top-badge" class="badge badge--amber">Top 20%</span>
                <button id="btn-close-gameover" class="wood-btn wood-btn--icon" type="button">✕</button>
              </div>
            </div>

            <div class="modal-scroll-body" style="width:100%">
              <div class="go-top-summary">
                <div id="go-fruit-icon" class="go-fruit-icon"></div>
                <div class="go-stats">
                  <div class="go-stat">
                    <span class="card-kicker" data-i18n="score">SCORE</span>
                    <span id="go-score" class="go-num">0</span>
                  </div>
                  <div class="go-stat">
                    <span class="card-kicker" data-i18n="best">BEST</span>
                    <span id="go-best" class="go-num">0</span>
                  </div>
                </div>
              </div>

              <div class="go-meta-line">
                <span><span data-i18n="highestFruit">Highest</span>: <strong id="go-fruit-name">Blueberry</strong></span>
                <span class="badge badge--amber">${COIN_SVG} +<strong id="go-coins">5</strong></span>
              </div>

              <div class="compare-box">
                <div class="compare-head">
                  <span class="card-kicker" data-i18n="rivalCompare">RANDOM RIVALS</span>
                  <span id="go-rival-hint" class="badge badge--green">#1</span>
                </div>
                <div id="go-compare-list" class="compare-list"></div>
              </div>
            </div>

            <div class="go-reward-row">
              <button id="btn-revive" class="wood-btn wood-btn--revive" type="button">❤️ <span data-i18n="reviveAd">Revive</span></button>
              <button id="btn-double-coins" class="wood-btn wood-btn--primary" type="button">✨ <span data-i18n="doubleCoinsAd">x2 Coins</span></button>
            </div>

            <button id="btn-play-again" class="wood-btn wood-btn--lg" type="button">
              🍉 <span data-i18n="playAgain">Play Again</span>
            </button>
          </div>
        </div>
      </div>
    `;

    this.elShell = root.querySelector('#game-shell') as HTMLElement;
    this.elToast = root.querySelector('#toast-banner') as HTMLElement;
    this.bgCanvas = root.querySelector('#bg-canvas') as HTMLCanvasElement;
    this.gameCanvas = root.querySelector('#game-canvas') as HTMLCanvasElement;
    this.elScore = root.querySelector('#val-score') as HTMLElement;
    this.elBest = root.querySelector('#val-best') as HTMLElement;
    this.elCoins = root.querySelector('#val-coins') as HTMLElement;
    this.elComboBadge = root.querySelector('#combo-badge') as HTMLElement;
    this.elNext1 = root.querySelector('#next-preview-1') as HTMLElement;
    this.elNext1Name = root.querySelector('#next-name-1') as HTMLElement;
    this.elNext2 = root.querySelector('#next-preview-2') as HTMLElement;
    this.elFeverFill = root.querySelector('#fever-fill') as HTMLElement;
    this.elFeverLabel = root.querySelector('#fever-label') as HTMLElement;
    this.elFeverCard = root.querySelector('#fever-card') as HTMLElement;
    this.elItemsBar = root.querySelector('#items-bar') as HTMLElement;
    this.elLoadoutModal = root.querySelector('#loadout-modal') as HTMLElement;
    this.elLoadoutGrid = root.querySelector('#loadout-grid') as HTMLElement;
    this.elLoadoutCount = root.querySelector('#loadout-count') as HTMLElement;
    this.elLoadoutHint = root.querySelector('#loadout-hint') as HTMLElement;
    this.elFloatingGift = root.querySelector('#btn-floating-gift') as HTMLButtonElement;
    this.elModeHudPill = root.querySelector('#mode-hud-pill') as HTMLElement;
    this.elEvoItems = Array.from(root.querySelectorAll('.evo-item'));

    this.avatarId = this.loadAvatarId();
    this.elWelcomeModal = root.querySelector('#welcome-modal') as HTMLElement;
    this.inWelcomeName = root.querySelector('#in-welcome-name') as HTMLInputElement;
    this.elWelcomeAvatar = root.querySelector('#welcome-avatar-badge') as HTMLElement;
    this.elSettingsAvatar = root.querySelector('#settings-avatar-badge') as HTMLElement;
    this.elHudAvatar = root.querySelector('#hud-avatar-btn') as HTMLElement;
    this.elAvatarModal = root.querySelector('#avatar-modal') as HTMLElement;
    this.elAvatarGrid = root.querySelector('#avatar-grid') as HTMLElement;
    this.elPlayerBadge = root.querySelector('#player-name-badge') as HTMLElement;
    this.syncAvatarVisuals();
    this.elSettingsModal = root.querySelector('#settings-modal') as HTMLElement;
    this.inSettingsName = root.querySelector('#in-settings-name') as HTMLInputElement;
    this.metaCallbacks = callbacks;
    this.elHistoryModal = root.querySelector('#history-modal') as HTMLElement;
    this.elHistoryList = root.querySelector('#history-list') as HTMLElement;
    this.elHistoryTabs = root.querySelector('#history-tabs') as HTMLElement;
    this.elBtnAccount = root.querySelector('#btn-account') as HTMLButtonElement;
    this.elWelcomeAuthBox = root.querySelector('#welcome-auth-box') as HTMLElement | null;
    this.elWelcomeAuthGuest = root.querySelector('#welcome-auth-guest') as HTMLElement | null;
    this.elBtnWelcomeAccount = root.querySelector('#btn-welcome-account') as HTMLButtonElement | null;
    this.elAccountModal = root.querySelector('#account-modal') as HTMLElement;
    this.elAccountBody = root.querySelector('#account-body') as HTMLElement;
    this.elMetaModal = root.querySelector('#meta-modal') as HTMLElement;
    this.elMetaBody = root.querySelector('#meta-body') as HTMLElement;
    this.elGameOverModal = root.querySelector('#gameover-modal') as HTMLElement;
    this.elGoScore = root.querySelector('#go-score') as HTMLElement;
    this.elGoBest = root.querySelector('#go-best') as HTMLElement;
    this.elGoCoins = root.querySelector('#go-coins') as HTMLElement;
    this.elGoFruitIcon = root.querySelector('#go-fruit-icon') as HTMLElement;
    this.elGoFruitName = root.querySelector('#go-fruit-name') as HTMLElement;
    this.elGoTopBadge = root.querySelector('#go-top-badge') as HTMLElement;
    this.elGoRivalHint = root.querySelector('#go-rival-hint') as HTMLElement;
    this.elGoCompareList = root.querySelector('#go-compare-list') as HTMLElement;
    this.elBtnRevive = root.querySelector('#btn-revive') as HTMLButtonElement;
    this.elBtnDoubleCoins = root.querySelector('#btn-double-coins') as HTMLButtonElement;

    this.inSfxToggle = root.querySelector('#in-sfx') as HTMLInputElement;
    this.inBgmToggle = root.querySelector('#in-bgm') as HTMLInputElement;
    this.inSfxVol = root.querySelector('#in-sfx-vol') as HTMLInputElement;
    this.inBgmVol = root.querySelector('#in-bgm-vol') as HTMLInputElement;
    this.inNumbers = root.querySelector('#in-numbers') as HTMLInputElement;
    this.inAimGuide = root.querySelector('#in-aim-guide') as HTMLInputElement;
    this.inReduceShake = root.querySelector('#in-reduce-shake') as HTMLInputElement;
    this.inLeftHanded = root.querySelector('#in-left-handed') as HTMLInputElement;
    this.inMagnet = root.querySelector('#in-magnet') as HTMLInputElement;
    this.inAmbientEffects = root.querySelector('#in-ambient-effects') as HTMLInputElement;
    this.qualityButtons = Array.from(root.querySelectorAll('.q-btn'));
    this.langButtons = Array.from(root.querySelectorAll('.lang-btn'));

    const commitWelcomeName = () => {
      callbacks.onUiClick();
      callbacks.onSetPlayerName(this.inWelcomeName.value);
      this.elWelcomeModal.style.display = 'none';
      if (this.exitedToMenu || this.selectedGameMode !== 'classic') {
        this.exitedToMenu = false;
        callbacks.onSelectGameMode(this.selectedGameMode, this.selectedChallengeCfg);
      }
      callbacks.onCloseSettings();
    };
    root.querySelector('#btn-random-name')?.addEventListener('click', () => {
      callbacks.onUiClick();
      this.inWelcomeName.value = generateRandomPlayerName();
    });
    const selectAvatar = (id: string) => {
      this.avatarId = id;
      try {
        localStorage.setItem(AVATAR_KEY, this.avatarId);
      } catch {
        // ignore
      }
      this.syncAvatarVisuals(
        this.latestSnap?.metaShop.activeAvatarFrame ?? 'none',
        this.latestSnap?.authUser?.photoURL ?? null,
      );
      this.lastPlayerName = '';
    };
    const randomizeAvatar = () => {
      callbacks.onUiClick();
      const others = AVATARS.filter((a) => a.id !== this.avatarId);
      const pick = others[Math.floor(Math.random() * others.length)] ?? AVATARS[0];
      selectAvatar(pick.id);
    };
    const openAvatarModal = () => {
      callbacks.onUiClick();
      this.elAvatarGrid.innerHTML = AVATARS.map(
        (a) =>
          `<button class="avatar-cell ${a.id === this.avatarId ? 'is-selected' : ''}" data-avid="${a.id}" style="background:${a.bg};border-color:${a.ring}" type="button">${a.icon}</button>`,
      ).join('');
      this.elAvatarGrid.querySelectorAll<HTMLButtonElement>('[data-avid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          callbacks.onUiClick();
          selectAvatar(btn.dataset.avid!);
          this.elAvatarGrid.querySelectorAll('.avatar-cell').forEach((c) => c.classList.toggle('is-selected', c === btn));
        });
      });
      this.elAvatarModal.style.display = 'flex';
      callbacks.onOpenSettings();
    };
    const closeAvatarModal = () => {
      callbacks.onUiClick();
      this.elAvatarModal.style.display = 'none';
      if (this.elWelcomeModal.style.display !== 'flex' && this.elSettingsModal.style.display !== 'flex') {
        callbacks.onCloseSettings();
      }
    };
    root.querySelector('#btn-random-avatar')?.addEventListener('click', openAvatarModal);
    this.elWelcomeAvatar.addEventListener('click', openAvatarModal);
    this.elSettingsAvatar.addEventListener('click', openAvatarModal);
    this.elHudAvatar.addEventListener('click', (e) => {
      e.stopPropagation();
      openAvatarModal();
    });
    root.querySelector('#btn-avatar-random')?.addEventListener('click', () => {
      randomizeAvatar();
      this.elAvatarGrid.querySelectorAll<HTMLButtonElement>('[data-avid]').forEach((c) =>
        c.classList.toggle('is-selected', c.dataset.avid === this.avatarId),
      );
    });
    root.querySelector('#btn-close-avatar')?.addEventListener('click', closeAvatarModal);
    root.querySelector('#btn-done-avatar')?.addEventListener('click', closeAvatarModal);
    this.elAvatarModal.addEventListener('click', (e) => {
      if (e.target === this.elAvatarModal) closeAvatarModal();
    });
    const submodeBtns = Array.from(root.querySelectorAll('.submode-btn')) as HTMLButtonElement[];
    const chBox = root.querySelector('#challenge-config-box') as HTMLElement | null;
    const chKindBtns = Array.from(root.querySelectorAll('.ch-kind-btn')) as HTMLButtonElement[];
    const chValRow = root.querySelector('#challenge-val-row') as HTMLElement | null;

    const bindChVals = () => {
      if (!chValRow) return;
      const vals = this.selectedChallengeCfg.kind === 'time' ? [45, 60, 90] : [1500, 3000, 5000];
      const suffix = this.selectedChallengeCfg.kind === 'time' ? 's' : ` ${getStrings(this.latestLang).pointsUnit}`;
      if (!vals.includes(this.selectedChallengeCfg.value)) {
        this.selectedChallengeCfg = { ...this.selectedChallengeCfg, value: vals[1]! };
      }
      chValRow.innerHTML = vals
        .map(
          (v) =>
            `<button class="wood-btn ch-val-btn ${v === this.selectedChallengeCfg.value ? 'is-active' : ''}" data-chval="${v}" type="button">${v.toLocaleString()}${suffix}</button>`,
        )
        .join('');
      chValRow.querySelectorAll<HTMLButtonElement>('.ch-val-btn').forEach((vb) => {
        vb.addEventListener('click', () => {
          callbacks.onUiClick();
          this.selectedChallengeCfg = {
            ...this.selectedChallengeCfg,
            value: Number(vb.dataset.chval) || vals[1]!,
          };
          bindChVals();
        });
      });
    };

    const chBetBtns = Array.from(root.querySelectorAll('.ch-bet-btn')) as HTMLButtonElement[];
    chBetBtns.forEach((bb) => {
      bb.addEventListener('click', () => {
        callbacks.onUiClick();
        this.selectedChallengeCfg = {
          ...this.selectedChallengeCfg,
          betCoins: Number(bb.dataset.chbet) || 0,
        };
        chBetBtns.forEach((b) => b.classList.toggle('is-active', b === bb));
      });
    });

    chKindBtns.forEach((kb) => {
      kb.addEventListener('click', () => {
        callbacks.onUiClick();
        const kind = (kb.dataset.chkind as 'time' | 'target') || 'time';
        this.selectedChallengeCfg = { ...this.selectedChallengeCfg, kind, value: kind === 'time' ? 60 : 3000 };
        chKindBtns.forEach((b) => b.classList.toggle('is-active', b === kb));
        bindChVals();
      });
    });
    bindChVals();

    submodeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onUiClick();
        const mode = (btn.dataset.submode as GameMode) || 'classic';
        this.selectedGameMode = mode;
        submodeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        if (chBox) chBox.style.display = mode === 'challenge' ? 'flex' : 'none';
      });
    });
    root.querySelector('#btn-start-play')?.addEventListener('click', commitWelcomeName);
    this.inWelcomeName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitWelcomeName();
      }
    });

    this.inSettingsName.addEventListener('change', () => {
      callbacks.onSetPlayerName(this.inSettingsName.value);
    });

    const ageModal = root.querySelector('#age-modal') as HTMLElement;
    const legalModal = root.querySelector('#legal-modal') as HTMLElement;
    const inConsent = root.querySelector('#in-consent-analytics') as HTMLInputElement;
    let chosenAge: 'under13' | '13_17' | '18plus' = '18plus';

    if (!getAgeConsent()) {
      ageModal.style.display = 'flex';
    }
    const ageBtns = Array.from(root.querySelectorAll('.age-btn')) as HTMLButtonElement[];
    ageBtns.forEach((b) => {
      b.addEventListener('click', () => {
        callbacks.onUiClick();
        chosenAge = (b.dataset.age as 'under13' | '13_17' | '18plus') || '18plus';
        ageBtns.forEach((x) => x.classList.toggle('is-active', x === b));
        if (chosenAge === 'under13') {
          inConsent.checked = false;
          inConsent.disabled = true;
        } else {
          inConsent.disabled = false;
        }
      });
    });
    root.querySelector('#btn-confirm-age')?.addEventListener('click', () => {
      callbacks.onUiClick();
      setAgeConsent({
        ageGroup: chosenAge,
        analyticsAllowed: chosenAge !== 'under13' && inConsent.checked,
      });
      ageModal.style.display = 'none';
      if (this.elWelcomeModal.style.display !== 'flex') {
        this.openWelcomeModal();
      }
    });

    root.querySelector('#btn-legal-privacy')?.addEventListener('click', () => {
      callbacks.onUiClick();
      legalModal.style.display = 'flex';
    });
    const closeLegal = () => {
      callbacks.onUiClick();
      legalModal.style.display = 'none';
    };
    root.querySelector('#btn-close-legal')?.addEventListener('click', closeLegal);
    root.querySelector('#btn-done-legal')?.addEventListener('click', closeLegal);
    legalModal.addEventListener('click', (e) => {
      if (e.target === legalModal) closeLegal();
    });
    root.querySelector('#btn-delete-data')?.addEventListener('click', () => {
      callbacks.onUiClick();
      if (window.confirm(getStrings(this.latestLang).confirmResetData)) {
        clearAllLocalData();
        window.location.reload();
      }
    });

    const itemModal = root.querySelector('#item-confirm-modal') as HTMLElement;
    const itemModalIcon = root.querySelector('#item-modal-icon') as HTMLElement;
    const itemModalTitle = root.querySelector('#item-modal-title') as HTMLElement;
    const itemModalDesc = root.querySelector('#item-modal-desc') as HTMLElement;
    const itemModalCost = root.querySelector('#item-modal-cost') as HTMLElement;
    const btnItemConfirm = root.querySelector('#btn-item-confirm') as HTMLButtonElement;
    let pendingItemAction: (() => void) | null = null;

    const closeItemModal = () => {
      itemModal.style.display = 'none';
      pendingItemAction = null;
      callbacks.onCloseSettings();
    };
    const openItemDetail = (
      icon: string,
      title: string,
      desc: string,
      costText: string,
      canUse: boolean,
      action: () => void,
    ) => {
      callbacks.onUiClick();
      itemModalIcon.textContent = icon;
      itemModalTitle.textContent = title;
      itemModalDesc.textContent = desc;
      itemModalCost.textContent = getStrings(this.latestLang).costLabel(costText);
      btnItemConfirm.disabled = !canUse;
      pendingItemAction = action;
      itemModal.style.display = 'flex';
      callbacks.onOpenSettings();
    };
    btnItemConfirm.addEventListener('click', () => {
      callbacks.onUiClick();
      const act = pendingItemAction;
      closeItemModal();
      act?.();
    });
    root.querySelector('#btn-item-cancel')?.addEventListener('click', () => {
      callbacks.onUiClick();
      closeItemModal();
    });
    itemModal.addEventListener('click', (e) => {
      if (e.target === itemModal) closeItemModal();
    });

    const renderLoadoutGrid = () => {
      const str = getStrings(this.latestLang);
      this.elLoadoutCount.textContent = str.loadoutCount(this.draftLoadout.length, MAX_LOADOUT_SIZE);
      this.elLoadoutGrid.innerHTML = ALL_POWERUP_IDS.map((id) => {
        const meta = getPowerUpUiMeta(id, str, this.latestPowerUpsState ?? undefined);
        const selected = this.draftLoadout.includes(id);
        const slotIdx = selected ? this.draftLoadout.indexOf(id) + 1 : 0;
        const priceTxt = id === 'shake' ? `${str.free}/${meta.price}` : str.coinCost(meta.price);
        return `
          <button type="button" class="loadout-card${selected ? ' loadout-card--active' : ''}" data-powerup="${id}">
            <div class="loadout-card__top">
              <span class="loadout-card__ico">${meta.svg}</span>
              <span class="loadout-badges">
                ${selected ? `<span class="badge badge--green">#${slotIdx}</span>` : ''}
                <span class="badge badge--amber">${priceTxt}</span>
              </span>
            </div>
            <div class="loadout-card__name">${meta.name}</div>
            <div class="loadout-card__desc">${meta.desc}</div>
          </button>
        `;
      }).join('');

      this.elLoadoutGrid.querySelectorAll<HTMLButtonElement>('.loadout-card').forEach((card) => {
        card.addEventListener('click', () => {
          callbacks.onUiClick();
          const id = card.dataset.powerup as PowerUpId;
          const idx = this.draftLoadout.indexOf(id);
          if (idx >= 0) {
            if (this.draftLoadout.length <= 1) {
              this.elLoadoutHint.textContent = str.loadoutMinOne;
              this.elLoadoutHint.style.display = 'block';
              return;
            }
            this.draftLoadout.splice(idx, 1);
            this.elLoadoutHint.style.display = 'none';
          } else {
            if (this.draftLoadout.length >= MAX_LOADOUT_SIZE) {
              this.elLoadoutHint.textContent = str.loadoutMaxReached(MAX_LOADOUT_SIZE);
              this.elLoadoutHint.style.display = 'block';
              return;
            }
            this.draftLoadout.push(id);
            this.elLoadoutHint.style.display = 'none';
          }
          renderLoadoutGrid();
        });
      });
    };

    const closeLoadoutModal = () => {
      this.elLoadoutModal.style.display = 'none';
      this.elLoadoutHint.style.display = 'none';
      callbacks.onCloseSettings();
    };

    root.querySelector('#btn-loadout')?.addEventListener('click', () => {
      callbacks.onUiClick();
      this.draftLoadout = sanitizeLoadout(this.latestPowerUpsState?.equippedPowerUps);
      this.elLoadoutHint.style.display = 'none';
      renderLoadoutGrid();
      this.elLoadoutModal.style.display = 'flex';
      callbacks.onOpenSettings();
    });
    root.querySelector('#btn-close-loadout')?.addEventListener('click', () => {
      callbacks.onUiClick();
      closeLoadoutModal();
    });
    root.querySelector('#btn-loadout-reset')?.addEventListener('click', () => {
      callbacks.onUiClick();
      this.draftLoadout = [...DEFAULT_LOADOUT];
      this.elLoadoutHint.style.display = 'none';
      renderLoadoutGrid();
    });
    root.querySelector('#btn-loadout-save')?.addEventListener('click', () => {
      callbacks.onUiClick();
      callbacks.onSetLoadout([...this.draftLoadout]);
      closeLoadoutModal();
    });
    this.elLoadoutModal.addEventListener('click', (e) => {
      if (e.target === this.elLoadoutModal) closeLoadoutModal();
    });

    this.elItemsBar.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.item-btn');
      if (!btn) return;
      const id = btn.dataset.powerup as PowerUpId | undefined;
      if (!id) return;
      const str = getStrings(this.latestLang);
      const meta = getPowerUpUiMeta(id, str, this.latestPowerUpsState ?? undefined);
      const costEl = this.itemButtons.get(id)?.cost;
      openItemDetail(
        meta.emoji,
        meta.title,
        meta.desc,
        costEl?.textContent || str.coinCost(meta.price),
        !btn.disabled,
        () => callbacks.onUsePowerUp(id),
      );
    });
    this.elFloatingGift.addEventListener('click', () => {
      callbacks.onUiClick();
      callbacks.onClaimFloatingGift();
    });
    this.elBtnRevive.addEventListener('click', () => {
      callbacks.onUiClick();
      callbacks.onUseRevive();
    });
    this.elBtnDoubleCoins.addEventListener('click', () => {
      callbacks.onUiClick();
      callbacks.onUseDoubleCoins();
    });

    root.querySelector('#btn-restart')?.addEventListener('click', () => {
      callbacks.onUiClick();
      callbacks.onRestart();
    });
    root.querySelector('#btn-close-gameover')?.addEventListener('click', () => {
      callbacks.onUiClick();
      this.elGameOverModal.style.display = 'none';
    });
    root.querySelector('#btn-play-again')?.addEventListener('click', () => {
      callbacks.onUiClick();
      callbacks.onPlayAgainAfterGameOver();
    });

    const openHistory = () => {
      callbacks.onUiClick();
      this.activeHistoryTab = 'local';
      this.elHistoryTabs.querySelectorAll('.meta-tab-btn').forEach((b) => {
        b.classList.toggle('is-active', (b as HTMLElement).dataset.historytab === 'local');
      });
      this.renderHistoryList();
      this.elHistoryModal.style.display = 'flex';
      callbacks.onOpenSettings();
    };
    const closeHistory = () => {
      callbacks.onUiClick();
      this.elHistoryModal.style.display = 'none';
      callbacks.onCloseSettings();
    };
    root.querySelector('#btn-history')?.addEventListener('click', openHistory);
    root.querySelector('#btn-score-card')?.addEventListener('click', openHistory);
    root.querySelector('#btn-close-history')?.addEventListener('click', closeHistory);
    root.querySelector('#btn-done-history')?.addEventListener('click', closeHistory);
    this.elHistoryModal.addEventListener('click', (e) => {
      if (e.target === this.elHistoryModal) closeHistory();
    });
    this.elHistoryTabs.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-historytab]');
      if (!btn) return;
      callbacks.onUiClick();
      this.activeHistoryTab = (btn.dataset.historytab as 'local' | 'global') || 'local';
      this.elHistoryTabs.querySelectorAll('.meta-tab-btn').forEach((b) => {
        b.classList.toggle('is-active', (b as HTMLElement).dataset.historytab === this.activeHistoryTab);
      });
      if (this.activeHistoryTab === 'global') {
        void this.loadAndRenderGlobalLeaderboard();
      } else {
        this.renderHistoryList();
      }
    });

    const openAccount = () => {
      if (!this.latestSnap?.supportsExternalLogin) return;
      callbacks.onUiClick();
      this.renderAccountModal();
      this.elAccountModal.style.display = 'flex';
      callbacks.onOpenSettings();
    };
    const closeAccount = () => {
      callbacks.onUiClick();
      this.elAccountModal.style.display = 'none';
      callbacks.onCloseSettings();
    };
    this.elBtnAccount.addEventListener('click', openAccount);
    this.elBtnWelcomeAccount?.addEventListener('click', openAccount);
    root.querySelectorAll<HTMLButtonElement>('[data-welcome-oauth]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const provider = btn.dataset.welcomeOauth as OAuthProviderType;
        callbacks.onUiClick();
        callbacks.onSignInProvider(provider);
      });
    });
    root.querySelector('#btn-close-account')?.addEventListener('click', closeAccount);
    this.elAccountModal.addEventListener('click', (e) => {
      if (e.target === this.elAccountModal) closeAccount();
    });

    const openMeta = () => {
      callbacks.onUiClick();
      this.renderMetaBody();
      this.elMetaModal.style.display = 'flex';
      callbacks.onOpenSettings();
    };
    const closeMeta = () => {
      callbacks.onUiClick();
      this.elMetaModal.style.display = 'none';
      callbacks.onCloseSettings();
    };
    const metaTabBtns = Array.from(root.querySelectorAll('.meta-tab-btn')) as HTMLButtonElement[];
    const setMetaTab = (tab: 'shop' | 'missions' | 'book' | 'guide') => {
      this.activeMetaTab = tab;
      metaTabBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.metatab === tab));
    };
    root.querySelector('#btn-meta')?.addEventListener('click', () => {
      openMeta();
    });
    root.querySelector('#btn-close-meta')?.addEventListener('click', closeMeta);
    this.elMetaModal.addEventListener('click', (e) => {
      if (e.target === this.elMetaModal) closeMeta();
    });
    metaTabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onUiClick();
        setMetaTab((btn.dataset.metatab as 'shop' | 'missions' | 'book' | 'guide') || 'shop');
        this.renderMetaBody();
      });
    });
    this.elMetaBody.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement | null)?.closest('button') as HTMLButtonElement | null;
      if (!target || target.disabled) return;
      if (target.id === 'btn-claim-streak') {
        this.metaCallbacks.onUiClick();
        this.metaCallbacks.onClaimStreak();
      } else if (target.id === 'btn-open-chest-ad') {
        this.metaCallbacks.onUiClick();
        this.metaCallbacks.onOpenChestAd();
      } else if (target.dataset.missionId) {
        this.metaCallbacks.onUiClick();
        this.metaCallbacks.onClaimMission(target.dataset.missionId as DailyMission['id']);
      } else if (target.dataset.themeId) {
        this.metaCallbacks.onUiClick();
        this.metaCallbacks.onSelectTheme(target.dataset.themeId as FruitThemeId);
      } else if (target.dataset.frameId) {
        this.metaCallbacks.onUiClick();
        this.metaCallbacks.onSelectFrame(target.dataset.frameId as JarFrameId);
      } else if (target.dataset.avframeId) {
        this.metaCallbacks.onUiClick();
        this.metaCallbacks.onSelectAvatarFrame(target.dataset.avframeId as AvatarFrameId);
      }
    });

    root.querySelector('#btn-settings')?.addEventListener('click', () => {
      callbacks.onUiClick();
      this.elSettingsModal.style.display = 'flex';
      callbacks.onOpenSettings();
    });
    const closeSettings = () => {
      callbacks.onUiClick();
      this.elSettingsModal.style.display = 'none';
      callbacks.onCloseSettings();
    };
    root.querySelector('#btn-close-settings')?.addEventListener('click', closeSettings);
    root.querySelector('#btn-done-settings')?.addEventListener('click', closeSettings);
    root.querySelector('#btn-exit-to-menu')?.addEventListener('click', () => {
      callbacks.onUiClick();
      this.exitedToMenu = true;
      this.elSettingsModal.style.display = 'none';
      this.openWelcomeModal();
    });
    this.elSettingsModal.addEventListener('click', (e) => {
      if (e.target === this.elSettingsModal) closeSettings();
    });

    this.inSfxToggle.addEventListener('change', () =>
      callbacks.onUpdateSettings({ sfxEnabled: this.inSfxToggle.checked }),
    );
    this.inBgmToggle.addEventListener('change', () =>
      callbacks.onUpdateSettings({ bgmEnabled: this.inBgmToggle.checked }),
    );
    this.inSfxVol.addEventListener('input', () =>
      callbacks.onUpdateSettings({ sfxVolume: Number(this.inSfxVol.value) }),
    );
    this.inBgmVol.addEventListener('input', () =>
      callbacks.onUpdateSettings({ bgmVolume: Number(this.inBgmVol.value) }),
    );
    this.inNumbers.addEventListener('change', () =>
      callbacks.onUpdateSettings({ showTierNumbers: this.inNumbers.checked }),
    );
    this.inAimGuide.addEventListener('change', () =>
      callbacks.onUpdateSettings({ showAimGuide: this.inAimGuide.checked }),
    );
    this.inReduceShake.addEventListener('change', () =>
      callbacks.onUpdateSettings({ reduceShake: this.inReduceShake.checked }),
    );
    this.inLeftHanded.addEventListener('change', () =>
      callbacks.onUpdateSettings({ leftHanded: this.inLeftHanded.checked }),
    );
    this.inMagnet.addEventListener('change', () =>
      callbacks.onUpdateSettings({ magnetEnabled: this.inMagnet.checked }),
    );
    this.inAmbientEffects.addEventListener('change', () =>
      callbacks.onUpdateSettings({ ambientEffects: this.inAmbientEffects.checked }),
    );

    for (const btn of this.qualityButtons) {
      btn.addEventListener('click', () => {
        callbacks.onUiClick();
        callbacks.onUpdateSettings({ quality: btn.dataset.q as QualityLevel });
      });
    }

    for (const btn of this.langButtons) {
      btn.addEventListener('click', () => {
        callbacks.onUiClick();
        callbacks.onUpdateSettings({ language: btn.dataset.lang as LanguageCode });
      });
    }
  }

  public applyLanguage(lang: LanguageCode): void {
    this.latestLang = lang;
    document.documentElement.lang = lang;
    const str = getStrings(lang);

    const nodes = this.root.querySelectorAll<HTMLElement>('[data-i18n]');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i]!;
      const key = el.dataset.i18n as keyof typeof str;
      const val = str[key];
      if (typeof val === 'string') {
        el.textContent = val;
      }
    }

    this.inWelcomeName.placeholder = str.welcomePlaceholder;
    this.inSettingsName.placeholder = str.playerName;
    if (this.lastNextTier > 0) {
      this.elNext1Name.textContent = getFruitName(lang, this.lastNextTier);
    }
  }

  public openWelcomeModal(): void {
    this.inWelcomeName.value = '';
    this.elWelcomeModal.style.display = 'flex';
    window.setTimeout(() => this.inWelcomeName.focus(), 60);
  }

  public syncSettingsInputs(s: Readonly<UserSettings>, playerName?: string): void {
    if (typeof playerName === 'string') {
      this.inSettingsName.value = playerName;
    }
    this.inSfxToggle.checked = s.sfxEnabled;
    this.inBgmToggle.checked = s.bgmEnabled;
    this.inSfxVol.value = String(s.sfxVolume);
    this.inBgmVol.value = String(s.bgmVolume);
    this.inNumbers.checked = s.showTierNumbers;
    this.inAimGuide.checked = s.showAimGuide !== false;
    this.inReduceShake.checked = s.reduceShake;
    this.inLeftHanded.checked = s.leftHanded;
    this.inMagnet.checked = s.magnetEnabled;
    this.inAmbientEffects.checked = s.ambientEffects !== false;
    for (const btn of this.qualityButtons) {
      btn.classList.toggle('wood-btn--primary', btn.dataset.q === s.quality);
    }
    for (const btn of this.langButtons) {
      btn.classList.toggle('wood-btn--primary', btn.dataset.lang === s.language);
    }
  }

  private renderAtlasOrb(el: HTMLElement, tier: number): void {
    el.setAttribute('style', atlasIconStyle(tier));
  }

  private loadAvatarId(): string {
    try {
      const saved = localStorage.getItem(AVATAR_KEY);
      if (saved && AVATARS.some((a) => a.id === saved)) return saved;
    } catch {
      // ignore
    }
    return AVATARS[Math.floor(Math.random() * AVATARS.length)]!.id;
  }

  private getAvatar() {
    return AVATARS.find((a) => a.id === this.avatarId) ?? AVATARS[0];
  }

  private syncAvatarVisuals(frameId: AvatarFrameId = 'none', photoURL: string | null = null): void {
    const av = this.getAvatar();
    const frameClasses = ['avatar-frame--none', 'avatar-frame--gold', 'avatar-frame--cyan', 'avatar-frame--crimson', 'avatar-frame--rainbow'];
    const targetKey = photoURL ? `img:${photoURL}` : `icon:${av.id}`;

    [this.elWelcomeAvatar, this.elSettingsAvatar, this.elHudAvatar].forEach((el) => {
      if (el.dataset.avatarKey !== targetKey) {
        el.dataset.avatarKey = targetKey;
        if (photoURL) {
          el.textContent = '';
          const img = document.createElement('img');
          img.className = 'cool-avatar-img';
          img.alt = '';
          img.referrerPolicy = 'no-referrer';
          img.src = photoURL;
          img.onerror = () => {
            el.dataset.avatarKey = `icon:${av.id}`;
            el.textContent = av.icon;
          };
          el.appendChild(img);
        } else {
          el.textContent = av.icon;
        }
      }
      const styleKey = `${av.id}|${frameId}`;
      if (el.dataset.avatarStyleKey !== styleKey) {
        el.dataset.avatarStyleKey = styleKey;
        el.style.background = av.bg;
        el.style.borderColor = av.ring;
        el.classList.remove(...frameClasses);
        el.classList.add(`avatar-frame--${frameId}`);
      }
    });
  }

  private renderMetaBody(): void {
    const snap = this.latestSnap;
    if (!snap) return;
    const ms = snap.metaShop;

    if (this.activeMetaTab === 'shop') {
      const str = getStrings(this.latestLang);
      const themesHtml = FRUIT_THEMES.map((t) => {
        const unlocked = ms.unlockedThemes.includes(t.id);
        const active = ms.activeTheme === t.id;
        const btnLabel = active ? str.inUse : unlocked ? str.selectItem : `${COIN_SVG} ${t.price}`;
        return `<div class="meta-row">
          <div class="meta-row-info">
            <span class="meta-row-title">${t.icon} ${str.themeNames[t.id]}</span>
            <span class="meta-row-sub">${unlocked ? str.owned : str.skinFruitLabel}</span>
          </div>
          <button class="wood-btn ${active ? 'is-active' : 'wood-btn--primary'}" data-theme-id="${t.id}" ${active ? 'disabled' : ''} type="button">${btnLabel}</button>
        </div>`;
      }).join('');

      const framesHtml = JAR_FRAMES.map((f) => {
        const unlocked = ms.unlockedFrames.includes(f.id);
        const active = ms.activeFrame === f.id;
        const btnLabel = active ? str.inUse : unlocked ? str.selectItem : `${COIN_SVG} ${f.price}`;
        return `<div class="meta-row">
          <div class="meta-row-info">
            <span class="meta-row-title">${f.icon} ${str.frameNames[f.id]}</span>
            <span class="meta-row-sub">${unlocked ? str.owned : str.jarFrameLabel}</span>
          </div>
          <button class="wood-btn ${active ? 'is-active' : 'wood-btn--primary'}" data-frame-id="${f.id}" ${active ? 'disabled' : ''} type="button">${btnLabel}</button>
        </div>`;
      }).join('');

      const avatarFramesHtml = AVATAR_FRAMES.map((af) => {
        const unlocked = ms.unlockedAvatarFrames.includes(af.id);
        const active = ms.activeAvatarFrame === af.id;
        const btnLabel = active ? str.inUse : unlocked ? str.selectItem : `${COIN_SVG} ${af.price}`;
        return `<div class="meta-row">
          <div class="meta-row-info">
            <span class="meta-row-title">${af.icon} ${str.avatarFrameNames[af.id]}</span>
            <span class="meta-row-sub">${unlocked ? str.owned : str.avatarFrameLabel}</span>
          </div>
          <button class="wood-btn ${active ? 'is-active' : 'wood-btn--primary'}" data-avframe-id="${af.id}" ${active ? 'disabled' : ''} type="button">${btnLabel}</button>
        </div>`;
      }).join('');

      this.elMetaBody.innerHTML = `
        <div class="meta-section-title">${str.sectionAvatarFrames} (${COIN_SVG} ${snap.coins})</div>
        <div class="meta-list">${avatarFramesHtml}</div>
        <div class="meta-section-title">${str.sectionFruitThemes}</div>
        <div class="meta-list">${themesHtml}</div>
        <div class="meta-section-title">${str.sectionJarFrames}</div>
        <div class="meta-list">${framesHtml}</div>
      `;
      return;
    }

    if (this.activeMetaTab === 'missions') {
      const str = getStrings(this.latestLang);
      const streakReward = ms.streakDays >= 7 ? 150 : 30;
      const missionsHtml = ms.missions.map((m) => {
        const ready = !m.claimed && m.progress >= m.target;
        const label = m.claimed ? str.claimed : ready ? str.claimCoins(m.reward) : `${m.progress}/${m.target}`;
        return `<div class="meta-row">
          <div class="meta-row-info">
            <span class="meta-row-title">${str.missionTitles[m.id]}</span>
            <span class="meta-row-sub">${str.missionReward(m.reward)}</span>
          </div>
          <button class="wood-btn ${ready ? 'wood-btn--primary' : ''}" data-mission-id="${m.id}" ${!ready ? 'disabled' : ''} type="button">${label}</button>
        </div>`;
      }).join('');

      this.elMetaBody.innerHTML = `
        <div class="meta-section-title">${str.sectionDailyStreak(ms.streakDays)}</div>
        <div class="meta-row">
          <div class="meta-row-info">
            <span class="meta-row-title">${str.streakCount(ms.streakDays)}</span>
            <span class="meta-row-sub">${str.streakDay7Hint}</span>
          </div>
          <button id="btn-claim-streak" class="wood-btn ${!ms.streakClaimedToday ? 'wood-btn--primary' : ''}" ${ms.streakClaimedToday ? 'disabled' : ''} type="button">
            ${ms.streakClaimedToday ? str.claimed : str.claimCoins(streakReward)}
          </button>
        </div>
        <div class="meta-section-title">${str.sectionRewardChest}</div>
        <div class="meta-row">
          <div class="meta-row-info">
            <span class="meta-row-title">${str.rewardChestTitle}</span>
            <span class="meta-row-sub">${str.rewardChestSub}</span>
          </div>
          <button id="btn-open-chest-ad" class="wood-btn wood-btn--primary" type="button">🎬 ${str.openChestBtn}</button>
        </div>
        <div class="meta-section-title">${str.sectionTodayMissions}</div>
        <div class="meta-list">${missionsHtml}</div>
      `;
      return;
    }

    if (this.activeMetaTab === 'guide') {
      const str = getStrings(this.latestLang);
      this.elMetaBody.innerHTML = `
        <div class="meta-section-title">${str.sectionQuickGuide}</div>
        <div class="meta-list">
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">${str.guideDropTitle}</span>
            <span class="meta-row-sub">${str.guideDropDesc}</span>
          </div></div>
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">🔥 ${str.guideFeverTitle}</span>
            <span class="meta-row-sub">${str.guideFeverDesc}</span>
          </div></div>
        </div>
        <div class="meta-section-title">${str.sectionPowerUps}</div>
        <div class="meta-list">
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">⚡ ${str.powerShakeTitle}</span>
            <span class="meta-row-sub">${str.powerShakeDesc}</span>
          </div></div>
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">❄️ ${str.powerFreezeTitle} (${COIN_SVG} 70)</span>
            <span class="meta-row-sub">${str.powerFreezeDesc}</span>
          </div></div>
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">⬆️ ${str.powerUpgradeTitle} (${COIN_SVG} 80)</span>
            <span class="meta-row-sub">${str.powerUpgradeDesc}</span>
          </div></div>
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">💣 ${str.powerBombTitle} (${COIN_SVG} 100)</span>
            <span class="meta-row-sub">${str.powerBombDesc}</span>
          </div></div>
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">🌈 ${str.powerWildTitle} (${COIN_SVG} 120)</span>
            <span class="meta-row-sub">${str.powerWildDesc}</span>
          </div></div>
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">🔄 ${str.powerSwapTitle} (${COIN_SVG} 40)</span>
            <span class="meta-row-sub">${str.powerSwapDesc}</span>
          </div></div>
          <div class="meta-row"><div class="meta-row-info">
            <span class="meta-row-title">🧲 ${str.powerMagnetTitle} (${COIN_SVG} 90)</span>
            <span class="meta-row-sub">${str.powerMagnetDesc}</span>
          </div></div>
        </div>
      `;
      return;
    }

    // Discovery Book (11 tiers): merge counts + first-time bonus badges (tiers 6..11)
    const str = getStrings(this.latestLang);
    const discovered = new Set(snap.discoveredTiers);
    const counts = snap.tierMergeCounts;
    const bonusByTier: Record<number, number> = { 6: 20, 7: 30, 8: 50, 9: 80, 10: 120, 11: 200 };
    const cardsHtml = TIERS.map((t) => {
      const unlocked = t.tier <= 5 || discovered.has(t.tier);
      const name = getFruitName(this.latestLang, t.tier);
      const mergeCount = counts[String(t.tier)] ?? 0;
      const bonus = bonusByTier[t.tier];
      const bonusHtml = bonus
        ? `<div class="meta-row-sub">${discovered.has(t.tier) ? str.bookBonusClaimed : str.bookFirstBonus(bonus)}</div>`
        : '';
      return `<div class="book-card ${unlocked ? '' : 'is-locked'}">
        <span class="evo-sprite" style="width:32px;height:32px;display:inline-block;${atlasIconStyle(t.tier)}"></span>
        <div class="meta-row-title">${t.tier}. ${unlocked ? name : '???'}</div>
        <div class="meta-row-sub">+${t.mergeScore} ${str.pointsUnit} • ${str.bookMergeCount(mergeCount)}</div>
        ${bonusHtml}
      </div>`;
    }).join('');
    this.elMetaBody.innerHTML = `<div class="book-grid">${cardsHtml}</div>`;
  }

  private async loadAndRenderGlobalLeaderboard(): Promise<void> {
    const str = getStrings(this.latestLang);
    this.elHistoryList.innerHTML = `<div class="history-empty">⏳ ${str.syncStatusSyncing}</div>`;
    this.globalLeaderboardCache = await this.metaCallbacks.onFetchGlobalLeaderboard();
    if (this.activeHistoryTab === 'global') {
      this.renderGlobalLeaderboard();
    }
  }

  private renderGlobalLeaderboard(): void {
    const str = getStrings(this.latestLang);
    const data = this.globalLeaderboardCache;
    if (!data || data.entries.length === 0) {
      this.elHistoryList.innerHTML = `<div class="history-empty">${str.globalLeaderboardEmpty}</div>`;
      return;
    }
    const rankHeader = data.playerRank
      ? `<div class="global-rank-banner">${str.globalRankLabel(data.playerRank)}</div>`
      : '';
    const rows = data.entries
      .map((entry) => {
        const rankClass = entry.rank === 1 ? 'badge--amber' : entry.rank <= 3 ? 'badge--green' : '';
        const avatarHtml = entry.photoURL
          ? `<img class="lb-avatar-img" src="${entry.photoURL}" alt="" referrerpolicy="no-referrer" />`
          : `<span class="lb-avatar-fallback">🍉</span>`;
        const rowClass = entry.isCurrentUser ? 'history-item history-item--self' : 'history-item';
        return `
          <div class="${rowClass}">
            <span class="badge ${rankClass}">#${entry.rank}</span>
            ${avatarHtml}
            <div class="history-meta">
              <strong class="history-score">${entry.score.toLocaleString('en-US')}</strong>
              <span class="history-sub">${entry.displayName}${entry.isCurrentUser ? str.youSuffix : ''}</span>
            </div>
          </div>
        `;
      })
      .join('');
    this.elHistoryList.innerHTML = `${rankHeader}${rows}`;
  }

  private formatSyncBadge(state: CloudSyncState, configured: boolean): string {
    const str = getStrings(this.latestLang);
    if (!configured) return `<span class="badge">${str.syncStatusLocalOnly}</span>`;
    switch (state) {
      case 'synced':
        return `<span class="badge badge--green">☁️ ${str.syncStatusSynced}</span>`;
      case 'syncing':
        return `<span class="badge badge--amber">🔄 ${str.syncStatusSyncing}</span>`;
      case 'offline':
        return `<span class="badge">${str.syncStatusOffline}</span>`;
      case 'error':
        return `<span class="badge badge--red">⚠️ ${str.syncStatusOffline}</span>`;
      default:
        return `<span class="badge">${str.syncStatusSynced}</span>`;
    }
  }

  private renderAccountModal(): void {
    const snap = this.latestSnap;
    if (!snap || !snap.supportsExternalLogin) return;
    const str = getStrings(this.latestLang);
    const user = snap.authUser;
    const syncBadge = this.formatSyncBadge(snap.cloudSyncState, snap.authConfigured);

    const profileHtml = user
      ? `<div class="account-profile-card">
          ${
            user.photoURL
              ? `<img class="account-avatar-img" src="${user.photoURL}" alt="" referrerpolicy="no-referrer" />`
              : `<div class="account-avatar-fallback">${this.getAvatar().icon}</div>`
          }
          <div class="account-profile-info">
            <div class="account-name">${user.displayName} ${user.isAnonymous ? `<span class="badge">${str.guestBadge}</span>` : ''}</div>
            <div class="account-sync-row">${syncBadge}</div>
          </div>
        </div>`
      : `<p class="account-subtitle">${str.signInSubtitle}</p>
         <div class="account-sync-row">${syncBadge}</div>`;

    const oauthButtonsHtml = (!user || user.isAnonymous)
      ? `<div class="oauth-btn-stack">
          <button class="wood-btn oauth-btn oauth-btn--google" data-oauth="google" type="button" ${!snap.authConfigured ? 'disabled' : ''}>${OAUTH_ICONS.google}<span>${str.signInGoogle}</span></button>
          <button class="wood-btn oauth-btn oauth-btn--facebook" data-oauth="facebook" type="button" ${!snap.authConfigured ? 'disabled' : ''}>${OAUTH_ICONS.facebook}<span>${str.signInFacebook}</span></button>
          <button class="wood-btn oauth-btn oauth-btn--x" data-oauth="twitter" type="button" ${!snap.authConfigured ? 'disabled' : ''}>${OAUTH_ICONS.twitter}<span>${str.signInX}</span></button>
          <button class="wood-btn oauth-btn oauth-btn--apple" data-oauth="apple" type="button" ${!snap.authConfigured ? 'disabled' : ''}>${OAUTH_ICONS.apple}<span>${str.signInApple}</span></button>
          ${!user ? `<button id="btn-signin-guest" class="wood-btn oauth-btn" type="button" ${!snap.authConfigured ? 'disabled' : ''}>${OAUTH_ICONS.guest}<span>${str.signInGuest}</span></button>` : ''}
        </div>`
      : '';

    const signOutHtml = user
      ? `<div class="account-footer-actions">
          <button id="btn-sign-out" class="wood-btn wood-btn--soft" type="button">🚪 ${str.signOutBtn}</button>
          <button id="btn-account-continue" class="wood-btn wood-btn--primary" type="button">▶ ${str.continueBtn}</button>
        </div>`
      : '';

    this.elAccountBody.innerHTML = `${profileHtml}${oauthButtonsHtml}${signOutHtml}`;

    this.elAccountBody.querySelectorAll<HTMLButtonElement>('[data-oauth]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const provider = btn.dataset.oauth as OAuthProviderType;
        this.metaCallbacks.onUiClick();
        this.metaCallbacks.onSignInProvider(provider);
      });
    });
    this.elAccountBody.querySelector('#btn-signin-guest')?.addEventListener('click', () => {
      this.metaCallbacks.onUiClick();
      this.metaCallbacks.onSignInGuest();
    });
    this.elAccountBody.querySelector('#btn-sign-out')?.addEventListener('click', () => {
      this.metaCallbacks.onUiClick();
      this.metaCallbacks.onSignOut();
    });
    this.elAccountBody.querySelector('#btn-account-continue')?.addEventListener('click', () => {
      this.metaCallbacks.onUiClick();
      this.elAccountModal.style.display = 'none';
    });
  }

  private renderPersonalStatsHtml(): string {
    const snap = this.latestSnap;
    if (!snap) return '';
    const str = getStrings(this.latestLang);
    const av = this.getAvatar();
    const photo = snap.authUser?.photoURL;
    const avatarHtml = photo
      ? `<img class="lb-avatar-img" src="${photo}" alt="" referrerpolicy="no-referrer" />`
      : `<span class="lb-avatar-fallback">${av.icon}</span>`;
    const displayName = snap.authUser?.displayName || snap.playerName || 'Player';
    const maxFruitName = getFruitName(this.latestLang, snap.highestTierEver);

    return `
      <div class="personal-stats-card">
        <div class="personal-stats-head">
          ${avatarHtml}
          <div>
            <div class="personal-stats-name">${displayName}</div>
            <div class="personal-stats-sub">${str.personalStatsTitle}</div>
          </div>
        </div>
        <div class="stats-grid">
          <div class="stat-pill"><span class="stat-pill-val">🏆 ${snap.bestScore.toLocaleString('en-US')}</span><span class="stat-pill-lbl">${str.statBest}</span></div>
          <div class="stat-pill"><span class="stat-pill-val">🎮 ${snap.runsCompleted.toLocaleString('en-US')}</span><span class="stat-pill-lbl">${str.statRuns}</span></div>
          <div class="stat-pill"><span class="stat-pill-val">${maxFruitName}</span><span class="stat-pill-lbl">${str.statMaxFruit}</span></div>
          <div class="stat-pill"><span class="stat-pill-val">📖 ${snap.discoveredTiers.length}/11</span><span class="stat-pill-lbl">${str.statBook}</span></div>
          <div class="stat-pill"><span class="stat-pill-val">🔥 ${snap.metaShop.streakDays}d</span><span class="stat-pill-lbl">${str.statStreak}</span></div>
          <div class="stat-pill"><span class="stat-pill-val">${COIN_SVG} ${snap.coins.toLocaleString('en-US')}</span><span class="stat-pill-lbl">${str.coins}</span></div>
        </div>
      </div>
      <div class="history-section-kicker">${str.recentHistoryTitle}</div>
    `;
  }

  private renderHistoryList(): void {
    const str = getStrings(this.latestLang);
    const statsHtml = this.renderPersonalStatsHtml();
    if (this.latestHistory.length === 0) {
      this.elHistoryList.innerHTML = `${statsHtml}<div class="history-empty">${str.historyEmpty}</div>`;
      return;
    }

    const runsHtml = this.latestHistory
      .map((entry, idx) => {
        const fruitName = getFruitName(this.latestLang, entry.highestTier);
        const d = new Date(entry.timestamp);
        const dateStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        const rankClass = idx === 0 ? 'badge--amber' : idx === 1 ? 'badge--green' : '';
        return `
          <div class="history-item">
            <span class="badge ${rankClass}">#${idx + 1}</span>
            <span class="history-fruit" style="${atlasIconStyle(entry.highestTier)}" title="${fruitName}"></span>
            <div class="history-meta">
              <strong class="history-score">${entry.score.toLocaleString('en-US')}</strong>
              <span class="history-sub">${fruitName} • ${dateStr}</span>
            </div>
          </div>
        `;
      })
      .join('');

    this.elHistoryList.innerHTML = `${statsHtml}${runsHtml}`;
  }

  private renderMatchComparison(comp: MatchComparisonResult): void {
    const str = getStrings(this.latestLang);
    this.elGoTopBadge.textContent = str.topPercent(comp.topPercent);
    if (comp.nextRivalName) {
      this.elGoRivalHint.textContent = str.pointsToBeat(
        comp.pointsToNextRival.toLocaleString('en-US'),
        comp.nextRivalName,
      );
      this.elGoRivalHint.className = 'badge badge--amber';
    } else {
      this.elGoRivalHint.textContent = `👑 ${str.rankTop1}`;
      this.elGoRivalHint.className = 'badge badge--green';
    }

    this.elGoCompareList.innerHTML = comp.rows
      .map((r) => {
        const rankCls = r.rank === 1 ? 'badge--amber' : r.isPlayer ? 'badge--green' : '';
        return `
          <div class="compare-row ${r.isPlayer ? 'compare-row--me' : ''}">
            <span class="badge ${rankCls}">#${r.rank}</span>
            <span class="compare-fruit" style="${atlasIconStyle(r.highestTier)}"></span>
            <span class="compare-name">${r.name}${r.isPlayer ? str.youSuffix : ''}</span>
            <strong class="compare-score">${r.score.toLocaleString('en-US')}</strong>
          </div>
        `;
      })
      .join('');
  }

  private hasMetaModalStateChanged(prev: HudSnapshot | null, next: HudSnapshot): boolean {
    if (!prev) return true;
    if (prev.coins !== next.coins) return true;
    const p = prev.metaShop;
    const n = next.metaShop;
    if (
      p.activeTheme !== n.activeTheme ||
      p.activeFrame !== n.activeFrame ||
      p.activeAvatarFrame !== n.activeAvatarFrame ||
      p.streakClaimedToday !== n.streakClaimedToday ||
      p.unlockedThemes.length !== n.unlockedThemes.length ||
      p.unlockedFrames.length !== n.unlockedFrames.length ||
      p.unlockedAvatarFrames.length !== n.unlockedAvatarFrames.length
    ) {
      return true;
    }
    return p.missions.some((m, idx) => {
      const nm = n.missions[idx];
      return !nm || m.claimed !== nm.claimed || m.progress !== nm.progress;
    });
  }

  private hasAccountModalStateChanged(prev: HudSnapshot | null, next: HudSnapshot): boolean {
    if (!prev) return true;
    if (
      prev.authConfigured !== next.authConfigured ||
      prev.cloudSyncState !== next.cloudSyncState ||
      prev.settings.language !== next.settings.language
    ) {
      return true;
    }
    const pu = prev.authUser;
    const nu = next.authUser;
    if (Boolean(pu) !== Boolean(nu)) return true;
    if (!pu || !nu) return false;
    return (
      pu.uid !== nu.uid ||
      pu.displayName !== nu.displayName ||
      pu.photoURL !== nu.photoURL ||
      pu.isAnonymous !== nu.isAnonymous
    );
  }

  public update(snap: HudSnapshot): void {
    const prevSnap = this.latestSnap;
    this.latestSnap = snap;
    if (this.elMetaModal.style.display === 'flex' && this.hasMetaModalStateChanged(prevSnap, snap)) {
      this.renderMetaBody();
    }
    this.latestHistory = snap.scoreHistory;

    if (snap.settings.language !== this.lastLang) {
      this.lastLang = snap.settings.language;
      this.applyLanguage(snap.settings.language);
    }

    const str = getStrings(this.latestLang);

    if (snap.supportsExternalLogin) {
      this.elBtnAccount.style.display = 'inline-flex';
      this.elBtnAccount.title = snap.authUser ? snap.authUser.displayName : str.accountBtn;
      if (this.elWelcomeAuthBox) {
        this.elWelcomeAuthBox.style.display = 'block';
      }
      if (snap.authUser) {
        if (this.elWelcomeAuthGuest) this.elWelcomeAuthGuest.style.display = 'none';
        if (this.elBtnWelcomeAccount) {
          this.elBtnWelcomeAccount.style.display = 'inline-flex';
          this.elBtnWelcomeAccount.textContent = `☁️ ${snap.authUser.displayName}${snap.authUser.isAnonymous ? ` (${str.guestBadge})` : ''}`;
        }
      } else {
        if (this.elWelcomeAuthGuest) {
          this.elWelcomeAuthGuest.style.display = 'flex';
          this.elWelcomeAuthGuest.querySelectorAll<HTMLButtonElement>('[data-welcome-oauth]').forEach((btn) => {
            btn.disabled = !snap.authConfigured;
          });
        }
        if (this.elBtnWelcomeAccount) this.elBtnWelcomeAccount.style.display = 'none';
      }
      this.elHistoryTabs.style.display = 'flex';
      if (this.elAccountModal.style.display !== 'none' && this.hasAccountModalStateChanged(prevSnap, snap)) {
        this.renderAccountModal();
      }
    } else {
      this.elBtnAccount.style.display = 'none';
      if (this.elWelcomeAuthBox) {
        this.elWelcomeAuthBox.style.display = 'none';
      }
      this.elHistoryTabs.style.display = 'none';
      this.elAccountModal.style.display = 'none';
    }

    if (snap.toastMessage !== this.lastToast) {
      this.lastToast = snap.toastMessage;
      if (snap.toastMessage) {
        this.elToast.textContent = snap.toastMessage;
        this.elToast.style.display = 'block';
      } else {
        this.elToast.style.display = 'none';
      }
    }

    if (snap.playerName && snap.playerName !== this.lastPlayerName) {
      this.elPlayerBadge.textContent = `${this.getAvatar().icon} ${snap.playerName}`;
      this.lastPlayerName = snap.playerName;
    }

    if (snap.score !== this.lastScore) {
      this.elScore.textContent = snap.score.toLocaleString('en-US');
      if (this.lastScore >= 0 && snap.score > this.lastScore) {
        this.elScore.classList.remove('score-num--pop');
        void this.elScore.offsetWidth;
        this.elScore.classList.add('score-num--pop');
      }
      this.lastScore = snap.score;
    }

    if (snap.bestScore !== this.lastBest) {
      this.elBest.textContent = snap.bestScore.toLocaleString('en-US');
      this.lastBest = snap.bestScore;
    }

    if (snap.coins !== this.lastCoins) {
      this.elCoins.textContent = snap.coins.toLocaleString('en-US');
      this.lastCoins = snap.coins;
    }

    if (snap.comboMultiplier !== this.lastCombo) {
      if (snap.comboMultiplier > 1) {
        this.elComboBadge.style.display = 'inline-flex';
        this.elComboBadge.textContent = `x${snap.comboMultiplier}`;
      } else {
        this.elComboBadge.style.display = 'none';
      }
      this.lastCombo = snap.comboMultiplier;
    }

    // Fever bar (cached to skip redundant DOM writes)
    const feverPct = Math.round(snap.fever.chargePercent);
    const feverKey = snap.fever.active
      ? `1_${snap.fever.remainingSec.toFixed(1)}`
      : `0_${feverPct}`;
    if (feverKey !== this.lastFeverKey) {
      this.lastFeverKey = feverKey;
      this.elFeverFill.style.width = `${feverPct}%`;
      this.elFeverCard.classList.toggle('fever-card--active', snap.fever.active);
      if (snap.fever.active) {
        this.elFeverLabel.textContent = `x2 • ${snap.fever.remainingSec.toFixed(1)}s`;
        this.elFeverLabel.className = 'badge badge--red';
      } else {
        this.elFeverLabel.textContent = `${feverPct}%`;
        this.elFeverLabel.className = 'badge badge--amber';
      }
    }

    this.latestPowerUpsState = snap.powerUps;
    const equipped = snap.powerUps.equippedPowerUps;
    const loadoutKey = `${equipped.join(',')}_${this.latestLang}`;
    if (loadoutKey !== this.lastLoadoutKey) {
      this.lastLoadoutKey = loadoutKey;
      this.lastShakeKey = '';
      this.elItemsBar.innerHTML = equipped
        .map((id) => {
          const meta = getPowerUpUiMeta(id, str, snap.powerUps);
          return `
            <button id="btn-pu-${id}" data-powerup="${id}" class="wood-btn item-btn${id === 'shake' ? ' wood-btn--primary' : ''}" type="button" title="${meta.title}">
              <span class="item-ico">${meta.svg}</span>
              <span class="item-name">${meta.name}</span>
              <span id="cost-pu-${id}" class="badge badge--amber">${meta.price}</span>
            </button>
          `;
        })
        .join('');
      this.itemButtons.clear();
      for (const id of equipped) {
        const btn = this.elItemsBar.querySelector(`#btn-pu-${id}`) as HTMLButtonElement | null;
        const cost = this.elItemsBar.querySelector(`#cost-pu-${id}`) as HTMLElement | null;
        if (btn && cost) {
          this.itemButtons.set(id, { btn, cost });
        }
      }
    }

    const itemsStateKey = `${loadoutKey}_${snap.coins}_${snap.isGameOver}_${Math.ceil(snap.dangerFreezeSec)}_${Math.ceil(snap.echoScoreSec)}_${snap.currentIsWild}_${snap.shakeCostMode}_${snap.rewardedAvailable}`;
    if (itemsStateKey !== this.lastItemsStateKey) {
      this.lastItemsStateKey = itemsStateKey;
      for (const id of equipped) {
        const refs = this.itemButtons.get(id);
        if (!refs) continue;
        if (id === 'shake') {
          const shakeKey = `${snap.shakeCostMode}_${snap.rewardedAvailable}_${this.latestLang}`;
          if (shakeKey !== this.lastShakeKey) {
            this.lastShakeKey = shakeKey;
            if (snap.shakeCostMode === 'free') {
              refs.cost.textContent = str.free;
              refs.cost.className = 'badge badge--green';
              refs.btn.disabled = false;
            } else if (snap.shakeCostMode === 'coins') {
              refs.cost.textContent = str.coinCost(snap.powerUps.shakePrice);
              refs.cost.className = 'badge badge--amber';
              refs.btn.disabled = false;
            } else {
              refs.cost.textContent = `🎬${str.watchAd}`;
              refs.cost.className = 'badge badge--amber';
              refs.btn.disabled = !snap.rewardedAvailable;
            }
          }
        } else if (id === 'freeze') {
          refs.cost.textContent =
            snap.dangerFreezeSec > 0 ? `${Math.ceil(snap.dangerFreezeSec)}s` : str.coinCost(snap.powerUps.freezePrice);
          refs.btn.disabled = snap.isGameOver || snap.dangerFreezeSec > 0 || snap.coins < snap.powerUps.freezePrice;
        } else if (id === 'shield') {
          refs.cost.textContent =
            snap.dangerFreezeSec > 0 ? `${Math.ceil(snap.dangerFreezeSec)}s` : str.coinCost(snap.powerUps.shieldPrice);
          refs.btn.disabled = snap.isGameOver || snap.dangerFreezeSec > 0 || snap.coins < snap.powerUps.shieldPrice;
        } else if (id === 'echo') {
          refs.cost.textContent =
            snap.echoScoreSec > 0 ? `${Math.ceil(snap.echoScoreSec)}s` : str.coinCost(snap.powerUps.echoPrice);
          refs.btn.disabled = snap.isGameOver || snap.echoScoreSec > 0 || snap.coins < snap.powerUps.echoPrice;
        } else if (id === 'wild') {
          refs.cost.textContent = snap.currentIsWild ? 'ON' : str.coinCost(snap.powerUps.wildPrice);
          refs.btn.disabled = snap.isGameOver || snap.currentIsWild || snap.coins < snap.powerUps.wildPrice;
        } else {
          const meta = getPowerUpUiMeta(id, str, snap.powerUps);
          refs.cost.textContent = str.coinCost(meta.price);
          refs.btn.disabled = snap.isGameOver || snap.coins < meta.price;
        }
      }
    }

    this.elFloatingGift.style.display = snap.floatingGiftVisible && !snap.isGameOver ? 'inline-flex' : 'none';

    this.syncAvatarVisuals(snap.metaShop.activeAvatarFrame, snap.authUser?.photoURL ?? null);
    if (snap.dangerFreezeSec > 0) {
      this.elModeHudPill.textContent = str.hudFreezePill(Math.ceil(snap.dangerFreezeSec));
      this.elModeHudPill.style.display = 'inline-block';
    } else if (snap.gameMode === 'challenge') {
      const ch = snap.challenge;
      const condTxt =
        ch.kind === 'time' ? `⏱️${Math.ceil(ch.timeLeftSec)}s` : `🎯${ch.targetValue.toLocaleString()}`;
      const betTxt = ch.betCoins > 0 ? str.betTextFormat(ch.betCoins) : '';
      this.elModeHudPill.textContent = `${condTxt} | ${ch.opponentAvatar} ${ch.opponentName} (${ch.opponentDifficulty}): ${ch.opponentScore.toLocaleString()}${betTxt}`;
      this.elModeHudPill.style.display = 'inline-block';
    } else if (snap.gameMode === 'blitz') {
      const totalSec = Math.ceil(snap.blitzTimeLeftSec);
      const mins = Math.floor(totalSec / 60);
      const secs = String(totalSec % 60).padStart(2, '0');
      this.elModeHudPill.textContent = `⚡ ${mins}:${secs} (x1.5)`;
      this.elModeHudPill.style.display = 'inline-block';
    } else if (snap.gameMode === 'daily') {
      const statusTxt = snap.dailyCompleted ? str.hudDailyDone : str.hudDailyDrops(snap.dropsUsedInRun, snap.dailyMaxDrops);
      this.elModeHudPill.textContent = str.hudDailyPill(statusTxt, getFruitName(this.latestLang, snap.dailyTargetTier));
      this.elModeHudPill.style.display = 'inline-block';
    } else {
      this.elModeHudPill.style.display = 'none';
    }

    if (snap.nextTier !== this.lastNextTier) {
      this.renderAtlasOrb(this.elNext1, snap.nextTier);
      this.elNext1Name.textContent = getFruitName(this.latestLang, snap.nextTier);
      this.lastNextTier = snap.nextTier;
    }
    if (snap.afterNextTier !== this.lastAfterNextTier) {
      this.renderAtlasOrb(this.elNext2, snap.afterNextTier);
      this.lastAfterNextTier = snap.afterNextTier;
    }

    if (snap.highestTier !== this.lastHighestTier) {
      for (let i = 0; i < this.elEvoItems.length; i++) {
        const tierNum = i + 1;
        this.elEvoItems[i]!.classList.toggle('evo-item--reached', tierNum <= snap.highestTier);
        this.elEvoItems[i]!.classList.toggle('evo-item--current', tierNum === snap.highestTier);
      }
      this.lastHighestTier = snap.highestTier;
    }

    if (snap.settings.leftHanded !== this.lastLeftHanded) {
      this.elShell.classList.toggle('game-shell--left-handed', snap.settings.leftHanded);
      this.lastLeftHanded = snap.settings.leftHanded;
    }

    // Game Over modal + Revive & x2 Coins dynamic state
    if (snap.isGameOver) {
      this.elGoScore.textContent = snap.score.toLocaleString('en-US');
      this.elGoBest.textContent = snap.bestScore.toLocaleString('en-US');
      this.elGoCoins.textContent = snap.lastEndGameCoins.toLocaleString('en-US');
      this.elGoFruitName.textContent = getFruitName(this.latestLang, snap.highestTier);
      this.elGoFruitIcon.setAttribute('style', atlasIconStyle(snap.highestTier));

      const canRevive = snap.gameMode !== 'blitz' && snap.powerUps.revivesLeft > 0 && snap.rewardedAvailable;
      this.elBtnRevive.style.display = snap.gameMode !== 'blitz' && snap.powerUps.revivesLeft > 0 ? 'inline-flex' : 'none';
      this.elBtnRevive.disabled = !canRevive;

      this.elBtnDoubleCoins.disabled = snap.powerUps.endCoinsDoubled || !snap.rewardedAvailable;
      if (snap.powerUps.endCoinsDoubled) {
        this.elBtnDoubleCoins.innerHTML = `✅ <span>${str.doubledDone}</span>`;
      } else {
        this.elBtnDoubleCoins.innerHTML = `✨ <span>${str.doubleCoinsAd}</span>`;
      }

      if (!this.lastGameOver) {
        if (snap.lastMatchComparison) {
          this.renderMatchComparison(snap.lastMatchComparison);
        }
        this.elGameOverModal.style.display = 'flex';
      }
    } else if (this.lastGameOver) {
      this.elGameOverModal.style.display = 'none';
    }
    this.lastGameOver = snap.isGameOver;
  }
}
