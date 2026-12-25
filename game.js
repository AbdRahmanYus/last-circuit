// The main game: player, pawns, shooting, waves and menus.

// Numbers you can change to adjust how the game feels.
const PLAYER_SPEED = 250;       // pixels per second
const PLAYER_HEALTH = 100;
const PLAYER_RADIUS = 14;
const MONSTER_RADIUS = 11;
const SHOT_DELAY = 0.45;        // seconds between shots
const SHOT_RANGE = 260;
const SHOT_SPREAD = 0.2;        // angle between extra shots, in radians
const BULLET_SPEED = 500;
const WAVE_BREAK = 2;           // seconds of rest between waves
const WAVE_HEAL = 25;
const HIT_DELAY = 0.7;          // seconds before the same monster can hit again
const SAFE_TIME = 0.25;         // seconds you cannot be hit again after a hit
const DASH_TIME = 0.18;         // seconds a dash lasts
const DASH_BOOST = 3.5;         // how many times faster you move while dashing
const DASH_WAIT = 2.5;          // seconds before you can dash again
const STICK_SIZE = 40;          // how far the thumb can move from the stick centre
const FULL_SPEED_PUSH = 0.5;    // share of STICK_SIZE that already gives full speed

// Each upgrade changes one number in "stats". "allowed" stops it growing forever.
const UPGRADES = [
  { name: "Attack faster", allowed: () => stats.shotDelay > 0.14, apply: () => { stats.shotDelay *= 0.82; } },
  { name: "Stronger shots", allowed: () => true, apply: () => { stats.damage += 1; } },
  { name: "One more shot", allowed: () => stats.shots < 5, apply: () => { stats.shots += 1; } },
  { name: "Move faster", allowed: () => stats.speed < 340, apply: () => { stats.speed *= 1.1; } },
  { name: "Longer range", allowed: () => stats.range < 400, apply: () => { stats.range *= 1.2; } },
  { name: "More health", allowed: () => true, apply: () => { stats.maxHealth += 30; player.health = stats.maxHealth; } }
];

let scene;
let graphics;
let hud;
let message;
let bossLabel;

let state = "menu";   // "menu", "playing", "upgrading" or "over"
let player;
let stats;
let monsters = [];    // pawns and bosses
let bullets = [];     // your shots
let wave = 1;
let kills = 0;
let leftToSpawn = 0;
let spawnTimer = 0;
let breakTimer = 0;
let shotTimer = 0;
let hurtTimer = 0;
let safeTimer = 0;
let overTime = 0;
let stick = null;     // where the thumb first touched
let dashTime = 0;     // above 0 while dashing
let dashWait = 0;     // above 0 while the dash is recharging
let dashX = 0;
let dashY = -1;
let aim = -Math.PI / 2;  // direction the robot's gun points
let sparks = [];
let keys;
let newBest = false;
let dashLabel;
let muteLabel;

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#14181f",
  scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
  scene: { create: create, update: update }
});

function create() {
  scene = this;
  graphics = scene.add.graphics();
  const style = { fontFamily: "sans-serif", fontSize: "16px", color: "#e8ecf1", align: "center" };
  hud = scene.add.text(16, 16, "", { ...style, align: "left" });
  message = scene.add.text(0, 0, "", { ...style, fontSize: "20px" }).setOrigin(0.5);
  bossLabel = scene.add.text(0, 0, "", style).setOrigin(0.5, 1);

  dashLabel = scene.add.text(0, 0, "DASH", { ...style, fontSize: "14px" }).setOrigin(0.5);
  muteLabel = scene.add.text(0, 0, "", { ...style, fontSize: "14px" }).setOrigin(1, 0);

  scene.input.addPointer(2);   // lets one thumb move while the other dashes
  scene.input.on("pointerdown", onTouch);
  keys = scene.input.keyboard.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT", false);
  scene.input.keyboard.on("keydown-SPACE", dash);
  scene.input.keyboard.on("keydown-SHIFT", dash);
  scene.input.keyboard.on("keydown-M", () => { muted = !muted; });
  reset();
  showMenu();
}

