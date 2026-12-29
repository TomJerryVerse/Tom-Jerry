import type {
  Actor,
  ActorNetState,
  InputState,
  RoomParticipantInfo,
  RoomSeat,
  SimState,
  WorldSnapshot,
} from './types';
import { KITCHENS } from './kitchens';

export interface RoomLobbyState {
  kitchenIndex: number;
  mousePlayerId: string;
  catPlayerId: string;
  roomPhase: 'lobby' | 'playing' | 'paused' | 'ended';
  rev: number;
}

export function createInitialLobby(): RoomLobbyState {
  return {
    kitchenIndex: 0,
    mousePlayerId: '',
    catPlayerId: '',
    roomPhase: 'lobby',
    rev: 0,
  };
}

export function getParticipantSeat(lobby: RoomLobbyState, id: string): RoomSeat {
  if (!id) return 'spectator';
  if (lobby.mousePlayerId === id) return 'mouse';
  if (lobby.catPlayerId === id) return 'cat';
  return 'spectator';
}

export function getSpectatorCount(
  lobby: RoomLobbyState,
  participants: RoomParticipantInfo[],
): number {
  let count = 0;
  for (const p of participants) {
    if (getParticipantSeat(lobby, p.id) === 'spectator') {
      count += 1;
    }
  }
  return count;
}

/**
 * Authoritative Owner reducer: validates and applies a player's role pick.
 * A player may pick 'mouse' or 'cat' only if that seat is empty (or already theirs).
 * Picking 'spectator' releases whichever seat they held.
 */
export function applyRolePick(
  lobby: RoomLobbyState,
  playerId: string,
  requestedSeat: RoomSeat,
  participants: RoomParticipantInfo[],
): { changed: boolean; next: RoomLobbyState } {
  if (!playerId) return { changed: false, next: lobby };
  if (lobby.roomPhase !== 'lobby' && lobby.roomPhase !== 'ended') {
    return { changed: false, next: lobby };
  }
  if (!participants.some((p) => p.id === playerId)) {
    return { changed: false, next: lobby };
  }

  let mousePlayerId = lobby.mousePlayerId;
  let catPlayerId = lobby.catPlayerId;

  if (requestedSeat === 'spectator') {
    if (mousePlayerId === playerId) mousePlayerId = '';
    else if (catPlayerId === playerId) catPlayerId = '';
    else return { changed: false, next: lobby };
  } else if (requestedSeat === 'mouse') {
    if (mousePlayerId === playerId) return { changed: false, next: lobby };
    if (mousePlayerId !== '') return { changed: false, next: lobby };
    if (catPlayerId === playerId) catPlayerId = '';
    mousePlayerId = playerId;
  } else if (requestedSeat === 'cat') {
    if (catPlayerId === playerId) return { changed: false, next: lobby };
    if (catPlayerId !== '') return { changed: false, next: lobby };
    if (mousePlayerId === playerId) mousePlayerId = '';
    catPlayerId = playerId;
  }

  return {
    changed: true,
    next: {
      ...lobby,
      mousePlayerId,
      catPlayerId,
      rev: lobby.rev + 1,
    },
  };
}

/**
 * Releases Jerry/Tom seats if a player disconnects from the Free4Talk room.
 */
export function pruneDisconnectedSeats(
  lobby: RoomLobbyState,
  participants: RoomParticipantInfo[],
): { changed: boolean; next: RoomLobbyState } {
  const present = new Set(participants.map((p) => p.id));
  const mousePlayerId = lobby.mousePlayerId && present.has(lobby.mousePlayerId) ? lobby.mousePlayerId : '';
  const catPlayerId = lobby.catPlayerId && present.has(lobby.catPlayerId) ? lobby.catPlayerId : '';
  if (mousePlayerId === lobby.mousePlayerId && catPlayerId === lobby.catPlayerId) {
    return { changed: false, next: lobby };
  }
  return {
    changed: true,
    next: {
      ...lobby,
      mousePlayerId,
      catPlayerId,
      rev: lobby.rev + 1,
    },
  };
}

/**
 * Owner-only map change validation.
 */
export function applyKitchenSelection(
  lobby: RoomLobbyState,
  kitchenIndex: number,
  isOwner: boolean,
): { changed: boolean; next: RoomLobbyState } {
  if (!isOwner) return { changed: false, next: lobby };
  if (lobby.roomPhase !== 'lobby' && lobby.roomPhase !== 'ended') {
    return { changed: false, next: lobby };
  }
  const safeIdx = ((kitchenIndex % KITCHENS.length) + KITCHENS.length) % KITCHENS.length;
  if (safeIdx === lobby.kitchenIndex) return { changed: false, next: lobby };
  return {
    changed: true,
    next: {
      ...lobby,
      kitchenIndex: safeIdx,
      rev: lobby.rev + 1,
    },
  };
}

export function canOwnerStartMatch(lobby: RoomLobbyState): boolean {
  return Boolean(lobby.mousePlayerId || lobby.catPlayerId);
}

