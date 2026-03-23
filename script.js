// ═══════════════════════════════════════════════════════
//  SUPER CLAUDE BROS  –  Complete Platformer Engine
// ═══════════════════════════════════════════════════════

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

// ── Responsive canvas ─────────────────────────────────
function resizeCanvas() {
  const maxW = Math.min(window.innerWidth - 16, 800);
  const scale = maxW / 800;
  canvas.width  = 800;
  canvas.height = 450;
  canvas.style.width  = maxW + 'px';
  canvas.style.height = (450 * scale) + 'px';
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ── Constants ─────────────────────────────────────────
const GRAVITY    = 0.55;
const JUMP_FORCE = -13;
const SPEED      = 4;
const TILE       = 40;

// ── State ─────────────────────────────────────────────
let state        = 'menu';   // menu | playing | dead | win | gameover
let score        = 0;
let coins        = 0;
let lives        = 3;
let gameTimer    = 300;
let timerTick    = 0;
let cameraX      = 0;
let particles    = [];
let floatTexts   = [];

// ── Input ─────────────────────────────────────────────
const keys = {};
const mobileKeys = { left: false, right: false, jump: false };

document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'ArrowUp') e.preventDefault();
  if (e.code === 'KeyR') restartGame();
});
document.addEventListener('keyup',  e => { keys[e.code] = false; });

// Mobile buttons
document.getElementById('btn-left').addEventListener('touchstart',  e => { e.preventDefault(); mobileKeys.left  = true;  });
document.getElementById('btn-left').addEventListener('touchend',    e => { e.preventDefault(); mobileKeys.left  = false; });
document.getElementById('btn-right').addEventListener('touchstart', e => { e.preventDefault(); mobileKeys.right = true;  });
document.getElementById('btn-right').addEventListener('touchend',   e => { e.preventDefault(); mobileKeys.right = false; });
document.getElementById('btn-jump').addEventListener('touchstart',  e => { e.preventDefault(); mobileKeys.jump  = true;  });
document.getElementById('btn-jump').addEventListener('touchend',    e => { e.preventDefault(); mobileKeys.jump  = false; });

document.getElementById('start-btn').addEventListener('click', startGame);

// ── Helper: input check ───────────────────────────────
const isLeft  = () => keys['ArrowLeft']  || keys['KeyA'] || mobileKeys.left;
const isRight = () => keys['ArrowRight'] || keys['KeyD'] || mobileKeys.right;
const isJump  = () => keys['Space'] || keys['ArrowUp'] || keys['KeyW'] || mobileKeys.jump;

// ══════════════════════════════════════════════════════
//  LEVEL DATA
// ══════════════════════════════════════════════════════

const LEVEL_WIDTH = 6400;  // pixels

