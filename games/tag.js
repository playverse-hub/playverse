import { arenaWalls, canStand, movePlayer, newState, advanceTag } from './rules.js';
import { roomLobby } from './rooms.js';
import { inputControls } from './input.js';

export async function startTag(parent) {
  document.querySelector('.modal-box').classList.add('wide-game');
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `<p class="arcade-intro">An original 3D chase through a sunlit industrial yard. Avoid being “it”: the player with the least tagged time after 60 seconds wins.</p><div class="arcade-toolbar"><button class="pill primary" data-local>Same-device · 2 players</button><button class="pill soft" data-online>Online with a friend</button><button class="pill soft" data-restart hidden>New round</button></div><div class="game-hud" role="status"><span class="amber" data-p1>Player 1 · Amber</span><span data-clock>Choose a mode</span><span class="teal" data-p2>Player 2 · Teal</span></div><div class="game-stage" tabindex="0" aria-label="3D TAG arena"><div class="stage-loading">Loading the sunlit yard…</div></div><p class="controls-help">P1: WASD + Shift to sprint · P2: arrow keys + Enter to sprint · Online: WASD or arrows + Shift · Touch controls below</p><div data-input></div><div data-lobby></div><p class="controls-help">A tag has a 1.7-second grace period. Online rounds continue during a disconnection.</p>`;
  parent.appendChild(wrapper);
  const stage = wrapper.querySelector('.game-stage');
  const clock = wrapper.querySelector('[data-clock]');
  const reset = wrapper.querySelector('[data-restart]');
  let disposed = false;
  let renderer;
  let frame;
  let resize;
  let lobby = null;
  let controls = inputControls(wrapper.querySelector('[data-input]'), 2);
  let state = newState('tag');
  let mode = 'preview';
  let slot = 0;
  let joined = false;
  let networkBusy = false;
  let lastPoll = 0;
  let sentPosition = null;
  let predicted = { ...state.players[0] };
  let simulationTime = Date.now();
  let offset = 0;
  let previous = performance.now();
  window.playverse.cleanup(() => {
    disposed = true;
    cancelAnimationFrame(frame);
    controls.dispose();
    lobby?.dispose();
    resize?.disconnect();
    if (renderer) {
      renderer.domElement.remove();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  });
  function startLocal() {
    lobby?.dispose(); lobby = null;
    mode = 'local';
    joined = true;
    state = newState('tag');
    simulationTime = Date.now();
    state.started = simulationTime;
    state.players[1].seen = simulationTime;
    controls.dispose(); controls = inputControls(wrapper.querySelector('[data-input]'), 2);
    reset.hidden = false;
    reset.disabled = false;
    wrapper.querySelector('[data-local]').classList.add('mode-active');
    wrapper.querySelector('[data-online]').classList.remove('mode-active');
    stage.focus();
  }
  function startOnline() {
    lobby?.dispose();
    mode = 'online'; joined = false;
    state = newState('tag'); predicted = { ...state.players[0] };
    controls.dispose(); controls = inputControls(wrapper.querySelector('[data-input]'), 1);
    reset.hidden = true;
    clock.textContent = 'Create or join a room below';
    wrapper.querySelector('[data-online]').classList.add('mode-active');
    wrapper.querySelector('[data-local]').classList.remove('mode-active');
    lobby = roomLobby(wrapper.querySelector('[data-lobby]'), 'tag', (next, playerSlot, ready, serverTime) => {
      const first = !joined || next.started !== state.started;
      slot = playerSlot;
      const own = next.players[slot];
      const correctionX = !first && sentPosition ? predicted.x - sentPosition.x : 0;
      const correctionZ = !first && sentPosition ? predicted.z - sentPosition.z : 0;
      predicted = { ...own };
      if (canStand(own.x + correctionX, own.z + correctionZ)) { predicted.x += correctionX; predicted.z += correctionZ; }
      state = next; joined = ready; offset = serverTime - Date.now();
      reset.hidden = slot !== 0;
      reset.disabled = false;
    });
  }
  wrapper.querySelector('[data-local]').onclick = startLocal;
  wrapper.querySelector('[data-online]').onclick = startOnline;
  reset.onclick = () => {
    if (mode === 'local') startLocal();
    else { reset.disabled = true; lobby.send('reset').finally(() => { if (!disposed) reset.disabled = false; }); }
  };
  try {
    const THREE = await import('../vendor/three.module.js');
    if (disposed) return;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    stage.replaceChildren(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); clock.textContent = 'Graphics interrupted. Close and reopen TAG Yard.'; });
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#a9bcbc');
    scene.fog = new THREE.Fog('#a9bcbc', 35, 75);
    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);
    camera.position.set(15, 27, 25);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight('#e8f2ee', '#64614b', 2));
    const sunlight = new THREE.DirectionalLight('#fff0cf', 3.2);
    sunlight.position.set(-12, 22, 8);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunlight.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.5, far: 65 });
    sunlight.shadow.bias = -0.0003;
    scene.add(sunlight);
    function material(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }); }
    const concrete = document.createElement('canvas'); concrete.width = concrete.height = 512;
    const textureContext = concrete.getContext('2d');
    textureContext.fillStyle = '#9c9a8d'; textureContext.fillRect(0, 0, 512, 512);
    for (let grain = 0; grain < 23000; grain++) {
      const shade = Math.random() > 0.5 ? '#d6d2be' : '#5d635d';
      textureContext.globalAlpha = Math.random() * 0.23;
      textureContext.fillStyle = shade;
      textureContext.fillRect(Math.random() * 512, Math.random() * 512, Math.random() * 2 + 1, 1);
    }
    textureContext.globalAlpha = 0.3; textureContext.strokeStyle = '#66685f'; textureContext.lineWidth = 1;
    textureContext.strokeRect(2, 2, 508, 508);
    const groundTexture = new THREE.CanvasTexture(concrete);
    groundTexture.colorSpace = THREE.SRGBColorSpace;
    groundTexture.wrapS = groundTexture.wrapT = THREE.RepeatWrapping;
    groundTexture.repeat.set(8, 7);
    function box(width, height, depth, surface, positionX, positionY, positionZ, shadows = true) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), surface);
      mesh.position.set(positionX, positionY, positionZ); mesh.castShadow = shadows; mesh.receiveShadow = true; scene.add(mesh); return mesh;
    }
    const asphalt = material('#ffffff', { map: groundTexture });
    box(65, 0.15, 55, material('#6f7d62'), 0, -0.16, 0, false);
    box(24, 0.16, 20, asphalt, 0, -0.02, 0, false);
    const stripe = material('#e0d2a2');
    for (const side of [-1, 1]) {
      box(0.13, 0.02, 19, stripe, side * 11.7, 0.08, 0, false);
      box(23, 0.02, 0.13, stripe, 0, 0.08, side * 9.7, false);
    }
    const metals = [material('#945b46', { metalness: 0.35 }), material('#527176', { metalness: 0.35 })];
    arenaWalls.forEach((wall, index) => {
      box(wall.width, wall.height, wall.depth, index < 2 ? metals[index] : material('#b1a58a'), wall.x, wall.height / 2, wall.z);
      if (index < 2) {
        for (let rib = -wall.width / 2 + 0.15; rib < wall.width / 2; rib += 0.35) {
          for (const side of [-1, 1]) box(0.055, wall.height - 0.15, 0.07, metals[index], wall.x + rib, wall.height / 2, wall.z + side * (wall.depth / 2 + 0.025));
        }
        box(wall.width + 0.08, 0.09, wall.depth + 0.08, metals[index], wall.x, wall.height, wall.z);
      } else box(wall.width + 0.05, 0.08, wall.depth + 0.05, material('#ccc3aa'), wall.x, wall.height, wall.z);
    });
    const iron = material('#475855', { metalness: 0.6 });
    for (const side of [-1, 1]) {
      for (let post = -12; post <= 12; post += 2) box(0.07, 1.7, 0.07, iron, post, 0.85, side * 10.25);
      for (const height of [0.4, 1.1, 1.7]) box(24, 0.025, 0.025, iron, 0, height, side * 10.25);
      for (let post = -10; post <= 10; post += 2) box(0.07, 1.7, 0.07, iron, side * 12.3, 0.85, post);
      for (const height of [0.4, 1.1, 1.7]) box(0.025, 0.025, 20, iron, side * 12.3, height, 0);
    }
    const trunk = material('#77614b');
    const leaf = material('#566f46');
    for (const [positionX, positionZ] of [[-16, -9], [-16, 4], [16, -8], [16, 10], [2, -15], [-9, 15]]) {
      box(0.38, 2.5, 0.38, trunk, positionX, 1.25, positionZ);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 2), leaf);
      crown.position.set(positionX, 3.5, positionZ); crown.scale.y = 1.2; crown.castShadow = true; scene.add(crown);
    }
    const building = material('#b7b3a2');
    for (const positionX of [-20, -11, 0, 12, 22]) {
      const height = 4 + Math.random() * 4;
      box(7, height, 5, building, positionX, height / 2, -21);
      for (let floor = 1.5; floor < height; floor += 1.8) for (const windowX of [-2, 0, 2]) box(1, 0.9, 0.04, material('#586f74', { metalness: 0.4, roughness: 0.3 }), positionX + windowX, floor, -18.47);
    }
    function avatar(color, number) {
      const group = new THREE.Group();
      function part(width, height, depth, surface, positionX, positionY, positionZ) {
        const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(width / 2, Math.max(0.01, height - width), 6, 10), surface);
        mesh.scale.z = depth / width;
        mesh.position.set(positionX, positionY, positionZ); mesh.castShadow = true; group.add(mesh); return mesh;
      }
      const skin = material('#c79e7b');
      const shirt = material(color);
      const pants = material('#303b40');
      part(0.48, 0.6, 0.28, shirt, 0, 1.05, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), skin);
      head.position.y = 1.56; head.castShadow = true; group.add(head);
      part(0.35, 0.11, 0.32, material('#393b32'), 0, 1.72, -0.02);
      const limbs = [part(0.15, 0.55, 0.18, pants, -0.14, 0.43, 0), part(0.15, 0.55, 0.18, pants, 0.14, 0.43, 0), part(0.13, 0.55, 0.14, skin, -0.33, 1, 0), part(0.13, 0.55, 0.14, skin, 0.33, 1, 0)];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.055, 8, 36), new THREE.MeshBasicMaterial({ color: '#f1c976' }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.1; group.add(ring);
      const labelCanvas = document.createElement('canvas'); labelCanvas.width = 128; labelCanvas.height = 64;
      const labelContext = labelCanvas.getContext('2d');
      labelContext.fillStyle = '#20332deb'; labelContext.beginPath(); labelContext.roundRect(10, 6, 108, 50, 16); labelContext.fill();
      labelContext.fillStyle = color; labelContext.font = 'bold 34px sans-serif'; labelContext.textAlign = 'center'; labelContext.fillText(`P${number}`, 64, 43);
      const labelTexture = new THREE.CanvasTexture(labelCanvas);
      labelTexture.colorSpace = THREE.SRGBColorSpace;
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture, depthTest: false, depthWrite: false }));
      label.position.y = 2.45; label.scale.set(1.6, 0.8, 1); label.renderOrder = 10; group.add(label);
      scene.add(group);
      return { group, limbs, ring };
    }
    const avatars = [avatar('#d6a24e', 1), avatar('#68b6ba', 2)];
    const resources = new Set();
    scene.traverse(object => { if (object.geometry) resources.add(object.geometry); if (object.material) { resources.add(object.material); if (object.material.map) resources.add(object.material.map); } });
    resources.add(groundTexture);
    window.playverse.cleanup(() => resources.forEach(resource => resource.dispose()));
    function sizing() {
      const width = stage.clientWidth; const height = stage.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.set(camera.aspect < 1.5 ? 15 : 13, camera.aspect < 1.5 ? 28 : 25, camera.aspect < 1.5 ? 26 : 23);
      camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    }
    resize = new ResizeObserver(sizing); resize.observe(stage); sizing();
    function move(slotIndex, player, delta) {
      const direction = controls.direction(mode === 'online' ? 0 : slotIndex);
      if (mode === 'online') {
        const alternate = controls.direction(1);
        direction.x ||= alternate.x; direction.z ||= alternate.z;
      }
      const length = Math.hypot(direction.x, direction.z) || 1;
      const sprint = controls.pressed.has(slotIndex === 1 && mode === 'local' ? 'Enter' : 'Shift') || controls.pressed.has(' ');
      const speed = sprint ? 8 : 5.5;
      movePlayer(player, direction.x / length * speed * delta, direction.z / length * speed * delta);
    }
    function tick(now) {
      if (disposed) return;
      const delta = Math.min(0.05, (now - previous) / 1000); previous = now;
      if (mode === 'local' && state.winner === null && !document.hidden) {
        simulationTime += delta * 1000;
        advanceTag(state, simulationTime);
        state.players.forEach((player, index) => move(index, player, delta));
        const [first, second] = state.players;
        if (simulationTime - state.lastTag > 1700 && Math.hypot(first.x - second.x, first.z - second.z) < 1.15) { state.it = 1 - state.it; state.lastTag = simulationTime; }
      } else if (mode === 'online') {
        if (joined && state.winner === null) move(slot, predicted, delta);
        if (lobby.connected && now - lastPoll > 300 && !networkBusy) {
          lastPoll = now; networkBusy = true; sentPosition = { x: predicted.x, z: predicted.z };
          lobby.send(joined ? 'move' : 'sync', joined ? sentPosition : {}).finally(() => { networkBusy = false; });
        }
      }
      const positions = state.players.map((player, index) => mode === 'online' && index === slot ? predicted : player);
      avatars.forEach((avatar, index) => {
        const target = positions[index];
        const previousX = avatar.group.position.x; const previousZ = avatar.group.position.z;
        const blend = mode === 'online' && index !== slot ? Math.min(1, delta * 12) : 1;
        avatar.group.position.x += (target.x - previousX) * blend;
        avatar.group.position.z += (target.z - previousZ) * blend;
        const dx = avatar.group.position.x - previousX; const dz = avatar.group.position.z - previousZ;
        const moving = Math.hypot(dx, dz) > 0.003;
        if (moving) avatar.group.rotation.y = Math.atan2(dx, dz);
        avatar.limbs.forEach((limb, limbIndex) => limb.rotation.x = moving ? Math.sin(now * 0.017 + (limbIndex % 2) * Math.PI) * 0.55 : 0);
        avatar.group.position.y = moving ? Math.abs(Math.sin(now * 0.017)) * 0.06 : 0;
        avatar.ring.visible = state.started && state.it === index;
      });
      if (state.started) {
        const time = mode === 'local' ? simulationTime : Date.now() + offset;
        const seconds = Math.max(0, Math.ceil((state.started + 60000 - time) / 1000));
        clock.textContent = state.winner !== null ? state.winner === 'draw' ? 'Draw! New round?' : `Player ${state.winner + 1} wins!` : `${seconds}s · Player ${state.it + 1} is IT`;
        state.scores.forEach((score, index) => wrapper.querySelector(`[data-p${index + 1}]`).textContent = `P${index + 1}${mode === 'online' && index === slot ? ' (you)' : ''} · ${(score / 1000).toFixed(1)}s tagged`);
        if (mode === 'online' && joined && state.winner === null && Date.now() + offset - state.players[1 - slot].seen > 8000) clock.textContent = 'Friend disconnected · round continues';
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  } catch {
    if (disposed) return;
    stage.innerHTML = '<div class="stage-error"><strong>3D graphics are unavailable on this device.</strong><p>Enable WebGL or hardware acceleration and reopen TAG Yard.<br>Four in a Row and the other arcade games do not require WebGL.</p></div>';
    wrapper.querySelectorAll('[data-local], [data-online]').forEach(button => button.disabled = true);
  }
}
