import './snake.js';

import { startTag } from './tag.js';
import { startConnect, startLights } from './boards.js';
import { startCanvasGame } from './canvas-games.js';

function artwork(kind) {
  const drawings = {
    tag: '<path d="M15 61 49 42l37 17-35 24z" fill="#b9b7a4"/><path d="M19 45 41 33l22 10v22L41 76 19 65z" fill="#b87b61"/><path d="m41 33 22 10-22 12-22-10z" fill="#d69e79"/><path d="M41 55v21M27 49v20M34 52v21M51 50v21" stroke="#794f40" stroke-width="2"/><circle cx="76" cy="43" r="5" fill="#dbba99"/><path d="m75 50-8 12 12 6m-7-12 12 3M74 67l-3 12m8-12 8 5" stroke="#e4bd6c" stroke-width="5" fill="none"/>',
    drift: '<ellipse cx="50" cy="52" rx="40" ry="28" fill="#455450"/><ellipse cx="50" cy="52" rx="23" ry="13" fill="#80917a"/><ellipse cx="50" cy="52" rx="32" ry="20" stroke="#cbd0ad" fill="none" stroke-dasharray="5 5"/><g transform="rotate(-25 63 73)"><rect x="46" y="66" width="34" height="15" rx="4" fill="#e4b65f"/><rect x="57" y="68" width="11" height="11" fill="#385257"/></g>',
    rooftop: '<path d="M10 65h23v29H10zm32-18h23v47H42zm34-16h17v63H76z" fill="#526e6c"/><path d="M8 65h27m5-18h28m6-16h21" stroke="#bfd0b4" stroke-width="4"/><circle cx="56" cy="17" r="5" fill="#dfb391"/><path d="m53 23-8 13 13 6m-9-14 13 2m-9 12-13 7m18-7 6 10" stroke="#dd986e" stroke-width="5" fill="none"/><circle cx="82" cy="16" r="4" fill="#e6d19c"/>',
    orbit: '<circle cx="77" cy="28" r="20" stroke="#9cbaa944" stroke-width="8" fill="none"/><path d="m49 22 20 50-20-9-20 9z" fill="#a1d0c9"/><path d="m43 71 6 17 6-17" fill="#dfb578"/><circle cx="20" cy="26" r="8" fill="#c78a76"/><path d="M14 26h12M20 20v12" stroke="#694c4a"/>',
    breaker: '<g fill="#dbb783"><rect x="12" y="17" width="22" height="12" rx="2"/><rect x="39" y="17" width="22" height="12" rx="2"/><rect x="66" y="17" width="22" height="12" rx="2"/></g><g fill="#a3c4ad"><rect x="12" y="34" width="22" height="12" rx="2"/><rect x="39" y="34" width="22" height="12" rx="2"/></g><path d="m67 66 11-13" stroke="#eee3c5" stroke-width="2" stroke-dasharray="3 3"/><circle cx="64" cy="69" r="5" fill="#f0e4bc"/><rect x="29" y="82" width="43" height="6" rx="3" fill="#ccdca9"/>',
    connect: '<rect x="13" y="15" width="74" height="73" rx="9" fill="#294c60"/><g fill="#dcb56b"><circle cx="26" cy="74" r="7"/><circle cx="42" cy="58" r="7"/><circle cx="58" cy="42" r="7"/><circle cx="74" cy="26" r="7"/></g><g fill="#79b6b8"><circle cx="42" cy="74" r="7"/><circle cx="58" cy="74" r="7"/><circle cx="58" cy="58" r="7"/><circle cx="74" cy="74" r="7"/></g>',
    lights: '<g fill="#d8e4ae"><rect x="16" y="16" width="19" height="19" rx="4"/><rect x="40" y="16" width="19" height="19" rx="4"/><rect x="40" y="40" width="19" height="19" rx="4"/><rect x="64" y="64" width="19" height="19" rx="4"/></g><g fill="#3c5650"><rect x="64" y="16" width="19" height="19" rx="4"/><rect x="16" y="40" width="19" height="19" rx="4"/><rect x="64" y="40" width="19" height="19" rx="4"/><rect x="16" y="64" width="19" height="19" rx="4"/><rect x="40" y="64" width="19" height="19" rx="4"/></g>',
  };
  return `<svg class="art-icon" viewBox="0 0 100 100" aria-hidden="true">${drawings[kind]}</svg>`;
}