// Platform list: { x, y, w, h, type }
// types: 'ground' | 'brick' | 'question' | 'pipe' | 'cloud'
function buildLevel() {
  const plats = [];
  const enemyData = [];
  const coinData  = [];

  // ── Ground (with gaps) ──────────────────────────────
  const groundSegments = [
    [0, 2200], [2400, 3200], [3400, 4600], [4800, LEVEL_WIDTH]
  ];
  for (const [start, end] of groundSegments) {
    for (let x = start; x < end; x += TILE) {
      plats.push({ x, y: 410, w: TILE, h: 40, type: 'ground' });
    }
  }

  // ── Brick rows & question blocks ────────────────────
  const bricks = [
    // x, y, count, type
    [200, 290, 1, 'question'],
    [280, 290, 3, 'brick'],
    [360, 290, 1, 'question'],
    [440, 290, 3, 'brick'],
    [520, 290, 1, 'question'],
    [700, 250, 5, 'brick'],
    [700, 170, 1, 'question'],
    [900, 290, 1, 'question'],
    [1100, 290, 4, 'brick'],
    [1180, 290, 1, 'question'],
    [1380, 250, 5, 'brick'],
    [1600, 290, 1, 'question'],
    [1680, 290, 1, 'question'],
    [1760, 290, 1, 'question'],
    [1840, 290, 1, 'question'],
    [2000, 250, 3, 'brick'],
    [2600, 290, 4, 'brick'],
    [2700, 210, 1, 'question'],
    [2900, 290, 1, 'question'],
    [3000, 250, 3, 'brick'],
    [3500, 290, 5, 'brick'],
    [3600, 210, 1, 'question'],
    [4000, 290, 3, 'brick'],
    [4200, 250, 4, 'brick'],
    [4900, 290, 1, 'question'],
    [5000, 250, 5, 'brick'],
    [5200, 290, 2, 'brick'],
    [5500, 290, 1, 'question'],
  ];

  for (const [bx, by, count, type] of bricks) {
    for (let i = 0; i < count; i++) {
      plats.push({ x: bx + i * TILE, y: by, w: TILE, h: TILE, type,
                   hit: false, coinLeft: type === 'question' ? 1 : 0 });
    }
  }

  // ── Pipes ────────────────────────────────────────────
  const pipes = [
    [500, 370, 2], [900, 330, 3], [1300, 370, 2],
    [2700, 370, 2], [3100, 330, 3], [4000, 370, 2],
    [4600, 330, 3], [5300, 370, 2], [5800, 330, 3],
  ];
  for (const [px, py, height] of pipes) {
    for (let i = 0; i < height; i++) {
      plats.push({ x: px, y: py - i * TILE + TILE, w: TILE * 2, h: TILE, type: i === 0 ? 'pipe-top' : 'pipe-body' });
    }
  }

  // ── Staircase near end ───────────────────────────────
  for (let s = 0; s < 8; s++) {
    for (let r = 0; r <= s; r++) {
      plats.push({ x: 6000 + s * TILE, y: 410 - r * TILE, w: TILE, h: TILE, type: 'stair' });
    }
  }

  // ── Coins ─────────────────────────────────────────────
  const coinRows = [
    [300, 250, 4], [800, 210, 3], [1200, 250, 5], [1700, 250, 3],
    [2100, 210, 4], [2650, 250, 3], [3050, 210, 5], [3600, 250, 3],
    [4100, 210, 4], [4950, 250, 3], [5100, 210, 5], [5600, 250, 4],
  ];
  for (const [cx, cy, count] of coinRows) {
    for (let i = 0; i < count; i++) {
      coinData.push({ x: cx + i * 40, y: cy, collected: false });
    }
  }

  // ── Enemies ────────────────────────────────────────────
  const enemyPositions = [
    [600, 'goomba'], [850, 'goomba'], [1000, 'koopa'], [1250, 'goomba'],
    [1450, 'koopa'], [1700, 'goomba'], [1900, 'goomba'], [2050, 'koopa'],
    [2650, 'goomba'], [2800, 'koopa'], [3000, 'goomba'], [3200, 'goomba'],
    [3500, 'koopa'], [3800, 'goomba'], [4100, 'koopa'], [4400, 'goomba'],
    [4700, 'goomba'], [5000, 'koopa'], [5200, 'goomba'], [5500, 'koopa'],
    [5700, 'goomba'], [5900, 'goomba'],
  ];
  for (const [ex, type] of enemyPositions) {
    enemyData.push({ x: ex, y: 370, w: 32, h: 32, vx: -1, vy: 0, type,
                     dead: false, squished: false, squishTimer: 0, onGround: false });
  }

  // ── Flag pole (at ~x=6320) ────────────────────────────
  const flagPole = { x: 6320, y: 90, w: 8, h: 320 };

  return { plats, enemyData, coinData, flagPole };
}

let level = buildLevel();
let { plats, enemyData: enemies, coinData: coinItems, flagPole } = level;

// ══════════════════════════════════════════════════════
//  PLAYER
// ══════════════════════════════════════════════════════
const player = {
  x: 80, y: 200, w: 30, h: 38,
  vx: 0, vy: 0,
  onGround: false,
  jumpLock: false,
  dir: 1,          // 1=right, -1=left
  running: false,
  runFrame: 0,
  runTimer: 0,
  invincible: 0,   // frames of invincibility after hit
  big: false,
  dead: false,
};

function resetPlayer() {
  player.x = 80; player.y = 200;
  player.vx = 0; player.vy = 0;
  player.onGround = false; player.jumpLock = false;
  player.dead = false; player.invincible = 0;
  player.dir = 1; player.runFrame = 0;
}

