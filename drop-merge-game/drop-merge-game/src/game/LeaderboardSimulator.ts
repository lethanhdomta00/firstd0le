export interface RivalComparisonRow {
  readonly rank: number;
  readonly name: string;
  readonly score: number;
  readonly highestTier: number;
  readonly isPlayer: boolean;
}

export interface MatchComparisonResult {
  readonly rows: readonly RivalComparisonRow[];
  readonly playerRankInGroup: number;
  readonly topPercent: number; // e.g. Top 12%
  readonly nextRivalName: string | null;
  readonly pointsToNextRival: number;
}

const ADJECTIVES = [
  'Juicy', 'Sunny', 'Sweet', 'Bouncy', 'Happy', 'Lucky', 'Fresh', 'Zesty', 'Mochi', 'Chibi', 'Turbo', 'Golden',
];
const NOUNS = [
  'Melon', 'Berry', 'Kiwi', 'Peach', 'Plum', 'Citrus', 'Mango', 'Fox', 'Cat', 'Panda', 'Bee', 'Star',
];

const RIVAL_POOL = [
  'Sakura99', 'MinhDrop', 'MochiCat', 'Alex_VN', 'YukiPop', 'BobaKing',
  'Kira_RU', 'SunnyBee', 'LeoFruit', 'NanaJuicy', 'Taro2026', 'ChibiMelon',
  'HanaPeach', 'LinhKiwi', 'MaxPlum', 'ViviBerry', 'OreoCat', 'Kaito88',
  'MimiDrop', 'BaoMelon', 'Sora_JP', 'DimaPlay', 'HoneyBear', 'ZestyLime',
];

export function generateRandomPlayerName(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]!;
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)]!;
  const num = 10 + Math.floor(Math.random() * 90);
  return `${adj}${noun}${num}`;
}

function estimateTierForScore(score: number): number {
  if (score >= 4500) return 11;
  if (score >= 2800) return 10;
  if (score >= 1700) return 9;
  if (score >= 1000) return 8;
  if (score >= 550) return 7;
  if (score >= 260) return 6;
  if (score >= 120) return 5;
  if (score >= 50) return 4;
  if (score >= 20) return 3;
  return 2;
}

/**
 * Generates a motivating post-match comparison against 4 random rival players
 * clustered around the player's score (some slightly higher to spark "one more run!",
 * some slightly lower for satisfaction).
 */
export function buildMatchComparison(
  playerName: string,
  playerScore: number,
  playerHighestTier: number,
): MatchComparisonResult {
  // Pick 4 unique random rival names different from playerName
  const pool = RIVAL_POOL.filter((n) => n.toLowerCase() !== playerName.toLowerCase());
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  const picked = pool.slice(0, 4);

  // Cluster rival scores realistically around playerScore
  const base = Math.max(40, playerScore);
  const factors = [
    1.22 + Math.random() * 0.25, // clearly higher target
    1.04 + Math.random() * 0.1, // just barely ahead ("so close!")
    0.76 + Math.random() * 0.16, // slightly behind
    0.48 + Math.random() * 0.2, // comfortably beaten
  ];

  const entries: Array<{ name: string; score: number; highestTier: number; isPlayer: boolean }> = [
    {
      name: playerName,
      score: playerScore,
      highestTier: playerHighestTier,
      isPlayer: true,
    },
  ];

  for (let i = 0; i < picked.length; i++) {
    let rScore = Math.max(4, Math.round((base * factors[i]!) / 2) * 2);
    if (rScore === playerScore) rScore += i < 2 ? 6 : -4;
    entries.push({
      name: picked[i]!,
      score: Math.max(2, rScore),
      highestTier: estimateTierForScore(rScore),
      isPlayer: false,
    });
  }

  entries.sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : 1));

  const rows: RivalComparisonRow[] = entries.map((e, idx) => ({
    rank: idx + 1,
    name: e.name,
    score: e.score,
    highestTier: e.highestTier,
    isPlayer: e.isPlayer,
  }));

  const playerIdx = rows.findIndex((r) => r.isPlayer);
  const nextAbove = playerIdx > 0 ? rows[playerIdx - 1]! : null;

  // Smooth global percentile estimate based on score
  const topPercent = Math.max(
    1,
    Math.min(95, Math.round(92 * Math.exp(-playerScore / 1450) + 2)),
  );

  return {
    rows,
    playerRankInGroup: playerIdx + 1,
    topPercent,
    nextRivalName: nextAbove ? nextAbove.name : null,
    pointsToNextRival: nextAbove ? Math.max(1, nextAbove.score - playerScore) : 0,
  };
}

