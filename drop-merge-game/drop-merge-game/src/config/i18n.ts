export type LanguageCode = 'en' | 'ru' | 'vi' | 'zh';

export const SUPPORTED_LANGUAGES: readonly { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'ru', label: 'RU' },
  { code: 'vi', label: 'VI' },
  { code: 'zh', label: '中文' },
] as const;

export function normalizeLanguage(raw: string | null | undefined): LanguageCode {
  if (!raw) return 'en';
  const lower = raw.toLowerCase().trim();
  if (lower.startsWith('zh')) return 'zh'; // maps zh, zh-CN, zh-Hans, zh-TW, zh-HK -> zh
  if (lower.startsWith('ru')) return 'ru';
  if (lower.startsWith('vi')) return 'vi';
  return 'en';
}

export function detectBrowserLanguage(): LanguageCode {
  if (typeof navigator === 'undefined') return 'en';
  return normalizeLanguage(navigator.language || navigator.languages?.[0]);
}

export interface TranslationStrings {
  readonly score: string;
  readonly best: string;
  readonly fever: string;
  readonly next: string;
  readonly then: string;
  readonly evolution: string;
  readonly coins: string;
  readonly shake: string;
  readonly free: string;
  readonly watchAd: string;
  readonly settings: string;
  readonly restart: string;
  readonly topHistory: string;
  readonly close: string;
  readonly continuePlay: string;
  readonly playerName: string;
  readonly sfx: string;
  readonly bgm: string;
  readonly language: string;
  readonly quality: string;
  readonly qualityHigh: string;
  readonly qualityMed: string;
  readonly qualityLow: string;
  readonly showTierNumbers: string;
  readonly reduceShake: string;
  readonly leftHanded: string;
  readonly smartMagnet: string;
  readonly aimGuide: string;
  readonly ambientEffects: string;
  readonly exitToMenu: string;
  readonly welcomeSub: string;
  readonly welcomePlaceholder: string;
  readonly randomName: string;
  readonly startPlay: string;
  readonly gameOver: string;
  readonly highestFruit: string;
  readonly earnedCoins: string;
  readonly doubleCoinsAd: string;
  readonly doubledDone: string;
  readonly reviveAd: string;
  readonly playAgain: string;
  readonly rivalCompare: string;
  readonly rankTop1: string;
  readonly pointsToBeat: (pts: string, name: string) => string;
  readonly youSuffix: string;
  readonly topPercent: (pct: number) => string;
  readonly historyTitle: string;
  readonly historyEmpty: string;
  readonly tutorialDrag: string;
  readonly tutorialMerge: string;
  readonly discoveryNew: (fruitName: string, bonus: number) => string;
  readonly adUnavailable: string;
  readonly adSkipped: string;
  readonly mockAdTitle: string;
  readonly mockAdSub: string;
  readonly mockAdComplete: string;
  readonly mockAdCloseEarly: string;
  readonly fruitNames: readonly string[];
  // Power-ups & HUD
  readonly powerBomb: string;
  readonly powerBombTitle: string;
  readonly powerBombDesc: string;
  readonly powerUpgrade: string;
  readonly powerUpgradeTitle: string;
  readonly powerUpgradeDesc: string;
  readonly powerFreeze: string;
  readonly powerFreezeTitle: string;
  readonly powerFreezeDesc: string;
  readonly powerWild: string;
  readonly powerWildTitle: string;
  readonly powerWildDesc: string;
  readonly powerShakeTitle: string;
  readonly powerShakeDesc: string;
  readonly coinCost: (n: number) => string;
  readonly floatingGiftBadge: string;
  // Toasts
  readonly toastNeedCoinsBomb: (price: number) => string;
  readonly toastBombCleared: (count: number) => string;
  readonly toastNeedCoinsUpgrade: (price: number) => string;
  readonly toastNoFruitToUpgrade: string;
  readonly toastUpgradedTier: (tier: number) => string;
  readonly toastChestOpened: string;
  readonly toastFloatingGift: string;
  readonly toastAlreadyWild: string;
  readonly toastNeedCoinsWild: (price: number) => string;
  readonly toastWildActivated: string;
  readonly toastNeedCoinsFreeze: (price: number) => string;
  readonly toastFreezeActivated: string;
  readonly toastStreakClaimed: (reward: number) => string;
  readonly toastMissionClaimed: (reward: number) => string;
  readonly toastNeedCoinsTheme: string;
  readonly toastThemeBought: string;
  readonly toastThemeChanged: string;
  readonly toastNeedCoinsFrame: string;
  readonly toastFrameBought: string;
  readonly toastFrameChanged: string;
  readonly toastNeedCoinsAvatar: string;
  readonly toastAvatarBought: string;
  readonly toastAvatarChanged: string;
  readonly toastBetFallback: string;
  readonly betTextFormat: (bet: number) => string;
  readonly toastDuelStart: (avatar: string, name: string, diff: string, betText: string) => string;
  readonly toastDailyCompleted: string;
  readonly toastWildSpawned: string;
  readonly toastDuelWin: (avatar: string, name: string, coins: number) => string;
  readonly toastDuelDraw: (avatar: string, name: string, coins: number) => string;
  readonly toastDuelLose: (avatar: string, name: string, diff: string) => string;
  // Modals, MetaShop, Guide, Legal
  readonly confirmResetData: string;
  readonly privacyText: string;
  readonly termsText: string;
  readonly owned: string;
  readonly inUse: string;
  readonly selectItem: string;
  readonly skinFruitLabel: string;
  readonly jarFrameLabel: string;
  readonly avatarFrameLabel: string;
  readonly sectionAvatarFrames: string;
  readonly sectionFruitThemes: string;
  readonly sectionJarFrames: string;
  readonly sectionDailyStreak: (day: number) => string;
  readonly streakCount: (days: number) => string;
  readonly streakDay7Hint: string;
  readonly claimed: string;
  readonly claimCoins: (n: number) => string;
  readonly sectionRewardChest: string;
  readonly rewardChestTitle: string;
  readonly rewardChestSub: string;
  readonly openChestBtn: string;
  readonly sectionTodayMissions: string;
  readonly missionReward: (n: number) => string;
  readonly sectionQuickGuide: string;
  readonly guideDropTitle: string;
  readonly guideDropDesc: string;
  readonly guideFeverTitle: string;
  readonly guideFeverDesc: string;
  readonly sectionPowerUps: string;
  readonly pointsUnit: string;
  readonly hudFreezePill: (sec: number) => string;
  readonly hudDailyDone: string;
  readonly hudDailyDrops: (used: number, max: number) => string;
  readonly hudDailyPill: (status: string, targetFruit: string) => string;
  readonly hudDuelPill: (avatar: string, name: string, oppScore: string, betText: string) => string;
  readonly duelDifficulties: readonly [string, string, string, string];
  readonly botNames: readonly string[];
  readonly missionTitles: Record<'merge15' | 'fever1' | 'score2000', string>;
  readonly themeNames: Record<'fruits' | 'cosmic' | 'cats' | 'bakery' | 'gems', string>;
  readonly frameNames: Record<'wood' | 'crystal' | 'marble' | 'neon', string>;
  readonly avatarFrameNames: Record<'none' | 'gold' | 'cyan' | 'crimson' | 'rainbow', string>;
  readonly legalTitle: string;
  readonly btnLegalPrivacy: string;
  readonly btnDeleteData: string;
  readonly btnUseNow: string;
  readonly avatarPickerTitle: string;
  readonly btnRandom: string;
  readonly metaModalTitle: string;
  readonly tabSkin: string;
  readonly tabMissions: string;
  readonly tabBook: string;
  readonly tabGuide: string;
  readonly costLabel: (costText: string) => string;
  // Phase 3: Auth, Cloud Sync & Global Leaderboard
  readonly accountBtn: string;
  readonly signInTitle: string;
  readonly signInSubtitle: string;
  readonly signInGoogle: string;
  readonly signInFacebook: string;
  readonly signInX: string;
  readonly signInApple: string;
  readonly signInGuest: string;
  readonly welcomeCloudCta: string;
  readonly continueBtn: string;
  readonly personalStatsTitle: string;
  readonly statBest: string;
  readonly statRuns: string;
  readonly statMaxFruit: string;
  readonly statBook: string;
  readonly statStreak: string;
  readonly recentHistoryTitle: string;
  readonly powerSwap: string;
  readonly powerMagnet: string;
  readonly powerSwapTitle: string;
  readonly powerSwapDesc: string;
  readonly powerMagnetTitle: string;
  readonly powerMagnetDesc: string;
  readonly toastNeedCoinsSwap: (price: number) => string;
  readonly toastSwapUsed: string;
  readonly toastNeedCoinsMagnet: (price: number) => string;
  readonly toastMagnetMerged: (fruit: string) => string;
  readonly toastNoMagnetPair: string;
  readonly bookMergeCount: (n: number) => string;
  readonly bookBonusClaimed: string;
  readonly bookFirstBonus: (coins: number) => string;
  readonly signOutBtn: string;
  readonly powerSnipe: string;
  readonly powerSnipeTitle: string;
  readonly powerSnipeDesc: string;
  readonly powerVortex: string;
  readonly powerVortexTitle: string;
  readonly powerVortexDesc: string;
  readonly powerClone: string;
  readonly powerCloneTitle: string;
  readonly powerCloneDesc: string;
  readonly powerFever: string;
  readonly powerFeverTitle: string;
  readonly powerFeverDesc: string;
  readonly powerPurge: string;
  readonly powerPurgeTitle: string;
  readonly powerPurgeDesc: string;
  readonly toastNeedCoinsGeneric: (price: number) => string;
  readonly toastSnipeUsed: (fruit: string) => string;
  readonly toastNoVortexPair: string;
  readonly toastVortexUsed: string;
  readonly toastNoFruitToClone: string;
  readonly toastCloneUsed: (fruit: string) => string;
  readonly toastFeverTriggered: string;
  readonly toastFeverExtended: string;
  readonly toastPurgeUsed: (count: number, fruit: string) => string;
  readonly powerGravity: string;
  readonly powerGravityTitle: string;
  readonly powerGravityDesc: string;
  readonly powerCrown: string;
  readonly powerCrownTitle: string;
  readonly powerCrownDesc: string;
  readonly powerPrism: string;
  readonly powerPrismTitle: string;
  readonly powerPrismDesc: string;
  readonly powerEcho: string;
  readonly powerEchoTitle: string;
  readonly powerEchoDesc: string;
  readonly powerShield: string;
  readonly powerShieldTitle: string;
  readonly powerShieldDesc: string;
  readonly toastGravityUsed: string;
  readonly toastNoCrownTarget: string;
  readonly toastCrownUsed: (count: number) => string;
  readonly toastNoPrismTarget: string;
  readonly toastPrismUsed: (count: number, fruit: string) => string;
  readonly toastEchoUsed: string;
  readonly toastShieldUsed: string;
  readonly loadoutBtn: string;
  readonly loadoutTitle: string;
  readonly loadoutSubtitle: string;
  readonly loadoutCount: (count: number, max: number) => string;
  readonly loadoutMaxReached: (max: number) => string;
  readonly loadoutMinOne: string;
  readonly loadoutSave: string;
  readonly loadoutReset: string;
  readonly syncStatusSynced: string;
  readonly syncStatusSyncing: string;
  readonly syncStatusOffline: string;
  readonly syncStatusLocalOnly: string;
  readonly guestBadge: string;
  readonly toastSignedIn: (name: string) => string;
  readonly toastSignedOut: string;
  readonly toastAuthError: string;
  readonly toastAuthAccountExists: string;
  readonly toastAuthUnauthorizedDomain: string;
  readonly toastAuthProviderDisabled: string;
  readonly toastAuthPopupClosed: string;
  readonly tabLocalTop: string;
  readonly tabGlobalTop: string;
  readonly globalRankLabel: (rank: number) => string;
  readonly globalLeaderboardEmpty: string;
}