// ══════════════════════════════════════════════════════
//  PARTICLES & FLOAT TEXTS
// ══════════════════════════════════════════════════════
function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 / count) * i;
    particles.push({
      x, y,
      vx: Math.cos(angle) * (2 + Math.random() * 3),
      vy: Math.sin(angle) * (2 + Math.random() * 3),
      life: 40, maxLife: 40,
      size: 4 + Math.random() * 4,
      color
    });
  }
}

function spawnFloatText(x, y, text, color = '#ffd700') {
  floatTexts.push({ x, y, text, color, life: 60, vy: -1.2 });
}

// ══════════════════════════════════════════════════════
//  COLLISION HELPERS
// ══════════════════════════════════════════════════════
function rectOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

function resolvePlayerPlatform(p, plat) {
  const overlapX = Math.min(p.x + p.w, plat.x + plat.w) - Math.max(p.x, plat.x);
  const overlapY = Math.min(p.y + p.h, plat.y + plat.h) - Math.max(p.y, plat.y);

  if (overlapX <= 0 || overlapY <= 0) return false;

  if (overlapX < overlapY) {
    // Side collision
    if (p.x < plat.x) p.x = plat.x - p.w;
    else              p.x = plat.x + plat.w;
    p.vx = 0;
  } else {
    // Vertical collision
    if (p.y < plat.y) {
      // Landing on top
      p.y = plat.y - p.h;
      p.vy = 0;
      p.onGround = true;
      return 'top';
    } else {
      // Hit from below
      p.y = plat.y + plat.h;
      p.vy = Math.abs(p.vy) * 0.3;
      return 'bottom';
    }
  }
  return true;
}

// ══════════════════════════════════════════════════════
//  GAME LOGIC UPDATE
// ══════════════════════════════════════════════════════
let jumpPressedLastFrame = false;

