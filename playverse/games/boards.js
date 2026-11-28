import { applyMove, newState } from './rules.js';
import { roomLobby } from './rooms.js';

export function startConnect(parent) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `<p class="arcade-intro">Drop a disc. Plan a trap. Connect four horizontally, vertically, or diagonally before your opponent does.</p><div class="arcade-toolbar"><button class="pill primary" data-local>Same-device · 2 players</button><button class="pill soft" data-online>Online with a friend</button><button class="pill soft" data-reset>New round</button></div><div class="score" role="status" data-message></div><div class="connect-board" role="group" aria-label="Four in a Row board"></div><div data-lobby></div>`;
  parent.appendChild(wrapper);
  const board = wrapper.querySelector('.connect-board');
  const message = wrapper.querySelector('[data-message]');
  const reset = wrapper.querySelector('[data-reset]');
  let state = newState('connect'); state.started = true;
  let online = false;
  let lobby = null;
  let slot = 0;
  let busy = false;
  let disposed = false;
  const cells = [];
  for (let index = 0; index < 42; index++) {
    const cell = document.createElement('button');
    cell.className = 'connect-cell';
    cell.onclick = async () => {
      if (busy || state.winner !== null || !state.started) return;
      if (online) {
        if (!lobby.connected || state.turn !== slot) return;
        busy = true;
        await lobby.send('move', { column: index % 7 });
        busy = false;
      } else {
        try { applyMove('connect', state, state.turn, { column: index % 7 }); draw(); }
        catch (error) { message.textContent = error.message; }
      }
    };
    board.appendChild(cell); cells.push(cell);
  }
  function draw() {
    cells.forEach((cell, index) => {
      const value = state.board[index];
      cell.className = `connect-cell${value ? value === 1 ? ' amber' : ' teal' : ''}`;
      cell.setAttribute('aria-label', `Column ${index % 7 + 1}, row ${Math.floor(index / 7) + 1}: ${value ? `Player ${value}` : 'empty'}`);
      cell.disabled = !state.started || state.winner !== null || (online && state.turn !== slot) || Boolean(state.board[index % 7]);
    });
    message.textContent = !state.started ? 'Create or join a room below. Waiting for two players.' : state.winner !== null ? state.winner === 'draw' ? 'The board is full. It’s a draw!' : `Player ${state.winner} wins!` : `Player ${state.turn + 1}’s turn${online ? state.turn === slot ? ' · Your move' : ' · Waiting for your friend' : ' · ' + (state.turn === 0 ? 'Amber' : 'Teal')}`;
  }
  wrapper.querySelector('[data-local]').onclick = () => {
    online = false; lobby?.dispose(); lobby = null;
    state = newState('connect'); state.started = true;
    reset.hidden = false;
    draw();
  };
  wrapper.querySelector('[data-online]').onclick = () => {
    lobby?.dispose(); online = true;
    state = newState('connect'); reset.hidden = true; draw();
    lobby = roomLobby(wrapper.querySelector('[data-lobby]'), 'connect', (next, playerSlot) => {
      state = next; slot = playerSlot; reset.hidden = slot !== 0; draw();
    });
  };
  reset.onclick = async () => {
    if (online) { reset.disabled = true; await lobby.send('reset'); if (!disposed) reset.disabled = false; }
    else { state = newState('connect'); state.started = true; draw(); }
  };
  const poll = setInterval(() => { if (online && !busy) lobby.send('sync'); }, 800);
  window.playverse.cleanup(() => { disposed = true; clearInterval(poll); lobby?.dispose(); });
  draw();
}

export function startLights(parent) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `<p class="arcade-intro">Power down the switchyard. Each switch flips itself and its four neighbors. Every generated puzzle has a solution.</p><div class="score" data-score role="status"></div><div class="lights-board" role="group" aria-label="Switchyard Lights puzzle"></div><div class="arcade-toolbar"><button class="game-action" data-new>New puzzle</button><button class="pill soft" data-undo>Undo</button><button class="pill soft" data-hint>Show one hint</button></div><p class="controls-help" data-hint-text>Light green means on. Turn every panel dark to win.</p>`;
  parent.appendChild(wrapper);
  let board;
  let solution;
  let moves;
  let history;
  const cells = [];
  const score = wrapper.querySelector('[data-score]');
  function flip(index) {
    const row = Math.floor(index / 5); const column = index % 5;
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nextRow = row + dy; const nextColumn = column + dx;
      if (nextRow >= 0 && nextRow < 5 && nextColumn >= 0 && nextColumn < 5) board[nextRow * 5 + nextColumn] = !board[nextRow * 5 + nextColumn];
    }
  }
  function draw() {
    const remaining = board.filter(Boolean).length;
    score.textContent = remaining ? `${moves} moves · ${remaining} lights on` : `Power down complete! ${moves} moves.`;
    cells.forEach((cell, index) => { cell.classList.toggle('on', board[index]); cell.setAttribute('aria-pressed', String(board[index])); cell.disabled = !remaining; });
    wrapper.querySelector('[data-undo]').disabled = !history.length;
  }
  for (let index = 0; index < 25; index++) {
    const cell = document.createElement('button');
    cell.className = 'light-cell'; cell.setAttribute('aria-label', `Switch row ${Math.floor(index / 5) + 1}, column ${index % 5 + 1}`);
    cell.onclick = () => {
      history.push(index); flip(index); moves++; solution[index] = !solution[index];
      wrapper.querySelector('[data-hint-text]').textContent = 'Light green means on. Turn every panel dark to win.'; draw();
    };
    cells.push(cell); wrapper.querySelector('.lights-board').appendChild(cell);
  }
  function generate() {
    board = Array(25).fill(false); solution = Array(25).fill(false); moves = 0; history = [];
    const switches = Array.from({ length: 25 }, (_, index) => index).sort(() => Math.random() - 0.5).slice(0, 8);
    switches.forEach(index => { flip(index); solution[index] = true; });
    if (!board.some(Boolean)) { flip(12); solution[12] = !solution[12]; }
    wrapper.querySelector('[data-hint-text]').textContent = 'Light green means on. Turn every panel dark to win.'; draw();
  }
  wrapper.querySelector('[data-new]').onclick = generate;
  wrapper.querySelector('[data-undo]').onclick = () => {
    if (!history.length) return;
    const index = history.pop(); flip(index); solution[index] = !solution[index]; moves--; draw();
  };
  wrapper.querySelector('[data-hint]').onclick = () => {
    const index = solution.indexOf(true);
    wrapper.querySelector('[data-hint-text]').textContent = index < 0 ? 'All done!' : `Try row ${Math.floor(index / 5) + 1}, column ${index % 5 + 1}. This is one step in a known solution, not necessarily the shortest.`;
  };
  generate();
}
