export function roomLobby(parent, game, onState) {
  const panel = document.createElement('section');
  panel.className = 'room-panel';
  panel.innerHTML = `<div class="room-controls"><button class="pill primary" data-create>Create online room</button><label><span class="sr-only" style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden">Room code</span><input maxlength="6" placeholder="ROOM CODE" aria-label="Six-character room code" autocomplete="off" spellcheck="false"></label><button class="pill soft" data-join>Join room</button></div><div data-room hidden><span>Room</span> <strong class="room-code"></strong><button class="pill soft" data-copy>Copy code</button><p class="controls-help">Keep this game open. Closing or refreshing ends your access; create a new room to reconnect.</p></div><p class="room-status" role="status">Two devices. One room. Share only the room code. Rooms expire after two hours.</p>`;
  parent.appendChild(panel);
  const status = panel.querySelector('.room-status');
  const codeInput = panel.querySelector('input');
  const controls = panel.querySelector('.room-controls');
  let session = null;
  let stopped = false;
  let pending = false;
  let lastSuccess = 0;
  const controller = new AbortController();
  function message(text, error = false) { status.textContent = text; status.classList.toggle('error', error); }
  async function request(action, payload = {}) {
    const result = await fetch('/api/rooms', {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.token}` } : {}) },
      body: JSON.stringify({ action, game, code: session?.code || codeInput.value.trim().toUpperCase(), ...payload }),
    });
    const data = await result.json();
    if (!result.ok) throw new Error(data.error || 'Could not reach the room.');
    return data;
  }
  async function enter(action) {
    if (pending || stopped) return;
    if (action === 'join' && !/^[A-Z2-9]{6}$/.test(codeInput.value.trim().toUpperCase())) { message('Enter the six-character code shared by your friend.', true); return; }
    pending = true;
    controls.querySelectorAll('button').forEach(button => button.disabled = true);
    message(action === 'create' ? 'Creating your room…' : 'Joining the room…');
    try {
      const data = await request(action);
      if (stopped) return;
      session = { token: data.token, code: data.code, slot: data.slot };
      lastSuccess = performance.now();
      controls.hidden = true;
      panel.querySelector('[data-room]').hidden = false;
      panel.querySelector('.room-code').textContent = data.code;
      show(data);
    } catch (error) { if (!stopped) message(error.message || 'Connection failed. Try again.', true); }
    finally { pending = false; controls.querySelectorAll('button').forEach(button => button.disabled = false); }
  }
  function show(data) {
    message(data.joined ? `Connected · You are Player ${session.slot + 1}${game === 'tag' ? ' · Online play uses short-interval synchronization' : ''}` : 'Waiting for your friend. Share the room code above.');
    onState(data.state, session.slot, data.joined, data.serverTime || Date.now());
  }
  async function send(action, payload = {}) {
    if (!session || pending || stopped) return false;
    pending = true;
    try {
      const data = await request(action, payload);
      if (stopped) return false;
      lastSuccess = performance.now();
      show(data);
      return true;
    } catch (error) {
      if (!stopped) message(`${error.message || 'Connection interrupted.'} ${performance.now() - lastSuccess > 8000 ? 'Check your connection or start a new room.' : 'Reconnecting…'}`, true);
      return false;
    } finally { pending = false; }
  }
  panel.querySelector('[data-create]').onclick = () => enter('create');
  panel.querySelector('[data-join]').onclick = () => enter('join');
  codeInput.addEventListener('keydown', event => { if (event.key === 'Enter') enter('join'); });
  panel.querySelector('[data-copy]').onclick = async () => {
    try { await navigator.clipboard.writeText(session.code); message('Room code copied. Send it to your friend.'); }
    catch { message('Select the room code above and copy it manually.'); }
  };
  return {
    send, get slot() { return session?.slot ?? 0; }, get connected() { return Boolean(session); },
    dispose() { stopped = true; controller.abort(); panel.remove(); },
  };
}