function update() {
  if (state !== 'playing') return;

  // ── Timer countdown ───────────────────────────────
  timerTick++;
  if (timerTick >= 60) { timerTick = 0; gameTimer = Math.max(0, gameTimer - 1); }
  if (gameTimer === 0) killPlayer();

  // ── Player movement ───────────────────────────────
  const leftPressed  = isLeft();
  const rightPressed = isRight();
  const jumpPressed  = isJump();

  if (leftPressed)  { player.vx = -SPEED; player.dir = -1; player.running = true; }
  else if (rightPressed) { player.vx = SPEED;  player.dir  =  1; player.running = true; }
  else { player.vx *= 0.75; player.running = false; }

  if (jumpPressed && !jumpPressedLastFrame && player.onGround) {
    player.vy = JUMP_FORCE;
    player.onGround = false;
    spawnParticles(player.x + player.w / 2, player.y + player.h, '#ffffff', 5);
  }
  jumpPressedLastFrame = jumpPressed;

  // ── Run animation ─────────────────────────────────
  if (player.running && player.onGround) {
    player.runTimer++;
    if (player.runTimer > 8) { player.runTimer = 0; player.runFrame = (player.runFrame + 1) % 3; }
  } else if (!player.running) { player.runFrame = 0; }

  // ── Physics ───────────────────────────────────────
  player.vy   += GRAVITY;
  player.y    += player.vy;
  player.x    += player.vx;
  player.onGround = false;

  // Clamp left
  if (player.x < 0) player.x = 0;

  // ── Platform collisions ───────────────────────────
  for (const plat of plats) {
    if (!rectOverlap(player, plat)) continue;
    const result = resolvePlayerPlatform(player, plat);
    if (result === 'bottom' && (plat.type === 'brick' || plat.type === 'question')) {
      hitBlock(plat);
    }
  }

  // ── Pit death ─────────────────────────────────────
  if (player.y > 500) killPlayer();

  // ── Coin pickup ───────────────────────────────────
  for (const coin of coinItems) {
    if (coin.collected) continue;
    if (rectOverlap(player, { x: coin.x, y: coin.y, w: 20, h: 20 })) {
      coin.collected = true;
      coins++;
      score += 100;
      spawnFloatText(coin.x, coin.y, '+100');
      spawnParticles(coin.x + 10, coin.y + 10, '#ffd700', 6);
    }
  }

  // ── Enemy update & collisions ─────────────────────
  for (const enemy of enemies) {
    if (enemy.dead) {
      if (enemy.squished) {
        enemy.squishTimer--;
        if (enemy.squishTimer <= 0) enemy.dead = true, enemy.remove = true;
      }
      continue;
    }

    // Move
    enemy.vy += GRAVITY;
    enemy.x  += enemy.vx;
    enemy.y  += enemy.vy;
    enemy.onGround = false;

    // Platform collision for enemies
    for (const plat of plats) {
      if (!rectOverlap(enemy, plat)) continue;
      const ovX = Math.min(enemy.x+enemy.w, plat.x+plat.w) - Math.max(enemy.x, plat.x);
      const ovY = Math.min(enemy.y+enemy.h, plat.y+plat.h) - Math.max(enemy.y, plat.y);
      if (ovX <= 0 || ovY <= 0) continue;
      if (ovX < ovY) { enemy.vx *= -1; if (enemy.x < plat.x) enemy.x = plat.x - enemy.w; else enemy.x = plat.x + plat.w; }
      else {
        if (enemy.y < plat.y) { enemy.y = plat.y - enemy.h; enemy.vy = 0; enemy.onGround = true; }
        else { enemy.y = plat.y + plat.h; enemy.vy = 0; }
      }
    }

    // Edge detection – turn around
    const frontX = enemy.vx > 0 ? enemy.x + enemy.w + 4 : enemy.x - 4;
    let onEdge = true;
    for (const plat of plats) {
      if (plat.type === 'question' || plat.type === 'brick') continue;
      if (frontX >= plat.x && frontX <= plat.x + plat.w &&
          Math.abs((enemy.y + enemy.h) - plat.y) < 8) { onEdge = false; break; }
    }
    if (onEdge && enemy.onGround) enemy.vx *= -1;

    // Out of bounds
    if (enemy.y > 500) { enemy.dead = true; enemy.remove = true; continue; }

    // Player ↔ enemy
    if (player.invincible > 0) { player.invincible--; continue; }
    if (!rectOverlap(player, enemy)) continue;

    const playerBottom = player.y + player.h;
    const enemyTop     = enemy.y + 6;

    if (playerBottom <= enemyTop + 10 && player.vy > 0) {
      // Stomp!
      squishEnemy(enemy);
      player.vy = -8;
      score += enemy.type === 'koopa' ? 200 : 100;
      spawnFloatText(enemy.x, enemy.y, enemy.type === 'koopa' ? '+200' : '+100');
    } else {
      // Player takes damage
      if (!player.dead) { killPlayer(); }
    }
  }

  // Remove marked enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].remove) enemies.splice(i, 1);
  }

  // ── Flag pole check ───────────────────────────────
  if (rectOverlap(player, { x: flagPole.x, y: flagPole.y, w: flagPole.w + TILE, h: flagPole.h + TILE })) {
    winGame();
  }

  // ── Camera ────────────────────────────────────────
  const targetCamX = player.x - canvas.width / 2 + player.w / 2;
  cameraX = Math.max(0, Math.min(targetCamX, LEVEL_WIDTH - canvas.width));

  // ── Particles & float texts ───────────────────────
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy;
    p.vy += 0.15;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const t = floatTexts[i];
    t.y += t.vy; t.life--;
    if (t.life <= 0) floatTexts.splice(i, 1);
  }

  updateHUD();
}

// ══════════════════════════════════════════════════════
//  BLOCK HIT
// ══════════════════════════════════════════════════════
function hitBlock(plat) {
  if (plat.hit) return;
  if (plat.type === 'question') {
    plat.hit = true;
    plat.type = 'hit-block';
    coins++;
    score += 100;
    spawnFloatText(plat.x + TILE / 2, plat.y, '+100 🪙');
    spawnParticles(plat.x + TILE / 2, plat.y, '#ffd700', 10);
  } else if (plat.type === 'brick') {
    plat.hit = true;
    score += 50;
    spawnParticles(plat.x + TILE / 2, plat.y + TILE / 2, '#c8820a', 8);
    spawnFloatText(plat.x + TILE / 2, plat.y, '+50');
    // Remove brick
    const idx = plats.indexOf(plat);
    if (idx !== -1) setTimeout(() => plats.splice(idx, 1), 50);
  }
}

