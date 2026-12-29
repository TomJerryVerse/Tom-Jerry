import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCheesePoints,
  CAT_DIZZY_TIME,
  createSim,
  dropBananaTrap,
  emptyInput,
  resolveAllCollisions,
  stepSimulation,
  triggerCatSlip,
  tryWarpMouseHole,
} from './rules';
import { KITCHENS } from './kitchens';
import { applyRoundProgress, calculateStars, emptyProgress } from './progress';

test('all kitchen spawns are clear of solid obstacles and inside walls', () => {
  for (let i = 0; i < KITCHENS.length; i++) {
    const sim = createSim(i, 'mouse', 0, 'playing');
    const mx = sim.mouse.x;
    const my = sim.mouse.y;
    const cx = sim.cat.x;
    const cy = sim.cat.y;

    resolveAllCollisions(sim.mouse, sim.kitchen);
    resolveAllCollisions(sim.cat, sim.kitchen);

    assert.equal(sim.mouse.x, mx, `Kitchen ${sim.kitchen.name} mouse spawn overlapped obstacle`);
    assert.equal(sim.mouse.y, my, `Kitchen ${sim.kitchen.name} mouse spawn overlapped obstacle`);
    assert.equal(sim.cat.x, cx, `Kitchen ${sim.kitchen.name} cat spawn overlapped obstacle`);
    assert.equal(sim.cat.y, cy, `Kitchen ${sim.kitchen.name} cat spawn overlapped obstacle`);
    assert.ok(Math.hypot(mx - cx, my - cy) > 300, `Kitchen ${sim.kitchen.name} spawns too close`);
  }
});

test('scoring applies golden bonus and caps combo multiplier at 4x', () => {
  assert.equal(calculateCheesePoints(false, 1), 10);
  assert.equal(calculateCheesePoints(false, 3), 30);
  assert.equal(calculateCheesePoints(false, 9), 40);
  assert.equal(calculateCheesePoints(true, 1), 30);
  assert.equal(calculateCheesePoints(true, 2), 60);
  assert.equal(calculateCheesePoints(true, 6), 120);
});

test('mouse survives first 2 seconds with zero input', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  const startLives = sim.lives;
  for (let f = 0; f < 120; f++) {
    stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  }
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.lives, startLives);
});

test('mouse hole warps mouse to paired hole and sets cooldown', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  const holeA = sim.kitchen.holes[0];
  const holeB = sim.kitchen.holes.find((h) => h.id === holeA.pairId)!;
  sim.mouse.x = holeA.x;
  sim.mouse.y = holeA.y;

  const warped = tryWarpMouseHole(sim, sim.mouse);
  assert.equal(warped, true);
  assert.ok(Math.hypot(sim.mouse.x - holeB.x, sim.mouse.y - holeB.y) < 70);
  assert.ok(sim.mouse.warpCooldown > 0);
  assert.equal(tryWarpMouseHole(sim, sim.mouse), false);
});

test('collecting cheese increments score, combo, and triggers victory when all collected', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  for (let i = 0; i < sim.cheeses.length; i++) {
    const ch = sim.cheeses[i];
    sim.mouse.x = ch.x;
    sim.mouse.y = ch.y;
    stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
    sim.hitstopTimer = 0;
  }
  assert.equal(sim.cheesesCollected, sim.cheesesTotal);
  assert.equal(sim.phase, 'victory');
  assert.equal(sim.winner, 'mouse');
  assert.ok(sim.score > 100);
});

test('dropping banana trap makes cat slip into dizzy state and awards points', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  sim.mouse.bananaAmmo = 1;
  sim.mouse.x = 300;
  sim.mouse.y = 300;
  sim.mouse.facingX = 1;
  sim.mouse.facingY = 0;

  assert.equal(dropBananaTrap(sim), true);
  assert.equal(sim.mouse.bananaAmmo, 0);
  const dropped = sim.powerUps.find((p) => p.placedByPlayer);
  assert.ok(dropped);

  const prevScore = sim.score;
  triggerCatSlip(sim, dropped!);
  assert.equal(sim.cat.aiState, 'dizzy');
  assert.equal(sim.cat.aiTimer, CAT_DIZZY_TIME);
  assert.equal(sim.slipsTriggered, 1);
  assert.equal(sim.score, prevScore + 25);
});

test('cat catching mouse reduces lives and triggers gameover at 0 lives', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  sim.cat.aiState = 'chase';
  sim.cat.x = sim.mouse.x;
  sim.cat.y = sim.mouse.y;
  sim.lives = 1;

  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  assert.equal(sim.lives, 0);
  assert.equal(sim.phase, 'gameover');
  assert.equal(sim.winner, 'cat');
});

test('cat mode victory occurs when cat pounces on mouse', () => {
  const sim = createSim(0, 'cat', 0, 'playing');
  sim.cat.aiState = 'chase';
  sim.cat.x = sim.mouse.x;
  sim.cat.y = sim.mouse.y;

  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  assert.equal(sim.phase, 'victory');
  assert.equal(sim.winner, 'cat');
});

test('title demo mode never mutates real score or bestScore', () => {
  const sim = createSim(0, 'mouse', 0, 'title');
  const ch = sim.cheeses[0];
  sim.mouse.x = ch.x;
  sim.mouse.y = ch.y;
  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  assert.equal(sim.score, 0);
  assert.equal(sim.bestScore, 0);
});

