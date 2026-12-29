import { Crown, Eye, Play, Users, Volume2, VolumeX } from 'lucide-react';
import { KITCHENS } from '../game/kitchens';
import type { HudSnapshot, RoomSeat } from '../game/types';
import { CatMiniIcon, CheeseChaseLogo, MouseMiniIcon } from './Icons';

interface RoomLobbyProps {
  hud: HudSnapshot;
  onPickSeat: (seat: RoomSeat) => void;
  onSelectKitchen: (index: number) => void;
  onStartMatch: () => void;
  onToggleMute: () => void;
  onEnterSoloPractice: () => void;
  getProfileUrl: (type: 'name' | 'avatar', id: string) => string;
}

function PlayerIdentity({
  id,
  isMe,
  isOwner,
  getProfileUrl,
}: {
  id: string;
  isMe: boolean;
  isOwner: boolean;
  getProfileUrl: (type: 'name' | 'avatar', id: string) => string;
}) {
  return (
    <div className="flex items-center justify-center gap-1.5 min-w-0">
      <iframe
        src={getProfileUrl('avatar', id)}
        sandbox="allow-scripts allow-same-origin"
        title="Player avatar"
        className="w-7 h-7 rounded-full border-2 border-[#2A211B] bg-[#FAF3E0] pointer-events-none shrink-0"
      />
      <iframe
        src={getProfileUrl('name', id)}
        sandbox="allow-scripts allow-same-origin"
        title="Player name"
        className="w-24 sm:w-28 h-5 border-0 bg-transparent pointer-events-none shrink-0"
      />
      {isOwner && <Crown className="w-3.5 h-3.5 text-[#C97F00] fill-[#FFE047] shrink-0" aria-label="Room Owner" />}
      {isMe && <span className="text-[10px] font-extrabold text-[#6B4423] shrink-0">(You)</span>}
    </div>
  );
}

