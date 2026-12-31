import { Crown, Eye, Play, RotateCcw, Settings2, Users, Volume2, VolumeX } from 'lucide-react';
import { KITCHENS } from '../game/kitchens';
import type { HudSnapshot, RoomSeat } from '../game/types';
import { type GetProfileUrlFn, ProfileAvatar, ProfileName } from './Free4TalkProfile';
import { CatMiniIcon, CheeseChaseLogo, MouseMiniIcon } from './Icons';

interface RoomLobbyProps {
  hud: HudSnapshot;
  onPickSeat: (seat: RoomSeat) => void;
  onResetSeats: () => void;
  onSelectKitchen: (index: number) => void;
  onStartMatch: () => void;
  onToggleMute: () => void;
  onEnterSoloPractice: () => void;
  getProfileUrl: GetProfileUrlFn;
}

function RoleBadge({ isMe, isOwner }: { isMe: boolean; isOwner: boolean }) {
  if (isOwner) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-md bg-[#FFE047] border border-[#2A211B] px-1 py-0.5 text-[9px] font-black leading-none text-[#2A211B] whitespace-nowrap shrink-0">
        <Crown className="w-2.5 h-2.5 fill-[#2A211B]" />
        {isMe ? 'YOU·HOST' : 'HOST'}
      </span>
    );
  }
  if (isMe) {
    return (
      <span className="rounded-md bg-[#2A211B] px-1.5 py-0.5 text-[9px] font-black leading-none text-[#FAF3E0] whitespace-nowrap shrink-0">
        YOU
      </span>
    );
  }
  return null;
}

