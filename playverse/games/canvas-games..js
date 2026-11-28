import { inputControls } from './input.js';

export function startCanvasGame(parent, game) {
  document.querySelector('.modal-box').classList.add('wide-game');
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `<p class="arcade-intro">${game.instructions}</p><div class="game-hud"><span data-score>Ready to play</span><span data-status role="status">${game.name}</span></div><div class="game-stage"><canvas width="900" height="500" tabindex="0" aria-label="${game.name} game canvas"></canvas></div><div class="arcade-toolbar"><button class="game-action" data-play>Play / Restart</button><button class="pill soft" data-pause disabled>Pause</button></div><div data-controls></div><p class="controls-help">${game.controls} · Touch buttons work too.</p>`;
  parent.appendChild(wrapper);
  const canvas = wrapper.querySelector('canvas');
  const context = canvas.getContext('2d');
  const score = wrapper.querySelector('[data-score]');
  const status = wrapper.querySelector('[data-status]');
  const pause = wrapper.querySelector('[data-pause]');
  const controls = inputControls(wrapper.querySelector('[data-controls]'), 1, game.action);
  const controller = new AbortController();
  let frame;
  let previous = performance.now();
  let state = 'ready';
  let engine;
  let elapsed = 0;
  function finish(text) { state = 'over'; status.textContent = text; pause.disabled = true; }
  const tools = {
    context, canvas, controls, finish,
    score(text) { score.textContent = text; },
    status(text) { status.textContent = text; },
    get elapsed() { return elapsed; },
  };
  const factories = { drift: driftGame, orbit: orbitGame, rooftop: rooftopGame, breaker: breakerGame };
  function restart() {
    elapsed = 0; state = 'playing'; engine = factories[game.id](tools);
    pause.disabled = false; pause.textContent = 'Pause'; status.textContent = 'Go!'; canvas.focus();
  }
  function togglePause() {
    if (!['playing', 'paused'].includes(state)) return;
    state = state === 'playing' ? 'paused' : 'playing';
    pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
    status.textContent = state === 'paused' ? 'Paused' : 'Go!';
  }
  wrapper.querySelector('[data-play]').onclick = restart;
  pause.onclick = togglePause;
  canvas.addEventListener('pointerdown', event => {
    if (state === 'ready' || state === 'over') restart();
    const rect = canvas.getBoundingClientRect();
    engine.pointer?.((event.clientX - rect.left) / rect.width * 900, (event.clientY - rect.top) / rect.height * 500);
  }, { signal: controller.signal });
  canvas.addEventListener('pointermove', event => {
    if (event.buttons || game.id === 'breaker') {
      const rect = canvas.getBoundingClientRect();
      engine?.pointer?.((event.clientX - rect.left) / rect.width * 900, (event.clientY - rect.top) / rect.height * 500);
    }
  }, { signal: controller.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') togglePause(); }, { signal: controller.signal });
  engine = factories[game.id](tools);
  function tick(now) {
    const delta = Math.min(0.035, (now - previous) / 1000); previous = now;
    if (state === 'playing') { elapsed += delta; engine.update(delta); }
    engine.draw();
    if (state !== 'playing') {
      context.fillStyle = '#13232cbd'; context.fillRect(0, 0, 900, 500);
      context.textAlign = 'center'; context.fillStyle = '#e9ecdc'; context.font = 'bold 30px Georgia';
      context.fillText(state === 'ready' ? game.name : state === 'paused' ? 'Take a breather' : 'Round complete', 450, 223);
      context.font = '16px "Segoe UI", sans-serif';
      context.fillText(state === 'ready' ? 'Press Play or tap the arena to begin' : state === 'paused' ? 'Press Resume when you’re ready' : status.textContent, 450, 260);
      context.textAlign = 'left';
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  window.playverse.cleanup(() => { cancelAnimationFrame(frame); controls.dispose(); controller.abort(); });
}

function direction(controls) {
  const first = controls.direction(); const second = controls.direction(1);
  return { x: first.x || second.x, z: first.z || second.z };
}

function driftGame(tools) {
  const { context, controls } = tools;
  const car = { x: 450, y: 403, angle: 0, speed: 0 };
  let laps = 0; let checkpoint = 0; let sparks = [];
  const gates = [{ x: 780, y: 250 }, { x: 450, y: 95 }, { x: 120, y: 250 }, { x: 450, y: 405 }];
  function track(positionX, positionY) { const radius = Math.hypot((positionX - 450) / 345, (positionY - 250) / 165); return radius > 0.68 && radius < 1.2; }
  return {
    update(delta) {
      const input = direction(controls);
      const accelerate = input.z < 0 || controls.pressed.has(' ');
      car.speed += (accelerate ? 150 : input.z > 0 ? -190 : -65) * delta;
      car.speed = Math.max(0, Math.min(230, car.speed));
      car.angle += input.x * (0.45 + car.speed / 90) * delta;
      car.x += Math.cos(car.angle) * car.speed * delta;
      car.y += Math.sin(car.angle) * car.speed * delta;
      if (!track(car.x, car.y)) {
        car.speed *= Math.pow(0.965, delta * 60);
        if (car.speed > 25) sparks.push({ x: car.x, y: car.y, life: 0.5 });
      }
      car.x = Math.max(30, Math.min(870, car.x)); car.y = Math.max(25, Math.min(475, car.y));
      if (Math.hypot(car.x - gates[checkpoint].x, car.y - gates[checkpoint].y) < 86) {
        checkpoint = (checkpoint + 1) % 4;
        if (checkpoint === 0) laps++;
      }
      sparks.forEach(spark => spark.life -= delta); sparks = sparks.filter(spark => spark.life > 0);
      tools.score(`Lap ${Math.min(3, laps + 1)}/3 · ${Math.round(car.speed)} km/h`);
      tools.status(`${Math.max(0, 90 - tools.elapsed).toFixed(1)}s left`);
      if (laps >= 3) tools.finish(`Three laps in ${tools.elapsed.toFixed(1)} seconds!`);
      else if (tools.elapsed >= 90) tools.finish(`Time up · ${laps} laps completed. Follow the amber checkpoints.`);
    },
    draw() {
      context.fillStyle = '#68725d'; context.fillRect(0, 0, 900, 500);
      context.fillStyle = '#394747'; context.beginPath(); context.ellipse(450, 250, 414, 198, 0, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#879072'; context.beginPath(); context.ellipse(450, 250, 235, 112, 0, 0, Math.PI * 2); context.fill();
      context.strokeStyle = '#b0b39b'; context.lineWidth = 2; context.setLineDash([17, 19]); context.beginPath(); context.ellipse(450, 250, 325, 155, 0, 0, Math.PI * 2); context.stroke(); context.setLineDash([]);
      context.fillStyle = '#9ca78c'; context.font = 'bold 30px Georgia'; context.textAlign = 'center'; context.fillText('CARGO CIRCUIT', 450, 258); context.textAlign = 'left';
      for (const [positionX, positionY] of [[44, 30], [760, 24], [52, 450], [720, 450]]) {
        context.fillStyle = '#ad7758'; context.fillRect(positionX, positionY, 102, 23); context.fillStyle = '#8c5d48';
        for (let stripe = positionX + 7; stripe < positionX + 100; stripe += 9) context.fillRect(stripe, positionY, 2, 23);
      }
      const gate = gates[checkpoint]; context.strokeStyle = '#ead58d'; context.lineWidth = 5; context.beginPath(); context.arc(gate.x, gate.y, 29, 0, Math.PI * 2); context.stroke();
      sparks.forEach(spark => { context.fillStyle = '#d7ac6599'; context.fillRect(spark.x, spark.y, 3, 3); });
      context.save(); context.translate(car.x, car.y); context.rotate(car.angle);
      context.fillStyle = '#15232355'; context.fillRect(-18, -8, 40, 21);
      context.fillStyle = '#1d272b'; for (const [positionX, positionY] of [[-12, -12], [11, -12], [-12, 8], [11, 8]]) context.fillRect(positionX, positionY, 8, 5);
      context.fillStyle = '#e3b264'; context.fillRect(-19, -10, 38, 20); context.fillStyle = '#384f55'; context.fillRect(-4, -8, 13, 16);
      context.fillStyle = '#eee4b9'; context.fillRect(16, -8, 3, 4); context.fillRect(16, 4, 3, 4); context.restore();
    },
  };
}

function orbitGame(tools) {
  const { context, controls } = tools;
  const ship = { x: 450, y: 250, health: 3, shield: 0 };
  let drones = []; let bullets = []; let particles = []; let gems = [];
  let kills = 0; let collected = 0; let fire = 0; let spawn = 0; let aim = { x: 450, y: 0 };
  let pulseCooldown = 0; let pulseTime = 0; let previousPulse = false;
  const stars = Array.from({ length: 100 }, () => ({ x: Math.random() * 900, y: Math.random() * 500, radius: Math.random() * 1.5 }));
  return {
    pointer(positionX, positionY) { aim = { x: positionX, y: positionY }; },
    update(delta) {
      const input = direction(controls); const length = Math.hypot(input.x, input.z) || 1;
      ship.x = Math.max(18, Math.min(882, ship.x + input.x / length * 215 * delta));
      ship.y = Math.max(18, Math.min(482, ship.y + input.z / length * 215 * delta));
      ship.shield = Math.max(0, ship.shield - delta);
      pulseCooldown = Math.max(0, pulseCooldown - delta); pulseTime = Math.max(0, pulseTime - delta);
      const pulse = controls.takePress(' ') || controls.pressed.has(' ');
      if (pulse && !previousPulse && pulseCooldown <= 0) {
        pulseCooldown = 5; pulseTime = 0.6; ship.shield = Math.max(ship.shield, 1);
        drones.forEach(drone => {
          const distance = Math.hypot(drone.x - ship.x, drone.y - ship.y) || 1;
          if (distance < 150) { drone.x += (drone.x - ship.x) / distance * 100; drone.y += (drone.y - ship.y) / distance * 100; }
        });
      }
      previousPulse = pulse;
      spawn -= delta; fire -= delta;
      if (spawn <= 0) {
        const edge = Math.floor(Math.random() * 4);
        drones.push({ x: edge === 0 ? -10 : edge === 1 ? 910 : Math.random() * 900, y: edge === 2 ? -10 : edge === 3 ? 510 : Math.random() * 500, radius: 12 + Math.random() * 5 });
        spawn = Math.max(0.23, 1.1 - tools.elapsed / 90);
      }
      if (fire <= 0) {
        const nearest = drones.reduce((best, drone) => !best || Math.hypot(drone.x - ship.x, drone.y - ship.y) < Math.hypot(best.x - ship.x, best.y - ship.y) ? drone : best, null);
        const target = nearest || aim; const distance = Math.hypot(target.x - ship.x, target.y - ship.y) || 1;
        bullets.push({ x: ship.x, y: ship.y, vx: (target.x - ship.x) / distance * 460, vy: (target.y - ship.y) / distance * 460, life: 2 });
        fire = Math.max(0.11, 0.3 - collected * 0.01);
      }
      bullets.forEach(bullet => { bullet.x += bullet.vx * delta; bullet.y += bullet.vy * delta; bullet.life -= delta; });
      drones.forEach(drone => {
        const distance = Math.hypot(ship.x - drone.x, ship.y - drone.y) || 1;
        const speed = 55 + tools.elapsed * 0.7;
        drone.x += (ship.x - drone.x) / distance * speed * delta; drone.y += (ship.y - drone.y) / distance * speed * delta;
        if (distance < drone.radius + 12 && !ship.shield) { ship.health--; ship.shield = 1.6; drone.dead = true; }
        bullets.forEach(bullet => {
          if (!drone.dead && bullet.life > 0 && Math.hypot(drone.x - bullet.x, drone.y - bullet.y) < drone.radius + 4) {
            drone.dead = true; bullet.life = 0; kills++; gems.push({ x: drone.x, y: drone.y });
            for (let piece = 0; piece < 7; piece++) particles.push({ x: drone.x, y: drone.y, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.5) * 180, life: 0.6 });
          }
        });
      });
      gems = gems.filter(gem => { if (Math.hypot(gem.x - ship.x, gem.y - ship.y) < 22) { collected++; return false; } return true; });
      if (gems.length > 100) gems.shift();
      drones = drones.filter(drone => !drone.dead); bullets = bullets.filter(bullet => bullet.life > 0);
      particles.forEach(particle => { particle.x += particle.vx * delta; particle.y += particle.vy * delta; particle.life -= delta; }); particles = particles.filter(particle => particle.life > 0);
      tools.score(`Hull ${ship.health}/3 · Salvage ${collected} · Drones ${kills}`);
      tools.status(`Survive ${Math.max(0, 60 - Math.floor(tools.elapsed))}s · Pulse ${pulseCooldown > 0 ? Math.ceil(pulseCooldown) + 's' : 'ready'}`);
      if (ship.health <= 0) tools.finish(`Ship lost after ${tools.elapsed.toFixed(1)}s · ${collected} salvage recovered`);
      else if (tools.elapsed >= 60) tools.finish(`Sector cleared! ${collected} salvage · ${kills} drones destroyed`);
    },
    draw() {
      context.fillStyle = '#14212b'; context.fillRect(0, 0, 900, 500);
      context.fillStyle = '#a3b7b3'; stars.forEach(star => { context.globalAlpha = 0.3 + star.radius / 3; context.fillRect(star.x, star.y, star.radius, star.radius); }); context.globalAlpha = 1;
      context.strokeStyle = '#3e59614d'; context.lineWidth = 28; context.beginPath(); context.arc(760, 450, 150, 0, Math.PI * 2); context.stroke();
      gems.forEach(gem => { context.fillStyle = '#d9df9c'; context.beginPath(); context.moveTo(gem.x, gem.y - 5); context.lineTo(gem.x + 5, gem.y); context.lineTo(gem.x, gem.y + 5); context.lineTo(gem.x - 5, gem.y); context.fill(); });
      drones.forEach(drone => { context.fillStyle = '#c57867'; context.beginPath(); context.arc(drone.x, drone.y, drone.radius, 0, Math.PI * 2); context.fill(); context.strokeStyle = '#e0a894'; context.lineWidth = 2; context.stroke(); context.fillStyle = '#3b3b3d'; context.fillRect(drone.x - 5, drone.y - 4, 10, 8); });
      context.fillStyle = '#e2dca5'; bullets.forEach(bullet => { context.beginPath(); context.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2); context.fill(); });
      particles.forEach(particle => { context.globalAlpha = particle.life; context.fillRect(particle.x, particle.y, 3, 3); }); context.globalAlpha = 1;
      if (pulseTime > 0) {
        context.strokeStyle = '#bfd9ac'; context.globalAlpha = pulseTime / 0.6; context.lineWidth = 3;
        context.beginPath(); context.arc(ship.x, ship.y, 22 + (0.6 - pulseTime) * 240, 0, Math.PI * 2); context.stroke(); context.globalAlpha = 1;
      }
      context.save(); context.translate(ship.x, ship.y);
      context.fillStyle = ship.shield && Math.floor(ship.shield * 10) % 2 ? '#ffffff77' : '#81bdbd';
      context.beginPath(); context.moveTo(0, -17); context.lineTo(14, 13); context.lineTo(0, 7); context.lineTo(-14, 13); context.closePath(); context.fill();
      context.fillStyle = '#d9b578'; context.fillRect(-4, 11, 8, 8 + Math.random() * 5); context.restore();
    },
  };
}

function rooftopGame(tools) {
  const { context, controls } = tools;
  const platforms = [{ x: 0, y: 395, width: 300 }, { x: 365, y: 360, width: 210 }, { x: 650, y: 325, width: 180 }, { x: 895, y: 375, width: 240 }, { x: 1210, y: 325, width: 160 }, { x: 1450, y: 285, width: 210 }, { x: 1730, y: 340, width: 225 }, { x: 2040, y: 300, width: 230 }, { x: 2350, y: 350, width: 210 }, { x: 2630, y: 315, width: 330 }];
  const coins = platforms.slice(1).map(platform => ({ x: platform.x + platform.width / 2, y: platform.y - 55, taken: false }));
  const player = { x: 75, y: 370, vx: 0, vy: 0, grounded: false };
  let camera = 0; let lives = 3; let points = 0; let checkpoint = 75; let checkpointY = 370; let jumpHeld = false; let coyote = 0; let jumps = 0;
  return {
    update(delta) {
      const input = direction(controls);
      const jumping = controls.pressed.has(' ') || input.z < 0;
      const jumpTap = [' ', 'w', 'ArrowUp'].map(key => controls.takePress(key)).some(Boolean);
      player.vx += (input.x * 250 - player.vx) * Math.min(1, delta * 11);
      coyote = player.grounded ? 0.1 : Math.max(0, coyote - delta);
      if ((jumpTap || (jumping && !jumpHeld)) && (coyote > 0 || jumps < 2)) { player.vy = jumps === 0 ? -445 : -380; player.grounded = false; coyote = 0; jumps++; }
      jumpHeld = jumping;
      const previousY = player.y;
      player.vy += 1050 * delta; player.x += player.vx * delta; player.y += player.vy * delta;
      player.x = Math.max(12, player.x);
      player.grounded = false;
      platforms.forEach(platform => {
        if (player.vy >= 0 && player.x > platform.x - 10 && player.x < platform.x + platform.width + 10 && previousY + 23 <= platform.y + 2 && player.y + 23 >= platform.y) {
          player.y = platform.y - 23; player.vy = 0; player.grounded = true; jumps = 0;
          if (platform.x > checkpoint) { checkpoint = platform.x + 25; checkpointY = platform.y - 23; }
        }
      });
      coins.forEach(coin => { if (!coin.taken && Math.hypot(coin.x - player.x, coin.y - player.y) < 30) { coin.taken = true; points++; } });
      if (player.y > 560) {
        lives--; player.x = checkpoint; player.y = checkpointY; player.vy = 0; player.vx = 0; jumps = 0;
        if (lives <= 0) tools.finish(`Out of lives · ${points}/${coins.length} rooftop tokens. Try using your double jump!`);
      }
      camera = Math.max(0, Math.min(2140, player.x - 300));
      tools.score(`Lives ${lives} · Tokens ${points}/${coins.length}`);
      tools.status(`${Math.min(100, Math.floor(player.x / 2880 * 100))}% across the city`);
      if (player.x > 2870) tools.finish(`Delivery complete in ${tools.elapsed.toFixed(1)}s · ${points}/${coins.length} tokens!`);
    },
    draw() {
      const sky = context.createLinearGradient(0, 0, 0, 500); sky.addColorStop(0, '#b7c6c5'); sky.addColorStop(1, '#e9d6b1'); context.fillStyle = sky; context.fillRect(0, 0, 900, 500);
      context.fillStyle = '#e4d9b8'; context.beginPath(); context.arc(740 - camera * 0.03, 80, 43, 0, Math.PI * 2); context.fill();
      for (let building = 0; building < 26; building++) {
        const x = building * 125 - camera * 0.3; const height = 90 + Math.sin(building * 4) * 65;
        context.fillStyle = '#80949466'; context.fillRect(x, 360 - height, 95, 300);
        context.fillStyle = '#d5d2b770'; for (let row = 0; row < 5; row++) for (let column = 0; column < 3; column++) context.fillRect(x + 12 + column * 23, 380 - height + row * 27, 10, 14);
      }
      context.save(); context.translate(-camera, 0);
      platforms.forEach((platform, index) => {
        context.fillStyle = index % 2 ? '#6a7c7d' : '#7c776a'; context.fillRect(platform.x, platform.y, platform.width, 520 - platform.y);
        context.fillStyle = '#a3ada2'; context.fillRect(platform.x - 3, platform.y, platform.width + 6, 9);
        context.fillStyle = '#455b61'; for (let column = 18; column < platform.width - 15; column += 35) context.fillRect(platform.x + column, platform.y + 35, 18, 31);
        context.fillStyle = '#889486'; context.fillRect(platform.x + platform.width - 60, platform.y - 19, 34, 19);
      });
      coins.filter(coin => !coin.taken).forEach(coin => { context.fillStyle = '#f0d697'; context.beginPath(); context.arc(coin.x, coin.y, 9, 0, Math.PI * 2); context.fill(); context.strokeStyle = '#ad8a50'; context.lineWidth = 2; context.stroke(); });
      context.fillStyle = '#394647'; context.fillRect(2890, 230, 4, 85); context.fillStyle = '#d7e4a3'; context.fillRect(2894, 230, 40, 24);
      context.save(); context.translate(player.x, player.y);
      context.fillStyle = '#d0a783'; context.beginPath(); context.arc(0, -17, 8, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#b7604a'; context.fillRect(-9, -9, 18, 21);
      context.fillStyle = '#343f42'; const stride = player.grounded ? Math.sin(tools.elapsed * 18) * Math.abs(player.vx) / 60 : 6;
      context.fillRect(-8 - stride / 2, 12, 6, 11); context.fillRect(2 + stride / 2, 12, 6, 11);
      context.fillStyle = '#d8bd75'; context.fillRect(-14, -5, 6, 16); context.restore(); context.restore();
    },
  };
}

function breakerGame(tools) {
  const { context, controls } = tools;
  let paddle = 450; let lives = 3; let score = 0; let launched = false; let priorAction = false; let combo = 0;
  const ball = { x: 450, y: 435, vx: 170, vy: -270 };
  const bricks = Array.from({ length: 50 }, (_, index) => ({ x: 70 + index % 10 * 77, y: 55 + Math.floor(index / 10) * 32, health: index < 20 ? 2 : 1, dead: false }));
  return {
    pointer(positionX) { paddle = Math.max(55, Math.min(845, positionX)); launched = true; },
    update(delta) {
      const input = direction(controls); paddle = Math.max(55, Math.min(845, paddle + input.x * 480 * delta));
      const action = controls.takePress(' ') || controls.pressed.has(' ');
      if (action && !priorAction) launched = true;
      priorAction = action;
      if (!launched) { ball.x = paddle; ball.y = 432; tools.status('Tap the arena or press Space to serve'); }
      else {
        const previousX = ball.x; const previousY = ball.y;
        ball.x += ball.vx * delta; ball.y += ball.vy * delta;
        if (ball.x < 11 || ball.x > 889) { ball.vx *= -1; ball.x = Math.max(11, Math.min(889, ball.x)); }
        if (ball.y < 12) { ball.vy = Math.abs(ball.vy); ball.y = 12; }
        if (ball.vy > 0 && previousY < 438 && ball.y >= 432 && ball.y <= 455 && Math.abs(ball.x - paddle) < 64) {
          ball.y = 431; ball.vx = (ball.x - paddle) * 5.2; ball.vy = -Math.sqrt(Math.max(35000, 140000 - ball.vx * ball.vx)); combo = 0;
        }
        for (const brick of bricks) {
          if (brick.dead || ball.x < brick.x - 9 || ball.x > brick.x + 78 || ball.y < brick.y - 9 || ball.y > brick.y + 33) continue;
          if (previousX < brick.x - 8 || previousX > brick.x + 77) ball.vx *= -1;
          else { ball.vy *= -1; ball.y = previousY < brick.y ? brick.y - 10 : brick.y + 34; }
          brick.health--; if (!brick.health) { brick.dead = true; score += 10 + combo * 3; combo++; } else score += 3;
          break;
        }
        if (ball.y > 510) { lives--; launched = false; ball.vx = 170; ball.vy = -270; if (!lives) tools.finish(`Score ${score} · ${bricks.filter(brick => brick.dead).length}/50 prisms cleared`); }
      }
      tools.score(`Score ${score} · Lives ${lives} · Combo ${combo}`);
      if (launched) tools.status(`${bricks.filter(brick => !brick.dead).length} prisms remaining`);
      if (bricks.every(brick => brick.dead)) tools.finish(`All prisms cleared! Score ${score} in ${tools.elapsed.toFixed(1)}s`);
    },
    draw() {
      context.fillStyle = '#243339'; context.fillRect(0, 0, 900, 500);
      context.strokeStyle = '#35464a'; context.lineWidth = 1;
      for (let line = 0; line < 900; line += 45) { context.beginPath(); context.moveTo(line, 0); context.lineTo(line, 500); context.stroke(); }
      const colors = ['#be8270', '#d4a577', '#d4c68b', '#91b7a1', '#83acb5'];
      bricks.filter(brick => !brick.dead).forEach(brick => {
        context.fillStyle = '#111e2755'; context.fillRect(brick.x + 3, brick.y + 4, 69, 24);
        context.fillStyle = colors[Math.floor((brick.y - 55) / 32)]; context.fillRect(brick.x, brick.y, 69, 24);
        context.fillStyle = '#ffffff40'; context.fillRect(brick.x, brick.y, 69, 3);
        if (brick.health > 1) { context.fillStyle = '#354441'; context.fillRect(brick.x + 31, brick.y + 9, 7, 7); }
      });
      context.fillStyle = '#d7e3b2'; context.fillRect(paddle - 55, 444, 110, 12); context.fillStyle = '#7c968b'; context.fillRect(paddle - 55, 454, 110, 4);
      context.fillStyle = '#ece7cf'; context.beginPath(); context.arc(ball.x, ball.y, 9, 0, Math.PI * 2); context.fill();
    },
  };
}