function reset() {
  stats = {
    speed: PLAYER_SPEED,
    maxHealth: PLAYER_HEALTH,
    shotDelay: SHOT_DELAY,
    range: SHOT_RANGE,
    damage: 1,
    shots: 1
  };
  player = { x: scene.scale.width / 2, y: scene.scale.height / 2, vx: 0, vy: 0, health: PLAYER_HEALTH };
  kills = 0;
  shotTimer = 0;
  hurtTimer = 0;
  safeTimer = 0;
  stick = null;
  dashTime = 0;
  dashWait = 0;
  sparks = [];
  newBest = false;
  resetPowers();
}

// Menus

function openPanel(title, text) {
  const panel = document.getElementById("panel");
  panel.textContent = "";
  const heading = document.createElement("h1");
  heading.textContent = title;
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  panel.append(heading, paragraph);
  panel.hidden = false;
  return panel;
}

function addButton(parent, label, action) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = action;
  parent.appendChild(button);
  return button;
}

function showMenu() {
  state = "menu";
  const panel = openPanel("Last Circuit",
    "The machines have gone rogue. Your robot shoots on its own. Keep it moving.");

  const saved = readSave("checkpoint");
  if (saved) {
    addButton(panel, "Continue from wave " + saved.wave, () => resumeGame(saved));
  }
  addButton(panel, saved ? "New game" : "Play", () => startGame(1));

  const help = document.createElement("p");
  const best = readSave("best");
  help.textContent = "Phone: drag to move, tap DASH. Computer: WASD or arrows, Space to dash, M for sound." +
    (best ? " Best: wave " + best.wave + ", " + best.kills + " defeated." : "");
  panel.append(help);

  // Open the page with #test at the end of the address to jump to any boss.
  if (location.hash === "#test") {
    const row = document.createElement("div");
    row.className = "row";
    for (let number = 1; number <= 11; number++) {
      addButton(row, String(number), () => startGame(number * 5));
    }
    panel.append(row);
  }
}

function beginPlaying(firstWave) {
  document.getElementById("panel").hidden = true;
  unlockSound();
  startWave(firstWave);
  state = "playing";
}

// Starting later than wave 1 (test mode) gives you the upgrades and powers
// you would have by then.
function startGame(firstWave) {
  reset();
  for (let i = 1; i < firstWave; i++) {
    const choices = UPGRADES.filter(upgrade => upgrade.allowed());
    Phaser.Utils.Array.GetRandom(choices).apply();
  }
  const beatenCount = Math.min(Math.floor((firstWave - 1) / 5), BOSSES.length);
  for (let i = 0; i < beatenCount; i++) {
    powers.add(BOSSES[i].id);
  }
  player.health = stats.maxHealth;
  beginPlaying(firstWave);
}

function resumeGame(saved) {
  reset();
  stats = { ...saved.stats };
  powers = new Set(saved.powers);
  kills = saved.kills;
  player.health = stats.maxHealth;
  beginPlaying(saved.wave);
}

// Waves

function startWave(number) {
  wave = number;
  monsters = [];
  bullets = [];
  spawnTimer = 0;
  breakTimer = WAVE_BREAK;
  prepareBossWave();
  if (pendingBosses.length === 0) {
    leftToSpawn = Math.min(6 + wave * 4, 70);
  }
}

function update(time, delta) {
  // Limit the step so nothing jumps after the phone has been in another app.
  const seconds = Math.min(delta / 1000, 0.05);

  if (state === "playing") {
    dashTime -= seconds;
    dashWait -= seconds;
    hurtTimer -= seconds;
    safeTimer -= seconds;
    movePlayer(seconds);
    spawnMonsters(seconds);
    moveMonsters(seconds);
    separateMonsters();
    updateBosses(seconds);
    updateHazards(seconds);
    updatePowers(seconds);
    shoot(seconds);
    moveBullets(seconds);
    updateStatus(seconds);
    removeDeadMonsters();
    checkDeath();
    checkWaveEnd();
  }

  updateSparks(seconds);
  draw();
}

// Player

function onTouch(pointer) {
  if (state === "over" && scene.time.now - overTime > 800) {
    showMenu();
  }
  unlockSound();
  if (isOn(pointer, muteButton())) {
    muted = !muted;
    return;
  }
  if (state === "playing" && isOn(pointer, dashButton())) {
    dash();
    return;
  }
  if (state === "playing") {
    stick = { id: pointer.id, x: pointer.x, y: pointer.y };
  }
}

// Buttons drawn on the game screen.
function dashButton() {
  return { x: scene.scale.width - 56, y: scene.scale.height - 140, radius: 36 };
}

