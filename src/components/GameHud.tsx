import { Eye, Pause, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { BananaIcon, CheeseIcon, HeartPip } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onDash: () => void;
  onTrap: () => void;
}

export function GameHud({
  hud,
  onToggleMute,
  onTogglePause,
  onRestart,
  onDash,
  onTrap,
}: GameHudProps) {
  const isRoom = hud.mode === 'room' && hud.isFree4Talk && !hud.roomIsSoloPractice;
  const isSpectator = isRoom && hud.roomSeat === 'spectator';
  const isCatPlayer =
    hud.mode === 'cat' || (isRoom && hud.roomSeat === 'cat');
  const canControlMatch = !isRoom || hud.myRole === 'OWNER';
  const showMouseAbilities =
    !isSpectator &&
    (hud.mode === 'mouse' || hud.mode === 'local2p' || (isRoom && hud.roomSeat === 'mouse'));
  const showDashButton = !isSpectator;
  const dashPct = Math.round((isCatPlayer ? hud.catDashReadyRatio : hud.dashReadyRatio) * 100);
  const secondsLeft = Math.ceil(hud.timeRemaining);
  const lowTime = secondsLeft <= 12;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none p-1.5 sm:p-3.5 flex flex-col justify-between">
      {/* Top Perimeter Strip */}
      <div className="flex items-start justify-between gap-1 sm:gap-2">
        {/* Top-Left: Score & Cheese Progress */}
        <div className="flex items-center gap-1 sm:gap-3 rounded-lg sm:rounded-2xl bg-[#FAF3E0] px-2 sm:px-3.5 py-0.5 sm:py-1.5 cartoon-outline-sm shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5">
            <CheeseIcon className="w-4 h-4 sm:w-6 sm:h-6 shrink-0" />
            <div className="leading-none">
              <div className="font-display text-sm sm:text-2xl font-bold text-[#2A211B] tabular-nums">
                {hud.score}
              </div>
              <div className="text-[8px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#6B4423] tabular-nums whitespace-nowrap">
                {hud.cheesesCollected}/{hud.cheesesTotal}
                <span className="hidden sm:inline"> Cheese</span>
              </div>
            </div>
          </div>
          {hud.combo > 1 && (
            <div className="font-display text-[11px] sm:text-sm font-bold text-[#E23E28] tabular-nums border-l-2 border-[#D9C7A3] pl-1 sm:pl-2.5">
              ×{Math.min(4, hud.combo)}
            </div>
          )}
        </div>

        {/* Top-Center: Vitality Pips (Mouse) / Spectator Tag + Timer */}
        <div className="flex items-center gap-1 sm:gap-3 rounded-lg sm:rounded-2xl bg-[#FAF3E0] px-2 sm:px-3.5 py-0.5 sm:py-1.5 cartoon-outline-sm min-w-0">
          {hud.mode === 'mouse' && (
            <div className="flex items-center gap-0 sm:gap-0.5 shrink-0" aria-label={`${hud.lives} of ${hud.maxLives} hearts remaining`}>
              {Array.from({ length: hud.maxLives }).map((_, i) => (
                <HeartPip key={i} full={i < hud.lives} />
              ))}
            </div>
          )}
          <div className="leading-none text-center shrink-0">
            <div
              className={`font-display text-sm sm:text-2xl font-bold tabular-nums ${
                lowTime ? 'text-[#E23E28]' : 'text-[#2A211B]'
              }`}
            >
              {secondsLeft}s
            </div>
            {hud.feverActive ? (
              <div className="text-[8px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#C72C1A] whitespace-nowrap">
                Fever ×2
              </div>
            ) : isSpectator ? (
              <div className="inline-flex items-center gap-1 text-[8px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#4F7396] whitespace-nowrap">
                <Eye className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span>{hud.myRole === 'OWNER' ? 'Host · Watch' : 'Spectating'}</span>
              </div>
            ) : isRoom ? (
              <div className="text-[8px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#6B4423] whitespace-nowrap">
                {hud.myRole === 'OWNER'
                  ? hud.roomSeat === 'cat'
                    ? 'Host · Tom'
                    : 'Host · Jerry'
                  : hud.roomSeat === 'cat'
                    ? 'Playing Tom'
                    : 'Playing Jerry'}
              </div>
            ) : (
              <div className="hidden sm:block text-[10px] font-extrabold uppercase tracking-wider text-[#6B4423] whitespace-nowrap">
                {hud.kitchenName}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right: Utility Icon Buttons */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              onToggleMute();
              e.currentTarget.blur();
            }}
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
            className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#FAF3E0] text-[#2A211B] flex items-center justify-center cartoon-btn cursor-pointer touch-manipulation"
          >
            {hud.muted ? <VolumeX className="w-3.5 h-3.5 sm:w-5 sm:h-5" /> : <Volume2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />}
          </button>
          {canControlMatch && (
            <>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  onTogglePause();
                  e.currentTarget.blur();
                }}
                aria-label="Pause game"
                className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#FAF3E0] text-[#2A211B] flex items-center justify-center cartoon-btn cursor-pointer touch-manipulation"
              >
                <Pause className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  onRestart();
                  e.currentTarget.blur();
                }}
                aria-label="Restart round"
                className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#FAF3E0] text-[#2A211B] flex items-center justify-center cartoon-btn cursor-pointer touch-manipulation"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom Compact Ability Sockets — Left on mobile (opposite right-hand joystick), Right on desktop */}
      <div className="flex items-end justify-start lg:justify-end gap-1.5 sm:gap-2 pb-0.5 pl-0.5 lg:pb-0 lg:pl-0">
        {hud.paybackActive && (
          <div className="rounded-lg sm:rounded-2xl bg-[#FFE047] px-2 sm:px-3.5 py-1 sm:py-2 cartoon-outline-sm font-display text-[10px] sm:text-sm font-bold text-[#2A211B] whitespace-nowrap">
            BONK TOM!
          </div>
        )}
        {showMouseAbilities && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              onTrap();
              e.currentTarget.blur();
            }}
            disabled={hud.bananaAmmo <= 0}
            aria-label={`Drop banana trap (${hud.bananaAmmo} left)`}
            className={`pointer-events-auto flex items-center gap-1 sm:gap-2 rounded-xl sm:rounded-2xl px-2 py-1.5 sm:px-3.5 sm:py-2 cartoon-btn cursor-pointer touch-manipulation ${
              hud.bananaAmmo > 0
                ? 'bg-[#FFF0A6] text-[#2A211B]'
                : 'bg-[#E5DAC2] text-[#7D6C56] opacity-75 cursor-default'
            }`}
          >
            <BananaIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            <div className="leading-none text-left">
              <div className="font-display text-xs sm:text-sm font-bold tabular-nums">
                ×{hud.bananaAmmo}
              </div>
              <div className="text-[8px] sm:text-[10px] font-extrabold uppercase tracking-wider">
                Trap<span className="hidden sm:inline"> [E]</span>
              </div>
            </div>
          </button>
        )}

        {showDashButton && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              onDash();
              e.currentTarget.blur();
            }}
            aria-label={isCatPlayer ? 'Cat pounce lunge' : 'Mouse dash'}
            className={`pointer-events-auto flex items-center gap-1 sm:gap-2 rounded-xl sm:rounded-2xl px-2.5 py-1.5 sm:px-4 sm:py-2 cartoon-btn cursor-pointer touch-manipulation ${
              dashPct >= 100
                ? isCatPlayer
                  ? 'bg-[#4F7396] text-[#FAF3E0]'
                  : 'bg-[#F5B727] text-[#2A211B]'
                : 'bg-[#E5DAC2] text-[#6B5A45]'
            }`}
          >
            <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
            <div className="leading-none text-left">
              <div className="font-display text-xs sm:text-sm font-bold tabular-nums">
                {dashPct >= 100 ? (isCatPlayer ? 'Pounce' : 'Dash') : `${dashPct}%`}
              </div>
              <div className="text-[8px] sm:text-[10px] font-extrabold uppercase tracking-wider">
                <span className="sm:hidden">Go</span>
                <span className="hidden sm:inline">Space</span>
              </div>
            </div>
          </button>
        )}
      </div>
    </div>
  );
}
