export type GamePhase = 'title' | 'lobby' | 'playing' | 'paused' | 'victory' | 'gameover';

export type PlayMode = 'mouse' | 'cat' | 'local2p' | 'room';

export type PlayerRole = 'mouse' | 'cat';

export type RoomSeat = 'mouse' | 'cat' | 'spectator';

export type PropKind =
  | 'table'
  | 'island'
  | 'crate'
  | 'rug'
  | 'butter'
  | 'milk'
  | 'bread'
  | 'plant'
  | 'cookiejar';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PropKind;
  solid: boolean;
  label?: string;
}

export interface MouseHole {
  id: string;
  pairId: string;
  x: number;
  y: number;
  r: number;
  side: 'left' | 'right' | 'top' | 'bottom';
}

export interface CheeseItem {
  id: string;
  x: number;
  y: number;
  collected: boolean;
  golden: boolean;
  bobPhase: number;
}

export type PowerUpKind = 'chili' | 'banana' | 'pan';

export interface PowerUpItem {
  id: string;
  x: number;
  y: number;
  kind: PowerUpKind;
  active: boolean;
  respawnTimer: number;
  placedByPlayer?: boolean;
  bobPhase: number;
}

export type CatState = 'yawn' | 'patrol' | 'chase' | 'telegraph' | 'lunge' | 'dizzy' | 'recover';

export type SpikeState = 'sleep' | 'wake' | 'chase' | 'chomp';

export interface Bulldog {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  r: number;
  facingX: number;
  state: SpikeState;
  timer: number;
  gaitPhase: number;
}

export interface MouseTrap {
  id: string;
  x: number;
  y: number;
  armed: boolean;
  respawnTimer: number;
}

export interface Actor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  facingX: number;
  facingY: number;
  gaitPhase: number;
  scaleX: number;
  scaleY: number;
  dashTimer: number;
  dashCooldown: number;
  boostTimer: number;
  paybackTimer: number;
  invulnTimer: number;
  warpCooldown: number;
  hitFlashTimer: number;
  bananaAmmo: number;
  /** Cat AI state fields */
  aiState: CatState;
  aiTimer: number;
  telegraphDirX: number;
  telegraphDirY: number;
  patrolTargetX: number;
  patrolTargetY: number;
}

export interface KitchenDef {
  id: string;
  name: string;
  width: number;
  height: number;
  wallThickness: number;
  roundSeconds: number;
  tileA: string;
  tileB: string;
  wallColor: string;
  mouseSpawn: Vec2;
  catSpawn: Vec2;
  spikeSpawn: Vec2;
  obstacles: Rect[];
  holes: MouseHole[];
  cheeseSpots: Vec2[];
  powerUpSpots: { x: number; y: number; kind: PowerUpKind }[];
  trapSpots: Vec2[];
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dashPressed: boolean;
  trapPressed: boolean;
}

export interface WorldEvent {
  type:
    | 'cheese'
    | 'goldenCheese'
    | 'chili'
    | 'panPickup'
    | 'panBonk'
    | 'bananaPickup'
    | 'bananaDrop'
    | 'slip'
    | 'trapSnap'
    | 'trapTom'
    | 'spikeWake'
    | 'spikeChomp'
    | 'warp'
    | 'dash'
    | 'telegraph'
    | 'lunge'
    | 'hit'
    | 'caught'
    | 'fever'
    | 'newBest'
    | 'victory'
    | 'gameover';
  x: number;
  y: number;
  text?: string;
}

export interface SimState {
  phase: GamePhase;
  mode: PlayMode;
  kitchenIndex: number;
  kitchen: KitchenDef;
  mouse: Actor;
  cat: Actor;
  spike: Bulldog;
  traps: MouseTrap[];
  cheeses: CheeseItem[];
  powerUps: PowerUpItem[];
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  lives: number;
  maxLives: number;
  elapsed: number;
  timeRemaining: number;
  hitstopTimer: number;
  shakeTrauma: number;
  winner: PlayerRole | null;
  damageTaken: number;
  cheesesCollected: number;
  cheesesTotal: number;
  slipsTriggered: number;
  tricksCount: number;
  feverActive: boolean;
  feverTriggered: boolean;
  usedPanBonk: boolean;
  usedSpikeChomp: boolean;
  crossedBest: boolean;
  /** Event queue drained each frame by engine for audio/particles/popups */
  events: WorldEvent[];
  /** Optional networked remote control flags */
  aiDisabledForMouse: boolean;
  aiDisabledForCat: boolean;
  /** Explicitly allow AI fallback in room mode when a seat is empty */
  roomMouseIsAi?: boolean;
  roomCatIsAi?: boolean;
}