// ══════════════════════════════════════════════════════
//  ENEMY SQUISH
// ══════════════════════════════════════════════════════
function squishEnemy(enemy) {
  enemy.dead = true;
  enemy.squished = true;
  enemy.squishTimer = 30;
  enemy.remove = false;
  spawnParticles(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, '#8B4513', 6);
}

// ══════════════════════════════════════════════════════
//  KILL PLAYER / WIN / RESTART
// ══════════════════════════════════════════════════════
function killPlayer() {
  if (player.dead) return;
  player.dead = true;
  player.vy   = -12;
  lives--;
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#e52222', 12);
  setTimeout(() => {
    if (lives <= 0) showOverlay('GAME OVER', 'Press R to Restart', false);
    else            showOverlay('YOU DIED', `Lives: ${lives}  Press R`, false);
    state = lives <= 0 ? 'gameover' : 'dead';
  }, 1200);
}

function winGame() {
  if (state === 'win') return;
  state = 'win';
  score += gameTimer * 50;
  setTimeout(() => showOverlay('YOU WIN! 🎉', `Score: ${score}  Press R`, true), 800);
}

function restartGame() {
  if (state === 'menu') return;
  const rebuild = buildLevel();
  plats     = rebuild.plats;
  enemies   = rebuild.enemyData;
  coinItems = rebuild.coinData;
  flagPole  = rebuild.flagPole;
  particles = []; floatTexts = [];
  score = 0; coins = 0; gameTimer = 300; timerTick = 0; cameraX = 0;
  if (state === 'gameover') lives = 3;
  resetPlayer();
  hideOverlay();
  state = 'playing';
}

function startGame() {
  lives = 3; score = 0; coins = 0; gameTimer = 300;
  resetPlayer();
  hideOverlay();
  state = 'playing';
}

function showOverlay(title, sub, isWin) {
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-sub').textContent   = sub;
  document.getElementById('overlay-controls').style.display = 'none';
  document.getElementById('start-btn').textContent = isWin ? '▶ PLAY AGAIN' : '▶ TRY AGAIN';
  document.getElementById('start-btn').onclick = restartGame;
  document.getElementById('overlay').classList.remove('hidden');
}

function hideOverlay() {
  document.getElementById('overlay').classList.add('hidden');
  document.getElementById('overlay-controls').style.display = 'flex';
}

function updateHUD() {
  document.getElementById('score-display').textContent = String(score).padStart(6, '0');
  document.getElementById('coin-display').textContent  = '×' + String(coins).padStart(2, '0');
  document.getElementById('lives-display').textContent = '♥ ' + lives;
  document.getElementById('timer-display').textContent = gameTimer;
}

// ══════════════════════════════════════════════════════
//  DRAWING
// ══════════════════════════════════════════════════════

// Pixel-art palette
const C = {
  sky:       '#5c94fc',
  skyFar:    '#3d6dea',
  ground1:   '#c84c0c',
  ground2:   '#8b3408',
  brickA:    '#c84c0c',
  brickB:    '#a83408',
  brickLine: '#7a2400',
  questionY: '#f0a000',
  questionD: '#c07800',
  hitBlock:  '#888',
  pipeG1:    '#00a000',
  pipeG2:    '#007000',
  pipeDark:  '#004000',
  stairBr:   '#c84c0c',
  coinY:     '#ffd700',
  coinO:     '#c8a000',
  playerR:   '#e52222',
  playerSkin:'#ffd0a0',
  playerBlue:'#2222cc',
  playerBrn: '#8B4513',
  goombaBr:  '#8b4000',
  goombaD:   '#5a2800',
  koopaG:    '#228b22',
  koopaY:    '#ffd700',
  flag:      '#e52222',
  pole:      '#888',
  cloud:     '#fffbe6',
  cloudSh:   '#ddd8c4',
  bg1:       '#5c94fc',
  bg2:       '#6aafff',
};

