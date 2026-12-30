import test from 'node:test';
import assert from 'node:assert/strict';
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
  serializeSnapshot,
} from './roomState';
import { createSim } from './rules';
import type { RoomParticipantInfo } from './types';

const ROOM_3: RoomParticipantInfo[] = [
  { id: 'owner-1', role: 'OWNER' },
  { id: 'guest-1', role: 'GUEST' },
  { id: 'guest-2', role: 'GUEST' },
];

test('shared lobby role selection enforces one player per seat and supports switching/leaving', () => {
  let lobby = createInitialLobby();
  assert.equal(canOwnerStartMatch(lobby), false);

  // Owner picks Jerry
  const p1 = applyRolePick(lobby, 'owner-1', 'mouse', ROOM_3);
  assert.equal(p1.changed, true);
  lobby = p1.next;
  assert.equal(lobby.mousePlayerId, 'owner-1');
  assert.equal(canOwnerStartMatch(lobby), true);

  // Guest 1 tries to steal Jerry seat -> rejected
  const steal = applyRolePick(lobby, 'guest-1', 'mouse', ROOM_3);
  assert.equal(steal.changed, false);
  assert.equal(lobby.mousePlayerId, 'owner-1');

  // Guest 1 picks Tom -> accepted
  const p2 = applyRolePick(lobby, 'guest-1', 'cat', ROOM_3);
  assert.equal(p2.changed, true);
  lobby = p2.next;
  assert.equal(lobby.catPlayerId, 'guest-1');

  // Guest 2 is automatically a spectator
  assert.equal(getParticipantSeat(lobby, 'guest-2'), 'spectator');
  assert.equal(getSpectatorCount(lobby, ROOM_3), 1);

  // Guest 1 leaves Tom seat -> becomes spectator and Tom seat opens
  const leave = applyRolePick(lobby, 'guest-1', 'spectator', ROOM_3);
  assert.equal(leave.changed, true);
  lobby = leave.next;
  assert.equal(lobby.catPlayerId, '');
  assert.equal(getSpectatorCount(lobby, ROOM_3), 2);

  // Guest 2 can now pick Tom
  const p3 = applyRolePick(lobby, 'guest-2', 'cat', ROOM_3);
  assert.equal(p3.changed, true);
  lobby = p3.next;
  assert.equal(lobby.catPlayerId, 'guest-2');
});

test('only owner can change kitchen map and only during lobby/ended', () => {
  let lobby = createInitialLobby();
  const guestAttempt = applyKitchenSelection(lobby, 2, false);
  assert.equal(guestAttempt.changed, false);
  assert.equal(lobby.kitchenIndex, 0);

  const ownerPick = applyKitchenSelection(lobby, 2, true);
  assert.equal(ownerPick.changed, true);
  lobby = ownerPick.next;
  assert.equal(lobby.kitchenIndex, 2);

  lobby = { ...lobby, roomPhase: 'playing' };
  const midGamePick = applyKitchenSelection(lobby, 1, true);
  assert.equal(midGamePick.changed, false);
  assert.equal(lobby.kitchenIndex, 2);
});

test('disconnecting player seat is cleared immediately', () => {
  let lobby = createInitialLobby();
  lobby = applyRolePick(lobby, 'owner-1', 'mouse', ROOM_3).next;
  lobby = applyRolePick(lobby, 'guest-1', 'cat', ROOM_3).next;

  const remaining: RoomParticipantInfo[] = [
    { id: 'owner-1', role: 'OWNER' },
    { id: 'guest-2', role: 'GUEST' },
  ];
  const pruned = pruneDisconnectedSeats(lobby, remaining);
  assert.equal(pruned.changed, true);
  assert.equal(pruned.next.mousePlayerId, 'owner-1');
  assert.equal(pruned.next.catPlayerId, '');
});

test('snapshot serialization and application keep shared map state in sync', () => {
  const hostSim = createSim(1, 'room', 0, 'playing');
  hostSim.mouse.x = 412.4;
  hostSim.mouse.y = 310.8;
  hostSim.cat.x = 740.2;
  hostSim.cat.y = 220.6;
  hostSim.cheeses[0].collected = true;
  hostSim.cheeses[3].collected = true;
  hostSim.cheesesCollected = 2;
  hostSim.score = 135;
  hostSim.combo = 2;
  hostSim.timeRemaining = 42.3;
  hostSim.traps[0].armed = false;
  hostSim.spike.state = 'chase';
  hostSim.spike.x = 600;
  hostSim.spike.y = 260;
  hostSim.powerUps.push({
    id: 'banana-drop-99',
    x: 450,
    y: 300,
    kind: 'banana',
    active: true,
    respawnTimer: 0,
    placedByPlayer: true,
    bobPhase: 0,
  });

  const snap = serializeSnapshot(hostSim, 7);

  const clientSim = createSim(1, 'room', 0, 'playing');
  applySnapshot(clientSim, snap, 1);

  assert.equal(clientSim.cheeses[0].collected, true);
  assert.equal(clientSim.cheeses[3].collected, true);
  assert.equal(clientSim.cheeses[1].collected, false);
  assert.equal(clientSim.cheesesCollected, 2);
  assert.equal(clientSim.score, 135);
  assert.equal(clientSim.combo, 2);
  assert.equal(clientSim.timeRemaining, 42.3);
  assert.equal(clientSim.traps[0].armed, false);
  assert.equal(clientSim.spike.state, 'chase');
  assert.equal(clientSim.spike.x, 600);
  assert.equal(clientSim.mouse.x, 412.4);
  assert.equal(clientSim.cat.x, 740.2);
  assert.ok(clientSim.powerUps.some((p) => p.id === 'banana-drop-99' && p.placedByPlayer));
});

test('room role picking is locked during active match', () => {
  let lobby = createInitialLobby();
  lobby = applyRolePick(lobby, 'owner-1', 'mouse', ROOM_3).next;
  lobby = { ...lobby, roomPhase: 'playing' };

  const midMatchPick = applyRolePick(lobby, 'guest-1', 'cat', ROOM_3);
  assert.equal(midMatchPick.changed, false);
  assert.equal(lobby.catPlayerId, '');
});

test('owner can sit before participant list syncs, switch directly, and reset seats', () => {
  let lobby = createInitialLobby();

  // Owner sits as Jerry before PARTICIPANT_LIST arrives (allowUnlisted = true)
  const ownerSit = applyRolePick(lobby, 'owner-1', 'mouse', [], true);
  assert.equal(ownerSit.changed, true);
  lobby = ownerSit.next;
  assert.equal(lobby.mousePlayerId, 'owner-1');

  // Transient participant list missing owner must NOT evict protected owner seat
  const kept = pruneDisconnectedSeats(lobby, [{ id: 'guest-1', role: 'GUEST' }], 'owner-1');
  assert.equal(kept.changed, false);
  assert.equal(kept.next.mousePlayerId, 'owner-1');

  // Owner switches directly from Jerry to Tom in one click
  const switchRes = applyRolePick(lobby, 'owner-1', 'cat', ROOM_3, true);
  assert.equal(switchRes.changed, true);
  lobby = switchRes.next;
  assert.equal(lobby.mousePlayerId, '');
  assert.equal(lobby.catPlayerId, 'owner-1');

  // Guest cannot reset seats; Owner can
  assert.equal(resetLobbySeats(lobby, false).changed, false);
  const cleared = resetLobbySeats(lobby, true);
  assert.equal(cleared.changed, true);
  assert.equal(cleared.next.mousePlayerId, '');
  assert.equal(cleared.next.catPlayerId, '');
});
