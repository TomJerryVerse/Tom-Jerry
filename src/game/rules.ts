import { KITCHENS } from './kitchens';
import type {
  Actor,
  CheeseItem,
  GamePhase,
  InputState,
  KitchenDef,
  PlayMode,
  PowerUpItem,
  Rect,
  SimState,
} from './types';

export const MOUSE_RADIUS = 17;
export const CAT_RADIUS = 23;
export const CHEESE_PICKUP_RADIUS = 26;
export const POWERUP_PICKUP_RADIUS = 24;

export const MOUSE_BASE_SPEED = 245;
export const MOUSE_DASH_SPEED = 455;
export const MOUSE_DASH_DURATION = 0.24;
export const MOUSE_DASH_COOLDOWN = 2.0;

export const CAT_BASE_SPEED = 192;
export const CAT_PATROL_SPEED = 128;
export const CAT_LUNGE_SPEED = 435;
export const CAT_LUNGE_DURATION = 0.28;
export const CAT_LUNGE_COOLDOWN = 2.4;
export const CAT_TELEGRAPH_TIME = 0.48;
export const CAT_DIZZY_TIME = 2.2;
export const CAT_YAWN_TIME = 2.1;

export const BOOST_DURATION = 3.6;
export const BOOST_MULTIPLIER = 1.42;
export const PAYBACK_DURATION = 5.0;
export const COMBO_WINDOW = 3.8;
export const WARP_COOLDOWN = 1.4;
export const INVULN_DURATION = 1.85;
export const FEVER_TIME_THRESHOLD = 15;

export function emptyInput(): InputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    dashPressed: false,
    trapPressed: false,
  };
}

export function createActor(x: number, y: number, r: number, facingX: number): Actor {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    r,
    facingX,
    facingY: 0,
    gaitPhase: 0,
    scaleX: 1,
    scaleY: 1,
    dashTimer: 0,
    dashCooldown: 0,
    boostTimer: 0,
    paybackTimer: 0,
    invulnTimer: 0,
    warpCooldown: 0,
    hitFlashTimer: 0,
    bananaAmmo: 1,
    aiState: 'yawn',
    aiTimer: CAT_YAWN_TIME,
    telegraphDirX: facingX,
    telegraphDirY: 0,
    patrolTargetX: x,
    patrolTargetY: y,
  };
}

export function createSim(
  kitchenIndex: number,
  mode: PlayMode,
  bestScore = 0,
  phase: GamePhase = 'title',
  carryScore = 0,
  carryLives = 3,
): SimState {
  const safeIdx = ((kitchenIndex % KITCHENS.length) + KITCHENS.length) % KITCHENS.length;
  const kitchen = KITCHENS[safeIdx];
  const mouse = createActor(kitchen.mouseSpawn.x, kitchen.mouseSpawn.y, MOUSE_RADIUS, 1);
  const cat = createActor(kitchen.catSpawn.x, kitchen.catSpawn.y, CAT_RADIUS, -1);

  const cheeses: CheeseItem[] = kitchen.cheeseSpots.map((spot, i) => ({
    id: `cheese-${i}`,
    x: spot.x,
    y: spot.y,
    collected: false,
    golden: i === Math.floor(kitchen.cheeseSpots.length / 2),
    bobPhase: i * 0.7,
  }));

  const powerUps: PowerUpItem[] = kitchen.powerUpSpots.map((spot, i) => ({
    id: `pu-${i}`,
    x: spot.x,
    y: spot.y,
    kind: spot.kind,
    active: true,
    respawnTimer: 0,
    bobPhase: i * 1.1,
  }));

  const traps = kitchen.trapSpots.map((spot, i) => ({
    id: `trap-${i}`,
    x: spot.x,
    y: spot.y,
    armed: true,
    respawnTimer: 0,
  }));

  return {
    phase,
    mode,
    kitchenIndex: safeIdx,
    kitchen,
    mouse,
    cat,
    spike: {
      x: kitchen.spikeSpawn.x,
      y: kitchen.spikeSpawn.y,
      homeX: kitchen.spikeSpawn.x,
      homeY: kitchen.spikeSpawn.y,
      r: 25,
      facingX: 1,
      state: 'sleep',
      timer: 0,
      gaitPhase: 0,
    },
    traps,
    cheeses,
    powerUps,
    score: carryScore,
    bestScore,
    combo: 0,
    comboTimer: 0,
    lives: carryLives,
    maxLives: 3,
    elapsed: 0,
    timeRemaining: kitchen.roundSeconds,
    hitstopTimer: 0,
    shakeTrauma: 0,
    winner: null,
    damageTaken: 0,
    cheesesCollected: 0,
    cheesesTotal: cheeses.length,
    slipsTriggered: 0,
    tricksCount: 0,
    feverActive: false,
    feverTriggered: false,
    usedPanBonk: false,
    usedSpikeChomp: false,
    crossedBest: false,
    events: [],
    aiDisabledForMouse: false,
    aiDisabledForCat: false,
  };
}