// Decorative clouds (parallax)
const bgClouds = [];
for (let i = 0; i < 12; i++) {
  bgClouds.push({ x: i * 600 + Math.random() * 200, y: 40 + Math.random() * 80,
                  w: 80 + Math.random() * 60, speed: 0.3 + Math.random() * 0.2 });
}

// Hills decoration
const bgHills = [];
for (let i = 0; i < 10; i++) {
  bgHills.push({ x: i * 700 + Math.random() * 200, r: 80 + Math.random() * 60 });
}

// ── Draw sky gradient ─────────────────────────────────
function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#3d6dea');
  grad.addColorStop(1, '#5c94fc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Hills (parallax)
  ctx.fillStyle = '#4a8f00';
  for (const h of bgHills) {
    const sx = h.x - cameraX * 0.3;
    ctx.beginPath();
    ctx.ellipse(sx % (LEVEL_WIDTH + 200), 420, h.r, h.r * 0.6, 0, Math.PI, 0);
    ctx.fill();
  }

  // Clouds (parallax)
  for (const cl of bgClouds) {
    const cx2 = (cl.x - cameraX * 0.2 + LEVEL_WIDTH * 2) % (LEVEL_WIDTH + 400);
    drawCloud(cx2, cl.y, cl.w);
  }
}

function drawCloud(x, y, w) {
  ctx.fillStyle = C.cloud;
  ctx.beginPath(); ctx.ellipse(x,      y+10, w*0.35, 18, 0, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x+w*0.3,y,    w*0.30, 22, 0, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x+w*0.6,y+8,  w*0.28, 18, 0, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x+w*0.2,y+20, w*0.55, 12, 0, 0, Math.PI*2); ctx.fill();
}

// ── Draw a single tile ────────────────────────────────
function drawTile(plat, sx) {
  const { y, w, h, type, hit } = plat;
  ctx.save();
  ctx.translate(sx, y);

  if (type === 'ground') {
    // Top row: grassy brick
    ctx.fillStyle = '#4da832';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillStyle = C.ground1;
    ctx.fillRect(0, 10, w, h - 10);
    // Brick lines
    ctx.strokeStyle = C.ground2;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(w, 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w/2, 10); ctx.lineTo(w/2, h); ctx.stroke();
  } else if (type === 'brick') {
    ctx.fillStyle = C.brickA;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = C.brickLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w-2, h-2);
    ctx.beginPath(); ctx.moveTo(0, h/2); ctx.lineTo(w, h/2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w/2, 0); ctx.lineTo(w/2, h/2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w/4*3, h/2); ctx.lineTo(w/4*3, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w/4, h/2); ctx.lineTo(w/4, h); ctx.stroke();
  } else if (type === 'question') {
    // Gold block with ?
    ctx.fillStyle = C.questionY;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.questionD;
    ctx.fillRect(0, h-4, w, 4);
    ctx.fillRect(w-4, 0, 4, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('?', w/2, h - 8);
  } else if (type === 'hit-block') {
    ctx.fillStyle = C.hitBlock;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w-2, h-2);
  } else if (type === 'pipe-top') {
    ctx.fillStyle = C.pipeG1;
    ctx.fillRect(-3, 0, w+6, h);
    ctx.fillStyle = C.pipeG2;
    ctx.fillRect(4, 0, w-2, h);
    ctx.fillStyle = C.pipeDark;
    ctx.fillRect(-3, 0, 5, h);
    ctx.fillRect(w+0, 0, 5, h);
  } else if (type === 'pipe-body') {
    ctx.fillStyle = C.pipeG2;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.pipeG1;
    ctx.fillRect(4, 0, w/3, h);
    ctx.fillStyle = C.pipeDark;
    ctx.fillRect(0, 0, 3, h);
    ctx.fillRect(w-3, 0, 3, h);
  } else if (type === 'stair') {
    ctx.fillStyle = C.stairBr;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = C.ground2;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, w, h);
  }

  ctx.restore();
}

