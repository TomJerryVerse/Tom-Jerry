import { KITCHENS } from './kitchens';
import type { SimState } from './types';

export interface BadgeDef {
  id: string;
  title: string;
  hint: string;
  icon: 'trophy' | 'pan' | 'dog' | 'flame' | 'crown';
}

export const BADGE_DEFS: BadgeDef[] = [
  { id: 'first-win', title: 'First Escape', hint: 'Win your first round', icon: 'trophy' },
  { id: 'pan-bonk', title: "Chef's Revenge", hint: 'Bonk Tom with a Frying Pan', icon: 'pan' },
  { id: 'spike-hero', title: 'Watchdog Hero', hint: 'Let Spike chomp Tom', icon: 'dog' },
  { id: 'hot-streak', title: 'Hot Streak', hint: 'Reach a 3-win streak', icon: 'flame' },
  { id: 'kitchen-legend', title: 'Kitchen Legend', hint: 'Clear all 3 kitchens', icon: 'crown' },
];

export interface PlayerProgress {
  bestScore: number;
  winStreak: number;
  bestStreak: number;
  kitchenStars: number[];
  badges: string[];
}

const PROGRESS_KEY = 'cheese-chase-progress-v1';
const LEGACY_BEST_KEY = 'cheese-chase-best-score-v1';

export function emptyProgress(): PlayerProgress {
  return {
    bestScore: 0,
    winStreak: 0,
    bestStreak: 0,
    kitchenStars: KITCHENS.map(() => 0),
    badges: [],
  };
}

export function loadProgress(): PlayerProgress {
  const base = emptyProgress();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
      const kitchenStars = KITCHENS.map((_, i) => {
        const val = parsed.kitchenStars?.[i];
        return typeof val === 'number' && val >= 0 && val <= 3 ? Math.round(val) : 0;
      });
      return {
        bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore > 0 ? Math.round(parsed.bestScore) : 0,
        winStreak: typeof parsed.winStreak === 'number' && parsed.winStreak > 0 ? Math.round(parsed.winStreak) : 0,
        bestStreak: typeof parsed.bestStreak === 'number' && parsed.bestStreak > 0 ? Math.round(parsed.bestStreak) : 0,
        kitchenStars,
        badges: Array.isArray(parsed.badges) ? parsed.badges.filter((id): id is string => typeof id === 'string') : [],
      };
    }
    const legacy = window.localStorage.getItem(LEGACY_BEST_KEY);
    const legacyNum = legacy ? Number(legacy) : 0;
    if (Number.isFinite(legacyNum) && legacyNum > 0) {
      base.bestScore = Math.round(legacyNum);
    }
  } catch {
    // ignore storage/privacy errors
  }
  return base;
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    window.localStorage.setItem(LEGACY_BEST_KEY, String(Math.round(progress.bestScore)));
  } catch {
    // ignore quota errors
  }
}

export function calculateStars(sim: SimState): 1 | 2 | 3 {
  if (sim.phase !== 'victory') return 1;
  if (sim.mode === 'cat') {
    if (sim.timeRemaining >= 25) return 3;
    if (sim.timeRemaining >= 12) return 2;
    return 1;
  }
  // Mouse / 2P: reward full hearts + tricks or speedy clear
  if (sim.lives >= sim.maxLives && (sim.tricksCount >= 1 || sim.timeRemaining >= 15)) {
    return 3;
  }
  if (sim.lives >= 2 || sim.tricksCount >= 1 || sim.timeRemaining >= 12) {
    return 2;
  }
  return 1;
}

export function calculateRankTitle(score: number, stars: number, isVictory: boolean): string {
  if (!isVictory) {
    if (score >= 180) return 'Close Call!';
    return 'Nice Try!';
  }
  if (stars >= 3 || score >= 420) return 'Cartoon Legend';
  if (stars === 2 || score >= 240) return 'Sly Trickster';
  return 'Cheese Rookie';
}

export interface RoundProgressResult {
  nextProgress: PlayerProgress;
  starsEarned: number;
  isNewBest: boolean;
  newBadges: string[];
  rankTitle: string;
}

export function applyRoundProgress(prev: PlayerProgress, sim: SimState): RoundProgressResult {
  const isVictory = sim.phase === 'victory';
  const roundedScore = Math.round(sim.score);
  const isNewBest = roundedScore > prev.bestScore && roundedScore > 0;
  const bestScore = Math.max(prev.bestScore, roundedScore);

  const winStreak = isVictory ? prev.winStreak + 1 : 0;
  const bestStreak = Math.max(prev.bestStreak, winStreak);

  const kitchenStars = [...prev.kitchenStars];
  while (kitchenStars.length < KITCHENS.length) kitchenStars.push(0);

  let starsEarned = 0;
  if (isVictory) {
    starsEarned = calculateStars(sim);
    if (sim.kitchenIndex >= 0 && sim.kitchenIndex < kitchenStars.length) {
      kitchenStars[sim.kitchenIndex] = Math.max(kitchenStars[sim.kitchenIndex], starsEarned);
    }
  }

  const badgeSet = new Set(prev.badges);
  const newBadges: string[] = [];
  const grant = (id: string) => {
    if (!badgeSet.has(id)) {
      badgeSet.add(id);
      newBadges.push(id);
    }
  };

  if (isVictory) grant('first-win');
  if (sim.usedPanBonk) grant('pan-bonk');
  if (sim.usedSpikeChomp) grant('spike-hero');
  if (winStreak >= 3) grant('hot-streak');
  if (kitchenStars.every((s) => s >= 1)) grant('kitchen-legend');

  const nextProgress: PlayerProgress = {
    bestScore,
    winStreak,
    bestStreak,
    kitchenStars,
    badges: Array.from(badgeSet),
  };

  return {
    nextProgress,
    starsEarned,
    isNewBest,
    newBadges,
    rankTitle: calculateRankTitle(roundedScore, starsEarned, isVictory),
  };
}
