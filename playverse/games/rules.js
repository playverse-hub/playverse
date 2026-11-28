export const arenaWalls = [
  { x: -5, z: -3, width: 5, depth: 2.4, height: 2.7 },
  { x: 5, z: 3, width: 5, depth: 2.4, height: 2.7 },
  { x: 0, z: -7, width: 3, depth: 2, height: 1.2 },
  { x: 0, z: 7, width: 3, depth: 2, height: 1.2 },
  { x: -7, z: 5, width: 2, depth: 2, height: 1.5 },
  { x: 7, z: -5, width: 2, depth: 2, height: 1.5 },
];

export function canStand(positionX, positionZ) {
  return Number.isFinite(positionX) && Number.isFinite(positionZ) && Math.abs(positionX) <= 11.4 && Math.abs(positionZ) <= 9.4 &&
    !arenaWalls.some(wall => Math.abs(positionX - wall.x) < wall.width / 2 + 0.4 && Math.abs(positionZ - wall.z) < wall.depth / 2 + 0.4);
}

export function movePlayer(player, dx, dz) {
  if (canStand(player.x + dx, player.z)) player.x += dx;
  if (canStand(player.x, player.z + dz)) player.z += dz;
}

export function boardWinner(board, columns = 7, rows = 6) {
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const player = board[row * columns + column];
      if (!player) continue;
      for (const [horizontal, vertical] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const endColumn = column + horizontal * 3;
        const endRow = row + vertical * 3;
        if (endColumn < 0 || endColumn >= columns || endRow < 0 || endRow >= rows) continue;
        if ([1, 2, 3].every(step => board[(row + vertical * step) * columns + column + horizontal * step] === player)) return player;
      }
    }
  }
  return board.every(Boolean) ? 'draw' : null;
}

export function newState(game, now = Date.now()) {
  if (game === 'connect') return { board: Array(42).fill(0), turn: 0, winner: null, started: false };
  return {
    players: [{ x: -9, z: -7, lastMove: now, seen: now }, { x: 9, z: 7, lastMove: now, seen: 0 }],
    it: 0, scores: [0, 0], started: null, lastTick: now, lastTag: now, winner: null,
  };
}

export function advanceTag(state, now) {
  if (!state.started || state.winner !== null) return;
  const end = state.started + 60000;
  const elapsed = Math.max(0, Math.min(now, end) - state.lastTick);
  state.scores[state.it] += elapsed;
  state.lastTick = Math.min(now, end);
  if (now >= end) state.winner = state.scores[0] === state.scores[1] ? 'draw' : state.scores[0] < state.scores[1] ? 0 : 1;
}

export function applyMove(game, state, slot, payload, now = Date.now()) {
  if (game === 'connect') {
    if (!state.started || state.winner !== null || state.turn !== slot) throw new Error('Wait for your turn.');
    const column = payload.column;
    if (!Number.isInteger(column) || column < 0 || column > 6) throw new Error('Choose a valid column.');
    for (let row = 5; row >= 0; row--) {
      if (state.board[row * 7 + column]) continue;
      state.board[row * 7 + column] = slot + 1;
      state.winner = boardWinner(state.board);
      state.turn = 1 - slot;
      return state;
    }
    throw new Error('That column is full.');
  }
  advanceTag(state, now);
  const player = state.players[slot];
  player.seen = now;
  if (state.winner !== null || !state.started) return state;
  const { x: positionX, z: positionZ } = payload;
  if (!canStand(positionX, positionZ)) return state;
  const elapsed = Math.min(0.75, Math.max(0, now - player.lastMove) / 1000);
  const distance = Math.hypot(positionX - player.x, positionZ - player.z);
  const limit = elapsed * 8.5 + 0.12;
  const ratio = distance > limit ? limit / distance : 1;
  const movementX = (positionX - player.x) * ratio;
  const movementZ = (positionZ - player.z) * ratio;
  const steps = Math.max(1, Math.ceil(Math.min(distance, limit) / 0.25));
  for (let step = 0; step < steps; step++) movePlayer(player, movementX / steps, movementZ / steps);
  player.lastMove = now;
  const other = state.players[1 - slot];
  if (now - state.lastTag > 1700 && now - other.seen < 8000 && Math.hypot(player.x - other.x, player.z - other.z) < 1.15) {
    state.it = 1 - state.it;
    state.lastTag = now;
  }
  return state;
}