function muteButton() {
  return { x: scene.scale.width - 34, y: 30, radius: 24 };
}

function isOn(pointer, button) {
  return Math.hypot(pointer.x - button.x, pointer.y - button.y) < button.radius;
}

// A short burst of speed. Nothing can hurt you during it.
function dash() {
  if (state !== "playing" || dashWait > 0) {
    return;
  }
  dashTime = DASH_TIME;
  dashWait = DASH_WAIT;
  safeTimer = Math.max(safeTimer, DASH_TIME + 0.1);
  playSound("dash");
}

function readKeys() {
  const x = (keys.D.isDown || keys.RIGHT.isDown) - (keys.A.isDown || keys.LEFT.isDown);
  const y = (keys.S.isDown || keys.DOWN.isDown) - (keys.W.isDown || keys.UP.isDown);
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

// Returns the direction and strength of the push, as x and y between -1 and 1.
function readStick() {
  if (!stick) {
    return { x: 0, y: 0 };
  }
  const pointer = scene.input.manager.pointers.find(p => p.id === stick.id);
  if (!pointer || !pointer.isDown) {
    stick = null;
    return { x: 0, y: 0 };
  }
  const dx = pointer.x - stick.x;
  const dy = pointer.y - stick.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 3) {
    return { x: 0, y: 0 };
  }
  // The stick centre follows the thumb, so turning back responds at once.
  if (distance > STICK_SIZE) {
    stick.x = pointer.x - (dx / distance) * STICK_SIZE;
    stick.y = pointer.y - (dy / distance) * STICK_SIZE;
  }
  const strength = Math.min(distance / (STICK_SIZE * FULL_SPEED_PUSH), 1);
  return { x: (dx / distance) * strength, y: (dy / distance) * strength };
}

function movePlayer(seconds) {
  const typed = readKeys();
  const push = typed.x || typed.y ? typed : readStick();
  const slow = slowTimer > 0 ? 0.55 : 1;
  player.vx = push.x * stats.speed * slow;
  player.vy = push.y * stats.speed * slow;

  // A dash goes the way you were last moving.
  const length = Math.hypot(push.x, push.y);
  if (length > 0) {
    dashX = push.x / length;
    dashY = push.y / length;
  }
  if (dashTime > 0) {
    player.vx = dashX * stats.speed * DASH_BOOST;
    player.vy = dashY * stats.speed * DASH_BOOST;
  }
  player.x += player.vx * seconds;
  player.y += player.vy * seconds;
  keepPlayerInside();
}

function keepPlayerInside() {
  player.x = Phaser.Math.Clamp(player.x, PLAYER_RADIUS, scene.scale.width - PLAYER_RADIUS);
  player.y = Phaser.Math.Clamp(player.y, PLAYER_RADIUS, scene.scale.height - PLAYER_RADIUS);
}

function hurtPlayer(amount) {
  if (safeTimer > 0) {
    return;
  }
  safeTimer = SAFE_TIME;
  if (ghostSkinBlocks()) {
    return;
  }
  player.health -= amount;
  hurtTimer = 0.15;
  playSound("hurt");
}

// Pawns

function spawnMonsters(seconds) {
  if (breakTimer > 0) {
    breakTimer -= seconds;
    return;
  }
  spawnBosses();
  spawnTimer -= seconds;
  if (leftToSpawn > 0 && spawnTimer <= 0) {
    monsters.push(newPawn());
    leftToSpawn -= 1;
    spawnTimer = Math.max(0.3 - wave * 0.005, 0.1);
  }
}

// Pawns gain a new ability after every second boss.
function pawnLevel() {
  return Math.floor((wave - 1) / 10);
}