export function calculateCheesePoints(golden: boolean, combo: number, feverActive = false): number {
  const base = golden ? 30 : 10;
  const mult = Math.min(4, Math.max(1, combo));
  return base * mult * (feverActive ? 2 : 1);
}

export function clampToArena(actor: Actor, kitchen: KitchenDef): void {
  const minX = kitchen.wallThickness + actor.r;
  const maxX = kitchen.width - kitchen.wallThickness - actor.r;
  const minY = kitchen.wallThickness + actor.r;
  const maxY = kitchen.height - kitchen.wallThickness - actor.r;
  if (actor.x < minX) actor.x = minX;
  if (actor.x > maxX) actor.x = maxX;
  if (actor.y < minY) actor.y = minY;
  if (actor.y > maxY) actor.y = maxY;
}

export function resolveCircleRect(actor: Actor, rect: Rect): void {
  if (!rect.solid) return;
  const closestX = Math.max(rect.x, Math.min(actor.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(actor.y, rect.y + rect.h));
  const dx = actor.x - closestX;
  const dy = actor.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= actor.r * actor.r) return;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = actor.r - dist;
    actor.x += (dx / dist) * push;
    actor.y += (dy / dist) * push;
    return;
  }

  // Fallback if circle center is inside rect: push out along nearest edge
  const left = actor.x - rect.x;
  const right = rect.x + rect.w - actor.x;
  const top = actor.y - rect.y;
  const bottom = rect.y + rect.h - actor.y;
  const minEdge = Math.min(left, right, top, bottom);
  if (minEdge === left) actor.x = rect.x - actor.r;
  else if (minEdge === right) actor.x = rect.x + rect.w + actor.r;
  else if (minEdge === top) actor.y = rect.y - actor.r;
  else actor.y = rect.y + rect.h + actor.r;
}

export function resolveAllCollisions(actor: Actor, kitchen: KitchenDef): void {
  for (let pass = 0; pass < 2; pass++) {
    for (const obs of kitchen.obstacles) {
      resolveCircleRect(actor, obs);
    }
    clampToArena(actor, kitchen);
  }
}

export function segmentIntersectsRect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rect: Rect,
): boolean {
  if (!rect.solid) return false;
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const p = [-dx, dx, -dy, dy];
  const q = [ax - rect.x, rect.x + rect.w - ax, ay - rect.y, rect.y + rect.h - ay];

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-8) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export function hasLineOfSight(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  kitchen: KitchenDef,
): boolean {
  for (const obs of kitchen.obstacles) {
    if (obs.solid && segmentIntersectsRect(ax, ay, bx, by, obs)) return false;
  }
  return true;
}

function normalize(x: number, y: number): { x: number; y: number; len: number } {
  const len = Math.hypot(x, y);
  if (len < 1e-5) return { x: 0, y: 0, len: 0 };
  return { x: x / len, y: y / len, len };
}

/**
 * Simple obstacle-avoiding steering vector so AI Cat/Mouse glide around kitchen
 * furniture instead of getting stuck against corners.
 */
function steerToward(
  actor: Actor,
  targetX: number,
  targetY: number,
  kitchen: KitchenDef,
): { x: number; y: number } {
  const desired = normalize(targetX - actor.x, targetY - actor.y);
  if (desired.len === 0) return { x: 0, y: 0 };

  let avoidX = 0;
  let avoidY = 0;
  const lookAhead = 56;
  const feelX = actor.x + desired.x * lookAhead;
  const feelY = actor.y + desired.y * lookAhead;

  for (const obs of kitchen.obstacles) {
    if (!obs.solid) continue;
    const cx = Math.max(obs.x, Math.min(feelX, obs.x + obs.w));
    const cy = Math.max(obs.y, Math.min(feelY, obs.y + obs.h));
    const dx = feelX - cx;
    const dy = feelY - cy;
    const d = Math.hypot(dx, dy);
    const clearance = actor.r + 16;
    if (d < clearance) {
      const push = (clearance - d) / clearance;
      if (d > 1e-3) {
        avoidX += (dx / d) * push * 2.4;
        avoidY += (dy / d) * push * 2.4;
      } else {
        // Perpendicular tangent slide around obstacle center
        const ocx = obs.x + obs.w * 0.5;
        const ocy = obs.y + obs.h * 0.5;
        const px = actor.x - ocx;
        const py = actor.y - ocy;
        const n = normalize(px, py);
        avoidX += (-n.y * 0.7 + n.x) * 2.4;
        avoidY += (n.x * 0.7 + n.y) * 2.4;
      }
    }
  }

  // Soft wall repulsion so actors don't scrape edges
  const margin = kitchen.wallThickness + actor.r + 18;
  if (actor.x < margin) avoidX += 1.0;
  if (actor.x > kitchen.width - margin) avoidX -= 1.0;
  if (actor.y < margin) avoidY += 1.0;
  if (actor.y > kitchen.height - margin) avoidY -= 1.0;

  const out = normalize(desired.x + avoidX, desired.y + avoidY);
  return { x: out.x, y: out.y };
}