// ── Draw player ───────────────────────────────────────
function drawPlayer() {
  if (player.dead && player.y > 500) return;
  if (player.invincible > 0 && Math.floor(player.invincible / 4) % 2 === 0) return;

  const sx = player.x - cameraX;
  const sy = player.y;
  const flip = player.dir === -1;

  ctx.save();
  if (flip) {
    ctx.translate(sx + player.w, sy);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(sx, sy);
  }

  const w = player.w, h = player.h;
  const frame = player.runFrame;

  // Hat
  ctx.fillStyle = C.playerR;
  ctx.fillRect(4, 0, w-4, 10);
  ctx.fillRect(0, 6, w, 5);

  // Hair & face
  ctx.fillStyle = C.playerBrn;
  ctx.fillRect(4, 3, 10, 6);
  ctx.fillStyle = C.playerSkin;
  ctx.fillRect(4, 10, w-4, 10);

  // Eye
  ctx.fillStyle = '#000';
  ctx.fillRect(w-8, 14, 4, 4);

  // Moustache
  ctx.fillStyle = C.playerBrn;
  ctx.fillRect(4, 20, 14, 3);

  // Body
  ctx.fillStyle = C.playerBlue;
  ctx.fillRect(2, 20, w-2, 14);

  // Overall buttons
  ctx.fillStyle = C.playerR;
  ctx.fillRect(8, 22, 5, 5);
  ctx.fillRect(18, 22, 5, 5);

  // Legs (animated)
  ctx.fillStyle = C.playerBlue;
  if (!player.onGround) {
    // Jumping pose
    ctx.fillRect(0,  h-16, 12, 16);
    ctx.fillRect(14, h-10, 12, 10);
  } else if (frame === 0) {
    ctx.fillRect(2,  h-16, 12, 16);
    ctx.fillRect(16, h-16, 12, 16);
  } else if (frame === 1) {
    ctx.fillRect(2,  h-16, 12, 16);
    ctx.fillRect(16, h-10, 12, 10);
  } else {
    ctx.fillRect(2,  h-10, 12, 10);
    ctx.fillRect(16, h-16, 12, 16);
  }

  // Shoes
  ctx.fillStyle = '#3a1a00';
  if (!player.onGround) {
    ctx.fillRect(-2, h-6, 14, 6);
    ctx.fillRect(12, h-3, 14, 3);
  } else {
    ctx.fillRect(0,  h-6, 14, 6);
    ctx.fillRect(14, h-6, 14, 6);
  }

  ctx.restore();
}

// ── Draw enemies ──────────────────────────────────────
function drawEnemies() {
  for (const e of enemies) {
    const sx = e.x - cameraX;
    if (sx < -60 || sx > canvas.width + 60) continue;

    ctx.save();
    ctx.translate(sx, e.y);

    if (e.squished) {
      // Squished goomba
      ctx.fillStyle = C.goombaBr;
      ctx.fillRect(0, e.h - 8, e.w, 8);
      ctx.restore(); continue;
    }

    if (e.type === 'goomba') {
      // Body
      ctx.fillStyle = C.goombaBr;
      ctx.fillRect(2, 8, e.w-4, e.h-8);
      // Head
      ctx.beginPath();
      ctx.arc(e.w/2, 10, e.w/2-2, 0, Math.PI*2);
      ctx.fill();
      // Feet
      const legOffset = Math.round(Date.now() / 200) % 2 === 0 ? 2 : -2;
      ctx.fillStyle = C.goombaD;
      ctx.fillRect(0, e.h-8, 10, 8);
      ctx.fillRect(e.w-10, e.h-8, 10, 8);
      // Eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(4, 6, 6, 6);
      ctx.fillRect(e.w-10, 6, 6, 6);
      ctx.fillStyle = '#000';
      ctx.fillRect(7, 8, 3, 3);
      ctx.fillRect(e.w-7, 8, 3, 3);
      // Eyebrows (angry)
      ctx.strokeStyle = C.goombaD;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, 5); ctx.lineTo(10, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.w-4, 5); ctx.lineTo(e.w-10, 7); ctx.stroke();
    } else if (e.type === 'koopa') {
      // Shell
      ctx.fillStyle = C.koopaG;
      ctx.beginPath();
      ctx.ellipse(e.w/2, e.h/2+4, e.w/2-2, e.h/2-2, 0, 0, Math.PI*2);
      ctx.fill();
      // Shell pattern
      ctx.strokeStyle = C.koopaY;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.w/2, 4); ctx.lineTo(e.w/2, e.h-4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, e.h/2+4); ctx.lineTo(e.w-4, e.h/2+4); ctx.stroke();
      // Head
      ctx.fillStyle = C.koopaG;
      ctx.beginPath();
      ctx.ellipse(e.w/2, 8, 10, 9, 0, 0, Math.PI*2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(e.w/2-8, 4, 5, 5);
      ctx.fillStyle = '#000';
      ctx.fillRect(e.w/2-7, 5, 3, 3);
      // Feet
      ctx.fillStyle = '#e8c050';
      ctx.fillRect(2, e.h-8, 10, 8);
      ctx.fillRect(e.w-12, e.h-8, 10, 8);
    }

    ctx.restore();
  }
}

