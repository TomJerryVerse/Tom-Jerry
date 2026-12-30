import { Free4TalkClient, type F4TDisplayMode, type F4TParticipant, type F4TRole } from '../free4talk/sdk';
import { CartoonAudio } from './audio';
import { KITCHENS } from './kitchens';
import { CartoonRenderer } from './renderer';
import {
  applyRoundProgress,
  loadProgress,
  saveProgress,
  type PlayerProgress,
} from './progress';
import {
  applyKitchenSelection,
  applyRolePick,
  applySnapshot,
  canOwnerStartMatch,
  createInitialLobby,
  getParticipantSeat,
  getSpectatorCount,
  pruneDisconnectedSeats,
  resetLobbySeats,
  sanitizeInput,
  serializeSnapshot,
  type RoomLobbyState,
} from './roomState';
import {
  CAT_LUNGE_COOLDOWN,
  createSim,
  emptyInput,
  MOUSE_DASH_COOLDOWN,
  stepSimulation,
} from './rules';
import type {
  GamePhase,
  HudSnapshot,
  InputState,
  NetMessage,
  PlayerRole,
  PlayMode,
  RoomSeat,
  SimState,
  WorldEvent,
} from './types';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new CartoonRenderer();
  private audio = new CartoonAudio();
  private sim: SimState;
  private f4t: Free4TalkClient;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudThrottle = 0;
  private netSendTimer = 0;
  private snapshotSeq = 0;
  private lastSnapshotApplied = -1;
  private inputSeq = 0;
  private lastInputSignature = '';
  private lastWholeSecond = 99;
  private width = 1280;
  private height = 720;
  private resizeObserver: ResizeObserver | null = null;

  private keysHeld = new Set<string>();
  private queuedDashP1 = false;
  private queuedTrapP1 = false;
  private queuedDashP2 = false;
  private touchMove = { x: 0, y: 0 };
  private touchTarget: { active: boolean; pointerId: number; clientX: number; clientY: number } = {
    active: false,
    pointerId: -1,
    clientX: 0,
    clientY: 0,
  };

  // Remote inputs buffered on the Owner (for Guest Jerry / Tom)
  private remoteMouseHeld: InputState = emptyInput();
  private remoteCatHeld: InputState = emptyInput();
  private remoteMouseDashQueued = false;
  private remoteMouseTrapQueued = false;
  private remoteCatDashQueued = false;

  // Free4Talk room state
  private isFree4Talk = false;
  private ownerLeft = false;
  private roomIsSoloPractice = false;
  private myId = '';
  private myRole: F4TRole | '' = '';
  private roomParticipants: F4TParticipant[] = [];
  private displayMode: F4TDisplayMode | '' = '';
  private lobby: RoomLobbyState = createInitialLobby();
  private roundEndHandled = false;

  // Persistent progression (stars, win streak, badges)
  private progress: PlayerProgress;
  private lastStarsEarned = 0;
  private lastIsNewBest = false;
  private lastNewBadges: string[] = [];
  private lastRankTitle = '';

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.progress = loadProgress();
    this.sim = createSim(0, 'mouse', this.progress.bestScore, 'title');
    this.syncBodyState('title');

    this.f4t = new Free4TalkClient({
      onMe: (me) => {
        this.isFree4Talk = true;
        this.myId = String(me.id);
        this.myRole = me.role;
        this.enterSharedLobbyIfReady();
        this.emitHud(true);
      },
      onParticipants: (list) => {
        this.isFree4Talk = true;
        const normalized = list.map((p) => ({ id: String(p.id), role: p.role }));
        const prevIds = new Set(this.roomParticipants.map((p) => p.id));
        const hadOwner = this.roomParticipants.some((p) => p.role === 'OWNER');
        const hasOwner = normalized.some((p) => p.role === 'OWNER');
        if (this.myRole !== 'OWNER') {
          if (hadOwner && !hasOwner) {
            this.ownerLeft = true;
          } else if (hasOwner) {
            this.ownerLeft = false;
          }
        } else {
          this.ownerLeft = false;
        }
        this.roomParticipants = normalized;
        this.enterSharedLobbyIfReady();

        if (this.myRole === 'OWNER' && !this.roomIsSoloPractice) {
          const pruned = pruneDisconnectedSeats(this.lobby, normalized, this.myId);
          if (pruned.changed) {
            this.lobby = pruned.next;
            // Clear buffered inputs if a seated player left
            if (!this.lobby.mousePlayerId) {
              this.remoteMouseHeld = emptyInput();
              this.remoteMouseDashQueued = false;
              this.remoteMouseTrapQueued = false;
            }
            if (!this.lobby.catPlayerId) {
              this.remoteCatHeld = emptyInput();
              this.remoteCatDashQueued = false;
            }
            this.broadcastLobbySync();
          }

          const newJoiners = normalized
            .map((p) => p.id)
            .filter((id) => id && id !== this.myId && !prevIds.has(id));
          if (newJoiners.length > 0) {
            this.syncPlayersToCurrentState(newJoiners);
          }
        }
        this.emitHud(true);
      },
      onDisplayMode: (mode) => {
        this.isFree4Talk = true;
        this.displayMode = mode;
        this.audio.setForceMuted(mode === 'MINIMIZED');
        this.emitHud(true);
      },
      onReady: () => {
        this.isFree4Talk = true;
        this.enterSharedLobbyIfReady();
        if (this.myRole === 'OWNER' && !this.roomIsSoloPractice) {
          this.broadcastLobbySync();
        } else if (this.myRole === 'GUEST' && !this.roomIsSoloPractice) {
          this.sendToOwner({ type: 'SYNC_REQUEST' }, 'TCP');
        }
        this.emitHud(true);
      },
      onMessage: (from, raw) => this.handleNetMessage(from, raw),
    });

    this.bindEvents();
    this.f4t.init();
    this.measureCanvas();

    // Support ?autostart=1 for instant standalone play / verification
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        this.startGame('mouse', 0);
      }
    }

    this.emitHud(true);
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private getOwnerId(): string {
    return this.roomParticipants.find((p) => p.role === 'OWNER')?.id ?? '';
  }

  private sendToOwner(msg: NetMessage, protocol: 'TCP' | 'UDP'): void {
    const ownerId = this.getOwnerId();
    if (!ownerId || ownerId === this.myId) return;
    this.f4t.send(ownerId, msg, protocol);
  }

  private isRoomActive(): boolean {
    return this.isFree4Talk && !this.roomIsSoloPractice;
  }

  private enterSharedLobbyIfReady(): void {
    if (!this.isRoomActive()) return;
    if (this.sim.phase === 'title') {
      this.sim = createSim(this.lobby.kitchenIndex, 'room', this.progress.bestScore, 'lobby');
      this.syncBodyState('lobby');
    }
  }

  private getMyRoomSeat(): RoomSeat {
    return getParticipantSeat(this.lobby, this.myId);
  }

  private getAssignedRoomRole(): PlayerRole {
    return this.getMyRoomSeat() === 'cat' ? 'cat' : 'mouse';
  }

  private broadcastLobbySync(targets?: string[]): void {
    if (!this.isRoomActive() || this.myRole !== 'OWNER') return;
    const msg: NetMessage = {
      type: 'LOBBY_SYNC',
      kitchenIndex: this.lobby.kitchenIndex,
      mousePlayerId: this.lobby.mousePlayerId,
      catPlayerId: this.lobby.catPlayerId,
      roomPhase: this.lobby.roomPhase,
      rev: this.lobby.rev,
    };
    if (targets && targets.length > 0) {
      this.f4t.send(targets, msg, 'TCP');
    } else {
      this.f4t.sendToOthers(msg, 'TCP');
    }
  }

  private syncPlayersToCurrentState(targets: string[]): void {
    if (!this.isRoomActive() || this.myRole !== 'OWNER' || targets.length === 0) return;
    if (this.lobby.roomPhase === 'playing' || this.lobby.roomPhase === 'paused') {
      const startMsg: NetMessage = {
        type: 'ROUND_START',
        kitchenIndex: this.sim.kitchenIndex,
        mousePlayerId: this.lobby.mousePlayerId,
        catPlayerId: this.lobby.catPlayerId,
        mouseIsAi: Boolean(this.sim.roomMouseIsAi),
        catIsAi: Boolean(this.sim.roomCatIsAi),
        rev: this.lobby.rev,
      };
      this.f4t.send(targets, startMsg, 'TCP');
      const snap = serializeSnapshot(this.sim, ++this.snapshotSeq);
      this.f4t.send(targets, { type: 'SNAPSHOT', snap } satisfies NetMessage, 'TCP');
    } else {
      this.broadcastLobbySync(targets);
    }
  }

  private handleNetMessage(from: string, raw: unknown): void {
    if (!this.isRoomActive() || !raw || typeof raw !== 'object') return;
    const msg = raw as NetMessage;
    const ownerId = this.getOwnerId();

    // Owner-only handlers (requests from Guests)
    if (this.myRole === 'OWNER') {
      if (msg.type === 'SYNC_REQUEST') {
        this.syncPlayersToCurrentState([from]);
        return;
      }
      if (msg.type === 'PICK_ROLE') {
        const res = applyRolePick(this.lobby, String(from), msg.seat, this.roomParticipants, true);
        if (res.changed) {
          this.lobby = res.next;
          this.audio.playClick();
          this.broadcastLobbySync();
          this.emitHud(true);
        }
        return;
      }
      if (msg.type === 'INPUT') {
        const clean = sanitizeInput({
          up: msg.up,
          down: msg.down,
          left: msg.left,
          right: msg.right,
          dashPressed: msg.dash,
          trapPressed: msg.trap,
        });
        if (from === this.lobby.mousePlayerId) {
          this.remoteMouseHeld = { ...clean, dashPressed: false, trapPressed: false };
          if (clean.dashPressed) this.remoteMouseDashQueued = true;
          if (clean.trapPressed) this.remoteMouseTrapQueued = true;
        } else if (from === this.lobby.catPlayerId) {
          this.remoteCatHeld = { ...clean, dashPressed: false, trapPressed: false };
          if (clean.dashPressed) this.remoteCatDashQueued = true;
        }
        return;
      }
      return;
    }

    // Guest & Spectator handlers: ONLY trust authoritative messages from the Owner
    if (ownerId && from !== ownerId) return;

    switch (msg.type) {
      case 'LOBBY_SYNC': {
        if (msg.rev < this.lobby.rev) return;
        const mapChanged = msg.kitchenIndex !== this.lobby.kitchenIndex;
        this.lobby = {
          kitchenIndex: msg.kitchenIndex,
          mousePlayerId: msg.mousePlayerId,
          catPlayerId: msg.catPlayerId,
          roomPhase: msg.roomPhase,
          rev: msg.rev,
        };
        if (msg.roomPhase === 'lobby') {
          if (this.sim.phase !== 'lobby' || mapChanged) {
            this.renderer.clearEffects();
            this.audio.setMusicActive(false);
            this.sim = createSim(msg.kitchenIndex, 'room', this.progress.bestScore, 'lobby');
            this.clearInputs();
            this.syncBodyState('lobby');
          }
        }
        this.emitHud(true);
        break;
      }
      case 'ROUND_START': {
        this.lobby = {
          kitchenIndex: msg.kitchenIndex,
          mousePlayerId: msg.mousePlayerId,
          catPlayerId: msg.catPlayerId,
          roomPhase: 'playing',
          rev: msg.rev,
        };
        this.startClientRound(msg.kitchenIndex, msg.mouseIsAi, msg.catIsAi);
        break;
      }
      case 'MATCH_PHASE': {
        if (msg.rev < this.lobby.rev) return;
        this.lobby = { ...this.lobby, roomPhase: msg.phase, rev: msg.rev };
        if (msg.phase === 'lobby') {
          this.renderer.clearEffects();
          this.audio.setMusicActive(false);
          this.sim = createSim(this.lobby.kitchenIndex, 'room', this.progress.bestScore, 'lobby');
          this.clearInputs();
          this.syncBodyState('lobby');
        } else if (msg.phase === 'paused') {
          this.sim.phase = 'paused';
          this.audio.setMusicActive(false);
          this.clearInputs();
          this.syncBodyState('paused');
        } else if (msg.phase === 'playing') {
          this.sim.phase = 'playing';
          this.audio.setMusicActive(true);
          this.syncBodyState('playing');
        }
        this.emitHud(true);
        break;
      }
      case 'SNAPSHOT': {
        if (msg.snap.seq <= this.lastSnapshotApplied) return;
        this.lastSnapshotApplied = msg.snap.seq;
        // If joining late without ROUND_START having arrived yet, bootstrap kitchen immediately
        if (this.sim.mode !== 'room' || this.sim.kitchenIndex !== msg.snap.k || this.sim.phase === 'lobby' || this.sim.phase === 'title') {
          this.startClientRound(msg.snap.k, !this.lobby.mousePlayerId, !this.lobby.catPlayerId);
        }
        const prevPhase = this.sim.phase;
        applySnapshot(this.sim, msg.snap, prevPhase === 'lobby' ? 1 : 0.72);
        if (this.sim.phase === 'paused') {
          this.lobby.roomPhase = 'paused';
          this.audio.setMusicActive(false);
          this.syncBodyState('paused');
        } else if (this.sim.phase === 'playing') {
          this.lobby.roomPhase = 'playing';
          this.syncBodyState('playing');
        } else if (this.sim.phase === 'victory' || this.sim.phase === 'gameover') {
          this.lobby.roomPhase = 'ended';
          this.audio.setMusicActive(false);
          this.syncBodyState('gameover');
        }
        this.emitHud(false);
        break;
      }
      case 'WORLD_EVENT': {
        this.playWorldEventFx(msg.event, false);
        break;
      }
      case 'ROUND_END': {
        if (msg.rev < this.lobby.rev) return;
        this.lobby = { ...this.lobby, roomPhase: 'ended', rev: msg.rev };
        this.sim.winner = msg.winner;
        this.sim.score = msg.score;
        this.sim.cheesesCollected = msg.cheesesCollected;
        this.sim.tricksCount = msg.tricksCount;
        this.sim.slipsTriggered = msg.slipsTriggered;
        this.sim.timeRemaining = msg.timeRemaining;
        const mySeat = this.getMyRoomSeat();
        const didWin = mySeat !== 'spectator' && msg.winner === mySeat;
        this.sim.phase = mySeat === 'spectator' ? 'victory' : didWin ? 'victory' : 'gameover';
        this.audio.setMusicActive(false);
        this.clearInputs();
        this.syncBodyState('gameover');
        if (didWin || mySeat === 'spectator') this.audio.playVictory();
        else this.audio.playGameOver();
        this.emitHud(true);
        break;
      }
      default:
        break;
    }
  }

  private startClientRound(kitchenIndex: number, mouseIsAi: boolean, catIsAi: boolean): void {
    this.audio.unlock();
    this.audio.playStart();
    this.audio.setMusicActive(true);
    this.renderer.clearEffects();
    this.lastSnapshotApplied = -1;
    this.lastInputSignature = '';
    this.roundEndHandled = false;
    this.lastStarsEarned = 0;
    this.lastIsNewBest = false;
    this.lastNewBadges = [];
    this.lastRankTitle = '';

    this.sim = createSim(kitchenIndex, 'room', this.progress.bestScore, 'playing');
    this.sim.roomMouseIsAi = mouseIsAi;
    this.sim.roomCatIsAi = catIsAi;
    this.sim.aiDisabledForMouse = !mouseIsAi;
    this.sim.aiDisabledForCat = !catIsAi;
    this.clearInputs();
    this.syncBodyState('playing');
    this.emitHud(true);
  }

  private startAuthoritativeRound(kitchenIndex: number): void {
    this.audio.unlock();
    this.audio.playStart();
    this.audio.setMusicActive(true);
    this.renderer.clearEffects();
    this.lastStarsEarned = 0;
    this.lastIsNewBest = false;
    this.lastNewBadges = [];
    this.lastRankTitle = '';
    this.roundEndHandled = false;
    this.snapshotSeq = 0;
    this.remoteMouseHeld = emptyInput();
    this.remoteCatHeld = emptyInput();
    this.remoteMouseDashQueued = false;
    this.remoteMouseTrapQueued = false;
    this.remoteCatDashQueued = false;

    const mouseIsAi = !this.lobby.mousePlayerId;
    const catIsAi = !this.lobby.catPlayerId;

    this.lobby = {
      ...this.lobby,
      kitchenIndex,
      roomPhase: 'playing',
      rev: this.lobby.rev + 1,
    };

    this.sim = createSim(kitchenIndex, 'room', this.progress.bestScore, 'playing');
    this.sim.roomMouseIsAi = mouseIsAi;
    this.sim.roomCatIsAi = catIsAi;
    this.sim.aiDisabledForMouse = !mouseIsAi;
    this.sim.aiDisabledForCat = !catIsAi;

    this.f4t.sendToOthers(
      {
        type: 'ROUND_START',
        kitchenIndex,
        mousePlayerId: this.lobby.mousePlayerId,
        catPlayerId: this.lobby.catPlayerId,
        mouseIsAi,
        catIsAi,
        rev: this.lobby.rev,
      } satisfies NetMessage,
      'TCP',
    );
    const snap = serializeSnapshot(this.sim, ++this.snapshotSeq);
    this.f4t.sendToOthers({ type: 'SNAPSHOT', snap } satisfies NetMessage, 'TCP');

    this.clearInputs();
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.syncBodyState('playing');
    this.emitHud(true);
  }

  public pickRoomSeat(seat: RoomSeat): void {
    if (!this.isRoomActive()) return;
    this.audio.unlock();
    if (this.myRole === 'OWNER') {
      const ownerSeatId = this.myId || this.getOwnerId() || 'owner';
      if (!this.myId) this.myId = ownerSeatId;
      const res = applyRolePick(this.lobby, ownerSeatId, seat, this.roomParticipants, true);
      if (res.changed) {
        this.lobby = res.next;
        this.audio.playClick();
        this.broadcastLobbySync();
        this.emitHud(true);
      }
    } else if (this.myId) {
      this.audio.playClick();
      this.sendToOwner({ type: 'PICK_ROLE', seat }, 'TCP');
    }
  }

  public resetRoomSeats(): void {
    if (!this.isRoomActive() || this.myRole !== 'OWNER') return;
    const res = resetLobbySeats(this.lobby, true);
    if (res.changed) {
      this.lobby = res.next;
      this.audio.unlock();
      this.audio.playClick();
      this.broadcastLobbySync();
      this.emitHud(true);
    }
  }

  public startRoomMatch(): void {
    if (!this.isRoomActive() || this.myRole !== 'OWNER') return;
    if (!canOwnerStartMatch(this.lobby)) return;
    this.startAuthoritativeRound(this.lobby.kitchenIndex);
  }

  public returnToLobby(): void {
    if (!this.isRoomActive()) {
      this.returnToTitle();
      return;
    }
    if (this.myRole !== 'OWNER') return;
    this.audio.playClick();
    this.audio.setMusicActive(false);
    this.renderer.clearEffects();
    this.lobby = {
      ...this.lobby,
      roomPhase: 'lobby',
      rev: this.lobby.rev + 1,
    };
    this.sim = createSim(this.lobby.kitchenIndex, 'room', this.progress.bestScore, 'lobby');
    this.clearInputs();
    this.syncBodyState('lobby');
    this.f4t.sendToOthers(
      { type: 'MATCH_PHASE', phase: 'lobby', rev: this.lobby.rev } satisfies NetMessage,
      'TCP',
    );
    this.broadcastLobbySync();
    this.emitHud(true);
  }

  public enterSoloPractice(): void {
    this.audio.unlock();
    this.audio.playClick();
    this.audio.setMusicActive(false);
    this.roomIsSoloPractice = true;
    this.renderer.clearEffects();
    this.sim = createSim(0, 'mouse', this.progress.bestScore, 'title');
    this.clearInputs();
    this.syncBodyState('title');
    this.emitHud(true);
  }

  public setMode(mode: PlayMode): void {
    if (this.isRoomActive()) return;
    if (this.sim.phase === 'title') {
      this.audio.unlock();
      this.audio.playClick();
      this.sim.mode = mode;
      this.emitHud(true);
    }
  }

  public selectKitchen(index: number): void {
    if (this.isRoomActive()) {
      if (this.myRole !== 'OWNER') return;
      const res = applyKitchenSelection(this.lobby, index, true);
      if (res.changed) {
        this.lobby = res.next;
        this.audio.unlock();
        this.audio.playClick();
        this.renderer.clearEffects();
        this.sim = createSim(this.lobby.kitchenIndex, 'room', this.progress.bestScore, 'lobby');
        this.broadcastLobbySync();
        this.emitHud(true);
      }
      return;
    }

    if (this.sim.phase === 'title') {
      this.audio.unlock();
      this.audio.playClick();
      this.renderer.clearEffects();
      this.sim = createSim(index, this.sim.mode, this.sim.bestScore, 'title');
      this.emitHud(true);
    }
  }

  public startGame(mode?: PlayMode, kitchenIndex?: number, carryScore = false): void {
    if (this.isRoomActive()) {
      this.startRoomMatch();
      return;
    }
    this.audio.unlock();
    this.audio.playStart();
    this.audio.setMusicActive(true);
    const chosenMode = mode ?? this.sim.mode;
    const nextKitchen = kitchenIndex ?? this.sim.kitchenIndex;

    this.renderer.clearEffects();
    this.lastStarsEarned = 0;
    this.lastIsNewBest = false;
    this.lastNewBadges = [];
    this.lastRankTitle = '';
    this.sim = createSim(
      nextKitchen,
      chosenMode === 'room' ? 'mouse' : chosenMode,
      this.progress.bestScore,
      'playing',
      carryScore ? this.sim.score : 0,
      carryScore ? Math.max(1, this.sim.lives) : 3,
    );
    this.clearInputs();
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.syncBodyState('playing');
    this.emitHud(true);
  }

  public nextKitchen(): void {
    const nextIdx = (this.sim.kitchenIndex + 1) % KITCHENS.length;
    this.startGame(this.sim.mode, nextIdx, this.sim.mode === 'mouse');
  }

  public restartRound(): void {
    if (this.isRoomActive()) {
      if (this.myRole === 'OWNER') {
        this.startAuthoritativeRound(this.lobby.kitchenIndex);
      }
      return;
    }
    this.startGame(this.sim.mode, this.sim.kitchenIndex, false);
  }

  public togglePause(): void {
    if (this.isRoomActive() && this.myRole !== 'OWNER') return;
    this.audio.playClick();
    if (this.sim.phase === 'playing') {
      this.sim.phase = 'paused';
      this.audio.setMusicActive(false);
      this.clearInputs();
      this.syncBodyState('paused');
      if (this.isRoomActive() && this.myRole === 'OWNER') {
        this.lobby = { ...this.lobby, roomPhase: 'paused', rev: this.lobby.rev + 1 };
        this.f4t.sendToOthers(
          { type: 'MATCH_PHASE', phase: 'paused', rev: this.lobby.rev } satisfies NetMessage,
          'TCP',
        );
      }
      this.emitHud(true);
    } else if (this.sim.phase === 'paused') {
      this.sim.phase = 'playing';
      this.audio.setMusicActive(true);
      this.syncBodyState('playing');
      if (this.isRoomActive() && this.myRole === 'OWNER') {
        this.lobby = { ...this.lobby, roomPhase: 'playing', rev: this.lobby.rev + 1 };
        this.f4t.sendToOthers(
          { type: 'MATCH_PHASE', phase: 'playing', rev: this.lobby.rev } satisfies NetMessage,
          'TCP',
        );
      }
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    if (this.isRoomActive()) {
      this.returnToLobby();
      return;
    }
    this.audio.playClick();
    this.audio.setMusicActive(false);
    this.renderer.clearEffects();
    this.sim = createSim(0, this.sim.mode, this.sim.bestScore, 'title');
    this.clearInputs();
    this.syncBodyState('title');
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.setUserMuted(!this.audio.isUserMuted());
    this.emitHud(true);
  }

  public triggerDash(): void {
    if (this.isRoomActive() && this.getMyRoomSeat() === 'spectator') return;
    this.audio.unlock();
    this.queuedDashP1 = true;
  }

  public triggerTrap(): void {
    if (this.isRoomActive() && this.getMyRoomSeat() !== 'mouse') return;
    this.audio.unlock();
    this.queuedTrapP1 = true;
  }

  public setTouchVector(x: number, y: number): void {
    if (this.isRoomActive() && this.getMyRoomSeat() === 'spectator') return;
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.queuedDashP1 = false;
    this.queuedTrapP1 = false;
    this.queuedDashP2 = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchTarget.active = false;
    this.touchTarget.pointerId = -1;
  }

  private syncBodyState(phase: GamePhase): void {
    if (typeof document === 'undefined') return;
    if (phase === 'victory' || phase === 'gameover') {
      document.body.dataset.state = 'gameover';
    } else if (phase === 'lobby') {
      document.body.dataset.state = 'title';
    } else {
      document.body.dataset.state = phase;
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.sim.phase === 'title' && !this.isRoomActive() && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.sim.phase === 'playing' || this.sim.phase === 'paused') {
        if (!this.isRoomActive() || this.myRole === 'OWNER') {
          this.togglePause();
        }
      }
      return;
    }

    if (code === 'KeyR' && (this.sim.phase === 'playing' || this.sim.phase === 'paused')) {
      if (!this.isRoomActive() || this.myRole === 'OWNER') {
        this.restartRound();
      }
      return;
    }

    if (this.isRoomActive() && this.getMyRoomSeat() === 'spectator') return;

    this.audio.unlock();
    this.keysHeld.add(code);

    if (code === 'Space' || code === 'ShiftLeft') {
      this.queuedDashP1 = true;
    }
    if (code === 'KeyE' || code === 'KeyQ' || code === 'KeyF') {
      this.queuedTrapP1 = true;
    }
    if (code === 'ShiftRight' || code === 'Enter') {
      this.queuedDashP2 = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onBlur = (): void => {
    this.clearInputs();
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (this.sim.phase !== 'playing') return;
    if (this.isRoomActive() && this.getMyRoomSeat() === 'spectator') return;
    this.audio.unlock();
    this.touchTarget.active = true;
    this.touchTarget.pointerId = e.pointerId;
    this.touchTarget.clientX = e.clientX;
    this.touchTarget.clientY = e.clientY;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  private onCanvasPointerMove = (e: PointerEvent): void => {
    if (!this.touchTarget.active || this.touchTarget.pointerId !== e.pointerId) return;
    this.touchTarget.clientX = e.clientX;
    this.touchTarget.clientY = e.clientY;
  };

  private onCanvasPointerUp = (e: PointerEvent): void => {
    if (this.touchTarget.pointerId !== e.pointerId) return;
    this.touchTarget.active = false;
    this.touchTarget.pointerId = -1;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.addEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.addEventListener('pointerup', this.onCanvasPointerUp);
    this.canvas.addEventListener('pointercancel', this.onCanvasPointerUp);

    this.resizeObserver = new ResizeObserver(() => this.measureCanvas());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private measureCanvas(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, Math.round(rect.width));
    this.height = Math.max(240, Math.round(rect.height));
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderer.render(this.ctx, this.width, this.height, this.sim);
  }

  private computeLocalDirectionalInput(): { up: boolean; down: boolean; left: boolean; right: boolean } {
    const w = this.keysHeld.has('KeyW');
    const s = this.keysHeld.has('KeyS');
    const a = this.keysHeld.has('KeyA');
    const d = this.keysHeld.has('KeyD');
    const up = this.keysHeld.has('ArrowUp');
    const dn = this.keysHeld.has('ArrowDown');
    const lt = this.keysHeld.has('ArrowLeft');
    const rt = this.keysHeld.has('ArrowRight');

    const touchUp = this.touchMove.y < -0.25;
    const touchDown = this.touchMove.y > 0.25;
    const touchLeft = this.touchMove.x < -0.25;
    const touchRight = this.touchMove.x > 0.25;

    let directX = 0;
    let directY = 0;
    if (this.touchTarget.active && this.sim.phase === 'playing') {
      const rect = this.canvas.getBoundingClientRect();
      const padX = Math.max(10, Math.min(28, this.width * 0.025));
      const padTop = Math.max(66, this.height * 0.092);
      const padBottom = Math.max(62, this.height * 0.088);
      const availW = Math.max(200, this.width - padX * 2);
      const availH = Math.max(180, this.height - padTop - padBottom);
      const scale = Math.min(availW / this.sim.kitchen.width, availH / this.sim.kitchen.height);
      const offsetX = (this.width - this.sim.kitchen.width * scale) * 0.5;
      const offsetY = padTop + (availH - this.sim.kitchen.height * scale) * 0.5;
      const wx = (this.touchTarget.clientX - rect.left - offsetX) / scale;
      const wy = (this.touchTarget.clientY - rect.top - offsetY) / scale;
      const role = this.isRoomActive()
        ? this.getAssignedRoomRole()
        : this.sim.mode === 'cat'
          ? 'cat'
          : 'mouse';
      const actor = role === 'cat' ? this.sim.cat : this.sim.mouse;
      const dx = wx - actor.x;
      const dy = wy - actor.y;
      if (Math.hypot(dx, dy) > 14) {
        directX = dx;
        directY = dy;
      }
    }
    const dirLen = Math.hypot(directX, directY);
    const dUp = dirLen > 0 && directY / dirLen < -0.25;
    const dDown = dirLen > 0 && directY / dirLen > 0.25;
    const dLeft = dirLen > 0 && directX / dirLen < -0.25;
    const dRight = dirLen > 0 && directX / dirLen > 0.25;

    return {
      up: w || up || touchUp || dUp,
      down: s || dn || touchDown || dDown,
      left: a || lt || touchLeft || dLeft,
      right: d || rt || touchRight || dRight,
    };
  }

  private buildInputs(): { mouseInput: InputState; catInput: InputState } {
    const mouseInput = emptyInput();
    const catInput = emptyInput();

    if (this.isRoomActive() && this.sim.mode === 'room' && this.myRole === 'OWNER') {
      const localDir = this.computeLocalDirectionalInput();
      const mySeat = this.getMyRoomSeat();

      if (mySeat === 'mouse') {
        mouseInput.up = localDir.up;
        mouseInput.down = localDir.down;
        mouseInput.left = localDir.left;
        mouseInput.right = localDir.right;
        mouseInput.dashPressed = this.queuedDashP1;
        mouseInput.trapPressed = this.queuedTrapP1;
      } else if (this.lobby.mousePlayerId) {
        mouseInput.up = this.remoteMouseHeld.up;
        mouseInput.down = this.remoteMouseHeld.down;
        mouseInput.left = this.remoteMouseHeld.left;
        mouseInput.right = this.remoteMouseHeld.right;
        mouseInput.dashPressed = this.remoteMouseDashQueued;
        mouseInput.trapPressed = this.remoteMouseTrapQueued;
      }

      if (mySeat === 'cat') {
        catInput.up = localDir.up;
        catInput.down = localDir.down;
        catInput.left = localDir.left;
        catInput.right = localDir.right;
        catInput.dashPressed = this.queuedDashP1 || this.queuedDashP2;
      } else if (this.lobby.catPlayerId) {
        catInput.up = this.remoteCatHeld.up;
        catInput.down = this.remoteCatHeld.down;
        catInput.left = this.remoteCatHeld.left;
        catInput.right = this.remoteCatHeld.right;
        catInput.dashPressed = this.remoteCatDashQueued;
      }

      this.queuedDashP1 = false;
      this.queuedTrapP1 = false;
      this.queuedDashP2 = false;
      this.remoteMouseDashQueued = false;
      this.remoteMouseTrapQueued = false;
      this.remoteCatDashQueued = false;
      return { mouseInput, catInput };
    }

    const w = this.keysHeld.has('KeyW');
    const s = this.keysHeld.has('KeyS');
    const a = this.keysHeld.has('KeyA');
    const d = this.keysHeld.has('KeyD');
    const up = this.keysHeld.has('ArrowUp');
    const dn = this.keysHeld.has('ArrowDown');
    const lt = this.keysHeld.has('ArrowLeft');
    const rt = this.keysHeld.has('ArrowRight');

    if (this.sim.mode === 'local2p') {
      mouseInput.up = w;
      mouseInput.down = s;
      mouseInput.left = a;
      mouseInput.right = d;
      mouseInput.dashPressed = this.queuedDashP1;
      mouseInput.trapPressed = this.queuedTrapP1;

      catInput.up = up;
      catInput.down = dn;
      catInput.left = lt;
      catInput.right = rt;
      catInput.dashPressed = this.queuedDashP2;
    } else if (this.sim.mode === 'cat') {
      const localDir = this.computeLocalDirectionalInput();
      catInput.up = localDir.up;
      catInput.down = localDir.down;
      catInput.left = localDir.left;
      catInput.right = localDir.right;
      catInput.dashPressed = this.queuedDashP1 || this.queuedDashP2;
    } else {
      const localDir = this.computeLocalDirectionalInput();
      mouseInput.up = localDir.up;
      mouseInput.down = localDir.down;
      mouseInput.left = localDir.left;
      mouseInput.right = localDir.right;
      mouseInput.dashPressed = this.queuedDashP1;
      mouseInput.trapPressed = this.queuedTrapP1;
    }

    this.queuedDashP1 = false;
    this.queuedTrapP1 = false;
    this.queuedDashP2 = false;
    return { mouseInput, catInput };
  }

  private playWorldEventFx(ev: WorldEvent, isDemo: boolean): void {
    switch (ev.type) {
      case 'cheese':
        this.renderer.spawnBurst(ev.x, ev.y, 10, '#F5B727', 'crumb', 120);
        if (!isDemo) {
          this.audio.playCheese(this.sim.combo, false);
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE066');
        }
        break;
      case 'goldenCheese':
        this.renderer.spawnBurst(ev.x, ev.y, 18, '#FFE047', 'star', 165);
        if (!isDemo) {
          this.audio.playCheese(this.sim.combo, true);
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFF3A3');
        }
        break;
      case 'chili':
        this.renderer.spawnBurst(ev.x, ev.y, 14, '#E23E28', 'circle', 150);
        if (!isDemo) {
          this.audio.playChili();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FF8F7D');
        }
        break;
      case 'panPickup':
        this.renderer.spawnBurst(ev.x, ev.y, 16, '#FFD84D', 'star', 165);
        if (!isDemo) {
          this.audio.playPanPickup();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE047');
        }
        break;
      case 'panBonk':
        this.renderer.spawnBurst(ev.x, ev.y, 26, '#FFE047', 'star', 220);
        this.renderer.spawnBurst(ev.x, ev.y, 12, '#FFFFFF', 'circle', 150);
        this.renderer.spawnFightCloud(ev.x, ev.y, 'CLANG!');
        if (!isDemo) {
          this.audio.playPanBonk();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE047');
        }
        break;
      case 'spikeWake':
        this.renderer.spawnBurst(ev.x, ev.y, 12, '#E23E28', 'circle', 130);
        if (!isDemo) {
          this.audio.playSpikeWake();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FF6B57');
        }
        break;
      case 'spikeChomp':
        this.renderer.spawnBurst(ev.x, ev.y, 28, '#FFE047', 'star', 230);
        this.renderer.spawnFightCloud(ev.x, ev.y, 'POW!');
        if (!isDemo) {
          this.audio.playSpikeChomp();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE047');
        }
        break;
      case 'trapSnap':
        this.renderer.spawnBurst(ev.x, ev.y, 16, '#FF7B54', 'star', 165);
        if (!isDemo) {
          this.audio.playTrapSnap();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FF8F7D');
        }
        break;
      case 'trapTom':
        this.renderer.spawnBurst(ev.x, ev.y, 20, '#FFE047', 'star', 190);
        this.renderer.spawnFightCloud(ev.x, ev.y, 'OWWW!');
        if (!isDemo) {
          this.audio.playTrapTom();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE047');
        }
        break;
      case 'bananaPickup':
        this.renderer.spawnBurst(ev.x, ev.y, 8, '#F7CE36', 'circle', 100);
        if (!isDemo) {
          this.audio.playBananaPickup();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE066');
        }
        break;
      case 'bananaDrop':
        this.renderer.spawnBurst(ev.x, ev.y, 6, '#F7CE36', 'circle', 75);
        if (!isDemo) {
          this.audio.playBananaDrop();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#F7CE36');
        }
        break;
      case 'slip':
        this.renderer.spawnBurst(ev.x, ev.y, 20, '#FFE047', 'star', 175);
        if (!isDemo) {
          this.audio.playSlip();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE047');
        }
        break;
      case 'warp':
        this.renderer.spawnBurst(ev.x, ev.y, 12, '#FAF3E0', 'star', 120);
        if (!isDemo) {
          this.audio.playWarp();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#B8E3FF');
        }
        break;
      case 'dash':
        this.renderer.spawnBurst(ev.x, ev.y, 6, '#FFF2CC', 'circle', 85);
        if (!isDemo) this.audio.playDash();
        break;
      case 'telegraph':
        if (!isDemo) this.audio.playTelegraph();
        break;
      case 'lunge':
        this.renderer.spawnBurst(ev.x, ev.y, 9, '#C7D8E8', 'circle', 110);
        if (!isDemo) this.audio.playLunge();
        break;
      case 'hit':
        this.renderer.spawnBurst(ev.x, ev.y, 22, '#FF7B54', 'star', 190);
        if (!isDemo) {
          this.audio.playHit();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FF8F7D');
        }
        break;
      case 'fever':
        this.renderer.spawnBurst(ev.x, ev.y, 24, '#FFD84D', 'star', 200);
        if (!isDemo) {
          this.audio.playFever();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE047');
        }
        break;
      case 'newBest':
        this.renderer.spawnBurst(ev.x, ev.y, 18, '#FFE047', 'star', 160);
        if (!isDemo) {
          this.audio.playNewBest();
          if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFF3A3');
        }
        break;
      case 'caught':
        this.renderer.spawnBurst(ev.x, ev.y, 28, '#FFE047', 'star', 210);
        this.audio.playVictory();
        this.renderer.spawnPopup(ev.x, ev.y, ev.text || 'GOTCHA!', '#FFE047');
        break;
      case 'victory':
        this.renderer.spawnBurst(ev.x, ev.y, 32, '#FFD84D', 'star', 220);
        this.audio.playVictory();
        if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE047');
        break;
      case 'gameover':
        this.renderer.spawnBurst(ev.x, ev.y, 22, '#E25D3A', 'circle', 160);
        this.audio.playGameOver();
        if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FF8F7D');
        break;
    }
  }

  private drainEvents(): void {
    const events = this.sim.events;
    if (events.length === 0) return;

    const isDemo = this.sim.phase === 'title' || this.sim.phase === 'lobby';
    const isAuthoritativeOwner = this.isRoomActive() && this.sim.mode === 'room' && this.myRole === 'OWNER';

    for (const ev of events) {
      this.playWorldEventFx(ev, isDemo);
      if (isAuthoritativeOwner && !isDemo) {
        this.f4t.sendToOthers({ type: 'WORLD_EVENT', event: ev } satisfies NetMessage, 'TCP');
      }
    }

    if ((this.sim.phase === 'victory' || this.sim.phase === 'gameover') && !this.roundEndHandled) {
      this.roundEndHandled = true;
      if (!isDemo && !this.isRoomActive()) {
        const res = applyRoundProgress(this.progress, this.sim);
        this.progress = res.nextProgress;
        this.lastStarsEarned = res.starsEarned;
        this.lastIsNewBest = res.isNewBest;
        this.lastNewBadges = res.newBadges;
        this.lastRankTitle = res.rankTitle;
        this.sim.bestScore = this.progress.bestScore;
        saveProgress(this.progress);
      }
      this.audio.setMusicActive(false);
      this.syncBodyState(this.sim.phase);

      if (isAuthoritativeOwner) {
        this.lobby = {
          ...this.lobby,
          roomPhase: 'ended',
          rev: this.lobby.rev + 1,
        };
        const snap = serializeSnapshot(this.sim, ++this.snapshotSeq);
        this.f4t.sendToOthers({ type: 'SNAPSHOT', snap } satisfies NetMessage, 'TCP');
        this.f4t.sendToOthers(
          {
            type: 'ROUND_END',
            winner: this.sim.winner,
            score: Math.round(this.sim.score),
            cheesesCollected: this.sim.cheesesCollected,
            tricksCount: this.sim.tricksCount,
            slipsTriggered: this.sim.slipsTriggered,
            timeRemaining: this.sim.timeRemaining,
            rev: this.lobby.rev,
          } satisfies NetMessage,
          'TCP',
        );
        // Personalize end-of-round phase for the Owner too when Owner plays Jerry or Tom!
        const mySeat = this.getMyRoomSeat();
        if (mySeat !== 'spectator') {
          this.sim.phase = this.sim.winner === mySeat ? 'victory' : 'gameover';
          this.syncBodyState('gameover');
        }
      }
      this.emitHud(true);
    }

    events.length = 0;
  }

  private emitHud(force = false): void {
    const s = this.sim;
    if (!force && this.hudThrottle < 0.08) return;
    this.hudThrottle = 0;

    const mySeat = this.getMyRoomSeat();
    const opponentId =
      mySeat === 'mouse'
        ? this.lobby.catPlayerId || null
        : mySeat === 'cat'
          ? this.lobby.mousePlayerId || null
          : null;

    this.onHudUpdate({
      phase: s.phase,
      mode: s.mode,
      kitchenIndex: this.isRoomActive() ? this.lobby.kitchenIndex : s.kitchenIndex,
      kitchenName: KITCHENS[this.isRoomActive() ? this.lobby.kitchenIndex : s.kitchenIndex]?.name ?? s.kitchen.name,
      kitchenCount: KITCHENS.length,
      score: Math.round(s.score),
      bestScore: Math.round(s.bestScore),
      combo: s.combo,
      lives: s.lives,
      maxLives: s.maxLives,
      cheesesCollected: s.cheesesCollected,
      cheesesTotal: s.cheesesTotal,
      timeRemaining: s.timeRemaining,
      elapsed: s.elapsed,
      dashReadyRatio: 1 - Math.min(1, s.mouse.dashCooldown / MOUSE_DASH_COOLDOWN),
      catDashReadyRatio: 1 - Math.min(1, s.cat.dashCooldown / CAT_LUNGE_COOLDOWN),
      bananaAmmo: s.mouse.bananaAmmo,
      boostActive: s.mouse.boostTimer > 0 || s.cat.boostTimer > 0,
      paybackActive: s.mouse.paybackTimer > 0,
      catDizzy: s.cat.aiState === 'dizzy',
      spikeAwake: s.spike.state !== 'sleep',
      tricksCount: s.tricksCount,
      feverActive: s.feverActive,
      winStreak: this.progress.winStreak,
      bestStreak: this.progress.bestStreak,
      kitchenStars: this.progress.kitchenStars,
      starsEarned: this.lastStarsEarned,
      isNewBest: this.lastIsNewBest,
      badges: this.progress.badges,
      newBadges: this.lastNewBadges,
      rankTitle: this.lastRankTitle,
      winner: s.winner,
      damageTaken: s.damageTaken,
      slipsTriggered: s.slipsTriggered,
      muted: this.audio.isUserMuted() || this.displayMode === 'MINIMIZED',
      isFree4Talk: this.isFree4Talk,
      ownerLeft: this.ownerLeft,
      myId: this.myId,
      myRole: this.myRole,
      roomParticipants: this.roomParticipants,
      roomMousePlayerId: this.lobby.mousePlayerId,
      roomCatPlayerId: this.lobby.catPlayerId,
      roomSeat: mySeat,
      roomPhase: this.lobby.roomPhase,
      roomSpectatorCount: getSpectatorCount(this.lobby, this.roomParticipants),
      roomIsSoloPractice: this.roomIsSoloPractice,
      assignedRole: this.getAssignedRoomRole(),
      roomOpponentId: opponentId,
      roomWaitingForOpponent: this.isRoomActive() && (!this.lobby.mousePlayerId || !this.lobby.catPlayerId),
      displayMode: this.displayMode,
    });
  }

  private sendNetworkTick(dt: number): void {
    if (!this.isRoomActive() || this.sim.mode !== 'room' || this.sim.phase !== 'playing') return;

    // Owner broadcasts authoritative snapshots (~15Hz UDP)
    if (this.myRole === 'OWNER') {
      this.netSendTimer += dt;
      if (this.netSendTimer < 0.066) return;
      this.netSendTimer = 0;
      const snap = serializeSnapshot(this.sim, ++this.snapshotSeq);
      this.f4t.sendToOthers({ type: 'SNAPSHOT', snap } satisfies NetMessage, 'UDP');
      return;
    }

    // Active Guest (Jerry or Tom) sends crisp input updates to the Owner
    const mySeat = this.getMyRoomSeat();
    if (mySeat !== 'mouse' && mySeat !== 'cat') return;

    const dir = this.computeLocalDirectionalInput();
    const dash = this.queuedDashP1 || (mySeat === 'cat' && this.queuedDashP2);
    const trap = mySeat === 'mouse' && this.queuedTrapP1;
    this.queuedDashP1 = false;
    this.queuedTrapP1 = false;
    this.queuedDashP2 = false;

    const sig = `${dir.up ? 1 : 0}${dir.down ? 1 : 0}${dir.left ? 1 : 0}${dir.right ? 1 : 0}`;
    const changedOrAction = sig !== this.lastInputSignature || dash || trap;
    this.netSendTimer += dt;

    if (changedOrAction || this.netSendTimer >= 0.075) {
      this.lastInputSignature = sig;
      this.netSendTimer = 0;
      this.sendToOwner(
        {
          type: 'INPUT',
          seq: ++this.inputSeq,
          up: dir.up,
          down: dir.down,
          left: dir.left,
          right: dir.right,
          dash,
          trap,
        },
        dash || trap ? 'TCP' : 'UDP',
      );
    }
  }

  private loop = (now: number): void => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    const isRemoteClient =
      this.isRoomActive() && this.sim.mode === 'room' && this.myRole !== 'OWNER' && this.sim.phase === 'playing';

    if (isRemoteClient) {
      // Pure view mode driven by Owner's authoritative SNAPSHOT + WORLD_EVENT stream
      for (const ch of this.sim.cheeses) ch.bobPhase += dt * 3.4;
      for (const pu of this.sim.powerUps) pu.bobPhase += dt * 3.2;
      this.sendNetworkTick(dt);
    } else {
      const { mouseInput, catInput } = this.buildInputs();
      stepSimulation(this.sim, dt, mouseInput, catInput);
      this.drainEvents();
      this.sendNetworkTick(dt);
    }

    if (this.sim.phase === 'playing') {
      const whole = Math.ceil(this.sim.timeRemaining);
      if (whole !== this.lastWholeSecond && whole > 0 && whole <= 10) {
        this.audio.playTick();
      }
      this.lastWholeSecond = whole;
    }

    this.renderer.stepEffects(dt);
    const canTouchSteer = !this.isRoomActive() || this.getMyRoomSeat() !== 'spectator';
    let touchHint: { x: number; y: number } | null = null;
    if (this.touchTarget.active && this.sim.phase === 'playing' && canTouchSteer) {
      const rect = this.canvas.getBoundingClientRect();
      touchHint = {
        x: this.touchTarget.clientX - rect.left,
        y: this.touchTarget.clientY - rect.top,
      };
    }
    this.renderer.render(this.ctx, this.width, this.height, this.sim, touchHint);

    this.hudThrottle += dt;
    this.emitHud(false);

    this.rafId = window.requestAnimationFrame(this.loop);
  };

  public getFree4TalkProfileUrl(
    type: 'name' | 'avatar',
    id: string,
    opts?: {
      size?: number;
      width?: string;
      height?: number;
      fontSize?: number;
      fontWeight?: string;
      color?: string;
      textAlign?: 'left' | 'center' | 'right';
    },
  ): string {
    if (type === 'avatar') {
      const size = Math.round(opts?.size ?? 24);
      return this.f4t.getClientProfileUrl('avatar', id, {
        width: `${size}px`,
        height: `${size}px`,
        overflow: 'hidden',
      });
    }
    const height = Math.round(opts?.height ?? 20);
    const fontSize = Math.round(opts?.fontSize ?? 13);
    return this.f4t.getClientProfileUrl('name', id, {
      fontFamily: 'Nunito, system-ui, -apple-system, sans-serif',
      fontSize: `${fontSize}px`,
      fontWeight: opts?.fontWeight ?? '700',
      lineHeight: `${height}px`,
      color: opts?.color ?? '#2A211B',
      textAlign: opts?.textAlign ?? 'left',
      width: opts?.width ?? '100%',
      height: `${height}px`,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    });
  }

  public destroy(): void {
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.removeEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.removeEventListener('pointerup', this.onCanvasPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onCanvasPointerUp);
    this.resizeObserver?.disconnect();
    this.audio.destroy();
    this.f4t.destroy();
  }
}