export interface RoomParticipantInfo {
  id: string;
  role: 'OWNER' | 'GUEST';
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: PlayMode;
  kitchenIndex: number;
  kitchenName: string;
  kitchenCount: number;
  score: number;
  bestScore: number;
  combo: number;
  lives: number;
  maxLives: number;
  cheesesCollected: number;
  cheesesTotal: number;
  timeRemaining: number;
  elapsed: number;
  dashReadyRatio: number;
  catDashReadyRatio: number;
  bananaAmmo: number;
  boostActive: boolean;
  paybackActive: boolean;
  catDizzy: boolean;
  spikeAwake: boolean;
  tricksCount: number;
  feverActive: boolean;
  winStreak: number;
  bestStreak: number;
  kitchenStars: number[];
  starsEarned: number;
  isNewBest: boolean;
  badges: string[];
  newBadges: string[];
  rankTitle: string;
  winner: PlayerRole | null;
  damageTaken: number;
  slipsTriggered: number;
  muted: boolean;
  isFree4Talk: boolean;
  ownerLeft: boolean;
  myId: string;
  myRole: 'OWNER' | 'GUEST' | '';
  roomParticipants: RoomParticipantInfo[];
  roomMousePlayerId: string;
  roomCatPlayerId: string;
  roomSeat: RoomSeat;
  roomPhase: 'lobby' | 'playing' | 'paused' | 'ended';
  roomSpectatorCount: number;
  roomIsSoloPractice: boolean;
  assignedRole: PlayerRole;
  roomOpponentId: string | null;
  roomWaitingForOpponent: boolean;
  displayMode: 'NORMAL' | 'MINIMIZED' | '';
}

export interface ActorNetState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  gp: number;
  sx: number;
  sy: number;
  d: number; // dashTimer
  dc: number; // dashCooldown
  b: number; // boostTimer
  p: number; // paybackTimer
  iv: number; // invulnTimer
  hf: number; // hitFlashTimer
  ba: number; // bananaAmmo
  st: CatState;
  at: number; // aiTimer
  tdx: number;
  tdy: number;
}

export interface PowerUpNetState {
  id: string;
  x: number;
  y: number;
  k: PowerUpKind;
  a: boolean;
  pb?: boolean;
}

export interface WorldSnapshot {
  seq: number;
  k: number; // kitchenIndex
  ph: 'playing' | 'paused' | 'victory' | 'gameover';
  t: number; // timeRemaining
  e: number; // elapsed
  sc: number; // score
  cb: number; // combo
  cc: number; // cheesesCollected
  tr: number; // tricksCount
  sl: number; // slipsTriggered
  fv: boolean; // feverActive
  w: PlayerRole | null;
  cm: number[]; // collected cheese indices
  trp: boolean[]; // armed states for traps
  pu: PowerUpNetState[];
  sp: {
    x: number;
    y: number;
    fx: number;
    st: SpikeState;
    gp: number;
  };
  m: ActorNetState;
  c: ActorNetState;
}

export type NetMessage =
  | { type: 'SYNC_REQUEST' }
  | { type: 'PICK_ROLE'; seat: RoomSeat }
  | {
      type: 'LOBBY_SYNC';
      kitchenIndex: number;
      mousePlayerId: string;
      catPlayerId: string;
      roomPhase: 'lobby' | 'playing' | 'paused' | 'ended';
      rev: number;
    }
  | {
      type: 'ROUND_START';
      kitchenIndex: number;
      mousePlayerId: string;
      catPlayerId: string;
      mouseIsAi: boolean;
      catIsAi: boolean;
      rev: number;
    }
  | {
      type: 'MATCH_PHASE';
      phase: 'lobby' | 'paused' | 'playing';
      rev: number;
    }
  | {
      type: 'INPUT';
      seq: number;
      up: boolean;
      down: boolean;
      left: boolean;
      right: boolean;
      dash: boolean;
      trap: boolean;
    }
  | {
      type: 'SNAPSHOT';
      snap: WorldSnapshot;
    }
  | {
      type: 'WORLD_EVENT';
      event: WorldEvent;
    }
  | {
      type: 'ROUND_END';
      winner: PlayerRole | null;
      score: number;
      cheesesCollected: number;
      tricksCount: number;
      slipsTriggered: number;
      timeRemaining: number;
      rev: number;
    };