function PlayerIdentity({
  id,
  isMe,
  isOwner,
  compact = false,
  getProfileUrl,
}: {
  id: string;
  isMe: boolean;
  isOwner: boolean;
  compact?: boolean;
  getProfileUrl: GetProfileUrlFn;
}) {
  if (compact) {
    return (
      <div className="flex items-center gap-1.5 min-w-0">
        <ProfileAvatar id={id} size={20} getProfileUrl={getProfileUrl} />
        <ProfileName
          id={id}
          height={18}
          fontSize={12}
          className="w-[100px] sm:w-[120px] shrink-0"
          getProfileUrl={getProfileUrl}
        />
        <RoleBadge isMe={isMe} isOwner={isOwner} />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-2 w-full min-w-0 px-1">
      <ProfileAvatar id={id} size={28} getProfileUrl={getProfileUrl} />
      <ProfileName
        id={id}
        height={20}
        fontSize={13}
        className="flex-1 min-w-0 max-w-[165px]"
        getProfileUrl={getProfileUrl}
      />
    </div>
  );
}

export function RoomLobby({
  hud,
  onPickSeat,
  onResetSeats,
  onSelectKitchen,
  onStartMatch,
  onToggleMute,
  onEnterSoloPractice,
  getProfileUrl,
}: RoomLobbyProps) {
  const isOwner = hud.myRole === 'OWNER';
  const ownerId =
    hud.roomParticipants.find((p) => p.role === 'OWNER')?.id ||
    (isOwner ? hud.myId : '');

  // Ensure the local user is always visible in Room Players even if PARTICIPANT_LIST lags briefly
  const roomList =
    hud.myId && !hud.roomParticipants.some((p) => p.id === hud.myId)
      ? [{ id: hud.myId, role: (hud.myRole || 'GUEST') as 'OWNER' | 'GUEST' }, ...hud.roomParticipants]
      : hud.roomParticipants;

  const mouseTakenByOther = Boolean(hud.roomMousePlayerId && hud.roomMousePlayerId !== hud.myId);
  const catTakenByOther = Boolean(hud.roomCatPlayerId && hud.roomCatPlayerId !== hud.myId);
  const isMouseMe = hud.roomSeat === 'mouse';
  const isCatMe = hud.roomSeat === 'cat';
  const hasAnyPlayer = Boolean(hud.roomMousePlayerId || hud.roomCatPlayerId);
  const isFullPvp = Boolean(hud.roomMousePlayerId && hud.roomCatPlayerId);
  const ownerSeated = isOwner && (isMouseMe || isCatMe);

  const mouseBtnLabel = isMouseMe
    ? 'Stand Up'
    : mouseTakenByOther
      ? 'Taken'
      : isCatMe
        ? 'Switch to Jerry'
        : 'Sit as Jerry';

  const catBtnLabel = isCatMe
    ? 'Stand Up'
    : catTakenByOther
      ? 'Taken'
      : isMouseMe
        ? 'Switch to Tom'
        : 'Sit as Tom';

  const startLabel = isFullPvp
    ? 'Start Game (1v1 Live)'
    : hasAnyPlayer
      ? ownerSeated
        ? isMouseMe
          ? 'Start Game (vs Tom AI)'
          : 'Start Game (vs Jerry AI)'
        : 'Start Game (Host Spectates)'
      : 'Sit as Jerry or Tom to Start';

  const statusLine = hud.ownerLeft
    ? 'The room owner left the app.'
    : isFullPvp
      ? 'Both player seats filled — ready to chase!'
      : hasAnyPlayer
        ? ownerSeated
          ? 'You are seated as Host — wait for a friend or start vs AI.'
          : 'One seat is filled — Host can also sit in the open seat or start with AI.'
        : 'Host & Guests can both sit as Jerry or Tom to play!';

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-2.5 sm:p-4 pointer-events-none overflow-y-auto">
      {/* Top Bar — mirrors 8 Ball Pool (title left, Sound + Play Offline right) */}
      <div className="w-full max-w-2xl flex items-center justify-between gap-2 shrink-0">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-[#FAF3E0] pl-1.5 pr-2.5 sm:pr-3 py-1 text-xs font-extrabold text-[#2A211B] cartoon-outline-sm whitespace-nowrap">
          <img
            src="./logo.png"
            alt="Tom &amp; Jerry icon"
            width={22}
            height={22}
            className="w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-md border border-[#2A211B] object-cover shrink-0"
          />
          <span>Tom &amp; Jerry</span>
          <span aria-hidden="true" className="text-[#9E8869]">·</span>
          <span className="inline-flex items-center gap-1 text-[#6B4423]">
            {isOwner && <Crown className="w-3 h-3 text-[#C97F00] fill-[#FFE047]" />}
            {isOwner ? 'Host' : 'Guest'}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF3E0] px-2.5 py-1.5 text-xs font-extrabold text-[#2A211B] cartoon-btn whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{hud.muted ? 'Muted' : 'Sound'}</span>
          </button>
          <button
            type="button"
            onClick={onEnterSoloPractice}
            className="inline-flex items-center gap-1 rounded-xl bg-[#FAF3E0] px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-[#2A211B] cartoon-btn whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          >
            Play Offline
          </button>
        </div>
      </div>

      {/* Main Shared Lobby Card */}
      <div className="w-full max-w-2xl flex flex-col items-center gap-2 sm:gap-2.5 my-auto py-1.5">
        <CheeseChaseLogo className="w-[195px] sm:w-[250px] h-auto drop-shadow-[0_4px_0_rgba(42,33,27,0.18)]" />

        <div className="pointer-events-auto w-full rounded-3xl bg-[#FAF3E0] p-3 sm:p-4 cartoon-outline flex flex-col gap-2.5 sm:gap-3">
          {/* Owner Left Alert */}
          {hud.ownerLeft && (
            <div className="rounded-xl bg-[#FDEEE9] border-2 border-[#B33322] p-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#8A2417]">
                Room owner disconnected. Switch to offline solo mode?
              </span>
              <button
                type="button"
                onClick={onEnterSoloPractice}
                className="rounded-lg bg-[#F5B727] px-3 py-1.5 text-xs font-extrabold text-[#2A211B] border-2 border-[#2A211B] whitespace-nowrap cursor-pointer"
              >
                Play Offline
              </button>
            </div>
          )}

          {/* 8 Ball Pool style Side-by-Side Player Slots: Jerry VS Tom */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 sm:gap-3">
            {/* Jerry Seat */}
            <div
              className={`rounded-2xl p-2.5 sm:p-3 border-3 border-[#2A211B] flex flex-col items-center justify-between gap-2 text-center transition-colors ${
                isMouseMe ? 'bg-[#F5E1C8]' : 'bg-[#EFE3CA]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 font-display text-base sm:text-lg font-bold text-[#2A211B]">
                <span className="inline-flex items-center gap-1.5">
                  <MouseMiniIcon className="w-5 h-5" />
                  <span>Jerry</span>
                </span>
                {hud.roomMousePlayerId && (
                  <RoleBadge
                    isMe={isMouseMe}
                    isOwner={hud.roomMousePlayerId === ownerId}
                  />
                )}
              </div>
              <div className="min-h-[34px] flex items-center justify-center w-full overflow-hidden">
                {hud.roomMousePlayerId ? (
                  <PlayerIdentity
                    id={hud.roomMousePlayerId}
                    isMe={isMouseMe}
                    isOwner={hud.roomMousePlayerId === ownerId}
                    getProfileUrl={getProfileUrl}
                  />
                ) : (
                  <span className="text-xs font-bold text-[#7D664B]">Empty seat</span>
                )}
              </div>
              <button
                type="button"
                disabled={mouseTakenByOther || hud.ownerLeft}
                onClick={() => onPickSeat(isMouseMe ? 'spectator' : 'mouse')}
                className={`w-full rounded-xl px-2.5 py-2 text-xs sm:text-sm font-extrabold cartoon-btn whitespace-nowrap touch-manipulation ${
                  isMouseMe
                    ? 'bg-[#2A211B] text-[#FAF3E0] cursor-pointer'
                    : mouseTakenByOther || hud.ownerLeft
                      ? 'bg-[#DCD0B6] text-[#7D664B] opacity-75 cursor-not-allowed'
                      : 'bg-[#A86832] hover:bg-[#BC763A] text-[#FAF3E0] cursor-pointer'
                }`}
              >
                {mouseBtnLabel}
              </button>
            </div>

            {/* Center VS Badge */}
            <div className="flex items-center justify-center">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#2A211B] text-[#FFE047] font-display text-xs sm:text-sm font-bold flex items-center justify-center border-2 border-[#FAF3E0] shadow-[0_2px_0_#2A211B]">
                VS
              </div>
            </div>

            {/* Tom Seat */}
            <div
              className={`rounded-2xl p-2.5 sm:p-3 border-3 border-[#2A211B] flex flex-col items-center justify-between gap-2 text-center transition-colors ${
                isCatMe ? 'bg-[#D7E3EE]' : 'bg-[#EFE3CA]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 font-display text-base sm:text-lg font-bold text-[#2A211B]">
                <span className="inline-flex items-center gap-1.5">
                  <CatMiniIcon className="w-5 h-5" />
                  <span>Tom</span>
                </span>
                {hud.roomCatPlayerId && (
                  <RoleBadge
                    isMe={isCatMe}
                    isOwner={hud.roomCatPlayerId === ownerId}
                  />
                )}
              </div>
              <div className="min-h-[34px] flex items-center justify-center w-full overflow-hidden">
                {hud.roomCatPlayerId ? (
                  <PlayerIdentity
                    id={hud.roomCatPlayerId}
                    isMe={isCatMe}
                    isOwner={hud.roomCatPlayerId === ownerId}
                    getProfileUrl={getProfileUrl}
                  />
                ) : (
                  <span className="text-xs font-bold text-[#7D664B]">Empty seat</span>
                )}
              </div>
              <button
                type="button"
                disabled={catTakenByOther || hud.ownerLeft}
                onClick={() => onPickSeat(isCatMe ? 'spectator' : 'cat')}
                className={`w-full rounded-xl px-2.5 py-2 text-xs sm:text-sm font-extrabold cartoon-btn whitespace-nowrap touch-manipulation ${
                  isCatMe
                    ? 'bg-[#2A211B] text-[#FAF3E0] cursor-pointer'
                    : catTakenByOther || hud.ownerLeft
                      ? 'bg-[#DCD0B6] text-[#7D664B] opacity-75 cursor-not-allowed'
                      : 'bg-[#4F7396] hover:bg-[#5B84AC] text-[#FAF3E0] cursor-pointer'
                }`}
              >
                {catBtnLabel}
              </button>
            </div>
          </div>

          {/* Full-width Status / Start Bar (Owner controls match even while seated!) */}
          {isOwner ? (
            <button
              type="button"
              data-start="true"
              disabled={!hasAnyPlayer || hud.ownerLeft}
              onClick={onStartMatch}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-2.5 sm:py-3 font-display text-base sm:text-lg font-bold cartoon-btn whitespace-nowrap touch-manipulation ${
                hasAnyPlayer && !hud.ownerLeft
                  ? 'bg-[#F5B727] hover:bg-[#FFCA45] text-[#2A211B] cursor-pointer'
                  : 'bg-[#E5DAC2] text-[#7D664B] opacity-90 cursor-not-allowed'
              }`}
            >
              <Play className="w-5 h-5 fill-current shrink-0" />
              <span className="truncate">{startLabel}</span>
            </button>
          ) : (
            <div className="w-full rounded-2xl bg-[#EEDFB9] border-2 border-[#2A211B] px-4 py-2.5 text-center text-xs sm:text-sm font-extrabold text-[#2A211B]">
              {hud.ownerLeft
                ? 'Host left — click Play Offline above'
                : isFullPvp
                  ? 'Waiting for Host to Start Game...'
                  : 'Waiting for Players / Host to Start...'}
            </div>
          )}

          {/* Host Settings Panel (like CUE STATS (HOST) in 8 Ball Pool) */}
          <div className="rounded-2xl bg-[#EFE3CA] border-2 border-[#C9B592] p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#6B4423]">
              <span className="inline-flex items-center gap-1 uppercase tracking-wider">
                <Settings2 className="w-3.5 h-3.5" />
                Kitchen Map {isOwner ? '(Host)' : '(Locked by Host)'}
              </span>
              {isOwner && hasAnyPlayer && !hud.ownerLeft && (
                <button
                  type="button"
                  onClick={onResetSeats}
                  className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#6B4423] hover:text-[#2A211B] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear Seats
                </button>
              )}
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
                    className={`rounded-xl px-2 py-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap truncate transition-colors touch-manipulation border-2 ${
                      selected
                        ? 'bg-[#2A211B] text-[#FAF3E0] border-[#2A211B]'
                        : isOwner && !hud.ownerLeft
                          ? 'bg-[#FAF3E0] text-[#2A211B] border-[#C9B592] hover:bg-[#FFF6DF] cursor-pointer'
                          : 'bg-[#FAF3E0]/70 text-[#7D664B] border-[#D9C7A3] cursor-not-allowed'
                    }`}
                  >
                    {k.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Room Players List (like ROOM PLAYERS (N) in 8 Ball Pool!) */}
          <div className="rounded-2xl bg-[#EFE3CA] border-2 border-[#C9B592] p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[#6B4423]">
              <span className="inline-flex items-center gap-1 uppercase tracking-wider">
                <Users className="w-3.5 h-3.5" />
                Room Players ({roomList.length})
              </span>
              <span className="text-[10px] font-bold text-[#7D664B] hidden sm:inline">
                {statusLine}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {roomList.slice(0, 12).map((p) => {
                const isMe = p.id === hud.myId;
                const pIsOwner = p.role === 'OWNER' || p.id === ownerId;
                const seat =
                  p.id === hud.roomMousePlayerId
                    ? 'mouse'
                    : p.id === hud.roomCatPlayerId
                      ? 'cat'
                      : 'spectator';
                return (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF3E0] px-2 py-1 border-2 border-[#2A211B]/80"
                  >
                    <PlayerIdentity
                      id={p.id}
                      isMe={isMe}
                      isOwner={pIsOwner}
                      compact
                      getProfileUrl={getProfileUrl}
                    />
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase whitespace-nowrap ${
                        seat === 'mouse'
                          ? 'bg-[#A86832] text-[#FAF3E0]'
                          : seat === 'cat'
                            ? 'bg-[#4F7396] text-[#FAF3E0]'
                            : 'bg-[#E5DAC2] text-[#6B4423]'
                      }`}
                    >
                      {seat === 'mouse' ? (
                        'Jerry'
                      ) : seat === 'cat' ? (
                        'Tom'
                      ) : (
                        <>
                          <Eye className="w-2.5 h-2.5" />
                          Wait
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom hint */}
      <p className="font-display text-xs font-semibold text-[#2A211B] bg-[#FAF3E0]/95 px-4 py-1 rounded-lg text-center shrink-0">
        Touch / Drag Screen or Joystick · Space Dash · E Trap (Jerry)
      </p>
    </div>
  );
}