function updateActorVisualTimers(actor: Actor, dt: number): void {
  actor.dashCooldown = Math.max(0, actor.dashCooldown - dt);
  actor.boostTimer = Math.max(0, actor.boostTimer - dt);
  actor.paybackTimer = Math.max(0, actor.paybackTimer - dt);
  actor.invulnTimer = Math.max(0, actor.invulnTimer - dt);
  actor.warpCooldown = Math.max(0, actor.warpCooldown - dt);
  actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
  const damp = Math.exp(-14 * dt);
  actor.scaleX = 1 + (actor.scaleX - 1) * damp;
  actor.scaleY = 1 + (actor.scaleY - 1) * damp;
}

export function tryWarpMouseHole(sim: SimState, actor: Actor): boolean {
  if (actor.warpCooldown > 0) return false;
  for (const hole of sim.kitchen.holes) {
    const dist = Math.hypot(actor.x - hole.x, actor.y - hole.y);
    if (dist <= hole.r + actor.r * 0.45) {
      const target = sim.kitchen.holes.find((h) => h.id === hole.pairId);
      if (!target) continue;
      // Offset slightly inward from the target wall so actor doesn't re-trigger immediately
      const offsetX = target.side === 'left' ? 38 : target.side === 'right' ? -38 : 0;
      const offsetY = target.side === 'top' ? 38 : target.side === 'bottom' ? -38 : 0;
      actor.x = target.x + offsetX;
      actor.y = target.y + offsetY;
      actor.warpCooldown = WARP_COOLDOWN;
      actor.scaleX = 0.72;
      actor.scaleY = 1.3;
      resolveAllCollisions(actor, sim.kitchen);
      sim.events.push({ type: 'warp', x: hole.x, y: hole.y });
      sim.events.push({ type: 'warp', x: actor.x, y: actor.y, text: 'WHOOSH!' });
      return true;
    }
  }
  return false;
}

export function computeAiMouseInput(sim: SimState): InputState {
  const inp = emptyInput();
  const m = sim.mouse;
  const c = sim.cat;
  const distToCat = Math.hypot(m.x - c.x, m.y - c.y);

  let targetX = m.x;
  let targetY = m.y;

  // Flee if cat is close and not dizzy
  if (distToCat < 205 && c.aiState !== 'dizzy') {
    const away = normalize(m.x - c.x, m.y - c.y);
    targetX = m.x + away.x * 160;
    targetY = m.y + away.y * 160;
    if (distToCat < 115 && m.dashCooldown <= 0) {
      inp.dashPressed = true;
    }
    if (distToCat > 48 && distToCat < 130 && m.bananaAmmo > 0) {
      inp.trapPressed = true;
    }
  } else {
    // Seek nearest uncollected cheese
    let bestDist = Infinity;
    for (const ch of sim.cheeses) {
      if (ch.collected) continue;
      const d = Math.hypot(ch.x - m.x, ch.y - m.y);
      if (d < bestDist) {
        bestDist = d;
        targetX = ch.x;
        targetY = ch.y;
      }
    }
  }

  const s = steerToward(m, targetX, targetY, sim.kitchen);
  if (s.x < -0.22) inp.left = true;
  if (s.x > 0.22) inp.right = true;
  if (s.y < -0.22) inp.up = true;
  if (s.y > 0.22) inp.down = true;
  return inp;
}

