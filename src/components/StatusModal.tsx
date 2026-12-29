import { Flame, Home, Play, RotateCcw, Star, Trophy } from 'lucide-react';
import { BADGE_DEFS } from '../game/progress';
import type { HudSnapshot } from '../game/types';
import { CatMiniIcon, CheeseIcon, MouseMiniIcon } from './Icons';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onNextKitchen: () => void;
  onTitle: () => void;
}

export function StatusModal({
  hud,
  onResume,
  onRestart,
  onNextKitchen,
  onTitle,
}: StatusModalProps) {
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';

  const heading = isPaused
    ? 'Paused'
    : isVictory
      ? hud.mode === 'local2p'
        ? hud.winner === 'cat'
          ? 'Tom Wins!'
          : 'Jerry Wins!'
        : hud.mode === 'cat'
          ? 'Gotcha, Jerry!'
          : 'Jerry Escaped!'
      : hud.mode === 'cat'
        ? 'Jerry Got Away!'
        : hud.timeRemaining <= 0
          ? 'Time Up!'
          : 'Caught by Tom!';

  const subtext = isPaused
    ? `${hud.kitchenName} · Take a quick breather`
    : isVictory
      ? 'Classic slapstick win! Ready for the next kitchen?'
      : 'Grab a Frying Pan to BONK Tom or drop a Banana Peel!';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#2A211B]/55"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#FAF3E0] p-6 cartoon-outline flex flex-col items-center text-center gap-4">
        <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F5B727] cartoon-outline-sm">
          {isPaused ? (
            <CheeseIcon className="w-9 h-9" />
          ) : isVictory ? (
            <Trophy className="w-8 h-8 text-[#2A211B]" />
          ) : hud.winner === 'cat' ? (
            <CatMiniIcon className="w-9 h-9" />
          ) : (
            <MouseMiniIcon className="w-9 h-9" />
          )}
        </div>

        {/* 3-Star Rating Row on Victory */}
        {isVictory && (
          <div className="flex items-center justify-center gap-2 -mt-1" aria-label={`${hud.starsEarned} of 3 stars earned`}>
            {[0, 1, 2].map((i) => {
              const filled = i < hud.starsEarned;
              return (
                <Star
                  key={i}
                  className={`${i === 1 ? 'w-10 h-10 -mt-2' : 'w-8 h-8'} ${
                    filled
                      ? 'fill-[#FFD84D] text-[#2A211B] drop-shadow-[0_2px_0_#2A211B]'
                      : 'fill-[#E5DAC2] text-[#A89674]'
                  }`}
                  strokeWidth={2.4}
                />
              );
            })}
          </div>
        )}

        <div>
          <h2 className="font-display text-3xl font-bold text-[#2A211B] leading-tight">
            {heading}
          </h2>
          {!isPaused && (hud.rankTitle || hud.isNewBest || hud.winStreak > 1) && (
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
              {hud.rankTitle && (
                <span className="text-[11px] font-extrabold uppercase tracking-wider bg-[#2A211B] text-[#FAF3E0] px-2.5 py-0.5 rounded-lg">
                  {hud.rankTitle}
                </span>
              )}
              {hud.isNewBest && (
                <span className="text-[11px] font-extrabold uppercase tracking-wider bg-[#FFE047] text-[#2A211B] border-2 border-[#2A211B] px-2 py-0.5 rounded-lg">
                  New Best!
                </span>
              )}
              {isVictory && hud.winStreak > 1 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider bg-[#E23E28] text-[#FAF3E0] px-2 py-0.5 rounded-lg tabular-nums">
                  <Flame className="w-3 h-3 fill-[#FFE047] text-[#FFE047]" />
                  Streak {hud.winStreak}
                </span>
              )}
            </div>
          )}
          <p className="mt-1.5 text-sm font-bold text-[#6B4423]">{subtext}</p>
        </div>

        {/* Newly unlocked medals */}
        {!isPaused && hud.newBadges.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
            {hud.newBadges.map((id) => {
              const def = BADGE_DEFS.find((b) => b.id === id);
              if (!def) return null;
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#FFF0A6] border-2 border-[#2A211B] px-2.5 py-1 text-[11px] font-extrabold text-[#2A211B]"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#C78500]" />
                  New Badge: {def.title}
                </span>
              );
            })}
          </div>
        )}

        {/* Stat tiles */}
        <div className="grid grid-cols-4 gap-1.5 w-full">
          <div className="rounded-xl bg-[#EEDFB9] p-2 border-2 border-[#2A211B]">
            <div className="font-display text-lg font-bold text-[#2A211B] tabular-nums">
              {hud.score}
            </div>
            <div className="text-[10px] font-extrabold uppercase text-[#6B4423]">Score</div>
          </div>
          <div className="rounded-xl bg-[#EEDFB9] p-2 border-2 border-[#2A211B]">
            <div className="font-display text-lg font-bold text-[#2A211B] tabular-nums">
              {hud.bestScore}
            </div>
            <div className="text-[10px] font-extrabold uppercase text-[#6B4423]">Best</div>
          </div>
          <div className="rounded-xl bg-[#EEDFB9] p-2 border-2 border-[#2A211B]">
            <div className="font-display text-lg font-bold text-[#2A211B] tabular-nums">
              {hud.cheesesCollected}/{hud.cheesesTotal}
            </div>
            <div className="text-[10px] font-extrabold uppercase text-[#6B4423]">Cheese</div>
          </div>
          <div className="rounded-xl bg-[#EEDFB9] p-2 border-2 border-[#2A211B]">
            <div className="font-display text-lg font-bold text-[#2A211B] tabular-nums">
              {hud.tricksCount}
            </div>
            <div className="text-[10px] font-extrabold uppercase text-[#6B4423]">Tricks</div>
          </div>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="flex flex-col gap-2.5 w-full mt-1">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F5B727] px-6 py-3 font-display text-lg font-bold text-[#2A211B] cartoon-btn cursor-pointer"
            >
              <Play className="w-5 h-5 fill-[#2A211B]" />
              <span>Resume</span>
            </button>
          ) : isVictory && hud.mode === 'mouse' ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextKitchen}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F5B727] px-6 py-3 font-display text-lg font-bold text-[#2A211B] cartoon-btn cursor-pointer"
            >
              <Play className="w-5 h-5 fill-[#2A211B]" />
              <span>Next Kitchen</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F5B727] px-6 py-3 font-display text-lg font-bold text-[#2A211B] cartoon-btn cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Play Again</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            {isPaused && (
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EEDFB9] px-4 py-2.5 text-sm font-extrabold text-[#2A211B] cartoon-btn cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EEDFB9] px-4 py-2.5 text-sm font-extrabold text-[#2A211B] cartoon-btn cursor-pointer ${
                isPaused ? '' : 'col-span-2'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Title</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