// ── Draw coins ────────────────────────────────────────
function drawCoins() {
  const t = Date.now() / 400;
  for (const coin of coinItems) {
    if (coin.collected) continue;
    const sx = coin.x - cameraX;
    if (sx < -30 || sx > canvas.width + 30) continue;

    const pulse = Math.abs(Math.sin(t + coin.x * 0.01)) * 0.4 + 0.6;
    const cw = 18 * pulse;

    ctx.save();
    ctx.translate(sx + 10, coin.y + 10);

    // Outer ring
    ctx.beginPath();
    ctx.ellipse(0, 0, cw/2, 10, 0, 0, Math.PI*2);
    ctx.fillStyle = C.coinY;
    ctx.fill();

    // Inner shine
    ctx.beginPath();
    ctx.ellipse(-2, -2, cw/4, 5, 0, 0, Math.PI*2);
    ctx.fillStyle = '#fff8';
    ctx.fill();

    ctx.restore();
  }
}

// ── Draw flag pole ────────────────────────────────────
function drawFlagPole() {
  const sx = flagPole.x - cameraX;
  if (sx < -60 || sx > canvas.width + 60) return;

  // Pole
  ctx.fillStyle = C.pole;
  ctx.fillRect(sx + flagPole.w/2 - 4, flagPole.y, 8, flagPole.h);

  // Flag
  ctx.fillStyle = C.flag;
  ctx.beginPath();
  ctx.moveTo(sx + flagPole.w/2 + 4, flagPole.y);
  ctx.lineTo(sx + flagPole.w/2 + 44, flagPole.y + 18);
  ctx.lineTo(sx + flagPole.w/2 + 4, flagPole.y + 36);
  ctx.closePath();
  ctx.fill();

  // Ball on top
  ctx.fillStyle = C.coinY;
  ctx.beginPath();
  ctx.arc(sx + flagPole.w/2, flagPole.y, 10, 0, Math.PI*2);
  ctx.fill();
}

// ── Particles & float texts ───────────────────────────
function drawEffects() {
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - cameraX - p.size/2, p.y - p.size/2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  ctx.save();
  for (const t of floatTexts) {
    const alpha = t.life / 60;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = t.color;
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x - cameraX, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ══════════════════════════════════════════════════════
//  MAIN RENDER
// ══════════════════════════════════════════════════════
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();

  // Tiles
  for (const plat of plats) {
    const sx = plat.x - cameraX;
    if (sx + plat.w < -10 || sx > canvas.width + 10) continue;
    drawTile(plat, sx);
  }

  drawFlagPole();
  drawCoins();
  drawEnemies();
  drawPlayer();
  drawEffects();

  // Dead player still falls
  if (player.dead) {
    player.vy += GRAVITY;
    player.y  += player.vy;
  }

  // Timer flash
  if (gameTimer <= 30 && state === 'playing') {
    const flash = Math.round(Date.now() / 300) % 2 === 0;
    document.getElementById('timer-display').style.color = flash ? '#ff4444' : '#ffd700';
  }
}

// ══════════════════════════════════════════════════════
//  GAME LOOP
// ══════════════════════════════════════════════════════
function gameLoop() {
  update();
  render();
  requestAnimationFrame(gameLoop);
}

// ── Init ──────────────────────────────────────────────
document.getElementById('overlay').classList.remove('hidden');
updateHUD();
gameLoop();