export function updateAiCat(sim: SimState, dt: number): { moveX: number; moveY: number; wantsLunge: boolean } {
  const c = sim.cat;
  const m = sim.mouse;
  const dx = m.x - c.x;
  const dy = m.y - c.y;
  const dist = Math.hypot(dx, dy);
  const los = hasLineOfSight(c.x, c.y, m.x, m.y, sim.kitchen);

  c.aiTimer -= dt;

  // Dizzy state (slipped on banana peel)
  if (c.aiState === 'dizzy') {
    if (c.aiTimer <= 0) {
      c.aiState = 'chase';
      c.aiTimer = 0;
    }
    return { moveX: 0, moveY: 0, wantsLunge: false };
  }

  // Opening yawn gives the player a friendly safe start window
  if (c.aiState === 'yawn') {
    if (c.aiTimer <= 0) {
      c.aiState = 'patrol';
      c.aiTimer = 1.4;
      c.patrolTargetX = m.x;
      c.patrolTargetY = m.y;
    }
    return { moveX: 0, moveY: 0, wantsLunge: false };
  }

  // Telegraphed pounce windup (visible warning arrow + crouch!)
  if (c.aiState === 'telegraph') {
    c.scaleX = 1.18;
    c.scaleY = 0.84;
    if (c.aiTimer <= 0) {
      c.aiState = 'lunge';
      c.dashTimer = CAT_LUNGE_DURATION;
      c.dashCooldown = CAT_LUNGE_COOLDOWN;
      c.facingX = c.telegraphDirX;
      c.facingY = c.telegraphDirY;
      c.scaleX = 1.32;
      c.scaleY = 0.76;
      sim.events.push({ type: 'lunge', x: c.x, y: c.y });
      return { moveX: c.telegraphDirX, moveY: c.telegraphDirY, wantsLunge: false };
    }
    return { moveX: 0, moveY: 0, wantsLunge: false };
  }

  if (c.aiState === 'lunge') {
    if (c.dashTimer <= 0) {
      c.aiState = 'recover';
      c.aiTimer = 0.52;
    }
    return { moveX: c.telegraphDirX, moveY: c.telegraphDirY, wantsLunge: false };
  }

  if (c.aiState === 'recover') {
    if (c.aiTimer <= 0) {
      c.aiState = 'chase';
    }
    return { moveX: 0, moveY: 0, wantsLunge: false };
  }

  // Trigger telegraphed pounce when mouse is in clear sight and fair range
  const difficultyBoost = sim.phase === 'title' || sim.phase === 'lobby' ? 0 : sim.kitchenIndex * 0.14;
  if (
    los &&
    dist < 185 + difficultyBoost * 45 &&
    dist > 62 &&
    c.dashCooldown <= 0 &&
    m.invulnTimer <= 0
  ) {
    const dir = normalize(dx, dy);
    c.aiState = 'telegraph';
    c.aiTimer = Math.max(0.34, CAT_TELEGRAPH_TIME - difficultyBoost * 0.25);
    c.telegraphDirX = dir.x;
    c.telegraphDirY = dir.y;
    c.facingX = dir.x;
    c.facingY = dir.y;
    sim.events.push({ type: 'telegraph', x: c.x, y: c.y });
    return { moveX: 0, moveY: 0, wantsLunge: false };
  }

  // Switch between patrol (when far / no LOS) and active chase
  if (los || dist < 290) {
    c.aiState = 'chase';
    c.patrolTargetX = m.x;
    c.patrolTargetY = m.y;
  } else if (c.aiTimer <= 0 || Math.hypot(c.patrolTargetX - c.x, c.patrolTargetY - c.y) < 35) {
    c.aiState = 'patrol';
    c.aiTimer = 2.6;
    const spot = sim.kitchen.cheeseSpots[Math.floor((sim.elapsed * 3) % sim.kitchen.cheeseSpots.length)];
    c.patrolTargetX = spot.x;
    c.patrolTargetY = spot.y;
  }

  const s = steerToward(c, c.patrolTargetX, c.patrolTargetY, sim.kitchen);
  return { moveX: s.x, moveY: s.y, wantsLunge: false };
}