const additions = [
  { id: 'tag', name: 'TAG Yard', cat: 'Action', multiplayer: true, featured: 3, bg: 'linear-gradient(140deg,#a6bbb0,#607b72)', tag: 'NEW · 3D multiplayer', desc: 'A sunlit 3D chase. Online rooms or two players on one device.', start: startTag },
  { id: 'drift', name: 'Cargo Drift', cat: 'Arcade', featured: 2, bg: 'linear-gradient(140deg,#b9c3a1,#788e79)', tag: 'NEW · Racing', desc: 'Master tight turns and race three laps against the clock.', instructions: 'Three laps. Ninety seconds. Follow the amber checkpoints around the cargo circuit. Grass slows you down—steer early.', controls: 'W / up to accelerate · A/D or left/right to steer · S / down to brake', action: 'THROTTLE', start: startCanvasGame },
  { id: 'rooftop', name: 'Rooftop Relay', cat: 'Action', featured: 2, bg: 'linear-gradient(140deg,#e1ceb0,#a4b5aa)', tag: 'NEW · Platformer', desc: 'Double-jump across city rooftops and deliver the final package.', Rooftop Relay,instructions: 'Cross ten rooftops, collect delivery tokens, and reach the green flag. Three lives and rooftop checkpoints keep the adventure moving.', controls: 'A/D or left/right to run · Space, W, or up to jump · Release and press again for a double jump', action: 'JUMP', start: startCanvasGame },
  { id: 'orbit', name: 'Orbit Salvage', cat: 'Action', featured: 2, bg: 'linear-gradient(140deg,#4b6875,#203b48)', tag: 'NEW · Survival', desc: 'Dodge a drone swarm and salvage upgrades in a 60-second mission.', instructions: 'Survive a minute in a drone-infested sector. Your ship automatically targets nearby enemies. Collect salvage diamonds to increase your firing rate. Use a defensive pulse to repel nearby drones; it recharges in five seconds.',, controls: 'WASD or arrows to move · Space for a defensive pulse · Auto-aim and auto-fire are always on', action: 'PULSE', start: startCanvasGame },
  { id: 'connect', name: 'Four in a Row', cat: 'Puzzle', multiplayer: true, featured: 2, bg: 'linear-gradient(140deg,#b3cbd0,#6f94a2)', tag: 'NEW · Local + online', desc: 'Drop discs, set traps, and challenge a friend with a room code.', start: startConnect },
  { id: 'breaker', name: 'Prism Breaker', cat: 'Arcade', featured: 2, bg: 'linear-gradient(140deg,#acc6b9,#627f7f)', tag: 'NEW · Skill', desc: 'Angle your shots and build combos through reinforced prisms.', instructions: 'Clear fifty prisms with three lives. Dark-centered prisms need two hits. Rebounds off the paddle edges change your angle; consecutive hits build a combo.', controls: 'A/D or left/right to move · Mouse / touch to aim · Space to serve', action: 'SERVE', start: startCanvasGame },
  { id: 'lights', name: 'Switchyard Lights', cat: 'Puzzle', featured: 2, bg: 'linear-gradient(140deg,#a2b895,#58796c)', tag: 'NEW · Brain teaser', desc: 'Untangle a solvable power-grid puzzle with undo and hints.', start: startLights },
];
for (const game of additions) {
  window.playverse.register({ ...game, emoji: artwork(game.id) }, (parent, selected) => {
    const started = game.start(parent, selected);
    if (started?.catch) started.catch(() => {
      const error = document.createElement('p'); error.textContent = 'This game could not start. Close it and try again.'; parent.appendChild(error);
    });
  });
}