// A new pawn appears just outside one of the four edges.
function newPawn() {
  const width = scene.scale.width;
  const height = scene.scale.height;
  const side = Phaser.Math.Between(0, 3);
  let x = Math.random() * width;
  let y = Math.random() * height;
  if (side === 0) { y = -MONSTER_RADIUS; }
  if (side === 1) { y = height + MONSTER_RADIUS; }
  if (side === 2) { x = -MONSTER_RADIUS; }
  if (side === 3) { x = width + MONSTER_RADIUS; }

  let health = 1 + Math.floor(wave * 0.6);
  let speed = Math.min(65 + wave * 7, 165);
  if (pawnLevel() >= 1) { speed *= 1.2; }
  if (pawnLevel() >= 2) { health *= 1.7; }

  return {
    x: x,
    y: y,
    radius: MONSTER_RADIUS,
    health: health,
    speed: speed,
    damage: 8 + wave * 0.7,
    hitTimer: 0,
    burn: 0,
    slow: 0,
    // Each pawn approaches from its own side so they surround the player.
    side: Math.random() * Math.PI * 2,
    // From wave 3 some pawns head to where the player is going.
    cutsOff: wave >= 3 && Math.random() < 0.3,
    spits: pawnLevel() >= 3 && Math.random() < 0.2,
    spitTimer: 1 + Math.random() * 3,
    explodes: pawnLevel() >= 4
  };
}

function moveMonsters(seconds) {
  for (const monster of monsters) {
    const distance = Math.hypot(player.x - monster.x, player.y - monster.y);
    const touching = distance < PLAYER_RADIUS + monster.radius;
    const speed = monster.speed * (monster.slow > 0 ? 0.5 : 1);

    if (monster.boss) {
      moveBoss(monster, distance, speed, seconds);
    } else if (!touching) {
      const target = pawnTarget(monster, distance);
      const angle = Math.atan2(target.y - monster.y, target.x - monster.x);
      monster.x += Math.cos(angle) * speed * seconds;
      monster.y += Math.sin(angle) * speed * seconds;
    }

    monster.hitTimer -= seconds;
    if (touching && monster.hitTimer <= 0) {
      hurtPlayer(monster.damage);
      monster.hitTimer = HIT_DELAY;
    }

    if (monster.spits) {
      monster.spitTimer -= seconds;
      if (monster.spitTimer <= 0) {
        enemyShot(monster, aimAtPlayer(monster), 170, "spit", 6 + wave * 0.3);
        monster.spitTimer = 3;
      }
    }
  }
}

function pawnTarget(monster, distance) {
  // Close pawns go straight for the player.
  if (distance < 60) {
    return { x: player.x, y: player.y };
  }
  if (monster.cutsOff) {
    const ahead = Math.min(distance / 200, 1);
    return { x: player.x + player.vx * ahead, y: player.y + player.vy * ahead };
  }
  const offset = Math.min(distance * 0.5, 110);
  return {
    x: player.x + Math.cos(monster.side) * offset,
    y: player.y + Math.sin(monster.side) * offset
  };
}

// Pushes overlapping pawns apart so they do not stack into one.
function separateMonsters() {
  for (let i = 0; i < monsters.length; i++) {
    for (let j = i + 1; j < monsters.length; j++) {
      const a = monsters[i];
      const b = monsters[j];
      const gap = (a.radius + b.radius) * 1.15;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0 && distance < gap) {
        const push = (gap - distance) / 2;
        a.x -= (dx / distance) * push;
        a.y -= (dy / distance) * push;
        b.x += (dx / distance) * push;
        b.y += (dy / distance) * push;
      }
    }
  }
}

// Shooting

function shoot(seconds) {
  shotTimer -= seconds;
  if (shotTimer > 0) {
    return;
  }
  const target = chooseTarget();
  if (!target) {
    return;
  }

  const shots = stats.shots + (hasPower("overlord") ? 2 : 0);
  aim = Math.atan2(target.y - player.y, target.x - player.x);
  playSound("shot");
  for (let i = 0; i < shots; i++) {
    fireBullet(player.x, player.y, aim + (i - (shots - 1) / 2) * SHOT_SPREAD);
  }
  shotTimer = stats.shotDelay;
}

// Shoot a boss in range, unless a pawn is about to reach you.
function chooseTarget() {
  const nearest = closestMonster(player.x, player.y, stats.range);
  if (nearest && !nearest.boss && Math.hypot(nearest.x - player.x, nearest.y - player.y) < 90) {
    return nearest;
  }
  const boss = activeBosses().find(b => Math.hypot(b.x - player.x, b.y - player.y) - b.radius < stats.range);
  return boss || nearest;
}

// Distance is measured to the monster's edge, which matters for bosses.
function closestMonster(x, y, range) {
  let target = null;
  let closest = range;
  for (const monster of monsters) {
    const distance = Math.hypot(monster.x - x, monster.y - y) - monster.radius;
    if (distance < closest) {
      closest = distance;
      target = monster;
    }
  }
  return target;
}

