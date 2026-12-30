import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgesModal } from './components/BadgesModal';
import { GameHud } from './components/GameHud';
import { PublishGuideModal } from './components/PublishGuideModal';
import { RoomLobby } from './components/RoomLobby';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/engine';
import type { ProfileUrlOptions } from './free4talk/sdk';
import type { HudSnapshot, PlayMode } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'mouse',
  kitchenIndex: 0,
  kitchenName: 'Morning Kitchen',
  kitchenCount: 3,
  score: 0,
  bestScore: 0,
  combo: 0,
  lives: 3,
  maxLives: 3,
  cheesesCollected: 0,
  cheesesTotal: 10,
  timeRemaining: 65,
  elapsed: 0,
  dashReadyRatio: 1,
  catDashReadyRatio: 1,
  bananaAmmo: 1,
  boostActive: false,
  paybackActive: false,
  catDizzy: false,
  spikeAwake: false,
  tricksCount: 0,
  feverActive: false,
  winStreak: 0,
  bestStreak: 0,
  kitchenStars: [0, 0, 0],
  starsEarned: 0,
  isNewBest: false,
  badges: [],
  newBadges: [],
  rankTitle: '',
  winner: null,
  damageTaken: 0,
  slipsTriggered: 0,
  muted: false,
  isFree4Talk: false,
  ownerLeft: false,
  myId: '',
  myRole: '',
  roomParticipants: [],
  roomMousePlayerId: '',
  roomCatPlayerId: '',
  roomSeat: 'spectator',
  roomPhase: 'lobby',
  roomSpectatorCount: 0,
  roomIsSoloPractice: false,
  assignedRole: 'mouse',
  roomOpponentId: null,
  roomWaitingForOpponent: false,
  displayMode: '',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [publishOpen, setPublishOpen] = useState(false);
  const [badgesOpen, setBadgesOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (nextHud) => setHud(nextHud));
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleSelectMode = useCallback((mode: PlayMode) => {
    engineRef.current?.setMode(mode);
  }, []);

  const handleStart = useCallback(() => {
    setPublishOpen(false);
    engineRef.current?.startGame();
  }, []);

  const handleGetProfileUrl = useCallback(
    (type: 'name' | 'avatar', id: string, opts?: ProfileUrlOptions) => {
      return engineRef.current?.getFree4TalkProfileUrl(type, id, opts) ?? '';
    },
    [],
  );

  const isRoomActive = hud.isFree4Talk && !hud.roomIsSoloPractice;
  const showTouchJoystick =
    hud.phase === 'playing' && (!isRoomActive || hud.roomSeat !== 'spectator');

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#E1CFA8]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          hud={hud}
          onSelectMode={handleSelectMode}
          onSelectKitchen={(idx) => engineRef.current?.selectKitchen(idx)}
          onStart={handleStart}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenBadges={() => setBadgesOpen(true)}
          onOpenPublishGuide={() => setPublishOpen(true)}
          getProfileUrl={handleGetProfileUrl}
        />
      )}

      {hud.phase === 'lobby' && (
        <RoomLobby
          hud={hud}
          onPickSeat={(seat) => engineRef.current?.pickRoomSeat(seat)}
          onResetSeats={() => engineRef.current?.resetRoomSeats()}
          onSelectKitchen={(idx) => engineRef.current?.selectKitchen(idx)}
          onStartMatch={() => engineRef.current?.startRoomMatch()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onEnterSoloPractice={() => engineRef.current?.enterSoloPractice()}
          getProfileUrl={handleGetProfileUrl}
        />
      )}

      {hud.phase !== 'title' && hud.phase !== 'lobby' && (
        <GameHud
          hud={hud}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartRound()}
          onDash={() => engineRef.current?.triggerDash()}
          onTrap={() => engineRef.current?.triggerTrap()}
        />
      )}

      <TouchControls
        visible={showTouchJoystick}
        onVectorChange={(x, y) => engineRef.current?.setTouchVector(x, y)}
      />

      <StatusModal
        hud={hud}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.restartRound()}
        onNextKitchen={() => engineRef.current?.nextKitchen()}
        onTitle={() => engineRef.current?.returnToTitle()}
        onSoloPractice={() => engineRef.current?.enterSoloPractice()}
      />

      <BadgesModal
        open={badgesOpen}
        unlockedIds={hud.badges}
        winStreak={hud.winStreak}
        bestStreak={hud.bestStreak}
        bestScore={hud.bestScore}
        kitchenStars={hud.kitchenStars}
        onClose={() => setBadgesOpen(false)}
      />

      <PublishGuideModal open={publishOpen} onClose={() => setPublishOpen(false)} />
    </main>
  );
}