export function RoomLobby({
  hud,
  onPickSeat,
  onSelectKitchen,
  onStartMatch,
  onToggleMute,
  onEnterSoloPractice,
  getProfileUrl,
}: RoomLobbyProps) {
  const isOwner = hud.myRole === 'OWNER';
  const ownerId = hud.roomParticipants.find((p) => p.role === 'OWNER')?.id ?? '';
  const mouseTakenByOther = Boolean(hud.roomMousePlayerId && hud.roomMousePlayerId !== hud.myId);
  const catTakenByOther = Boolean(hud.roomCatPlayerId && hud.roomCatPlayerId !== hud.myId);
  const isMouseMe = hud.roomSeat === 'mouse';
  const isCatMe = hud.roomSeat === 'cat';
  const isSpectator = hud.roomSeat === 'spectator';
  const hasAnyPlayer = Boolean(hud.roomMousePlayerId || hud.roomCatPlayerId);
  const isFullPvp = Boolean(hud.roomMousePlayerId && hud.roomCatPlayerId);

  const spectators = hud.roomParticipants.filter(
    (p) => p.id !== hud.roomMousePlayerId && p.id !== hud.roomCatPlayerId,
  );

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-3 sm:p-5 pointer-events-none overflow-y-auto">
      {/* Top bar */}
      <div className="w-full max-w-2xl flex items-center justify-between gap-2 shrink-0">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-[#FAF3E0] px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-[#2A211B] cartoon-outline-sm whitespace-nowrap">
          <Users className="w-3.5 h-3.5 text-[#4A7856]" />
          <span className="tabular-nums">{hud.roomParticipants.length} in room</span>
          <span aria-hidden="true" className="text-[#9E8869]">·</span>
          <span className="text-[#6B4423]">{isOwner ? 'Owner' : 'Guest'}</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-[#FAF3E0] px-2.5 sm:px-3 py-2 text-xs font-extrabold text-[#2A211B] cartoon-btn whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
        >
          {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="hidden sm:inline">{hud.muted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Main Shared Lobby Card */}
      <div className="w-full max-w-xl flex flex-col items-center gap-2.5 sm:gap-3 my-auto py-2">
        <CheeseChaseLogo className="w-[230px] sm:w-[290px] h-auto drop-shadow-[0_5px_0_rgba(42,33,27,0.18)]" />

        <div className="pointer-events-auto w-full rounded-3xl bg-[#FAF3E0] p-3.5 sm:p-5 cartoon-outline flex flex-col gap-3">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#2A211B] leading-tight">
                Shared Room Lobby
              </h2>
              <p className="text-xs font-bold text-[#6B4423]">
                {hud.ownerLeft
                  ? 'The room owner left the app.'
                  : isFullPvp
                    ? 'Both sides ready — live 1v1 chase!'
                    : hasAnyPlayer
                      ? 'Empty side uses AI until a friend joins.'
                      : 'Pick Jerry or Tom to start!'}
              </p>
            </div>
            {isSpectator && !hud.ownerLeft && (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#2A211B] bg-[#EEDFB9] px-2.5 py-1 rounded-lg border-2 border-[#2A211B] whitespace-nowrap shrink-0">
                <Eye className="w-3.5 h-3.5" />
                Spectating
              </span>
            )}
          </div>

          {hud.ownerLeft && (
            <div className="rounded-xl bg-[#FDEEE9] border-2 border-[#B33322] p-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#8A2417]">
                Owner disconnected. Switch to solo play?
              </span>
              <button
                type="button"
                onClick={onEnterSoloPractice}
                className="rounded-lg bg-[#F5B727] px-3 py-1.5 text-xs font-extrabold text-[#2A211B] border-2 border-[#2A211B] whitespace-nowrap cursor-pointer"
              >
                Play Solo
              </button>
            </div>
          )}

          {/* Two Role Selection Cards: Jerry & Tom */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Jerry Seat */}
            <div
              className={`rounded-2xl p-2.5 sm:p-3 border-3 border-[#2A211B] flex flex-col items-center gap-2 text-center transition-colors ${
                isMouseMe ? 'bg-[#F5E1C8]' : 'bg-[#EFE3CA]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-display text-base sm:text-lg font-bold text-[#2A211B]">
                <MouseMiniIcon className="w-5 h-5" />
                <span>Jerry</span>
              </div>
              <div className="min-h-[28px] flex items-center justify-center w-full overflow-hidden">
                {hud.roomMousePlayerId ? (
                  <PlayerIdentity
                    id={hud.roomMousePlayerId}
                    isMe={isMouseMe}
                    isOwner={hud.roomMousePlayerId === ownerId}
                    getProfileUrl={getProfileUrl}
                  />
                ) : (
                  <span className="text-xs font-bold text-[#7D664B]">Open seat (AI)</span>
                )}
              </div>
              <button
                type="button"
                disabled={mouseTakenByOther || hud.ownerLeft}
                onClick={() => onPickSeat(isMouseMe ? 'spectator' : 'mouse')}
                className={`w-full rounded-xl px-2.5 py-2 text-xs font-extrabold cartoon-btn whitespace-nowrap touch-manipulation ${
                  isMouseMe
                    ? 'bg-[#2A211B] text-[#FAF3E0] cursor-pointer'
                    : mouseTakenByOther || hud.ownerLeft
                      ? 'bg-[#DCD0B6] text-[#7D664B] opacity-75 cursor-not-allowed'
                      : 'bg-[#A86832] text-[#FAF3E0] cursor-pointer'
                }`}
              >
                {isMouseMe ? 'Leave Seat' : mouseTakenByOther ? 'Taken' : 'Pick Jerry'}
              </button>
            </div>

            {/* Tom Seat */}
            <div
              className={`rounded-2xl p-2.5 sm:p-3 border-3 border-[#2A211B] flex flex-col items-center gap-2 text-center transition-colors ${
                isCatMe ? 'bg-[#D7E3EE]' : 'bg-[#EFE3CA]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-display text-base sm:text-lg font-bold text-[#2A211B]">
                <CatMiniIcon className="w-5 h-5" />
                <span>Tom</span>
              </div>
              <div className="min-h-[28px] flex items-center justify-center w-full overflow-hidden">
                {hud.roomCatPlayerId ? (
                  <PlayerIdentity
                    id={hud.roomCatPlayerId}
                    isMe={isCatMe}
                    isOwner={hud.roomCatPlayerId === ownerId}
                    getProfileUrl={getProfileUrl}
                  />
                ) : (
                  <span className="text-xs font-bold text-[#7D664B]">Open seat (AI)</span>
                )}
              </div>
              <button
                type="button"
                disabled={catTakenByOther || hud.ownerLeft}
                onClick={() => onPickSeat(isCatMe ? 'spectator' : 'cat')}
                className={`w-full rounded-xl px-2.5 py-2 text-xs font-extrabold cartoon-btn whitespace-nowrap touch-manipulation ${
                  isCatMe
                    ? 'bg-[#2A211B] text-[#FAF3E0] cursor-pointer'
                    : catTakenByOther || hud.ownerLeft
                      ? 'bg-[#DCD0B6] text-[#7D664B] opacity-75 cursor-not-allowed'
                      : 'bg-[#4F7396] text-[#FAF3E0] cursor-pointer'
                }`}
              >
                {isCatMe ? 'Leave Seat' : catTakenByOther ? 'Taken' : 'Pick Tom'}
              </button>
            </div>
          </div>

          {/* Spectators Row */}
          {spectators.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#6B4423] pt-0.5">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Spectators ({spectators.length}):</span>
              <div className="flex flex-wrap gap-1.5">
                {spectators.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#EEDFB9] px-1.5 py-0.5 border border-[#2A211B]/40"
                  >
                    <iframe
                      src={getProfileUrl('avatar', p.id)}
                      sandbox="allow-scripts allow-same-origin"
                      title="Spectator avatar"
                      className="w-4 h-4 rounded-full border-0 bg-transparent pointer-events-none"
                    />
                    <iframe
                      src={getProfileUrl('name', p.id)}
                      sandbox="allow-scripts allow-same-origin"
                      title="Spectator name"
                      className="w-16 h-4 border-0 bg-transparent pointer-events-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Kitchen Map Selection (Owner-only!) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[#6B4423]">
              <span>Kitchen Map</span>
              <span>{isOwner ? 'Owner selects map' : 'Selected by owner'}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Choose kitchen map">
              {KITCHENS.map((k, idx) => {
                const selected = hud.kitchenIndex === idx;
                return (
                  <button
                    key={k.id}
                    type="button"
                    disabled={!isOwner || hud.ownerLeft}
                    onClick={() => onSelectKitchen(idx)}
                    className={`rounded-xl px-2 py-2 text-[11px] sm:text-xs font-extrabold whitespace-nowrap truncate transition-colors touch-manipulation border-2 ${
                      selected
                        ? 'bg-[#2A211B] text-[#FAF3E0] border-[#2A211B]'
                        : isOwner && !hud.ownerLeft
                          ? 'bg-[#EFE3CA] text-[#2A211B] border-[#C9B592] hover:bg-[#E4D2AF] cursor-pointer'
                          : 'bg-[#EFE3CA]/70 text-[#7D664B] border-[#D9C7A3] cursor-not-allowed'
                    }`}
                  >
                    {k.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start CTA (Owner only) / Waiting message (Guest) */}
          {isOwner ? (
            <button
              type="button"
              data-start="true"
              disabled={!hasAnyPlayer || hud.ownerLeft}
              onClick={onStartMatch}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 font-display text-xl font-bold cartoon-btn whitespace-nowrap touch-manipulation ${
                hasAnyPlayer && !hud.ownerLeft
                  ? 'bg-[#F5B727] hover:bg-[#FFCA45] text-[#2A211B] cursor-pointer'
                  : 'bg-[#DCD0B6] text-[#7D664B] opacity-80 cursor-not-allowed'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{hasAnyPlayer ? 'Start Game' : 'Pick a Role to Start'}</span>
            </button>
          ) : (
            <div className="w-full rounded-2xl bg-[#EFE3CA] border-2 border-[#2A211B] px-4 py-3 text-center text-xs sm:text-sm font-extrabold text-[#2A211B]">
              {hud.ownerLeft
                ? 'Waiting unavailable — owner left'
                : 'Waiting for room owner to start the match...'}
            </div>
          )}
        </div>
      </div>

      {/* Bottom control hint */}
      <p className="font-display text-xs font-semibold text-[#2A211B] bg-[#FAF3E0]/95 px-4 py-1 rounded-lg text-center shrink-0">
        Touch / Drag Screen or Joystick · Space Dash · E Trap (Jerry)
      </p>
    </div>
  );
}
