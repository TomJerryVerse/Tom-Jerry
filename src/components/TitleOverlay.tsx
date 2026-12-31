import { Flame, Info, Play, Star, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { KITCHENS } from '../game/kitchens';
import { BADGE_DEFS } from '../game/progress';
import type { HudSnapshot, PlayMode } from '../game/types';
import { type GetProfileUrlFn, ProfileAvatar, ProfileName } from './Free4TalkProfile';
import { CatMiniIcon, CheeseChaseLogo, MouseMiniIcon } from './Icons';

interface TitleOverlayProps {
  hud: HudSnapshot;
  onSelectMode: (mode: PlayMode) => void;
  onSelectKitchen: (index: number) => void;
  onStart: () => void;
  onToggleMute: () => void;
  onOpenBadges: () => void;
  onOpenPublishGuide: () => void;
  getProfileUrl: GetProfileUrlFn;
}

export function TitleOverlay({
  hud,
  onSelectMode,
  onSelectKitchen,
  onStart,
  onToggleMute,
  onOpenBadges,
  onOpenPublishGuide,
  getProfileUrl,
}: TitleOverlayProps) {
  const isRoom = hud.isFree4Talk && !hud.roomIsSoloPractice;
  const activeMode = hud.mode;

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-4 sm:p-6 pointer-events-none">
      {/* Top quiet utility button */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#2A211B] bg-[#FAF3E0] pl-1.5 pr-2.5 sm:pr-3 py-1 rounded-xl cartoon-outline-sm whitespace-nowrap shrink-0">
            <img
              src="./logo.png"
              alt="Tom &amp; Jerry icon"
              width={22}
              height={22}
              className="w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-md border border-[#2A211B] object-cover shrink-0"
            />
            {hud.bestScore > 0 ? (
              <span className="tabular-nums">Best: {hud.bestScore}</span>
            ) : (
              <span>
                Tom &amp; Jerry<span className="hidden sm:inline"> Classic</span>
              </span>
            )}
          </div>
          {hud.winStreak > 0 && (
            <div
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FAF3E0] bg-[#E23E28] px-2 py-1.5 rounded-xl cartoon-outline-sm whitespace-nowrap tabular-nums"
              aria-label={`Win streak ${hud.winStreak}`}
            >
              <Flame className="w-3.5 h-3.5 fill-[#FFE047] text-[#FFE047]" />
              <span>{hud.winStreak}</span>
            </div>
          )}
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBadges}
            className="inline-flex items-center gap-1 rounded-xl bg-[#FFF0A6] px-2.5 sm:px-3 py-2 text-xs font-extrabold text-[#2A211B] cartoon-btn whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            aria-label="Open trophies and medals"
          >
            <Trophy className="w-4 h-4" />
            <span className="tabular-nums">
              {hud.badges.length}/{BADGE_DEFS.length}
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF3E0] px-2.5 sm:px-3 py-2 text-xs font-extrabold text-[#2A211B] cartoon-btn whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {hud.muted ? 'Sound Off' : 'Sound On'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenPublishGuide}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF3E0] px-2.5 sm:px-3.5 py-2 text-xs font-extrabold text-[#2A211B] cartoon-btn whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            aria-label="Free4Talk publish guide"
          >
            <Info className="w-4 h-4" />
            <span>
              <span className="hidden sm:inline">Free4Talk </span>Publish
            </span>
          </button>
        </div>
      </div>

      {/* Center focal title lockup over live animated kitchen */}
      <div className="flex flex-col items-center gap-4 max-w-md w-full">
        <CheeseChaseLogo className="w-[300px] sm:w-[370px] h-auto drop-shadow-[0_6px_0_rgba(42,33,27,0.18)]" />

        {/* Free4Talk Room Lobby (auto-shown when running inside a Free4Talk voice room) */}
        {isRoom && (
          <div className="pointer-events-auto w-full rounded-2xl bg-[#FAF3E0] p-3 cartoon-outline flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#2A211B]">
              <span>Free4Talk Room</span>
              <span className="tabular-nums">{hud.roomParticipants.length} joined</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {hud.roomParticipants.slice(0, 4).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-1.5 rounded-lg bg-[#EEDFB9] px-2 py-1 border-2 border-[#2A211B]"
                >
                  <ProfileAvatar id={p.id} size={22} getProfileUrl={getProfileUrl} borderClassName="border border-[#2A211B]" />
                  <ProfileName
                    id={p.id}
                    height={18}
                    fontSize={12}
                    className="w-[88px] shrink-0"
                    getProfileUrl={getProfileUrl}
                  />
                </div>
              ))}
            </div>
            {hud.ownerLeft && (
              <p className="text-xs font-bold text-[#B33322]">
                Room owner left — switch to Solo mode to keep playing.
              </p>
            )}
          </div>
        )}

        {/* Mode Selector */}
        <div
          className="pointer-events-auto flex flex-wrap justify-center items-center gap-1.5 rounded-2xl bg-[#FAF3E0] p-1.5 cartoon-outline-sm"
          role="group"
          aria-label="Game mode"
        >
          <button
            type="button"
            onClick={() => onSelectMode('mouse')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
              activeMode === 'mouse'
                ? 'bg-[#A86832] text-[#FAF3E0] border-2 border-[#2A211B]'
                : 'text-[#2A211B] hover:bg-[#EEDFB9]'
            }`}
          >
            <MouseMiniIcon className="w-4 h-4" />
            <span>Play Jerry</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('cat')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
              activeMode === 'cat'
                ? 'bg-[#4F7396] text-[#FAF3E0] border-2 border-[#2A211B]'
                : 'text-[#2A211B] hover:bg-[#EEDFB9]'
            }`}
          >
            <CatMiniIcon className="w-4 h-4" />
            <span>Play Tom</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('local2p')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
              activeMode === 'local2p'
                ? 'bg-[#4A7856] text-[#FAF3E0] border-2 border-[#2A211B]'
                : 'text-[#2A211B] hover:bg-[#EEDFB9]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>2 Players</span>
          </button>
          {isRoom && hud.roomParticipants.length >= 2 && (
            <button
              type="button"
              onClick={() => onSelectMode('room')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                activeMode === 'room'
                  ? 'bg-[#E23E28] text-[#FAF3E0] border-2 border-[#2A211B]'
                  : 'text-[#2A211B] hover:bg-[#EEDFB9]'
              }`}
            >
              <span>Room Match</span>
            </button>
          )}
        </div>

        {/* Kitchen Selector */}
        <div
          className="pointer-events-auto flex flex-wrap justify-center items-center gap-1 rounded-xl bg-[#FAF3E0]/95 p-1 cartoon-outline-sm"
          role="group"
          aria-label="Choose kitchen"
        >
          {KITCHENS.map((k, idx) => {
            const stars = hud.kitchenStars[idx] ?? 0;
            const selected = hud.kitchenIndex === idx;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => onSelectKitchen(idx)}
                className={`inline-flex flex-col items-center rounded-lg px-2.5 py-1 text-[11px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#2A211B] text-[#FAF3E0]'
                    : 'text-[#6B4423] hover:bg-[#EEDFB9]'
                }`}
              >
                <span>{k.name}</span>
                {stars > 0 && (
                  <span className="inline-flex items-center gap-0.5 mt-0.5" aria-label={`${stars} of 3 stars`}>
                    {[0, 1, 2].map((s) => (
                      <Star
                        key={s}
                        className={`w-2.5 h-2.5 ${
                          s < stars
                            ? 'fill-[#FFD84D] text-[#FFD84D]'
                            : selected
                              ? 'text-[#FAF3E0]/30'
                              : 'text-[#B9A785]'
                        }`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Single bold primary Start CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="pointer-events-auto inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#F5B727] hover:bg-[#FFCA45] px-10 py-3.5 font-display text-2xl font-bold text-[#2A211B] cartoon-btn whitespace-nowrap cursor-pointer"
        >
          <Play className="w-6 h-6 fill-[#2A211B]" />
          <span>Play Now</span>
        </button>
      </div>

      {/* Single flat control hint along bottom safe margin */}
      <p className="font-display text-xs sm:text-sm font-semibold text-[#2A211B] bg-[#FAF3E0]/95 px-4 py-1 rounded-lg text-center">
        {activeMode === 'local2p'
          ? 'Jerry: WASD · Space · Trap E  |  Tom: Arrows · Enter'
          : 'Touch / Drag Screen or Joystick · Space Dash · E Trap'}
      </p>
    </div>
  );
}