function fireBullet(x, y, angle) {
  bullets.push({
    x: x,
    y: y,
    vx: Math.cos(angle) * BULLET_SPEED,
    vy: Math.sin(angle) * BULLET_SPEED,
    life: stats.range / BULLET_SPEED + 0.2,
    used: false
  });
}

function moveBullets(seconds) {
  for (const bullet of bullets) {
    bullet.x += bullet.vx * seconds;
    bullet.y += bullet.vy * seconds;
    bullet.life -= seconds;

    if (shieldBlocks(bullet)) {
      bullet.used = true;
    }
    for (const monster of monsters) {
      const distance = Math.hypot(monster.x - bullet.x, monster.y - bullet.y);
      if (!bullet.used && monster.health > 0 && distance < monster.radius + 4) {
        monster.health -= stats.damage;
        if (hasPower("ember")) { monster.burn = 2; }
        if (hasPower("frost")) { monster.slow = 1.5; }
        bullet.used = true;
        playSound("hit");
      }
    }
  }
  bullets = bullets.filter(bullet => !bullet.used && bullet.life > 0);
}

// Burning and slowing wear off with time.
function updateStatus(seconds) {
  for (const monster of monsters) {
    if (monster.burn > 0) {
      monster.health -= stats.damage * seconds;
      monster.burn -= seconds;
    }
    monster.slow -= seconds;
  }
}

function removeDeadMonsters() {
  const dead = monsters.filter(monster => monster.health <= 0);
  monsters = monsters.filter(monster => monster.health > 0);
  for (const monster of dead) {
    kills += 1;
    addSparks(monster);
    playSound("death");
    if (monster.boss) {
      bossDefeated(monster);
    } else {
      if (hasPower("brood") && kills % 10 === 0) {
        player.health = Math.min(player.health + 8, stats.maxHealth);
      }
      if (monster.explodes) {
        addZone(monster.x, monster.y, 34, 0.7, 0.3, "blast", 10 + wave * 0.4);
      }
    }
  }
}

function checkDeath() {
  if (player.health <= 0) {
    player.health = 0;
    state = "over";
    stick = null;
    overTime = scene.time.now;
    newBest = saveBest();
    playSound("over");
  }
}

function checkWaveEnd() {
  if (state === "playing" && leftToSpawn === 0 && pendingBosses.length === 0 && monsters.length === 0) {
    player.health = Math.min(player.health + WAVE_HEAL, stats.maxHealth);
    showUpgrades();
  }
}

// Pauses the game and offers three random upgrades.
function showUpgrades() {
  state = "upgrading";
  stick = null;
  bullets = [];
  saveBest();
  playSound("upgrade");

  const news = rewardText() + pawnNews();
  const panel = openPanel("Wave " + wave + " cleared", news + "Pick one.");
  const allowed = UPGRADES.filter(upgrade => upgrade.allowed());
  for (const upgrade of Phaser.Utils.Array.Shuffle(allowed).slice(0, 3)) {
    const button = addButton(panel, upgrade.name, () => chooseUpgrade(upgrade));
    // Short wait so a moving thumb does not pick by accident.
    button.disabled = true;
    setTimeout(() => { button.disabled = false; }, 600);
  }
}

function pawnNews() {
  const news = [
    "Warning: pawns are now faster. ",
    "Warning: pawns now wear armour. ",
    "Warning: some pawns now spit at you. ",
    "Warning: pawns now explode when they die. "
  ];
  const level = wave / 10;
  return Number.isInteger(level) && level <= news.length ? news[level - 1] : "";
}

function chooseUpgrade(upgrade) {
  upgrade.apply();
  if (wave % 5 === 0) {
    saveCheckpoint();
  }
  beginPlaying(wave + 1);
}

// Sparks are only for looks: bits that fly off a destroyed machine.
function addSparks(monster) {
  const color = monster.boss ? monster.boss.color : 0xf2c14e;
  const count = monster.boss ? 40 : 6;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 160;
    sparks.push({
      x: monster.x, y: monster.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      color: color, life: 0.35
    });
  }
}

function updateSparks(seconds) {
  for (const spark of sparks) {
    spark.x += spark.vx * seconds;
    spark.y += spark.vy * seconds;
    spark.life -= seconds;
  }
  sparks = sparks.filter(spark => spark.life > 0);
}