const DICT: Record<LanguageCode, TranslationStrings> = {
  en: {
    score: 'SCORE',
    best: 'Best',
    fever: 'FEVER',
    next: 'NEXT',
    then: 'Then',
    evolution: 'EVOLUTION',
    coins: 'Coins',
    shake: 'Shake',
    free: 'FREE',
    watchAd: 'AD',
    settings: 'Settings',
    restart: 'Restart',
    topHistory: 'Top',
    close: 'Close',
    continuePlay: 'Continue',
    playerName: 'Player Name',
    sfx: 'Sound (SFX)',
    bgm: 'Music (BGM)',
    language: 'Language',
    quality: 'Graphics Quality',
    qualityHigh: 'High',
    qualityMed: 'Med',
    qualityLow: 'Low',
    showTierNumbers: 'Show Tier Numbers (Colorblind)',
    reduceShake: 'Reduce Screen Shake',
    leftHanded: 'Left-Handed Layout',
    smartMagnet: 'Smart Magnetic Nudge',
    aimGuide: 'Aim Guide Line',
    ambientEffects: 'Background Effects',
    exitToMenu: '🚪 Exit',
    welcomeSub: 'Enter your name to save records & compare with other players!',
    welcomePlaceholder: 'Leave empty for a random name...',
    randomName: 'Random',
    startPlay: 'Play',
    gameOver: 'GAME OVER',
    highestFruit: 'Highest Fruit',
    earnedCoins: 'Earned',
    doubleCoinsAd: 'x2 Coins (Ad)',
    doubledDone: 'Coins x2!',
    reviveAd: 'Revive (Clear 40%)',
    playAgain: 'Play Again',
    rivalCompare: 'RANDOM RIVALS',
    rankTop1: 'Rank #1 in group!',
    pointsToBeat: (pts, name) => `${pts} pts to beat ${name}`,
    youSuffix: ' (You)',
    topPercent: (pct) => `Top ${pct}%`,
    historyTitle: 'High Score History',
    historyEmpty: 'No saved runs yet. Finish a game or restart to record your score!',
    tutorialDrag: 'Drag to aim • Release to drop!',
    tutorialMerge: 'Same fruits merge!',
    discoveryNew: (fruit, bonus) => `NEW ${fruit}! +${bonus} Coins`,
    adUnavailable: 'No ad available right now. Try again later!',
    adSkipped: 'Watch the full ad to claim your reward!',
    mockAdTitle: 'Sponsored Video (Mock Ad)',
    mockAdSub: 'Local test mode — simulate full watch or early close.',
    mockAdComplete: 'Claim Reward',
    mockAdCloseEarly: 'Close Early',
    fruitNames: [
      'Blueberry', 'Cherry', 'Kiwi', 'Lemon', 'Plum',
      'Orange', 'Peach', 'Green Pear', 'Pineapple', 'Coconut', 'Mega Melon',
    ],
    powerBomb: 'Bomb',
    powerBombTitle: 'Clear small fruits',
    powerBombDesc: 'Destroys up to 5 small fruits (tier 1–3) inside the jar.',
    powerUpgrade: 'Upgrade',
    powerUpgradeTitle: 'Upgrade highest fruit',
    powerUpgradeDesc: 'Upgrades the highest fruit (below tier 11) by +1 tier.',
    powerFreeze: 'Freeze',
    powerFreezeTitle: 'Freeze danger line',
    powerFreezeDesc: 'Pauses the danger line countdown for 12 seconds.',
    powerWild: 'Wild',
    powerWildTitle: 'Rainbow Wild Orb',
    powerWildDesc: 'Turns your held fruit into a Wild Orb that merges with any fruit it touches.',
    powerShakeTitle: 'Shake jar (First free / 60)',
    powerShakeDesc: 'Shakes the jar so stuck fruits collide and merge.',
    coinCost: (n) => `${n} Coins`,
    floatingGiftBadge: '🎁 +20 Coins',
    toastNeedCoinsBomb: (p) => `Need ${p} Coins for Bomb!`,
    toastBombCleared: (c) => `💣 Cleared ${c} small fruits!`,
    toastNeedCoinsUpgrade: (p) => `Need ${p} Coins to Upgrade!`,
    toastNoFruitToUpgrade: 'No fruit available to upgrade!',
    toastUpgradedTier: (t) => `⬆️ Upgraded to Tier ${t}!`,
    toastChestOpened: '🎁 Chest opened! +50 Coins!',
    toastFloatingGift: '🎁 Claimed +20 Coins from Floating Gift!',
    toastAlreadyWild: '🌈 Current fruit is already a Wild Orb!',
    toastNeedCoinsWild: (p) => `Need ${p} Coins for Wild Orb!`,
    toastWildActivated: '🌈 Turned into Rainbow Wild Orb!',
    toastNeedCoinsFreeze: (p) => `Need ${p} Coins to Freeze danger line!`,
    toastFreezeActivated: '❄️ Danger line frozen for 12s!',
    toastStreakClaimed: (r) => `🔥 Daily check-in +${r} Coins!`,
    toastMissionClaimed: (r) => `🎯 Mission completed +${r} Coins!`,
    toastNeedCoinsTheme: 'Not enough Coins to unlock this theme!',
    toastThemeBought: '🛍️ Purchased & equipped new theme!',
    toastThemeChanged: '✨ Equipped fruit theme!',
    toastNeedCoinsFrame: 'Not enough Coins to unlock this frame!',
    toastFrameBought: '🛍️ Purchased & equipped new frame!',
    toastFrameChanged: '✨ Equipped jar frame!',
    toastNeedCoinsAvatar: 'Not enough Coins to unlock this avatar border!',
    toastAvatarBought: '✨ Purchased & equipped glowing border!',
    toastAvatarChanged: '✨ Equipped avatar border!',
    toastBetFallback: 'Not enough Coins to bet, switched to 0 Coins!',
    betTextFormat: (bet) => ` • Bet ${bet} Coins`,
    toastDuelStart: (a, n, d, b) => `⚔️ Rival: ${a} ${n} (${d})${b}`,
    toastDailyCompleted: '🎯 Daily Challenge completed! +50 Coins!',
    toastWildSpawned: '🌈 Rainbow Wild Orb appeared!',
    toastDuelWin: (a, n, c) => `🏆 Beat ${a} ${n}! +${c} Coins!`,
    toastDuelDraw: (a, n, c) => `🤝 Draw with ${a} ${n}! +${c} Coins!`,
    toastDuelLose: (a, n, d) => `💥 ${a} ${n} (${d}) won!`,
    confirmResetData: 'Erase all records, Coins and local data?',
    privacyText: 'Privacy Policy: Juicy Drop stores your records, Coins and settings locally in your browser/device.',
    termsText: 'Terms of Use: This game is for free entertainment. Rewarded ads are completely optional.',
    owned: 'Owned',
    inUse: 'Equipped',
    selectItem: 'Select',
    skinFruitLabel: 'Fruit Skin',
    jarFrameLabel: 'Jar Frame',
    avatarFrameLabel: 'Glowing Avatar Border',
    sectionAvatarFrames: '✨ Glowing Avatar Borders',
    sectionFruitThemes: '🎨 Fruit Themes',
    sectionJarFrames: '🖼️ Jar Frames',
    sectionDailyStreak: (d) => `🔥 Daily Check-In (Day ${d}/7)`,
    streakCount: (d) => `${d}-day streak`,
    streakDay7Hint: 'Day 7 grants 150 Coins!',
    claimed: 'Claimed',
    claimCoins: (n) => `Claim +${n} Coins`,
    sectionRewardChest: '🎁 Ad Reward Chest',
    rewardChestTitle: 'Treasure Chest (+50 Coins)',
    rewardChestSub: 'Watch a rewarded ad to open the chest now',
    openChestBtn: 'Watch Ad (+50)',
    sectionTodayMissions: '🎯 Today\'s Missions',
    missionReward: (n) => `Reward: ${n} Coins`,
    sectionQuickGuide: '🎮 Quick Guide',
    guideDropTitle: 'Drop & Merge Fruits',
    guideDropDesc: 'Move mouse or finger to aim, release to merge matching fruits.',
    guideFeverTitle: 'Combo & Fever x2',
    guideFeverDesc: 'Merge within 1.5s to chain combos up to x8 and fill Fever for x2 score!',
    sectionPowerUps: '🧰 Power-Ups',
    pointsUnit: 'pts',
    hudFreezePill: (s) => `❄️ Frozen ${s}s`,
    hudDailyDone: '✅ Done',
    hudDailyDrops: (u, m) => `Drop ${u}/${m}`,
    hudDailyPill: (st, fr) => `📅 ${st} • ${fr}`,
    hudDuelPill: (a, n, sc, b) => `⚔️ ${a} ${n}: ${sc}${b}`,
    duelDifficulties: ['Easy', 'Medium', 'Hard', 'Insane'],
    botNames: [
      'Chill Panda', 'Dreamy Frog', 'Busy Bee', 'Speedy Fox', 'Lucky Cat', 'Blue Shark',
      'Golden Lion', 'Shadow Ninja', 'Fire Phoenix', 'Storm Dragon', 'Pixel King', 'Supreme Bot',
    ],
    missionTitles: {
      merge15: 'Merge fruits 15 times',
      fever1: 'Trigger Fever 1 time',
      score2000: 'Reach 2,000 points in 1 run',
    },
    themeNames: {
      fruits: 'Fresh Fruits',
      cosmic: 'Cosmic Planets',
      cats: 'Cute Cats',
      bakery: 'Sweet Bakery',
      gems: 'Crystal Gems',
    },
    frameNames: {
      wood: 'Honey Wood Jar',
      crystal: 'Cream Crystal Jar',
      marble: 'Golden Marble',
      neon: 'Neon Spaceship',
    },
    avatarFrameNames: {
      none: 'Basic Border',
      gold: 'Golden Aura',
      cyan: 'Frost Neon',
      crimson: 'Crimson Flame',
      rainbow: 'VIP Rainbow',
    },
    legalTitle: '🔒 Privacy & Terms',
    btnLegalPrivacy: '🔒 Privacy & Terms',
    btnDeleteData: '🗑️ Erase Data',
    btnUseNow: 'Use Now',
    avatarPickerTitle: '🎭 Choose Avatar (30)',
    btnRandom: '🎲 Random',
    metaModalTitle: '🛍️ Shop & Book',
    tabSkin: '🛍️ Skins',
    tabMissions: '🎯 Missions',
    tabBook: '📖 Book',
    tabGuide: '❓ Guide',
    costLabel: (c) => `Cost: ${c}`,
    accountBtn: 'Account',
    signInTitle: 'Cloud Account & Sync',
    signInSubtitle: 'Sign in to sync coins, skins & best scores across devices.',
    signInGoogle: 'Continue with Google',
    signInFacebook: 'Continue with Facebook',
    signInX: 'Continue with X',
    signInApple: 'Continue with Apple',
    signInGuest: 'Play as Guest (Cloud)',
    welcomeCloudCta: 'Sign in to restore & save cloud progress',
    continueBtn: 'Continue',
    personalStatsTitle: 'Personal Stats',
    statBest: 'Best',
    statRuns: 'Runs',
    statMaxFruit: 'Best Fruit',
    statBook: 'Discovery',
    statStreak: 'Streak',
    recentHistoryTitle: 'Recent Runs',
    powerSwap: 'Swap',
    powerMagnet: 'Magnet',
    powerSwapTitle: 'Swap Fruit',
    powerSwapDesc: 'Swap your held fruit with the next one in queue.',
    powerMagnetTitle: 'Magnet Merge',
    powerMagnetDesc: 'Pull & merge the closest pair of matching fruits on board.',
    toastNeedCoinsSwap: (p) => `Need ${p} Coins for Swap!`,
    toastSwapUsed: '🔄 Swapped held fruit!',
    toastNeedCoinsMagnet: (p) => `Need ${p} Coins for Magnet!`,
    toastMagnetMerged: (f) => `🧲 Magnet merged into ${f}!`,
    toastNoMagnetPair: '🧲 No matching pair on board yet!',
    bookMergeCount: (n) => `${n} merged`,
    bookBonusClaimed: '✓ Claimed',
    bookFirstBonus: (c) => `🎁 +${c}`,
    signOutBtn: 'Sign Out',
    powerSnipe: 'Snipe',
    powerSnipeTitle: 'Precision Snipe',
    powerSnipeDesc: 'Remove the highest small fruit (tier ≤ 5) near the danger line.',
    powerVortex: 'Vortex',
    powerVortexTitle: 'Combo Vortex',
    powerVortexDesc: 'Pull matching fruits closer together to spark natural merges.',
    powerClone: 'Clone',
    powerCloneTitle: 'Tier Clone',
    powerCloneDesc: 'Transform your held fruit to match the highest fruit (< 11) in the jar.',
    powerFever: 'Fever',
    powerFeverTitle: 'Fever Boost',
    powerFeverDesc: 'Trigger Fever Mode (2x score) instantly or extend it by +5s.',
    powerPurge: 'Purge',
    powerPurgeTitle: 'Tier Purge',
    powerPurgeDesc: 'Clear all fruits of the lowest tier currently in the jar.',
    toastNeedCoinsGeneric: (p) => `Need ${p} Juicy Coins to use this item!`,
    toastSnipeUsed: (f) => `🎯 Sniped ${f} near the top!`,
    toastNoVortexPair: 'Need at least 2 fruits in the jar for Vortex!',
    toastVortexUsed: '🌀 Vortex pulled matching fruits together!',
    toastNoFruitToClone: 'No eligible fruit in the jar to clone!',
    toastCloneUsed: (f) => `🪞 Cloned held fruit into ${f}!`,
    toastFeverTriggered: '🔥 Fever Boost activated (2x Score)!',
    toastFeverExtended: '🔥 Fever Mode extended +5s!',
    toastPurgeUsed: (n, f) => `✨ Purged ${n}× ${f} from the jar!`,
    powerGravity: 'Crush',
    powerGravityTitle: 'Gravity Crush (80 Coins)',
    powerGravityDesc: 'Packs loose fruits tightly downward to open top space.',
    powerCrown: 'Crown',
    powerCrownTitle: 'Twin Crown (140 Coins)',
    powerCrownDesc: 'Upgrades up to 2 top fruits (< Lv.11) by +1 tier.',
    powerPrism: 'Prism',
    powerPrismTitle: 'Prism Shift (110 Coins)',
    powerPrismDesc: 'Transforms up to 3 small fruits into your held fruit.',
    powerEcho: 'x2 Score',
    powerEchoTitle: 'Echo x2 Score (95 Coins)',
    powerEchoDesc: 'Doubles all merge points for 10s (stacks with Fever).',
    powerShield: 'Shield',
    powerShieldTitle: 'Safety Shield (100 Coins)',
    powerShieldDesc: 'Pushes top fruits down and guards danger line for 12s.',
    toastGravityUsed: '⬇️ Gravity Crush! Fruits packed tightly.',
    toastNoCrownTarget: '👑 No fruits under Lv.11 to upgrade.',
    toastCrownUsed: (n) => `👑 Crown upgraded ${n} top fruit(s)!`,
    toastNoPrismTarget: '🔮 No small fruits available to transmute.',
    toastPrismUsed: (n, f) => `🔮 Prism shifted ${n} fruit(s) into ${f}!`,
    toastEchoUsed: '🔊 Echo x2 Score active for 10s!',
    toastShieldUsed: '🛡️ Safety Shield active for 12s!',
    loadoutBtn: 'Loadout',
    loadoutTitle: 'Item Loadout',
    loadoutSubtitle: 'Choose up to 5 support items to bring into every match.',
    loadoutCount: (c, m) => `Equipped: ${c}/${m}`,
    loadoutMaxReached: (m) => `You can equip at most ${m} items!`,
    loadoutMinOne: 'Keep at least 1 item equipped!',
    loadoutSave: 'Save Loadout',
    loadoutReset: 'Default (5)',
    syncStatusSynced: 'Synced just now',
    syncStatusSyncing: 'Syncing...',
    syncStatusOffline: 'Offline (saved locally)',
    syncStatusLocalOnly: 'Local save only (configure .env for Cloud)',
    guestBadge: 'Guest',
    toastSignedIn: (name) => `Signed in as ${name}`,
    toastSignedOut: 'Signed out',
    toastAuthError: 'Sign-in failed. Please try again.',
    toastAuthAccountExists: 'This email is already linked to another login method. Please sign in with that method first.',
    toastAuthUnauthorizedDomain: 'Current domain is not authorized in Firebase Console.',
    toastAuthProviderDisabled: 'This sign-in provider is not enabled on Firebase yet.',
    toastAuthPopupClosed: 'Sign-in popup was closed before completing.',
    tabLocalTop: '🏆 Local',
    tabGlobalTop: '🌍 Global Top 50',
    globalRankLabel: (rank) => `Your Global Rank: #${rank}`,
    globalLeaderboardEmpty: 'No global scores yet. Sign in & complete a run!',
  },
  ru: {
    score: 'СЧЁТ',
    best: 'Рекорд',
    fever: 'ЖАРА',
    next: 'ДАЛЕЕ',
    then: 'Потом',
    evolution: 'ЭВОЛЮЦИЯ',
    coins: 'Монеты',
    shake: 'Тряска',
    free: 'БЕСПЛ.',
    watchAd: 'РЕКЛ.',
    settings: 'Настройки',
    restart: 'Заново',
    topHistory: 'Топ',
    close: 'Закрыть',
    continuePlay: 'Продолжить',
    playerName: 'Имя игрока',
    sfx: 'Звуки (SFX)',
    bgm: 'Музыка (BGM)',
    language: 'Язык',
    quality: 'Качество графики',
    qualityHigh: 'Выс.',
    qualityMed: 'Сред.',
    qualityLow: 'Низ.',
    showTierNumbers: 'Номера уровней (дальтонизм)',
    reduceShake: 'Уменьшить тряску',
    leftHanded: 'Режим для левши',
    smartMagnet: 'Умный магнит',
    aimGuide: 'Линия прицела',
    ambientEffects: 'Эффекты фона',
    exitToMenu: '🚪 Выход',
    welcomeSub: 'Введите имя, чтобы сохранять рекорды и сравнивать результаты!',
    welcomePlaceholder: 'Оставьте пустым для случайного...',
    randomName: 'Случайное',
    startPlay: 'Играть',
    gameOver: 'ИГРА ОКОНЧЕНА',
    highestFruit: 'Макс. фрукт',
    earnedCoins: 'Награда',
    doubleCoinsAd: 'x2 Монет (Рекл.)',
    doubledDone: 'Монеты x2!',
    reviveAd: 'Возродить (−40%)',
    playAgain: 'Играть снова',
    rivalCompare: 'СЛУЧАЙНЫЕ СОПЕРНИКИ',
    rankTop1: '№1 в этой группе!',
    pointsToBeat: (pts, name) => `Ещё ${pts} до ${name}`,
    youSuffix: ' (Вы)',
    topPercent: (pct) => `Топ ${pct}%`,
    historyTitle: 'История рекордов',
    historyEmpty: 'Пока нет сохранённых игр. Завершите партию для записи рекорда!',
    tutorialDrag: 'Тяните и отпускайте!',
    tutorialMerge: 'Одинаковые сливаются!',
    discoveryNew: (fruit, bonus) => `НОВЫЙ: ${fruit}! +${bonus}`,
    adUnavailable: 'Реклама временно недоступна.',
    adSkipped: 'Досмотрите рекламу для награды!',
    mockAdTitle: 'Тестовая реклама (Mock)',
    mockAdSub: 'Локальный режим — проверьте награду или раннее закрытие.',
    mockAdComplete: 'Получить награду',
    mockAdCloseEarly: 'Закрыть рано',
    fruitNames: [
      'Черника', 'Вишня', 'Киви', 'Лимон', 'Слива',
      'Апельсин', 'Персик', 'Груша', 'Ананас', 'Кокос', 'Мега Арбуз',
    ],
    powerBomb: 'Бомба',
    powerBombTitle: 'Убрать мелкие фрукты',
    powerBombDesc: 'Удаляет до 5 мелких фруктов (ур. 1–3) из банки.',
    powerUpgrade: 'Апгрейд',
    powerUpgradeTitle: 'Улучшить фрукт',
    powerUpgradeDesc: 'Повышает самый крупный фрукт (ниже 11 ур.) на +1 уровень.',
    powerFreeze: 'Заморозка',
    powerFreezeTitle: 'Заморозить линию',
    powerFreezeDesc: 'Останавливает таймер опасной линии на 12 секунд.',
    powerWild: 'Джокер',
    powerWildTitle: 'Радужный шар',
    powerWildDesc: 'Превращает фрукт в руке в Wild Orb — сливается с любым фруктом.',
    powerShakeTitle: 'Тряска (1-я бесплатно / 60)',
    powerShakeDesc: 'Встряхивает банку, чтобы застрявшие фрукты столкнулись.',
    coinCost: (n) => `${n} Мон.`,
    floatingGiftBadge: '🎁 +20 Мон.',
    toastNeedCoinsBomb: (p) => `Нужно ${p} монет для Бомбы!`,
    toastBombCleared: (c) => `💣 Удалено ${c} мелких фруктов!`,
    toastNeedCoinsUpgrade: (p) => `Нужно ${p} монет для Апгрейда!`,
    toastNoFruitToUpgrade: 'Нет подходящего фрукта для улучшения!',
    toastUpgradedTier: (t) => `⬆️ Улучшено до уровня ${t}!`,
    toastChestOpened: '🎁 Сундук открыт! +50 монет!',
    toastFloatingGift: '🎁 Получено +20 монет из подарка!',
    toastAlreadyWild: '🌈 Фрукт уже радужный!',
    toastNeedCoinsWild: (p) => `Нужно ${p} монет для Wild Orb!`,
    toastWildActivated: '🌈 Активирован радужный Wild Orb!',
    toastNeedCoinsFreeze: (p) => `Нужно ${p} монет для Заморозки!`,
    toastFreezeActivated: '❄️ Линия заморожена на 12 сек!',
    toastStreakClaimed: (r) => `🔥 Ежедневный бонус +${r} монет!`,
    toastMissionClaimed: (r) => `🎯 Задание выполнено +${r} монет!`,
    toastNeedCoinsTheme: 'Недостаточно монет для темы!',
    toastThemeBought: '🛍️ Тема куплена и выбрана!',
    toastThemeChanged: '✨ Тема применена!',
    toastNeedCoinsFrame: 'Недостаточно монет для рамки!',
    toastFrameBought: '🛍️ Рамка куплена и выбрана!',
    toastFrameChanged: '✨ Рамка банки применена!',
    toastNeedCoinsAvatar: 'Недостаточно монет для рамки аватара!',
    toastAvatarBought: '✨ Рамка аватара куплена!',
    toastAvatarChanged: '✨ Рамка аватара выбрана!',
    toastBetFallback: 'Недостаточно монет, ставка 0!',
    betTextFormat: (bet) => ` • Ставка ${bet}`,
    toastDuelStart: (a, n, d, b) => `⚔️ Соперник: ${a} ${n} (${d})${b}`,
    toastDailyCompleted: '🎯 Ежедневное испытание пройдено! +50 монет!',
    toastWildSpawned: '🌈 Появился радужный Wild Orb!',
    toastDuelWin: (a, n, c) => `🏆 Победа над ${a} ${n}! +${c} монет!`,
    toastDuelDraw: (a, n, c) => `🤝 Ничья с ${a} ${n}! +${c} монет!`,
    toastDuelLose: (a, n, d) => `💥 ${a} ${n} (${d}) победил!`,
    confirmResetData: 'Удалить все рекорды, монеты и данные?',
    privacyText: 'Конфиденциальность: игра хранит рекорды, монеты и настройки локально на устройстве.',
    termsText: 'Условия: игра бесплатна. Просмотр рекламы полностью добровольный.',
    owned: 'Куплено',
    inUse: 'Выбрано',
    selectItem: 'Выбрать',
    skinFruitLabel: 'Скин фруктов',
    jarFrameLabel: 'Рамка банки',
    avatarFrameLabel: 'Свечение аватара',
    sectionAvatarFrames: '✨ Рамки аватара',
    sectionFruitThemes: '🎨 Темы фруктов',
    sectionJarFrames: '🖼️ Рамки банки',
    sectionDailyStreak: (d) => `🔥 Ежедневный вход (День ${d}/7)`,
    streakCount: (d) => `Серия: ${d} дн.`,
    streakDay7Hint: 'На 7-й день награда 150 монет!',
    claimed: 'Получено',
    claimCoins: (n) => `Забрать +${n}`,
    sectionRewardChest: '🎁 Сундук за рекламу',
    rewardChestTitle: 'Сундук сокровищ (+50 монет)',
    rewardChestSub: 'Посмотрите рекламу, чтобы открыть сундук',
    openChestBtn: 'Смотреть (+50)',
    sectionTodayMissions: '🎯 Задания на сегодня',
    missionReward: (n) => `Награда: ${n} мон.`,
    sectionQuickGuide: '🎮 Краткое руководство',
    guideDropTitle: 'Бросай и объединяй',
    guideDropDesc: 'Двигайте мышь или палец для прицела, отпустите для сброса.',
    guideFeverTitle: 'Комбо и Жара x2',
    guideFeverDesc: 'Объединяйте за 1.5с для комбо до x8 и x2 очков в режиме Жара!',
    sectionPowerUps: '🧰 Бонусы',
    pointsUnit: 'очк.',
    hudFreezePill: (s) => `❄️ Заморозка ${s}с`,
    hudDailyDone: '✅ Готово',
    hudDailyDrops: (u, m) => `Ход ${u}/${m}`,
    hudDailyPill: (st, fr) => `📅 ${st} • ${fr}`,
    hudDuelPill: (a, n, sc, b) => `⚔️ ${a} ${n}: ${sc}${b}`,
    duelDifficulties: ['Легко', 'Средне', 'Сложно', 'Безумно'],
    botNames: [
      'Чилл Панда', 'Лягушонок', 'Пчёлка', 'Быстрый Лис', 'Кот Удачи', 'Акула',
      'Золотой Лев', 'Ниндзя', 'Феникс', 'Дракон Бури', 'Пиксель Кинг', 'Супер Бот',
    ],
    missionTitles: {
      merge15: 'Объединить фрукты 15 раз',
      fever1: 'Активировать Жару 1 раз',
      score2000: 'Набрать 2 000 очков за партию',
    },
    themeNames: {
      fruits: 'Свежие фрукты',
      cosmic: 'Космос',
      cats: 'Милые котики',
      bakery: 'Сладости',
      gems: 'Кристаллы',
    },
    frameNames: {
      wood: 'Медовое дерево',
      crystal: 'Хрусталь',
      marble: 'Золотой мрамор',
      neon: 'Неон-шаттл',
    },
    avatarFrameNames: {
      none: 'Обычная',
      gold: 'Золотая аура',
      cyan: 'Ледяной неон',
      crimson: 'Огненная',
      rainbow: 'VIP Радуга',
    },
    legalTitle: '🔒 Конфиденциальность',
    btnLegalPrivacy: '🔒 Правила и приватность',
    btnDeleteData: '🗑️ Удалить данные',
    btnUseNow: 'Использовать',
    avatarPickerTitle: '🎭 Выбор аватара (30)',
    btnRandom: '🎲 Случайный',
    metaModalTitle: '🛍️ Магазин и Книга',
    tabSkin: '🛍️ Скины',
    tabMissions: '🎯 Задания',
    tabBook: '📖 Книга',
    tabGuide: '❓ Помощь',
    costLabel: (c) => `Цена: ${c}`,
    accountBtn: 'Аккаунт',
    signInTitle: 'Облачный аккаунт',
    signInSubtitle: 'Войдите, чтобы сохранять прогресс и участвовать в Топ-50.',
    signInGoogle: 'Войти через Google',
    signInFacebook: 'Войти через Facebook',
    signInX: 'Войти через X',
    signInApple: 'Войти через Apple',
    signInGuest: 'Гость (Облако)',
    welcomeCloudCta: 'Войдите, чтобы восстановить и сохранить прогресс',
    continueBtn: 'Продолжить',
    personalStatsTitle: 'Личная статистика',
    statBest: 'Рекорд',
    statRuns: 'Игры',
    statMaxFruit: 'Макс. плод',
    statBook: 'Коллекция',
    statStreak: 'Серия',
    recentHistoryTitle: 'Недавние игры',
    powerSwap: 'Замена',
    powerMagnet: 'Магнит',
    powerSwapTitle: 'Замена плода',
    powerSwapDesc: 'Поменять текущий плод на следующий в очереди.',
    powerMagnetTitle: 'Магнит',
    powerMagnetDesc: 'Притянуть и объединить ближайшую пару одинаковых плодов.',
    toastNeedCoinsSwap: (p) => `Нужно ${p} монет для Замены!`,
    toastSwapUsed: '🔄 Плод заменён!',
    toastNeedCoinsMagnet: (p) => `Нужно ${p} монет для Магнита!`,
    toastMagnetMerged: (f) => `🧲 Магнит создал: ${f}!`,
    toastNoMagnetPair: '🧲 На поле нет одинаковой пары!',
    bookMergeCount: (n) => `Слияний: ${n}`,
    bookBonusClaimed: '✓ Получено',
    bookFirstBonus: (c) => `🎁 +${c}`,
    signOutBtn: 'Выйти',
    powerSnipe: 'Снайпер',
    powerSnipeTitle: 'Точный выстрел',
    powerSnipeDesc: 'Убрать самый верхний мелкий плод (уровень ≤ 5) у красной линии.',
    powerVortex: 'Вихрь',
    powerVortexTitle: 'Вихрь комбо',
    powerVortexDesc: 'Стянуть одинаковые плоды ближе друг к другу для цепи слияний.',
    powerClone: 'Клон',
    powerCloneTitle: 'Клон уровня',
    powerCloneDesc: 'Превратить плод в руке в самый высокий плод (< 11) в банке.',
    powerFever: 'Лихорадка',
    powerFeverTitle: 'Усилитель Fever',
    powerFeverDesc: 'Мгновенно запустить Fever Mode (x2 очки) или продлить на +5с.',
    powerPurge: 'Очистка',
    powerPurgeTitle: 'Массовая очистка',
    powerPurgeDesc: 'Удалить все плоды самого низкого уровня в банке.',
    toastNeedCoinsGeneric: (p) => `Нужно ${p} монет для этого предмета!`,
    toastSnipeUsed: (f) => `🎯 Убран верхний плод: ${f}!`,
    toastNoVortexPair: 'Для вихря нужно минимум 2 плода!',
    toastVortexUsed: '🌀 Вихрь притянул одинаковые плоды!',
    toastNoFruitToClone: 'В банке нет подходящего плода для клона!',
    toastCloneUsed: (f) => `🪞 Плод в руке стал: ${f}!`,
    toastFeverTriggered: '🔥 Fever Mode активирован (x2 очки)!',
    toastFeverExtended: '🔥 Fever Mode продлён на +5с!',
    toastPurgeUsed: (n, f) => `✨ Очищено ${n}× ${f}!`,
    powerGravity: 'Пресс',
    powerGravityTitle: 'Грави-пресс (80 Монет)',
    powerGravityDesc: 'Плотно прижимает фрукты ко дну, освобождая верх.',
    powerCrown: 'Корона',
    powerCrownTitle: 'Корона ×2 (140 Монет)',
    powerCrownDesc: 'Повышает до 2 старших фруктов (< Ур.11) на +1 ур.',
    powerPrism: 'Призма',
    powerPrismTitle: 'Призма (110 Монет)',
    powerPrismDesc: 'Превращает до 3 мелких фруктов в ваш текущий фрукт.',
    powerEcho: '×2 Очки',
    powerEchoTitle: 'Эхо ×2 Очков (95 Монет)',
    powerEchoDesc: 'Удваивает очки за слияния на 10с (суммируется с Fever).',
    powerShield: 'Щит',
    powerShieldTitle: 'Защитный щит (100 Монет)',
    powerShieldDesc: 'Отталкивает фрукты от линии и защищает на 12с.',
    toastGravityUsed: '⬇️ Грави-пресс! Фрукты уплотнены.',
    toastNoCrownTarget: '👑 Нет фруктов ниже Ур.11.',
    toastCrownUsed: (n) => `👑 Корона улучшила ${n} фрукт(а)!`,
    toastNoPrismTarget: '🔮 Нет мелких фруктов для превращения.',
    toastPrismUsed: (n, f) => `🔮 Призма превратила ${n} фрукт(а) в ${f}!`,
    toastEchoUsed: '🔊 Эхо ×2 Очков активно 10с!',
    toastShieldUsed: '🛡️ Защитный щит активен 12с!',
    loadoutBtn: 'Снаряжение',
    loadoutTitle: 'Выбор предметов',
    loadoutSubtitle: 'Выберите до 5 предметов поддержки для каждого матча.',
    loadoutCount: (c, m) => `Выбрано: ${c}/${m}`,
    loadoutMaxReached: (m) => `Можно выбрать не более ${m} предметов!`,
    loadoutMinOne: 'Оставьте хотя бы 1 предмет!',
    loadoutSave: 'Сохранить',
    loadoutReset: 'По умолчанию',
    syncStatusSynced: 'Синхронизировано',
    syncStatusSyncing: 'Синхронизация...',
    syncStatusOffline: 'Офлайн (сохранено локально)',
    syncStatusLocalOnly: 'Только локально (нужен .env Firebase)',
    guestBadge: 'Гость',
    toastSignedIn: (name) => `Вы вошли как ${name}`,
    toastSignedOut: 'Вы вышли из аккаунта',
    toastAuthError: 'Ошибка входа. Попробуйте ещё раз.',
    toastAuthAccountExists: 'Этот email уже привязан к другому способу входа.',
    toastAuthUnauthorizedDomain: 'Текущий домен не добавлен в Firebase Console.',
    toastAuthProviderDisabled: 'Этот способ входа ещё не включён в Firebase.',
    toastAuthPopupClosed: 'Окно входа было закрыто до завершения.',
    tabLocalTop: '🏆 Локально',
    tabGlobalTop: '🌍 Мировой Топ 50',
    globalRankLabel: (rank) => `Ваше место в мире: #${rank}`,
    globalLeaderboardEmpty: 'Мировой рейтинг пуст. Сыграйте партию!',
  },
  vi: {
    score: 'ĐIỂM',
    best: 'Kỷ lục',
    fever: 'FEVER',
    next: 'TIẾP',
    then: 'Sau',
    evolution: 'TIẾN HÓA',
    coins: 'Xu',
    shake: 'Lắc hũ',
    free: 'FREE',
    watchAd: 'AD',
    settings: 'Cài đặt',
    restart: 'Chơi lại',
    topHistory: 'Top',
    close: 'Đóng',
    continuePlay: 'Tiếp tục chơi',
    playerName: 'Tên người chơi',
    sfx: 'Âm thanh (SFX)',
    bgm: 'Nhạc nền (BGM)',
    language: 'Ngôn ngữ',
    quality: 'Chất lượng đồ họa',
    qualityHigh: 'Cao',
    qualityMed: 'Vừa',
    qualityLow: 'Thấp',
    showTierNumbers: 'Hiện số cấp trên quả (Mù màu)',
    reduceShake: 'Giảm rung màn hình',
    leftHanded: 'Chế độ thuận tay trái',
    smartMagnet: 'Tự hút thông minh',
    aimGuide: 'Kẻ góc (Đường ngắm)',
    ambientEffects: 'Hiệu ứng chuyển động nền',
    exitToMenu: '🚪 Thoát',
    welcomeSub: 'Nhập tên để lưu kỷ lục & so tài cùng người chơi khác!',
    welcomePlaceholder: 'Để trống để tự đặt tên ngẫu nhiên...',
    randomName: 'Ngẫu nhiên',
    startPlay: 'Bắt đầu',
    gameOver: 'GAME OVER',
    highestFruit: 'Quả lớn nhất',
    earnedCoins: 'Nhận được',
    doubleCoinsAd: 'x2 Xu (Xem Ad)',
    doubledDone: 'Đã nhân đôi Xu!',
    reviveAd: 'Hồi sinh (Xóa 40%)',
    playAgain: 'Chơi lại ngay',
    rivalCompare: 'SO SÁNH NGẪU NHIÊN',
    rankTop1: 'Top #1 nhóm này!',
    pointsToBeat: (pts, name) => `Thiếu ${pts}đ vượt ${name}`,
    youSuffix: ' (Bạn)',
    topPercent: (pct) => `Top ${pct}%`,
    historyTitle: 'Lịch sử điểm cao',
    historyEmpty: 'Chưa có ván nào được lưu. Chơi hết ván hoặc bấm Chơi lại để ghi điểm nhé!',
    tutorialDrag: 'Kéo để canh • Thả quả xuống!',
    tutorialMerge: 'Cùng loại sẽ ghép!',
    discoveryNew: (fruit, bonus) => `MỞ KHÓA ${fruit}! +${bonus} Xu`,
    adUnavailable: 'Chưa có quảng cáo lúc này. Thử lại sau nhé!',
    adSkipped: 'Xem hết quảng cáo để nhận thưởng nhé!',
    mockAdTitle: 'Quảng cáo thử nghiệm (Mock)',
    mockAdSub: 'Chế độ test local — giả lập xem hết hoặc đóng sớm.',
    mockAdComplete: 'Nhận thưởng',
    mockAdCloseEarly: 'Đóng sớm',
    fruitNames: [
      'Việt Quất', 'Anh Đào', 'Kiwi', 'Chanh Vàng', 'Mận Tím',
      'Cam Ngọt', 'Đào Tiên', 'Lê Xanh', 'Dứa Vàng', 'Dừa Nâu', 'Siêu Dưa Hấu',
    ],
    powerBomb: 'Bom',
    powerBombTitle: 'Bom dọn quả nhỏ',
    powerBombDesc: 'Phá hủy tối đa 5 quả nhỏ (cấp 1–3) đang nằm trong hũ.',
    powerUpgrade: 'Nâng',
    powerUpgradeTitle: 'Nâng cấp quả lớn nhất',
    powerUpgradeDesc: 'Nâng thẳng quả lớn nhất (dưới cấp 11) lên +1 cấp.',
    powerFreeze: 'Băng',
    powerFreezeTitle: 'Đóng băng vạch đỏ',
    powerFreezeDesc: 'Tạm dừng đếm ngược thua cuộc ở vạch đỏ trong 12 giây.',
    powerWild: 'Wild',
    powerWildTitle: 'Đổi quả thành Cầu Vồng',
    powerWildDesc: 'Biến quả trên tay thành Wild Orb: chạm quả nào là ghép ngay quả đó.',
    powerShakeTitle: 'Rung hũ (Free lượt đầu / 60)',
    powerShakeDesc: 'Lắc mạnh hũ để các quả đang kẹt va vào nhau và ghép tiếp.',
    coinCost: (n) => `${n} Xu`,
    floatingGiftBadge: '🎁 +20 Xu',
    toastNeedCoinsBomb: (p) => `Cần ${p} Xu để dùng Bom!`,
    toastBombCleared: (c) => `💣 Đã dọn ${c} quả nhỏ!`,
    toastNeedCoinsUpgrade: (p) => `Cần ${p} Xu để Nâng cấp!`,
    toastNoFruitToUpgrade: 'Không có quả nào có thể nâng cấp!',
    toastUpgradedTier: (t) => `⬆️ Nâng cấp lên cấp ${t}!`,
    toastChestOpened: '🎁 Mở rương thành công! +50 Xu!',
    toastFloatingGift: '🎁 Nhận +20 Xu từ Quà Bay!',
    toastAlreadyWild: '🌈 Quả trên tay đã là Cầu Vồng rồi!',
    toastNeedCoinsWild: (p) => `Cần ${p} Xu để đổi Cầu Vồng!`,
    toastWildActivated: '🌈 Đã biến quả thành Cầu Vồng Wild Orb!',
    toastNeedCoinsFreeze: (p) => `Cần ${p} Xu để Đóng Băng vạch đỏ!`,
    toastFreezeActivated: '❄️ Đã đóng băng vạch đỏ 12 giây!',
    toastStreakClaimed: (r) => `🔥 Điểm danh nhận +${r} Xu!`,
    toastMissionClaimed: (r) => `🎯 Hoàn thành nhiệm vụ +${r} Xu!`,
    toastNeedCoinsTheme: 'Không đủ Xu để mở khóa theme này!',
    toastThemeBought: '🛍️ Đã mua & trang bị theme mới!',
    toastThemeChanged: '✨ Đã đổi theme trái cây!',
    toastNeedCoinsFrame: 'Không đủ Xu để mở khóa khung này!',
    toastFrameBought: '🛍️ Đã mua & trang bị khung mới!',
    toastFrameChanged: '✨ Đã đổi khung hũ!',
    toastNeedCoinsAvatar: 'Không đủ Xu để mở khóa viền Avatar này!',
    toastAvatarBought: '✨ Đã mua & trang bị viền phát sáng!',
    toastAvatarChanged: '✨ Đã đổi viền Avatar!',
    toastBetFallback: 'Không đủ Xu cược, chuyển sang cược 0 Xu!',
    betTextFormat: (bet) => ` • Cược ${bet} Xu`,
    toastDuelStart: (a, n, d, b) => `⚔️ Đối thủ: ${a} ${n} (${d})${b}`,
    toastDailyCompleted: '🎯 Hoàn thành Daily Challenge! +50 Xu!',
    toastWildSpawned: '🌈 Cầu Vồng Wild Orb xuất hiện!',
    toastDuelWin: (a, n, c) => `🏆 Thắng ${a} ${n}! +${c} Xu!`,
    toastDuelDraw: (a, n, c) => `🤝 Hòa ${a} ${n}! +${c} Xu!`,
    toastDuelLose: (a, n, d) => `💥 ${a} ${n} (${d}) đã thắng!`,
    confirmResetData: 'Xóa toàn bộ kỷ lục, Xu và dữ liệu cục bộ?',
    privacyText: 'Chính sách bảo mật: Juicy Drop lưu kỷ lục, Xu và cài đặt cục bộ trên trình duyệt của bạn.',
    termsText: 'Điều khoản sử dụng: Trò chơi phục vụ mục đích giải trí miễn phí. Quảng cáo thưởng là hoàn toàn tự nguyện.',
    owned: 'Đã sở hữu',
    inUse: 'Đang dùng',
    selectItem: 'Chọn',
    skinFruitLabel: 'Skin trái cây',
    jarFrameLabel: 'Khung hũ',
    avatarFrameLabel: 'Viền phát sáng Avatar',
    sectionAvatarFrames: '✨ Viền Avatar Phát Sáng',
    sectionFruitThemes: '🎨 Theme Trái Cây',
    sectionJarFrames: '🖼️ Khung Hũ',
    sectionDailyStreak: (d) => `🔥 Điểm Danh Hàng Ngày (Ngày ${d}/7)`,
    streakCount: (d) => `Chuỗi ${d} ngày`,
    streakDay7Hint: 'Ngày 7 nhận 150 Xu!',
    claimed: 'Đã nhận',
    claimCoins: (n) => `Nhận +${n} Xu`,
    sectionRewardChest: '🎁 Rương Quà Quảng Cáo',
    rewardChestTitle: 'Rương Kho Báu (+50 Xu)',
    rewardChestSub: 'Xem quảng cáo thưởng để mở rương ngay',
    openChestBtn: 'Xem Ad (+50)',
    sectionTodayMissions: '🎯 Nhiệm Vụ Hôm Nay',
    missionReward: (n) => `Thưởng: ${n} Xu`,
    sectionQuickGuide: '🎮 Cách Chơi Nhanh',
    guideDropTitle: 'Thả & Ghép Trái Cây',
    guideDropDesc: 'Di chuyển chuột/ngón tay để canh, thả để 2 quả cùng loại ghép lại.',
    guideFeverTitle: 'Combo & Fever x2',
    guideFeverDesc: 'Ghép liên tiếp trong 1.5s để tăng Combo tới x8 và đầy Fever nhân đôi điểm!',
    sectionPowerUps: '🧰 Item Hỗ Trợ Lúc Khó Khăn',
    pointsUnit: 'điểm',
    hudFreezePill: (s) => `❄️ Đóng băng ${s}s`,
    hudDailyDone: '✅ Xong',
    hudDailyDrops: (u, m) => `Lượt ${u}/${m}`,
    hudDailyPill: (st, fr) => `📅 ${st} • ${fr}`,
    hudDuelPill: (a, n, sc, b) => `⚔️ ${a} ${n}: ${sc}${b}`,
    duelDifficulties: ['Dễ', 'Vừa', 'Khó', 'Siêu Khó'],
    botNames: [
      'Gấu Trúc Chill', 'Ếch Xanh Mơ Mộng', 'Ong Chăm Chỉ', 'Cáo Tốc Độ', 'Mèo Thần Tài', 'Cá Mập Xanh',
      'Sư Tử Vàng', 'Ninja Bóng Đêm', 'Phượng Hoàng Lửa', 'Rồng Bão Tố', 'Vua Pixel', 'Bot Tối Thượng',
    ],
    missionTitles: {
      merge15: 'Ghép trái cây 15 lần',
      fever1: 'Kích hoạt Fever 1 lần',
      score2000: 'Đạt 2.000 điểm trong 1 ván',
    },
    themeNames: {
      fruits: 'Trái Cây Tươi',
      cosmic: 'Hành Tinh Vũ Trụ',
      cats: 'Mèo Dễ Thương',
      bakery: 'Bánh Ngọt',
      gems: 'Đá Quý Pha Lê',
    },
    frameNames: {
      wood: 'Hũ Gỗ Mật Ong',
      crystal: 'Hũ Pha Lê Kem',
      marble: 'Cẩm Thạch Vàng',
      neon: 'Phi Thuyền Neon',
    },
    avatarFrameNames: {
      none: 'Viền Cơ Bản',
      gold: 'Hào Quang Vàng',
      cyan: 'Neon Băng Giá',
      crimson: 'Huyết Long Rực',
      rainbow: 'Cầu Vồng VIP',
    },
    legalTitle: '🔒 Bảo mật & Điều khoản',
    btnLegalPrivacy: '🔒 Chính sách & Điều khoản',
    btnDeleteData: '🗑️ Xóa dữ liệu',
    btnUseNow: 'Dùng ngay',
    avatarPickerTitle: '🎭 Chọn Avatar (30)',
    btnRandom: '🎲 Ngẫu nhiên',
    metaModalTitle: '🛍️ Cửa Hàng & Sổ Tay',
    tabSkin: '🛍️ Skin',
    tabMissions: '🎯 Nhiệm vụ',
    tabBook: '📖 Sổ tay',
    tabGuide: '❓ Hướng dẫn',
    costLabel: (c) => `Chi phí: ${c}`,
    accountBtn: 'Tài khoản',
    signInTitle: 'Tài khoản & Đồng bộ Cloud',
    signInSubtitle: 'Đăng nhập để đồng bộ Xu, Skin và đua Top 50 thế giới.',
    signInGoogle: 'Tiếp tục với Google',
    signInFacebook: 'Tiếp tục với Facebook',
    signInX: 'Tiếp tục với X (Twitter)',
    signInApple: 'Tiếp tục với Apple',
    signInGuest: 'Chơi Guest (Lưu Cloud)',
    welcomeCloudCta: 'Đăng nhập để khôi phục & lưu dữ liệu',
    continueBtn: 'Tiếp tục',
    personalStatsTitle: 'Thành tích cá nhân',
    statBest: 'Kỷ lục',
    statRuns: 'Số ván',
    statMaxFruit: 'Quả cao nhất',
    statBook: 'Sổ tay',
    statStreak: 'Chuỗi ngày',
    recentHistoryTitle: 'Lịch sử chơi gần đây',
    powerSwap: 'Đổi quả',
    powerMagnet: 'Nam châm',
    powerSwapTitle: 'Đổi Quả Hiện Tại',
    powerSwapDesc: 'Hoán đổi quả đang cầm với quả tiếp theo trong hàng chờ.',
    powerMagnetTitle: 'Nam Châm Ghép Cặp',
    powerMagnetDesc: 'Tự động hút & ghép 1 cặp quả cùng cấp gần nhau nhất trên bàn.',
    toastNeedCoinsSwap: (p) => `Cần ${p} Xu để Đổi quả!`,
    toastSwapUsed: '🔄 Đã đổi sang quả mới!',
    toastNeedCoinsMagnet: (p) => `Cần ${p} Xu để dùng Nam châm!`,
    toastMagnetMerged: (f) => `🧲 Nam châm đã ghép thành ${f}!`,
    toastNoMagnetPair: '🧲 Chưa có cặp quả cùng cấp trên bàn!',
    bookMergeCount: (n) => `Đã ghép: ${n}`,
    bookBonusClaimed: '✓ Đã nhận',
    bookFirstBonus: (c) => `🎁 +${c}`,
    signOutBtn: 'Đăng xuất',
    powerSnipe: 'Bắn tỉa',
    powerSnipeTitle: 'Bắn Tỉa Chính Xác',
    powerSnipeDesc: 'Xóa 1 quả nhỏ (cấp ≤ 5) nằm cao nhất gần vạch nguy hiểm.',
    powerVortex: 'Lốc xoáy',
    powerVortexTitle: 'Lốc Xoáy Combo',
    powerVortexDesc: 'Hút các quả cùng cấp lại gần nhau để kích thích chuỗi ghép tự nhiên.',
    powerClone: 'Nhân bản',
    powerCloneTitle: 'Nhân Bản Cấp Cao',
    powerCloneDesc: 'Biến quả đang cầm thành cùng cấp với quả cao nhất (< 11) trong hũ.',
    powerFever: 'Fever+',
    powerFeverTitle: 'Kích Hoạt Fever',
    powerFeverDesc: 'Kích hoạt ngay Fever Mode (x2 điểm) hoặc cộng thêm +5 giây.',
    powerPurge: 'Quét sạch',
    powerPurgeTitle: 'Quét Sạch Cấp Thấp',
    powerPurgeDesc: 'Xóa toàn bộ các quả thuộc cấp nhỏ nhất đang có trong hũ.',
    toastNeedCoinsGeneric: (p) => `Cần ${p} Juicy Xu để dùng vật phẩm này!`,
    toastSnipeUsed: (f) => `🎯 Đã bắn hạ ${f} ở sát đỉnh hũ!`,
    toastNoVortexPair: 'Cần ít nhất 2 quả trong hũ để tạo Lốc xoáy!',
    toastVortexUsed: '🌀 Lốc xoáy đã hút các quả cùng cấp lại gần nhau!',
    toastNoFruitToClone: 'Chưa có quả hợp lệ trong hũ để nhân bản!',
    toastCloneUsed: (f) => `🪞 Đã nhân bản quả đang cầm thành ${f}!`,
    toastFeverTriggered: '🔥 Đã kích hoạt Fever Mode (x2 điểm)!',
    toastFeverExtended: '🔥 Đã kéo dài Fever Mode thêm +5 giây!',
    toastPurgeUsed: (n, f) => `✨ Đã quét sạch ${n}× ${f} khỏi hũ!`,
    powerGravity: 'Nén Hũ',
    powerGravityTitle: 'Nén Trọng Lực (80 Xu)',
    powerGravityDesc: 'Ép chặt các quả xếp lỏng xuống đáy, mở chỗ trống phía trên.',
    powerCrown: 'V.Miện',
    powerCrownTitle: 'Siêu Nâng ×2 (140 Xu)',
    powerCrownDesc: 'Nâng thẳng tối đa 2 quả cấp cao (dưới cấp 11) lên +1 cấp.',
    powerPrism: 'L.Kính',
    powerPrismTitle: 'Lăng Kính (110 Xu)',
    powerPrismDesc: 'Biến tối đa 3 quả nhỏ (cấp 1–4) thành giống quả trên tay.',
    powerEcho: '×2 Điểm',
    powerEchoTitle: 'Nhân Đôi Điểm (95 Xu)',
    powerEchoDesc: 'Nhân đôi mọi điểm ghép trong 10 giây (cộng dồn Fever).',
    powerShield: 'Khiên',
    powerShieldTitle: 'Khiên Bảo Hộ (100 Xu)',
    powerShieldDesc: 'Đẩy quả gần vạch đỏ xuống và bảo vệ an toàn 12 giây.',
    toastGravityUsed: '⬇️ Nén Trọng Lực! Các quả đã xếp khít xuống đáy.',
    toastNoCrownTarget: '👑 Không có quả nào dưới cấp 11 để nâng.',
    toastCrownUsed: (n) => `👑 Siêu Nâng đã tăng cấp cho ${n} quả!`,
    toastNoPrismTarget: '🔮 Không có quả nhỏ phù hợp để biến đổi.',
    toastPrismUsed: (n, f) => `🔮 Lăng Kính đã biến ${n} quả thành ${f}!`,
    toastEchoUsed: '🔊 Kích hoạt ×2 Điểm trong 10 giây!',
    toastShieldUsed: '🛡️ Khiên Bảo Hộ kích hoạt trong 12 giây!',
    loadoutBtn: 'Trang bị',
    loadoutTitle: 'Trang Bị Vật Phẩm',
    loadoutSubtitle: 'Chọn tối đa 5 vật phẩm hỗ trợ mang vào mỗi ván chơi.',
    loadoutCount: (c, m) => `Đang chọn: ${c}/${m}`,
    loadoutMaxReached: (m) => `Chỉ được mang tối đa ${m} vật phẩm!`,
    loadoutMinOne: 'Phải giữ lại ít nhất 1 vật phẩm!',
    loadoutSave: 'Lưu Trang Bị',
    loadoutReset: 'Mặc định (5)',
    syncStatusSynced: 'Đã đồng bộ vừa xong',
    syncStatusSyncing: 'Đang đồng bộ...',
    syncStatusOffline: 'Ngoại tuyến (đang lưu máy)',
    syncStatusLocalOnly: 'Chỉ lưu cục bộ (chưa cấu hình Firebase .env)',
    guestBadge: 'Khách',
    toastSignedIn: (name) => `Đã đăng nhập: ${name}`,
    toastSignedOut: 'Đã đăng xuất',
    toastAuthError: 'Đăng nhập thất bại. Vui lòng thử lại.',
    toastAuthAccountExists: 'Email này đã đăng nhập bằng phương thức khác (vd Google). Hãy dùng phương thức đó!',
    toastAuthUnauthorizedDomain: 'Tên miền hiện tại chưa được cấp phép trong Firebase Console.',
    toastAuthProviderDisabled: 'Cổng đăng nhập này chưa được bật trên Firebase Console.',
    toastAuthPopupClosed: 'Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất.',
    tabLocalTop: '🏆 Máy này',
    tabGlobalTop: '🌍 Top 50 Thế giới',
    globalRankLabel: (rank) => `Thứ hạng thế giới: #${rank}`,
    globalLeaderboardEmpty: 'Chưa có điểm trên BXH thế giới. Hãy chơi 1 ván!',
  },
  zh: {
    score: '分数',
    best: '最高',
    fever: '狂热',
    next: '下一个',
    then: '之后',
    evolution: '进化路线',
    coins: '金币',
    shake: '摇一摇',
    free: '免费',
    watchAd: '广告',
    settings: '设置',
    restart: '重玩',
    topHistory: '排行',
    close: '关闭',
    continuePlay: '继续游戏',
    playerName: '玩家昵称',
    sfx: '音效 (SFX)',
    bgm: '音乐 (BGM)',
    language: '语言',
    quality: '画质设置',
    qualityHigh: '高',
    qualityMed: '中',
    qualityLow: '低',
    showTierNumbers: '显示水果等级数字',
    reduceShake: '减弱屏幕震动',
    leftHanded: '左手模式',
    smartMagnet: '智能磁吸微调',
    aimGuide: '辅助瞄准线',
    ambientEffects: '背景动态特效',
    exitToMenu: '🚪 退出',
    welcomeSub: '输入昵称保存记录，与随机玩家比拼分数！',
    welcomePlaceholder: '留空将自动生成随机昵称...',
    randomName: '随机昵称',
    startPlay: '开始游戏',
    gameOver: '游戏结束',
    highestFruit: '最大水果',
    earnedCoins: '获得金币',
    doubleCoinsAd: '双倍金币 (广告)',
    doubledDone: '金币已翻倍！',
    reviveAd: '复活 (消除40%)',
    playAgain: '再来一局',
    rivalCompare: '随机玩家对比',
    rankTop1: '本组第 1 名！',
    pointsToBeat: (pts, name) => `还差 ${pts} 分超越 ${name}`,
    youSuffix: ' (你)',
    topPercent: (pct) => `前 ${pct}%`,
    historyTitle: '历史最高分',
    historyEmpty: '暂无记录，完成一局游戏后会自动保存！',
    tutorialDrag: '拖动瞄准 • 松手放下！',
    tutorialMerge: '相同水果可合成！',
    discoveryNew: (fruit, bonus) => `解锁 ${fruit}！+${bonus} 金币`,
    adUnavailable: '暂无可用广告，请稍后再试。',
    adSkipped: '完整观看广告才能领取奖励哦！',
    mockAdTitle: '模拟激励广告 (Mock)',
    mockAdSub: '本地测试模式 — 可模拟看完领奖或提前关闭。',
    mockAdComplete: '领取奖励',
    mockAdCloseEarly: '提前关闭',
    fruitNames: [
      '蓝莓', '樱桃', '猕猴桃', '柠檬', '紫李',
      '甜橙', '蜜桃', '青梨', '菠萝', '椰子', '超级西瓜',
    ],
    powerBomb: '炸弹',
    powerBombTitle: '清除小水果',
    powerBombDesc: '消除罐中最多 5 个小水果（1–3级）。',
    powerUpgrade: '升级',
    powerUpgradeTitle: '水果升级',
    powerUpgradeDesc: '将场上最高级水果（11级以下）提升 1 级。',
    powerFreeze: '冰冻',
    powerFreezeTitle: '冻结警戒线',
    powerFreezeDesc: '暂停顶部警戒线倒计时 12 秒。',
    powerWild: '万能',
    powerWildTitle: '彩虹万能球',
    powerWildDesc: '将手中水果变为万能球，碰到的任意水果都会立即合成。',
    powerShakeTitle: '摇一摇 (首次免费 / 60)',
    powerShakeDesc: '晃动罐子让卡住的水果碰撞合成。',
    coinCost: (n) => `${n} 金币`,
    floatingGiftBadge: '🎁 +20 金币',
    toastNeedCoinsBomb: (p) => `需要 ${p} 金币才能使用炸弹！`,
    toastBombCleared: (c) => `💣 已清除 ${c} 个小水果！`,
    toastNeedCoinsUpgrade: (p) => `需要 ${p} 金币才能升级！`,
    toastNoFruitToUpgrade: '没有可升级的水果！',
    toastUpgradedTier: (t) => `⬆️ 已升级到 ${t} 级！`,
    toastChestOpened: '🎁 开启宝箱成功！+50 金币！',
    toastFloatingGift: '🎁 领取漂浮礼盒 +20 金币！',
    toastAlreadyWild: '🌈 当前水果已经是彩虹球啦！',
    toastNeedCoinsWild: (p) => `需要 ${p} 金币兑换彩虹球！`,
    toastWildActivated: '🌈 已变为彩虹万能球！',
    toastNeedCoinsFreeze: (p) => `需要 ${p} 金币冻结警戒线！`,
    toastFreezeActivated: '❄️ 警戒线已冻结 12 秒！',
    toastStreakClaimed: (r) => `🔥 每日签到 +${r} 金币！`,
    toastMissionClaimed: (r) => `🎯 完成任务 +${r} 金币！`,
    toastNeedCoinsTheme: '金币不足，无法解锁该主题！',
    toastThemeBought: '🛍️ 已购买并装备新主题！',
    toastThemeChanged: '✨ 已切换水果主题！',
    toastNeedCoinsFrame: '金币不足，无法解锁该边框！',
    toastFrameBought: '🛍️ 已购买并装备新边框！',
    toastFrameChanged: '✨ 已切换罐子边框！',
    toastNeedCoinsAvatar: '金币不足，无法解锁该头像框！',
    toastAvatarBought: '✨ 已购买并装备发光头像框！',
    toastAvatarChanged: '✨ 已切换头像框！',
    toastBetFallback: '金币不足，已切换为 0 金币对战！',
    betTextFormat: (bet) => ` • 押注 ${bet} 金币`,
    toastDuelStart: (a, n, d, b) => `⚔️ 对手: ${a} ${n} (${d})${b}`,
    toastDailyCompleted: '🎯 每日挑战完成！+50 金币！',
    toastWildSpawned: '🌈 彩虹万能球出现！',
    toastDuelWin: (a, n, c) => `🏆 击败了 ${a} ${n}！+${c} 金币！`,
    toastDuelDraw: (a, n, c) => `🤝 与 ${a} ${n} 打成平手！+${c} 金币！`,
    toastDuelLose: (a, n, d) => `💥 ${a} ${n} (${d}) 获胜！`,
    confirmResetData: '确定清除所有最高分、金币和本地数据吗？',
    privacyText: '隐私政策：本游戏仅在本地浏览器/设备中保存分数、金币和设置。',
    termsText: '使用条款：本游戏仅供免费娱乐，激励广告完全自愿观看。',
    owned: '已拥有',
    inUse: '使用中',
    selectItem: '选择',
    skinFruitLabel: '水果皮肤',
    jarFrameLabel: '罐子边框',
    avatarFrameLabel: '发光头像框',
    sectionAvatarFrames: '✨ 发光头像框',
    sectionFruitThemes: '🎨 水果主题',
    sectionJarFrames: '🖼️ 罐子边框',
    sectionDailyStreak: (d) => `🔥 每日签到 (第 ${d}/7 天)`,
    streakCount: (d) => `连续 ${d} 天`,
    streakDay7Hint: '第 7 天可领 150 金币！',
    claimed: '已领取',
    claimCoins: (n) => `领取 +${n}`,
    sectionRewardChest: '🎁 广告宝箱',
    rewardChestTitle: '宝藏宝箱 (+50 金币)',
    rewardChestSub: '观看激励广告立即开启宝箱',
    openChestBtn: '看广告 (+50)',
    sectionTodayMissions: '🎯 今日任务',
    missionReward: (n) => `奖励: ${n} 金币`,
    sectionQuickGuide: '🎮 快速指南',
    guideDropTitle: '投放与合成',
    guideDropDesc: '移动鼠标或手指瞄准，松手让相同水果碰撞合成。',
    guideFeverTitle: '连击与狂热 x2',
    guideFeverDesc: '1.5秒内连续合成最高可达 x8 连击，蓄满狂热双倍得分！',
    sectionPowerUps: '🧰 实用道具',
    pointsUnit: '分',
    hudFreezePill: (s) => `❄️ 冰冻 ${s}秒`,
    hudDailyDone: '✅ 完成',
    hudDailyDrops: (u, m) => `步数 ${u}/${m}`,
    hudDailyPill: (st, fr) => `📅 ${st} • ${fr}`,
    hudDuelPill: (a, n, sc, b) => `⚔️ ${a} ${n}: ${sc}${b}`,
    duelDifficulties: ['简单', '普通', '困难', '极难'],
    botNames: [
      '悠闲熊猫', '梦境青蛙', '勤劳蜜蜂', '极速狐狸', '招财猫', '蓝鲨鱼',
      '黄金狮', '暗影忍者', '烈焰凤凰', '风暴巨龙', '像素之王', '终极机器人',
    ],
    missionTitles: {
      merge15: '合成水果 15 次',
      fever1: '触发狂热模式 1 次',
      score2000: '单局达到 2,000 分',
    },
    themeNames: {
      fruits: '新鲜水果',
      cosmic: '宇宙星球',
      cats: '可爱猫咪',
      bakery: '甜品烘焙',
      gems: '璀璨宝石',
    },
    frameNames: {
      wood: '蜂蜜木罐',
      crystal: '冰晶罐',
      marble: '黄金大理石',
      neon: '霓虹飞船',
    },
    avatarFrameNames: {
      none: '默认边框',
      gold: '黄金光环',
      cyan: '冰霜霓虹',
      crimson: '烈焰红光',
      rainbow: 'VIP 彩虹',
    },
    legalTitle: '🔒 隐私与条款',
    btnLegalPrivacy: '🔒 隐私政策与条款',
    btnDeleteData: '🗑️ 清除数据',
    btnUseNow: '立即使用',
    avatarPickerTitle: '🎭 选择头像 (30)',
    btnRandom: '🎲 随机',
    metaModalTitle: '🛍️ 商店与图鉴',
    tabSkin: '🛍️ 皮肤',
    tabMissions: '🎯 任务',
    tabBook: '📖 图鉴',
    tabGuide: '❓ 指南',
    costLabel: (c) => `花费: ${c}`,
    accountBtn: '账号',
    signInTitle: '云端账号与同步',
    signInSubtitle: '登录以跨设备同步金币、皮肤并冲击全球前 50 名。',
    signInGoogle: '使用 Google 登录',
    signInFacebook: '使用 Facebook 登录',
    signInX: '使用 X 登录',
    signInApple: '使用 Apple 登录',
    signInGuest: '游客试玩 (云端)',
    welcomeCloudCta: '登录以恢复并保存云端进度',
    continueBtn: '继续',
    personalStatsTitle: '个人成就',
    statBest: '最高分',
    statRuns: '总局数',
    statMaxFruit: '最高水果',
    statBook: '图鉴',
    statStreak: '连签',
    recentHistoryTitle: '近期战绩',
    powerSwap: '换果',
    powerMagnet: '磁铁',
    powerSwapTitle: '替换水果',
    powerSwapDesc: '将当前手持水果与队列中的下一个水果互换。',
    powerMagnetTitle: '磁铁合成',
    powerMagnetDesc: '自动吸合并合成场上最近的一对同级水果。',
    toastNeedCoinsSwap: (p) => `需要 ${p} 金币才能换果！`,
    toastSwapUsed: '🔄 已切换水果！',
    toastNeedCoinsMagnet: (p) => `需要 ${p} 金币才能使用磁铁！`,
    toastMagnetMerged: (f) => `🧲 磁铁已合成为 ${f}！`,
    toastNoMagnetPair: '🧲 场上暂无可合成的同级水果！',
    bookMergeCount: (n) => `已合成: ${n}`,
    bookBonusClaimed: '✓ 已领',
    bookFirstBonus: (c) => `🎁 +${c}`,
    signOutBtn: '退出登录',
    powerSnipe: '狙击',
    powerSnipeTitle: '精准狙击',
    powerSnipeDesc: '消除最靠近红线的最高处小水果（等级 ≤ 5）。',
    powerVortex: '漩涡',
    powerVortexTitle: '连击漩涡',
    powerVortexDesc: '将同级水果轻柔聚拢，触发自然连锁合成。',
    powerClone: '克隆',
    powerCloneTitle: '高阶克隆',
    powerCloneDesc: '将手中水果变成罐内最高等级的水果（< 11）。',
    powerFever: '狂热',
    powerFeverTitle: '狂热充能',
    powerFeverDesc: '立即激活 Fever 模式（双倍积分）或延长 +5 秒。',
    powerPurge: '净化',
    powerPurgeTitle: '低阶净化',
    powerPurgeDesc: '清除罐内当前最低等级的所有水果。',
    toastNeedCoinsGeneric: (p) => `需要 ${p} 果汁币才能使用该道具！`,
    toastSnipeUsed: (f) => `🎯 已狙击顶部的 ${f}！`,
    toastNoVortexPair: '罐内至少需要 2 个水果才能使用漩涡！',
    toastVortexUsed: '🌀 漩涡已聚拢同级水果！',
    toastNoFruitToClone: '罐内没有可克隆的水果！',
    toastCloneUsed: (f) => `🪞 已将手中水果克隆为 ${f}！`,
    toastFeverTriggered: '🔥 已激活 Fever 模式（双倍积分）！',
    toastFeverExtended: '🔥 Fever 模式已延长 +5 秒！',
    toastPurgeUsed: (n, f) => `✨ 已清除 ${n} 个 ${f}！`,
    powerGravity: '重力压',
    powerGravityTitle: '重力压缩 (80 金币)',
    powerGravityDesc: '将松散的水果向下压实，腾出顶部空间。',
    powerCrown: '双升',
    powerCrownTitle: '皇冠双升 (140 金币)',
    powerCrownDesc: '将最多 2 个高等级水果（11级以下）同时升 +1 级。',
    powerPrism: '棱镜',
    powerPrismTitle: '棱镜同化 (110 金币)',
    powerPrismDesc: '将最多 3 个小水果变为手中同款水果。',
    powerEcho: '双倍分',
    powerEchoTitle: '双倍得分 (95 金币)',
    powerEchoDesc: '10秒内所有合成得分翻倍（可与 Fever 叠加）。',
    powerShield: '护盾',
    powerShieldTitle: '安全护盾 (100 金币)',
    powerShieldDesc: '推开顶部水果并保护警戒线 12 秒。',
    toastGravityUsed: '⬇️ 重力压缩！水果已压实。',
    toastNoCrownTarget: '👑 没有可升级的 11 级以下水果。',
    toastCrownUsed: (n) => `👑 皇冠升级了 ${n} 个水果！`,
    toastNoPrismTarget: '🔮 没有可同化的小水果。',
    toastPrismUsed: (n, f) => `🔮 棱镜已将 ${n} 个水果变为 ${f}！`,
    toastEchoUsed: '🔊 双倍得分激活 10 秒！',
    toastShieldUsed: '🛡️ 安全护盾激活 12 秒！',
    loadoutBtn: '装备配置',
    loadoutTitle: '道具装备栏',
    loadoutSubtitle: '最多选择 5 个辅助道具带入每局游戏。',
    loadoutCount: (c, m) => `已选: ${c}/${m}`,
    loadoutMaxReached: (m) => `最多只能装备 ${m} 个道具！`,
    loadoutMinOne: '请至少保留 1 个道具！',
    loadoutSave: '保存配置',
    loadoutReset: '默认 (5)',
    syncStatusSynced: '刚刚已同步',
    syncStatusSyncing: '同步中...',
    syncStatusOffline: '离线（本地保存）',
    syncStatusLocalOnly: '仅本地保存（未配置 Firebase .env）',
    guestBadge: '游客',
    toastSignedIn: (name) => `已登录：${name}`,
    toastSignedOut: '已退出登录',
    toastAuthError: '登录失败，请重试。',
    toastAuthAccountExists: '该邮箱已绑定其他登录方式，请使用原方式登录。',
    toastAuthUnauthorizedDomain: '当前域名尚未添加到 Firebase 授权域名列表。',
    toastAuthProviderDisabled: 'Firebase 控制台尚未启用该登录方式。',
    toastAuthPopupClosed: '登录弹窗已关闭，请重试。',
    tabLocalTop: '🏆 本地',
    tabGlobalTop: '🌍 全球前 50',
    globalRankLabel: (rank) => `你的全球排名：#${rank}`,
    globalLeaderboardEmpty: '暂无全球排名数据，快去玩一局吧！',
  },
};

export function getStrings(lang: LanguageCode): TranslationStrings {
  return DICT[lang] ?? DICT.en;
}

export function getFruitName(lang: LanguageCode, tier: number): string {
  const names = getStrings(lang).fruitNames;
  const idx = Math.max(0, Math.min(names.length - 1, tier - 1));
  return names[idx] ?? `T${tier}`;
}