test('frying pan lets Jerry bonk Tom into dizzy state and earn 40 points', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  const pan = sim.powerUps.find((p) => p.kind === 'pan');
  assert.ok(pan);
  sim.mouse.x = pan!.x;
  sim.mouse.y = pan!.y;
  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  assert.ok(sim.mouse.paybackTimer > 0);

  // Now run into Tom
  sim.hitstopTimer = 0;
  sim.cat.aiState = 'chase';
  sim.cat.x = sim.mouse.x;
  sim.cat.y = sim.mouse.y;
  const livesBefore = sim.lives;
  const scoreBefore = sim.score;
  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());

  assert.equal(sim.lives, livesBefore);
  assert.equal(sim.cat.aiState, 'dizzy');
  assert.equal(sim.score, scoreBefore + 40);
  assert.ok(Math.hypot(sim.cat.x - sim.mouse.x, sim.cat.y - sim.mouse.y) > 40);
});

test('Spike ignores Jerry but wakes furious when Tom gets near and chomps Tom', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  // Jerry walks right next to Spike safely
  sim.mouse.x = sim.spike.x;
  sim.mouse.y = sim.spike.y;
  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  assert.equal(sim.spike.state, 'sleep');

  // Tom wanders too close to Spike
  sim.cat.aiState = 'chase';
  sim.cat.x = sim.spike.x + 25;
  sim.cat.y = sim.spike.y;
  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  assert.equal(sim.spike.state, 'wake');

  // Advance through wake + chase into chomp
  for (let i = 0; i < 40; i++) {
    sim.hitstopTimer = 0;
    stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());
  }
  assert.equal(sim.cat.aiState, 'dizzy');
  assert.ok(sim.tricksCount >= 1);
  assert.ok(sim.score >= 60);
});

test('Tom stepping in a wooden snap mousetrap gets dizzy and awards 30 points', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  const trap = sim.traps[0];
  sim.cat.aiState = 'chase';
  sim.cat.x = trap.x;
  sim.cat.y = trap.y;
  stepSimulation(sim, 1 / 60, emptyInput(), emptyInput());

  assert.equal(trap.armed, false);
  assert.equal(sim.cat.aiState, 'dizzy');
  assert.equal(sim.score, 30);
  assert.equal(sim.tricksCount, 1);
});

test('final 15s Fever Time activates once and doubles cheese score', () => {
  const sim = createSim(0, 'mouse', 0, 'playing');
  sim.timeRemaining = 15.01;
  stepSimulation(sim, 0.03, emptyInput(), emptyInput());
  assert.equal(sim.feverActive, true);
  assert.equal(sim.events.filter((e) => e.type === 'fever').length, 1);

  assert.equal(calculateCheesePoints(false, 1, true), 20);
  assert.equal(calculateCheesePoints(true, 2, true), 120);

  // Subsequent ticks do not re-emit fever event
  sim.events.length = 0;
  stepSimulation(sim, 0.03, emptyInput(), emptyInput());
  assert.equal(sim.events.filter((e) => e.type === 'fever').length, 0);
});

test('calculateStars rewards clean fast wins with 3 stars and scrapes with 1 star', () => {
  const sim = createSim(0, 'mouse', 0, 'victory');
  sim.lives = 3;
  sim.tricksCount = 1;
  assert.equal(calculateStars(sim), 3);

  sim.lives = 2;
  sim.tricksCount = 0;
  sim.timeRemaining = 5;
  assert.equal(calculateStars(sim), 2);

  sim.lives = 1;
  sim.tricksCount = 0;
  sim.timeRemaining = 5;
  assert.equal(calculateStars(sim), 1);
});

test('applyRoundProgress tracks streaks, kitchen stars, and unlocks all slapstick badges', () => {
  let prog = emptyProgress();

  // Win kitchen 0 with pan bonk
  const w1 = createSim(0, 'mouse', 0, 'victory');
  w1.score = 180;
  w1.lives = 3;
  w1.tricksCount = 1;
  w1.usedPanBonk = true;
  const r1 = applyRoundProgress(prog, w1);
  prog = r1.nextProgress;
  assert.equal(prog.winStreak, 1);
  assert.equal(prog.kitchenStars[0], 3);
  assert.ok(prog.badges.includes('first-win'));
  assert.ok(prog.badges.includes('pan-bonk'));
  assert.equal(r1.isNewBest, true);

  // Win kitchen 1 with Spike chomp
  const w2 = createSim(1, 'mouse', prog.bestScore, 'victory');
  w2.score = 150;
  w2.usedSpikeChomp = true;
  const r2 = applyRoundProgress(prog, w2);
  prog = r2.nextProgress;
  assert.equal(prog.winStreak, 2);
  assert.ok(prog.badges.includes('spike-hero'));
  assert.equal(r2.isNewBest, false);

  // Win kitchen 2 to hit 3-win streak AND clear all 3 kitchens
  const w3 = createSim(2, 'mouse', prog.bestScore, 'victory');
  w3.score = 220;
  const r3 = applyRoundProgress(prog, w3);
  prog = r3.nextProgress;
  assert.equal(prog.winStreak, 3);
  assert.ok(prog.badges.includes('hot-streak'));
  assert.ok(prog.badges.includes('kitchen-legend'));
  assert.equal(prog.bestScore, 220);

  // Loss resets current winStreak while keeping bestStreak & badges
  const loss = createSim(0, 'mouse', prog.bestScore, 'gameover');
  loss.score = 60;
  const r4 = applyRoundProgress(prog, loss);
  assert.equal(r4.nextProgress.winStreak, 0);
  assert.equal(r4.nextProgress.bestStreak, 3);
  assert.ok(r4.nextProgress.badges.includes('kitchen-legend'));
});