export function dropBananaTrap(sim: SimState): boolean {
  const m = sim.mouse;
  if (m.bananaAmmo <= 0) return false;
  m.bananaAmmo -= 1;
  sim.powerUps.push({
    id: `dropped-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    x: m.x - m.facingX * 22,
    y: m.y - m.facingY * 22,
    kind: 'banana',
    active: true,
    respawnTimer: 0,
    placedByPlayer: true,
    bobPhase: 0,
  });
  sim.events.push({ type: 'bananaDrop', x: m.x, y: m.y, text: 'TRAP!' });
  return true;
}

export function triggerCatSlip(sim: SimState, trap: PowerUpItem): void {
  const c = sim.cat;
  trap.active = false;
  if (!trap.placedByPlayer) {
    trap.respawnTimer = 10.5;
  }
  c.aiState = 'dizzy';
  c.aiTimer = CAT_DIZZY_TIME;
  c.dashTimer = 0;
  c.hitFlashTimer = 0.14;
  c.scaleX = 1.28;
  c.scaleY = 0.76;
  const isDemo = sim.phase === 'title' || sim.phase === 'lobby';
  if (!isDemo) {
    sim.slipsTriggered += 1;
    sim.tricksCount += 1;
    sim.score += 25;
    if (sim.score > sim.bestScore) sim.bestScore = sim.score;
  }
  sim.hitstopTimer = 0.045;
  sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.55);
  sim.events.push({ type: 'slip', x: c.x, y: c.y, text: isDemo ? undefined : 'SLIP! +25' });
}

export function stepSimulation(
  sim: SimState,
  rawDt: number,
  mouseInput: InputState,
  catInput: InputState,
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (sim.phase === 'paused' || sim.phase === 'victory' || sim.phase === 'gameover') {
    return;
  }

  // Decay camera shake in real time even during hitstop
  sim.shakeTrauma = Math.max(0, sim.shakeTrauma - dt * 1.9);

  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    return;
  }

  sim.elapsed += dt;
  const isDemo = sim.phase === 'title' || sim.phase === 'lobby';

  if (!isDemo) {
    sim.timeRemaining = Math.max(0, sim.timeRemaining - dt);
    if (!sim.feverTriggered && sim.timeRemaining > 0 && sim.timeRemaining <= FEVER_TIME_THRESHOLD) {
      sim.feverTriggered = true;
      sim.feverActive = true;
      sim.events.push({
        type: 'fever',
        x: sim.kitchen.width * 0.5,
        y: sim.kitchen.height * 0.42,
        text: 'FEVER ×2!',
      });
    }
  }

  if (sim.comboTimer > 0) {
    sim.comboTimer = Math.max(0, sim.comboTimer - dt);
    if (sim.comboTimer === 0) sim.combo = 0;
  }

  updateActorVisualTimers(sim.mouse, dt);
  updateActorVisualTimers(sim.cat, dt);

  // --- Mouse Control ---
  const m = sim.mouse;
  const useMouseAi =
    isDemo ||
    (sim.mode === 'room'
      ? Boolean(sim.roomMouseIsAi)
      : !sim.aiDisabledForMouse && sim.mode === 'cat');
  const mIn = useMouseAi ? computeAiMouseInput(sim) : mouseInput;

  if (mIn.trapPressed && !isDemo) {
    dropBananaTrap(sim);
  }

  let mx = (mIn.right ? 1 : 0) - (mIn.left ? 1 : 0);
  let my = (mIn.down ? 1 : 0) - (mIn.up ? 1 : 0);
  const mn = normalize(mx, my);
  mx = mn.x;
  my = mn.y;

  if (mIn.dashPressed && m.dashCooldown <= 0 && (mn.len > 0 || Math.hypot(m.facingX, m.facingY) > 0)) {
    m.dashTimer = MOUSE_DASH_DURATION;
    m.dashCooldown = MOUSE_DASH_COOLDOWN;
    if (mn.len > 0) {
      m.facingX = mx;
      m.facingY = my;
    }
    m.scaleX = 1.28;
    m.scaleY = 0.78;
    sim.events.push({ type: 'dash', x: m.x, y: m.y });
  }

  let mSpeed = MOUSE_BASE_SPEED * (m.boostTimer > 0 ? BOOST_MULTIPLIER : 1);
  if (m.dashTimer > 0) {
    m.dashTimer = Math.max(0, m.dashTimer - dt);
    mSpeed = MOUSE_DASH_SPEED;
    mx = m.facingX;
    my = m.facingY;
  } else if (mn.len > 0) {
    m.facingX = mx;
    m.facingY = my;
  }

  m.vx = mx * mSpeed;
  m.vy = my * mSpeed;
  const mPrevX = m.x;
  const mPrevY = m.y;
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  resolveAllCollisions(m, sim.kitchen);
  m.gaitPhase += Math.hypot(m.x - mPrevX, m.y - mPrevY) * 0.11;

  // Mouse holes (only mouse can warp — cat gets frustrated!)
  tryWarpMouseHole(sim, m);

  // --- Cat Control ---
  const c = sim.cat;
  const useCatAi =
    isDemo ||
    (sim.mode === 'room'
      ? Boolean(sim.roomCatIsAi)
      : !sim.aiDisabledForCat && sim.mode === 'mouse');

  let cx = 0;
  let cy = 0;
  let cSpeed = CAT_BASE_SPEED + (isDemo ? 0 : sim.kitchenIndex * 16);

  if (useCatAi) {
    const ai = updateAiCat(sim, dt);
    cx = ai.moveX;
    cy = ai.moveY;
    if (c.aiState === 'patrol') cSpeed = CAT_PATROL_SPEED + sim.kitchenIndex * 10;
    if (c.aiState === 'lunge') {
      cSpeed = CAT_LUNGE_SPEED;
      c.dashTimer = Math.max(0, c.dashTimer - dt);
    }
  } else {
    // Player-controlled Cat
    if (c.aiState === 'dizzy') {
      c.aiTimer -= dt;
      if (c.aiTimer <= 0) c.aiState = 'chase';
      cx = 0;
      cy = 0;
    } else {
      c.aiState = 'chase';
      const cn = normalize(
        (catInput.right ? 1 : 0) - (catInput.left ? 1 : 0),
        (catInput.down ? 1 : 0) - (catInput.up ? 1 : 0),
      );
      cx = cn.x;
      cy = cn.y;
      if (catInput.dashPressed && c.dashCooldown <= 0) {
        c.dashTimer = CAT_LUNGE_DURATION;
        c.dashCooldown = CAT_LUNGE_COOLDOWN;
        if (cn.len > 0) {
          c.facingX = cx;
          c.facingY = cy;
        }
        c.scaleX = 1.3;
        c.scaleY = 0.76;
        sim.events.push({ type: 'lunge', x: c.x, y: c.y });
      }
      if (c.dashTimer > 0) {
        c.dashTimer = Math.max(0, c.dashTimer - dt);
        cSpeed = CAT_LUNGE_SPEED;
        cx = c.facingX;
        cy = c.facingY;
      } else if (cn.len > 0) {
        c.facingX = cx;
        c.facingY = cy;
      }
    }
  }

  if (c.boostTimer > 0) cSpeed *= 1.28;
  c.vx = cx * cSpeed;
  c.vy = cy * cSpeed;
  const cPrevX = c.x;
  const cPrevY = c.y;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  resolveAllCollisions(c, sim.kitchen);
  c.gaitPhase += Math.hypot(c.x - cPrevX, c.y - cPrevY) * 0.085;
  if (Math.hypot(c.vx, c.vy) > 10 && c.aiState !== 'dizzy' && c.aiState !== 'telegraph') {
    const fn = normalize(c.vx, c.vy);
    c.facingX = fn.x;
    c.facingY = fn.y;
  }

  // --- Cheese Pickups ---
  for (const ch of sim.cheeses) {
    ch.bobPhase += dt * 3.4;
    if (ch.collected) continue;
    if (Math.hypot(m.x - ch.x, m.y - ch.y) <= CHEESE_PICKUP_RADIUS + m.r * 0.5) {
      ch.collected = true;
      sim.cheesesCollected += 1;
      m.scaleX = 1.2;
      m.scaleY = 0.86;
      if (!isDemo) {
        sim.combo = sim.comboTimer > 0 ? sim.combo + 1 : 1;
        sim.comboTimer = COMBO_WINDOW;
        const pts = calculateCheesePoints(ch.golden, sim.combo, sim.feverActive);
        const prevBest = sim.bestScore;
        sim.score += pts;
        if (sim.score > sim.bestScore) {
          sim.bestScore = sim.score;
          if (!sim.crossedBest && prevBest > 0) {
            sim.crossedBest = true;
            sim.events.push({ type: 'newBest', x: m.x, y: m.y - 24, text: 'NEW BEST!' });
          }
        }
        sim.events.push({
          type: ch.golden ? 'goldenCheese' : 'cheese',
          x: ch.x,
          y: ch.y,
          text: sim.feverActive
            ? `+${pts} ×2`
            : sim.combo > 1
              ? `+${pts} ×${Math.min(4, sim.combo)}`
              : `+${pts}`,
        });
      } else {
        sim.events.push({
          type: ch.golden ? 'goldenCheese' : 'cheese',
          x: ch.x,
          y: ch.y,
        });
      }
    }
  }

  // Demo mode respawns cheeses so the title showcase stays lively forever
  if (isDemo && sim.cheesesCollected >= sim.cheesesTotal) {
    for (const ch of sim.cheeses) ch.collected = false;
    sim.cheesesCollected = 0;
  }

  // --- Power-Ups & Banana Peel Traps ---
  for (const pu of sim.powerUps) {
    pu.bobPhase += dt * 3.2;
    if (!pu.active) {
      if (!pu.placedByPlayer && pu.respawnTimer > 0) {
        pu.respawnTimer -= dt;
        if (pu.respawnTimer <= 0) pu.active = true;
      }
      continue;
    }

    if (pu.kind === 'chili') {
      if (Math.hypot(m.x - pu.x, m.y - pu.y) <= POWERUP_PICKUP_RADIUS + m.r * 0.4) {
        pu.active = false;
        pu.respawnTimer = 11;
        m.boostTimer = BOOST_DURATION;
        sim.events.push({ type: 'chili', x: pu.x, y: pu.y, text: 'ZOOM!' });
      } else if (Math.hypot(c.x - pu.x, c.y - pu.y) <= POWERUP_PICKUP_RADIUS + c.r * 0.4 && c.aiState !== 'dizzy') {
        pu.active = false;
        pu.respawnTimer = 11;
        c.boostTimer = BOOST_DURATION * 0.75;
        sim.events.push({ type: 'chili', x: pu.x, y: pu.y, text: 'FAST!' });
      }
    } else if (pu.kind === 'banana') {
      // Cat slips on any active banana peel!
      if (
        c.aiState !== 'dizzy' &&
        Math.hypot(c.x - pu.x, c.y - pu.y) <= POWERUP_PICKUP_RADIUS + c.r * 0.35
      ) {
        triggerCatSlip(sim, pu);
        continue;
      }
      // Mouse picks up un-dropped banana peel to carry as a pocket trap
      if (
        !pu.placedByPlayer &&
        m.bananaAmmo < 2 &&
        Math.hypot(m.x - pu.x, m.y - pu.y) <= POWERUP_PICKUP_RADIUS + m.r * 0.4
      ) {
        pu.active = false;
        pu.respawnTimer = 12;
        m.bananaAmmo += 1;
        sim.events.push({ type: 'bananaPickup', x: pu.x, y: pu.y, text: '+TRAP' });
      }
    } else if (pu.kind === 'pan') {
      if (Math.hypot(m.x - pu.x, m.y - pu.y) <= POWERUP_PICKUP_RADIUS + m.r * 0.5) {
        pu.active = false;
        pu.respawnTimer = 14;
        m.paybackTimer = PAYBACK_DURATION;
        m.scaleX = 1.25;
        m.scaleY = 0.85;
        sim.events.push({ type: 'panPickup', x: pu.x, y: pu.y, text: isDemo ? undefined : 'PAYBACK!' });
      }
    }
  }

  // Prune consumed player-dropped traps
  sim.powerUps = sim.powerUps.filter((p) => p.active || !p.placedByPlayer);

  // --- Cat Catches Mouse (or Jerry BONKS Tom with Frying Pan!) ---
  const touchDist = m.r + c.r - 8;
  const actualDist = Math.hypot(m.x - c.x, m.y - c.y);
  if (actualDist <= touchDist && c.aiState !== 'dizzy' && m.invulnTimer <= 0) {
    if (m.paybackTimer > 0) {
      // Classic Tom & Jerry Frying Pan BONK!
      m.paybackTimer = Math.max(0, m.paybackTimer - 1.2);
      c.aiState = 'dizzy';
      c.aiTimer = CAT_DIZZY_TIME + 0.5;
      c.dashTimer = 0;
      c.hitFlashTimer = 0.25;
      c.scaleX = 1.42;
      c.scaleY = 0.62;
      const away = normalize(c.x - m.x, c.y - m.y);
      c.x += (away.len > 0 ? away.x : 1) * 95;
      c.y += (away.len > 0 ? away.y : 0) * 95;
      resolveAllCollisions(c, sim.kitchen);
      sim.hitstopTimer = 0.075;
      sim.shakeTrauma = 1;
      if (!isDemo) {
        sim.tricksCount += 1;
        sim.usedPanBonk = true;
        sim.score += 40;
        if (sim.score > sim.bestScore) sim.bestScore = sim.score;
      }
      sim.events.push({ type: 'panBonk', x: c.x, y: c.y, text: isDemo ? undefined : 'CLANG! +40' });
    } else if (isDemo) {
      // Playful boop bounce in Title Demo
      m.invulnTimer = 1.4;
      const away = normalize(m.x - c.x, m.y - c.y);
      m.x = Math.min(sim.kitchen.width - 60, Math.max(60, m.x + away.x * 70));
      m.y = Math.min(sim.kitchen.height - 60, Math.max(60, m.y + away.y * 70));
      resolveAllCollisions(m, sim.kitchen);
    } else if (sim.mode === 'mouse') {
      sim.lives = Math.max(0, sim.lives - 1);
      sim.damageTaken += 1;
      sim.combo = 0;
      sim.comboTimer = 0;
      sim.hitstopTimer = 0.065;
      sim.shakeTrauma = 1;
      m.hitFlashTimer = 0.25;
      m.invulnTimer = INVULN_DURATION;
      m.scaleX = 1.3;
      m.scaleY = 0.72;
      c.aiState = 'recover';
      c.aiTimer = 0.9;
      sim.events.push({ type: 'hit', x: m.x, y: m.y, text: 'BONK!' });

      // Knock mouse away safely
      const away = normalize(m.x - c.x, m.y - c.y);
      m.x += away.x * 65;
      m.y += away.y * 65;
      resolveAllCollisions(m, sim.kitchen);

      if (sim.lives <= 0) {
        sim.phase = 'gameover';
        sim.winner = 'cat';
        sim.events.push({ type: 'gameover', x: m.x, y: m.y, text: 'CAUGHT!' });
      }
    } else {
      // Cat / 2P / Room mode: single pounce wins the round!
      sim.winner = 'cat';
      sim.score += Math.round(sim.timeRemaining * 5) + 50;
      if (sim.score > sim.bestScore) sim.bestScore = sim.score;
      sim.hitstopTimer = 0.08;
      sim.shakeTrauma = 1;
      sim.phase = 'victory';
      sim.events.push({ type: 'caught', x: m.x, y: m.y, text: 'GOTCHA!' });
    }
  }

  // --- Classic Snap Mousetraps ---
  for (const trap of sim.traps) {
    if (!trap.armed) {
      trap.respawnTimer -= dt;
      if (trap.respawnTimer <= 0) trap.armed = true;
      continue;
    }

    // Tom steps in a snap mousetrap!
    if (c.aiState !== 'dizzy' && Math.hypot(c.x - trap.x, c.y - trap.y) <= c.r + 16) {
      trap.armed = false;
      trap.respawnTimer = 11;
      c.aiState = 'dizzy';
      c.aiTimer = 1.9;
      c.dashTimer = 0;
      c.hitFlashTimer = 0.2;
      c.scaleX = 0.78;
      c.scaleY = 1.35;
      sim.hitstopTimer = 0.05;
      sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.65);
      if (!isDemo) {
        sim.tricksCount += 1;
        sim.score += 30;
        if (sim.score > sim.bestScore) sim.bestScore = sim.score;
      }
      sim.events.push({ type: 'trapTom', x: trap.x, y: trap.y, text: isDemo ? undefined : 'OWWW! +30' });
      continue;
    }

    // Jerry trips trap only if not dashing and not holding Frying Pan
    if (
      !isDemo &&
      sim.mode === 'mouse' &&
      m.dashTimer <= 0 &&
      m.paybackTimer <= 0 &&
      m.invulnTimer <= 0 &&
      Math.hypot(m.x - trap.x, m.y - trap.y) <= m.r + 11
    ) {
      trap.armed = false;
      trap.respawnTimer = 11;
      sim.lives = Math.max(0, sim.lives - 1);
      sim.damageTaken += 1;
      sim.combo = 0;
      sim.comboTimer = 0;
      m.invulnTimer = INVULN_DURATION;
      m.hitFlashTimer = 0.22;
      sim.hitstopTimer = 0.05;
      sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.7);
      sim.events.push({ type: 'trapSnap', x: trap.x, y: trap.y, text: 'SNAP! OUCH!' });
      if (sim.lives <= 0) {
        sim.phase = 'gameover';
        sim.winner = 'cat';
        sim.events.push({ type: 'gameover', x: m.x, y: m.y, text: 'TRAPPED!' });
      }
    }
  }

  // --- Classic Spike the Bulldog Guard AI ---
  const sp = sim.spike;
  const distTomToSpike = Math.hypot(c.x - sp.x, c.y - sp.y);
  if (sp.state === 'sleep') {
    // Jerry can tiptoe peacefully right next to Spike; Tom wakes him up furious!
    if (c.aiState !== 'dizzy' && distTomToSpike < 92) {
      sp.state = 'wake';
      sp.timer = 0.35;
      sp.facingX = c.x >= sp.x ? 1 : -1;
      sim.events.push({ type: 'spikeWake', x: sp.x, y: sp.y, text: isDemo ? undefined : 'GRRR!' });
    }
  } else if (sp.state === 'wake') {
    sp.timer -= dt;
    if (sp.timer <= 0) {
      sp.state = 'chase';
      sp.timer = 3.6;
    }
  } else if (sp.state === 'chase') {
    sp.timer -= dt;
    const toTom = normalize(c.x - sp.x, c.y - sp.y);
    const spSpeed = 278;
    sp.x += toTom.x * spSpeed * dt;
    sp.y += toTom.y * spSpeed * dt;
    sp.facingX = toTom.x >= 0 ? 1 : -1;
    sp.gaitPhase += dt * 16;

    // Spike clamps & sends Tom flying!
    if (Math.hypot(c.x - sp.x, c.y - sp.y) <= sp.r + c.r - 4) {
      sp.state = 'chomp';
      sp.timer = 0.7;
      c.aiState = 'dizzy';
      c.aiTimer = 3.0;
      c.dashTimer = 0;
      c.hitFlashTimer = 0.3;
      c.scaleX = 1.45;
      c.scaleY = 0.6;
      const blast = normalize(c.x - sp.x, c.y - sp.y);
      c.x += (blast.len > 0 ? blast.x : 1) * 120;
      c.y += (blast.len > 0 ? blast.y : 0) * 120;
      resolveAllCollisions(c, sim.kitchen);
      sim.hitstopTimer = 0.08;
      sim.shakeTrauma = 1;
      if (!isDemo) {
        sim.tricksCount += 1;
        sim.usedSpikeChomp = true;
        sim.score += 60;
        if (sim.score > sim.bestScore) sim.bestScore = sim.score;
      }
      sim.events.push({ type: 'spikeChomp', x: sp.x, y: sp.y, text: isDemo ? undefined : 'POW! +60' });
    } else if (sp.timer <= 0) {
      sp.state = 'chomp';
      sp.timer = 0.1;
    }
  } else if (sp.state === 'chomp') {
    sp.timer -= dt;
    if (sp.timer <= 0) {
      const home = normalize(sp.homeX - sp.x, sp.homeY - sp.y);
      if (home.len < 8) {
        sp.x = sp.homeX;
        sp.y = sp.homeY;
        sp.state = 'sleep';
      } else {
        sp.x += home.x * 165 * dt;
        sp.y += home.y * 165 * dt;
        sp.facingX = home.x >= 0 ? 1 : -1;
        sp.gaitPhase += dt * 10;
      }
    }
  }

  // --- Win / Loss Conditions ---
  if (!isDemo && sim.phase === 'playing') {
    if (sim.cheesesCollected >= sim.cheesesTotal) {
      if (sim.mode === 'mouse') {
        const bonus = Math.round(sim.timeRemaining * 4) + sim.lives * 40;
        sim.score += bonus;
        if (sim.score > sim.bestScore) sim.bestScore = sim.score;
        sim.winner = 'mouse';
        sim.phase = 'victory';
        sim.events.push({ type: 'victory', x: m.x, y: m.y, text: 'YUM! CLEARED!' });
      } else {
        // In Cat/2P/Room mode, Mouse stealing all cheese wins!
        sim.winner = 'mouse';
        sim.phase = sim.mode === 'cat' ? 'gameover' : 'victory';
        sim.events.push({ type: 'victory', x: m.x, y: m.y, text: 'MOUSE WINS!' });
      }
    } else if (sim.timeRemaining <= 0) {
      if (sim.mode === 'mouse') {
        sim.winner = 'cat';
        sim.phase = 'gameover';
        sim.events.push({ type: 'gameover', x: m.x, y: m.y, text: 'TIME UP!' });
      } else if (sim.mode === 'cat') {
        sim.winner = 'mouse';
        sim.phase = 'gameover';
        sim.events.push({ type: 'gameover', x: c.x, y: c.y, text: 'ESCAPED!' });
      } else {
        // 2P / Room: Mouse survives the timer to win!
        sim.winner = 'mouse';
        sim.phase = 'victory';
        sim.events.push({ type: 'victory', x: m.x, y: m.y, text: 'ESCAPED!' });
      }
    }
  }
}