export function encodeActor(a: Actor): ActorNetState {
  return {
    x: round1(a.x),
    y: round1(a.y),
    vx: Math.round(a.vx),
    vy: Math.round(a.vy),
    fx: round2(a.facingX),
    fy: round2(a.facingY),
    gp: round1(a.gaitPhase),
    sx: round2(a.scaleX),
    sy: round2(a.scaleY),
    d: round2(a.dashTimer),
    dc: round2(a.dashCooldown),
    b: round2(a.boostTimer),
    p: round2(a.paybackTimer),
    iv: round2(a.invulnTimer),
    hf: round2(a.hitFlashTimer),
    ba: a.bananaAmmo,
    st: a.aiState,
    at: round2(a.aiTimer),
    tdx: round2(a.telegraphDirX),
    tdy: round2(a.telegraphDirY),
  };
}

export function applyActorNetState(target: Actor, src: ActorNetState, blend = 1): void {
  const dist = Math.hypot(src.x - target.x, src.y - target.y);
  const t = dist > 90 ? 1 : blend;
  target.x += (src.x - target.x) * t;
  target.y += (src.y - target.y) * t;
  target.vx = src.vx;
  target.vy = src.vy;
  target.facingX = src.fx;
  target.facingY = src.fy;
  target.gaitPhase = src.gp;
  target.scaleX = src.sx;
  target.scaleY = src.sy;
  target.dashTimer = src.d;
  target.dashCooldown = src.dc;
  target.boostTimer = src.b;
  target.paybackTimer = src.p;
  target.invulnTimer = src.iv;
  target.hitFlashTimer = src.hf;
  target.bananaAmmo = src.ba;
  target.aiState = src.st;
  target.aiTimer = src.at;
  target.telegraphDirX = src.tdx;
  target.telegraphDirY = src.tdy;
}

export function serializeSnapshot(sim: SimState, seq: number): WorldSnapshot {
  const cm: number[] = [];
  for (let i = 0; i < sim.cheeses.length; i++) {
    if (sim.cheeses[i].collected) cm.push(i);
  }
  const ph: WorldSnapshot['ph'] =
    sim.phase === 'paused' || sim.phase === 'victory' || sim.phase === 'gameover'
      ? sim.phase
      : 'playing';

  return {
    seq,
    k: sim.kitchenIndex,
    ph,
    t: round1(sim.timeRemaining),
    e: round1(sim.elapsed),
    sc: Math.round(sim.score),
    cb: sim.combo,
    cc: sim.cheesesCollected,
    tr: sim.tricksCount,
    sl: sim.slipsTriggered,
    fv: sim.feverActive,
    w: sim.winner,
    cm,
    trp: sim.traps.map((t) => t.armed),
    pu: sim.powerUps.map((p) => ({
      id: p.id,
      x: round1(p.x),
      y: round1(p.y),
      k: p.kind,
      a: p.active,
      ...(p.placedByPlayer ? { pb: true } : {}),
    })),
    sp: {
      x: round1(sim.spike.x),
      y: round1(sim.spike.y),
      fx: round2(sim.spike.facingX),
      st: sim.spike.state,
      gp: round1(sim.spike.gaitPhase),
    },
    m: encodeActor(sim.mouse),
    c: encodeActor(sim.cat),
  };
}

export function applySnapshot(sim: SimState, snap: WorldSnapshot, blend = 0.72): void {
  sim.timeRemaining = snap.t;
  sim.elapsed = snap.e;
  sim.score = snap.sc;
  sim.combo = snap.cb;
  sim.cheesesCollected = snap.cc;
  sim.tricksCount = snap.tr;
  sim.slipsTriggered = snap.sl;
  sim.feverActive = snap.fv;
  sim.winner = snap.w;
  if (snap.ph === 'playing' || snap.ph === 'paused' || snap.ph === 'victory' || snap.ph === 'gameover') {
    sim.phase = snap.ph;
  }

  const collectedSet = new Set(snap.cm);
  for (let i = 0; i < sim.cheeses.length; i++) {
    sim.cheeses[i].collected = collectedSet.has(i);
  }

  for (let i = 0; i < sim.traps.length && i < snap.trp.length; i++) {
    sim.traps[i].armed = snap.trp[i];
  }

  // Sync power-ups including dynamically dropped banana peels
  const existing = new Map(sim.powerUps.map((p) => [p.id, p]));
  sim.powerUps = snap.pu.map((net) => {
    const prev = existing.get(net.id);
    return {
      id: net.id,
      x: net.x,
      y: net.y,
      kind: net.k,
      active: net.a,
      respawnTimer: prev?.respawnTimer ?? 0,
      placedByPlayer: net.pb,
      bobPhase: prev?.bobPhase ?? 0,
    };
  });

  const spDist = Math.hypot(snap.sp.x - sim.spike.x, snap.sp.y - sim.spike.y);
  const spT = spDist > 90 ? 1 : blend;
  sim.spike.x += (snap.sp.x - sim.spike.x) * spT;
  sim.spike.y += (snap.sp.y - sim.spike.y) * spT;
  sim.spike.facingX = snap.sp.fx;
  sim.spike.state = snap.sp.st;
  sim.spike.gaitPhase = snap.sp.gp;

  applyActorNetState(sim.mouse, snap.m, blend);
  applyActorNetState(sim.cat, snap.c, blend);
}

export function sanitizeInput(raw: Partial<InputState> | null | undefined): InputState {
  return {
    up: Boolean(raw?.up),
    down: Boolean(raw?.down),
    left: Boolean(raw?.left),
    right: Boolean(raw?.right),
    dashPressed: Boolean(raw?.dashPressed),
    trapPressed: Boolean(raw?.trapPressed),
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
