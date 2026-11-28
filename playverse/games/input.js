export function inputControls(parent, players = 1, actionLabel = 'SPRINT') {
  const pressed = new Set();
  const taps = new Set();
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const valid = new Set(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift', ' ', 'Enter']);
  const normalize = key => key.length === 1 ? key.toLowerCase() : key;
  window.addEventListener('keydown', event => {
    if (['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
    const key = normalize(event.key);
    if (valid.has(key)) { event.preventDefault(); pressed.add(key); if (!event.repeat) taps.add(key); }
  }, options);
  window.addEventListener('keyup', event => pressed.delete(normalize(event.key)), options);
  window.addEventListener('blur', () => { pressed.clear(); taps.clear(); }, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pressed.clear(); taps.clear(); } }, options);
  const controls = document.createElement('div');
  controls.className = 'touch-controls';
  for (let player = 0; player < players; player++) {
    const keys = player ? ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'] : ['w', 'a', 's', 'd'];
    const group = document.createElement('div');
    group.className = 'touch-player';
    group.innerHTML = `<span>Player ${player + 1}</span><div class="touch-pad">${['↑', '←', '↓', '→'].map((symbol, index) => `<button data-key="${keys[index]}" aria-label="Player ${player + 1} ${['up', 'left', 'down', 'right'][index]}">${symbol}</button>`).join('')}</div>`;
    controls.appendChild(group);
  }
  const action = document.createElement('button');
  action.className = 'touch-action';
  action.dataset.key = ' ';
  action.textContent = actionLabel;
  controls.appendChild(action);
  parent.appendChild(controls);
  controls.querySelectorAll('button').forEach(button => {
    button.addEventListener('pointerdown', event => { event.preventDefault(); button.setPointerCapture(event.pointerId); pressed.add(button.dataset.key); taps.add(button.dataset.key); }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => pressed.delete(button.dataset.key), options);
  });
  return {
    pressed,
    takePress(key) { const tapped = taps.has(key); taps.delete(key); return tapped; },
    direction(player = 0) {
      const keys = player ? ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'] : ['w', 'a', 's', 'd'];
      return { x: Number(pressed.has(keys[3])) - Number(pressed.has(keys[1])), z: Number(pressed.has(keys[2])) - Number(pressed.has(keys[0])) };
    },
    dispose() { controller.abort(); pressed.clear(); taps.clear(); controls.remove(); },
  };
}
