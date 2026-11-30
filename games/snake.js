window.playverse.register({
  id: 'snake',
  name: 'Snake',
  cat: 'Arcade',
  featured: 3,
  bg: 'linear-gradient(140deg,#a8c98c,#426b50)',
  tag: 'NEW · Classic',
  desc: 'Eat apples, grow longer, and avoid crashing into yourself.',
  instructions: 'Use the arrow keys or WASD to move. Eat apples to grow. Avoid walls and your own tail.',
  controls: 'Arrow keys / WASD · Swipe on mobile',
  action: 'START',
  emoji: '🐍'
}, (parent) => {
  let size = 20, cells = 20, snake, direction, next, food, score, timer, alive;
  parent.innerHTML = `
    <div style="text-align:center;color:inherit">
      <h2>🐍 Snake</h2>
      <p>Score: <b id="snake-score">0</b></p>
      <canvas id="snake-board" width="400" height="400"
        style="width:min(100%,400px);background:#172b27;border:3px solid #8ab68a;border-radius:12px;touch-action:none"></canvas>
      <p id="snake-message">Press Start to play</p>
      <button id="snake-start">START / RESTART</button>
      <div style="margin:12px">
        <button data-dir="up">⬆️</button><br>
        <button data-dir="left">⬅️</button>
        <button data-dir="down">⬇️</button>
        <button data-dir="right">➡️</button>
      </div>
    </div>`;
  const canvas = parent.querySelector('#snake-board');
  const ctx = canvas.getContext('2d');
  const scoreEl = parent.querySelector('#snake-score');
  const message = parent.querySelector('#snake-message');
  const dirs = {
    up:{x:0,y:-1}, down:{x:0,y:1},
    left:{x:-1,y:0}, right:{x:1,y:0}
  };
  function placeFood() {
    do {
      food = {x:Math.floor(Math.random()*cells),y:Math.floor(Math.random()*cells)};
    } while (snake.some(p=>p.x===food.x && p.y===food.y));
  }
  function draw() {
    ctx.fillStyle='#172b27'; ctx.fillRect(0,0,400,400);
    ctx.fillStyle='#e9bd68'; ctx.fillRect(food.x*size+3,food.y*size+3,14,14);
    snake.forEach((p,i)=>{
      ctx.fillStyle=i===0?'#b9e58c':'#75b77b';
      ctx.fillRect(p.x*size+1,p.y*size+1,18,18);
    });
  }
  function end() {
    alive=false; clearInterval(timer);
    message.textContent='Game over! Final score: '+score;
  }
  function step() {
    direction=next;
    const head={x:snake[0].x+direction.x,y:snake[0].y+direction.y};
    if(head.x<0||head.y<0||head.x>=cells||head.y>=cells||
       snake.some((p,i)=>i>0&&p.x===head.x&&p.y===head.y)) return end();
    snake.unshift(head);
    if(head.x===food.x&&head.y===food.y){
      score+=10; scoreEl.textContent=score; placeFood();
    } else snake.pop();
    draw();
  }
  function setDirection(name) {
    const d=dirs[name];
    if(d && !(d.x===-direction.x&&d.y===-direction.y)) next=d;
  }
  function start() {
    clearInterval(timer);
    snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];
    direction={x:1,y:0}; next=direction; score=0; alive=true;
    scoreEl.textContent='0'; message.textContent='Good luck!';
    placeFood(); draw(); timer=setInterval(step,130);
  }
  const keyHandler=e=>{
    const keys={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',
      ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
    if(keys[e.key]) { e.preventDefault(); setDirection(keys[e.key]); }
  };
  window.addEventListener('keydown',keyHandler);
  parent.querySelector('#snake-start').addEventListener('click',start);
  parent.querySelectorAll('[data-dir]').forEach(b=>
    b.addEventListener('click',()=>setDirection(b.dataset.dir)));
  let touchX=0,touchY=0;
  canvas.addEventListener('touchstart',e=>{
    touchX=e.touches[0].clientX; touchY=e.touches[0].clientY;
  },{passive:true});
  canvas.addEventListener('touchend',e=>{
    const dx=e.changedTouches[0].clientX-touchX;
    const dy=e.changedTouches[0].clientY-touchY;
    if(Math.abs(dx)>Math.abs(dy)) setDirection(dx>0?'right':'left');
    else setDirection(dy>0?'down':'up');
  },{passive:true});
  const cleanup=()=>{alive=false;clearInterval(timer);window.removeEventListener('keydown',keyHandler);};
  return cleanup;
});
