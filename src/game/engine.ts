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
  SimState,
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

  // Free4Talk room state
  private isFree4Talk = false;
  private ownerLeft = false;
  private myId = '';
  private myRole: F4TRole | '' = '';
  private roomParticipants: F4TParticipant[] = [];
  private displayMode: F4TDisplayMode | '' = '';
  private catPlayerId = '';
  private mousePlayerId = '';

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
        this.myId = me.id;
        this.myRole = me.role;
        this.emitHud(true);
      },
      onParticipants: (list) => {
        this.isFree4Talk = true;
        const hadOwner = this.roomParticipants.some((p) => p.role === 'OWNER');
        const hasOwner = list.some((p) => p.role === 'OWNER');
        if (hadOwner && !hasOwner) {
          this.ownerLeft = true;
        } else if (hasOwner) {
          this.ownerLeft = false;
        }
        this.roomParticipants = list;
        this.assignRoomRoles();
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
        if (this.myRole === 'OWNER') {
          this.assignRoomRoles();
          this.broadcastLobby();
        }
        this.emitHud(true);
      },
      onMessage: (_from, raw) => this.handleNetMessage(raw),
    });

    this.bindEvents();
    this.f4t.init();
    this.measureCanvas();

    // Support ?autostart=1 for instant play / verification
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

  private assignRoomRoles(): void {
    const owner = this.roomParticipants.find((p) => p.role === 'OWNER');
    const guest = this.roomParticipants.find((p) => p.role === 'GUEST');
    if (owner && guest) {
      this.mousePlayerId = owner.id;
      this.catPlayerId = guest.id;
    } else if (owner) {
      this.mousePlayerId = owner.id;
      this.catPlayerId = '';
    }
  }

  private getAssignedRoomRole(): PlayerRole {
    if (this.myId && this.catPlayerId === this.myId) return 'cat';
    return 'mouse';
  }

  private broadcastLobby(): void {
    if (!this.isFree4Talk || this.myRole !== 'OWNER') return;
    const msg: NetMessage = {
      type: 'LOBBY_SYNC',
      kitchenIndex: this.sim.kitchenIndex,
      catPlayerId: this.catPlayerId,
      mousePlayerId: this.mousePlayerId,
      phase: this.sim.phase === 'playing' ? 'playing' : 'lobby',
    };
    this.f4t.sendToOthers(msg, 'TCP');
  }

  private handleNetMessage(raw: unknown): void {
    if (!raw || typeof raw !== 'object') return;
    const msg = raw as NetMessage;
    switch (msg.type) {
      case 'LOBBY_SYNC': {
        this.catPlayerId = msg.catPlayerId;
        this.mousePlayerId = msg.mousePlayerId;
        this.emitHud(true);
        break;
      }
      case 'ROUND_START': {
        this.catPlayerId = msg.catPlayerId;
        this.mousePlayerId = msg.mousePlayerId;
        this.startNetworkRound(msg.kitchenIndex);
        break;
      }
      case 'MOVE': {
        const target = msg.role === 'mouse' ? this.sim.mouse : this.sim.cat;
        target.x = msg.x;
        target.y = msg.y;
        target.vx = msg.vx;
        target.vy = msg.vy;
        target.facingX = msg.fx;
        target.facingY = msg.fy;
        target.dashTimer = msg.dash;
        target.boostTimer = msg.boost;
        if (msg.dizzy > 0) {
          target.aiState = 'dizzy';
          target.aiTimer = msg.dizzy;
        }
        break;
      }
      case 'STATE_EVENT': {
        if (msg.kind === 'cheese' && msg.id) {
          const ch = this.sim.cheeses.find((c) => c.id === msg.id);
          if (ch && !ch.collected) {
            ch.collected = true;
            this.sim.cheesesCollected += 1;
            this.renderer.spawnBurst(ch.x, ch.y, 10, '#FFD84D', 'crumb', 120);
            this.audio.playCheese(this.sim.combo + 1, ch.golden);
          }
          if (typeof msg.score === 'number') this.sim.score = msg.score;
        } else if (msg.kind === 'end') {
          this.sim.winner = msg.winner ?? null;
          this.sim.phase = msg.winner === this.getAssignedRoomRole() ? 'victory' : 'gameover';
          this.syncBodyState('gameover');
          if (this.sim.phase === 'victory') this.audio.playVictory();
          else this.audio.playGameOver();
          this.emitHud(true);
        }
        break;
      }
      case 'REMATCH': {
        if (this.myRole === 'OWNER') {
          this.startGame('room', this.sim.kitchenIndex);
        }
        break;
      }
      default:
        break;
    }
  }

  private startNetworkRound(kitchenIndex: number): void {
    this.renderer.clearEffects();
    this.sim = createSim(kitchenIndex, 'room', this.sim.bestScore, 'playing');
    const assigned = this.getAssignedRoomRole();
    // Remote player drives the opposite actor via UDP MOVE updates
    this.sim.aiDisabledForMouse = assigned === 'cat' && Boolean(this.mousePlayerId);
    this.sim.aiDisabledForCat = assigned === 'mouse' && Boolean(this.catPlayerId);
    this.clearInputs();
    this.syncBodyState('playing');
    this.emitHud(true);
  }

  public setMode(mode: PlayMode): void {
    if (this.sim.phase === 'title') {
      this.audio.unlock();
      this.audio.playClick();
      this.sim.mode = mode;
      this.emitHud(true);
    }
  }

  public selectKitchen(index: number): void {
    if (this.sim.phase === 'title') {
      this.audio.unlock();
      this.audio.playClick();
      this.renderer.clearEffects();
      this.sim = createSim(index, this.sim.mode, this.sim.bestScore, 'title');
      this.emitHud(true);
    }
  }

  public startGame(mode?: PlayMode, kitchenIndex?: number, carryScore = false): void {
    this.audio.unlock();
    this.audio.playStart();
    this.audio.setMusicActive(true);
    const chosenMode = mode ?? this.sim.mode;
    const nextKitchen = kitchenIndex ?? this.sim.kitchenIndex;

    if (chosenMode === 'room' && this.isFree4Talk && this.roomParticipants.length >= 2) {
      if (this.myRole === 'OWNER') {
        // Swap roles on rematch so everyone gets a turn as Mouse and Cat!
        const owner = this.roomParticipants.find((p) => p.role === 'OWNER');
        const guest = this.roomParticipants.find((p) => p.role === 'GUEST');
        if (owner && guest) {
          const prevMouse = this.mousePlayerId;
          this.mousePlayerId = prevMouse === owner.id ? guest.id : owner.id;
          this.catPlayerId = this.mousePlayerId === owner.id ? guest.id : owner.id;
        }
        this.f4t.sendToOthers(
          {
            type: 'ROUND_START',
            kitchenIndex: nextKitchen,
            catPlayerId: this.catPlayerId,
            mousePlayerId: this.mousePlayerId,
          } satisfies NetMessage,
          'TCP',
        );
        this.startNetworkRound(nextKitchen);
        return;
      }
      this.f4t.sendToOthers({ type: 'REMATCH' } satisfies NetMessage, 'TCP');
      return;
    }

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
    this.startGame(this.sim.mode, this.sim.kitchenIndex, false);
  }

  public togglePause(): void {
    this.audio.playClick();
    if (this.sim.phase === 'playing') {
      this.sim.phase = 'paused';
      this.audio.setMusicActive(false);
      this.clearInputs();
      this.syncBodyState('paused');
      this.emitHud(true);
    } else if (this.sim.phase === 'paused') {
      this.sim.phase = 'playing';
      this.audio.setMusicActive(true);
      this.syncBodyState('playing');
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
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
    this.audio.unlock();
    this.queuedDashP1 = true;
  }

  public triggerTrap(): void {
    this.audio.unlock();
    this.queuedTrapP1 = true;
  }

  public setTouchVector(x: number, y: number): void {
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

    if (this.sim.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.sim.phase === 'playing' || this.sim.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && (this.sim.phase === 'playing' || this.sim.phase === 'paused')) {
      this.restartRound();
      return;
    }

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

  private buildInputs(): { mouseInput: InputState; catInput: InputState } {
    const mouseInput = emptyInput();
    const catInput = emptyInput();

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

    // Direct touch/drag-anywhere on the screen: smoothly steer toward finger!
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
      const role = this.sim.mode === 'cat' || (this.sim.mode === 'room' && this.getAssignedRoomRole() === 'cat') ? 'cat' : 'mouse';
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
    } else if (this.sim.mode === 'cat' || (this.sim.mode === 'room' && this.getAssignedRoomRole() === 'cat')) {
      catInput.up = w || up || touchUp || dUp;
      catInput.down = s || dn || touchDown || dDown;
      catInput.left = a || lt || touchLeft || dLeft;
      catInput.right = d || rt || touchRight || dRight;
      catInput.dashPressed = this.queuedDashP1 || this.queuedDashP2;
    } else {
      mouseInput.up = w || up || touchUp || dUp;
      mouseInput.down = s || dn || touchDown || dDown;
      mouseInput.left = a || lt || touchLeft || dLeft;
      mouseInput.right = d || rt || touchRight || dRight;
      mouseInput.dashPressed = this.queuedDashP1;
      mouseInput.trapPressed = this.queuedTrapP1;
    }

    this.queuedDashP1 = false;
    this.queuedTrapP1 = false;
    this.queuedDashP2 = false;
    return { mouseInput, catInput };
  }

  private drainEvents(): void {
    const events = this.sim.events;
    if (events.length === 0) return;

    const isDemo = this.sim.phase === 'title';

    for (const ev of events) {
      switch (ev.type) {
        case 'cheese':
          this.renderer.spawnBurst(ev.x, ev.y, 10, '#F5B727', 'crumb', 120);
          if (!isDemo) {
            this.audio.playCheese(this.sim.combo, false);
            if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFE066');
            if (this.sim.mode === 'room' && this.isFree4Talk) {
              const picked = this.sim.cheeses.find((c) => c.collected && Math.hypot(c.x - ev.x, c.y - ev.y) < 4);
              if (picked) {
                this.f4t.sendToOthers(
                  { type: 'STATE_EVENT', kind: 'cheese', id: picked.id, score: this.sim.score } satisfies NetMessage,
                  'TCP',
                );
              }
            }
          }
          break;
        case 'goldenCheese':
          this.renderer.spawnBurst(ev.x, ev.y, 18, '#FFE047', 'star', 165);
          if (!isDemo) {
            this.audio.playCheese(this.sim.combo, true);
            if (ev.text) this.renderer.spawnPopup(ev.x, ev.y, ev.text, '#FFF3A3');
            if (this.sim.mode === 'room' && this.isFree4Talk) {
              const picked = this.sim.cheeses.find((c) => c.collected && Math.hypot(c.x - ev.x, c.y - ev.y) < 4);
              if (picked) {
                this.f4t.sendToOthers(
                  { type: 'STATE_EVENT', kind: 'cheese', id: picked.id, score: this.sim.score } satisfies NetMessage,
                  'TCP',
                );
              }
            }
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

    if (this.sim.phase === 'victory' || this.sim.phase === 'gameover') {
      if (!isDemo) {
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
      if (this.sim.mode === 'room' && this.isFree4Talk) {
        this.f4t.sendToOthers(
          { type: 'STATE_EVENT', kind: 'end', winner: this.sim.winner } satisfies NetMessage,
          'TCP',
        );
      }
      this.emitHud(true);
    }

    events.length = 0;
  }

  private emitHud(force = false): void {
    const s = this.sim;
    if (!force && this.hudThrottle < 0.08) return;
    this.hudThrottle = 0;

    this.onHudUpdate({
      phase: s.phase,
      mode: s.mode,
      kitchenIndex: s.kitchenIndex,
      kitchenName: s.kitchen.name,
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
      assignedRole: this.getAssignedRoomRole(),
      roomOpponentId:
        this.roomParticipants.find((p) => p.id !== this.myId)?.id ?? null,
      roomWaitingForOpponent: this.isFree4Talk && this.roomParticipants.length < 2,
      displayMode: this.displayMode,
    });
  }

  private sendNetworkTick(dt: number): void {
    if (this.sim.mode !== 'room' || !this.isFree4Talk || this.sim.phase !== 'playing') return;
    this.netSendTimer += dt;
    if (this.netSendTimer < 0.075) return; // ~13Hz compact UDP stream
    this.netSendTimer = 0;

    const myRole = this.getAssignedRoomRole();
    const actor = myRole === 'mouse' ? this.sim.mouse : this.sim.cat;
    const msg: NetMessage = {
      type: 'MOVE',
      role: myRole,
      x: Math.round(actor.x * 10) / 10,
      y: Math.round(actor.y * 10) / 10,
      vx: Math.round(actor.vx),
      vy: Math.round(actor.vy),
      fx: Math.round(actor.facingX * 100) / 100,
      fy: Math.round(actor.facingY * 100) / 100,
      dash: Math.round(actor.dashTimer * 100) / 100,
      boost: Math.round(actor.boostTimer * 100) / 100,
      dizzy: actor.aiState === 'dizzy' ? Math.round(actor.aiTimer * 100) / 100 : 0,
    };
    this.f4t.sendToOthers(msg, 'UDP');
  }

  private loop = (now: number): void => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    const { mouseInput, catInput } = this.buildInputs();
    stepSimulation(this.sim, dt, mouseInput, catInput);
    if (this.sim.phase === 'playing') {
      const whole = Math.ceil(this.sim.timeRemaining);
      if (whole !== this.lastWholeSecond && whole > 0 && whole <= 10) {
        this.audio.playTick();
      }
      this.lastWholeSecond = whole;
    }
    this.drainEvents();
    this.renderer.stepEffects(dt);
    let touchHint: { x: number; y: number } | null = null;
    if (this.touchTarget.active && this.sim.phase === 'playing') {
      const rect = this.canvas.getBoundingClientRect();
      touchHint = {
        x: this.touchTarget.clientX - rect.left,
        y: this.touchTarget.clientY - rect.top,
      };
    }
    this.renderer.render(this.ctx, this.width, this.height, this.sim, touchHint);
    this.sendNetworkTick(dt);

    this.hudThrottle += dt;
    this.emitHud(false);

    this.rafId = window.requestAnimationFrame(this.loop);
  };

  public getFree4TalkProfileUrl(type: 'name' | 'avatar', id: string): string {
    return this.f4t.getClientProfileUrl(type, id, {
      fontFamily: 'Nunito, sans-serif',
      fontSize: '13px',
      fontWeight: 'bold',
      color: '#2A211B',
      width: type === 'avatar' ? '28px' : '110px',
      height: type === 'avatar' ? '28px' : '20px',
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
