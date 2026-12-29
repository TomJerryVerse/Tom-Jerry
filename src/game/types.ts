export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type PlayMode = 'mouse' | 'cat' | 'local2p' | 'room';

export type PlayerRole = 'mouse' | 'cat';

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
  roomParticipants: { id: string; role: 'OWNER' | 'GUEST' }[];
  assignedRole: PlayerRole;
  roomOpponentId: string | null;
  roomWaitingForOpponent: boolean;
  displayMode: 'NORMAL' | 'MINIMIZED' | '';
}

export type NetMessage =
  | { type: 'LOBBY_SYNC'; kitchenIndex: number; catPlayerId: string; mousePlayerId: string; phase: 'lobby' | 'playing' }
  | { type: 'ROUND_START'; kitchenIndex: number; catPlayerId: string; mousePlayerId: string; seed?: number }
  | { type: 'MOVE'; role: PlayerRole; x: number; y: number; vx: number; vy: number; fx: number; fy: number; dash: number; boost: number; dizzy: number }
  | { type: 'STATE_EVENT'; kind: 'cheese' | 'powerup' | 'drop' | 'slip' | 'hit' | 'end'; id?: string; x?: number; y?: number; score?: number; lives?: number; winner?: PlayerRole | null }
  | { type: 'REMATCH' };
