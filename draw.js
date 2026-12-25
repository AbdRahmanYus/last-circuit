// Everything that is drawn on screen. Nothing here changes the game.

const SHOT_COLORS = { fire: 0xff7a1a, ice: 0xbfe0ff, spit: 0xc6e05a };
const ZONE_COLORS = { poison: 0x66c266, lightning: 0xf5e663, blast: 0xff4040, mine: 0x4fb3bf };

function draw() {
  const width = scene.scale.width;
  const height = scene.scale.height;
  graphics.clear();

  drawFloor(width, height);
  drawZones();
  drawBossWarnings();
  for (const monster of monsters) {
    if (monster.boss) {
      drawBoss(monster);
    } else {
      drawPawn(monster);
    }
  }
  drawShots();
  drawSparks();
  drawPlayer();
  drawStick();
  drawButtons();

  const bosses = activeBosses();
  if (bosses.length > 0) {
    // A red frame shows that a boss fight is on.
    graphics.lineStyle(6, 0xb0172f, 0.8);
    graphics.strokeRect(3, 3, width - 6, height - 6);
  }
  drawBars(bosses, width, height);
  drawText(width, height);
}

// Faint grid lines make movement easier to judge.
function drawFloor(width, height) {
  graphics.lineStyle(1, 0x222936);
  for (let x = 40; x < width; x += 40) {
    graphics.lineBetween(x, 0, x, height);
  }
  for (let y = 40; y < height; y += 40) {
    graphics.lineBetween(0, y, width, y);
  }
}

function drawSparks() {
  for (const spark of sparks) {
    graphics.fillStyle(spark.color);
    graphics.fillRect(spark.x - 2, spark.y - 2, 4, 4);
  }
}

function drawButtons() {
  muteLabel.setPosition(scene.scale.width - 14, 16);
  muteLabel.setText(muted ? "Sound off" : "Sound on");

  dashLabel.setVisible(state === "playing");
  if (state !== "playing") {
    return;
  }
  const button = dashButton();
  const charged = 1 - Math.max(dashWait, 0) / DASH_WAIT;
  graphics.fillStyle(0x232a35, 0.85);
  graphics.fillCircle(button.x, button.y, button.radius);
  graphics.lineStyle(4, charged === 1 ? 0x8ff7ff : 0x5a6473);
  graphics.beginPath();
  graphics.arc(button.x, button.y, button.radius, -Math.PI / 2, -Math.PI / 2 + charged * Math.PI * 2);
  graphics.strokePath();
  dashLabel.setPosition(button.x, button.y);
}

function drawZones() {
  for (const zone of zones) {
    const color = ZONE_COLORS[zone.kind];
    if (zone.delay > 0) {
      graphics.lineStyle(2, color, 0.8);
      graphics.strokeCircle(zone.x, zone.y, zone.radius);
    } else {
      graphics.fillStyle(color, zone.kind === "lightning" ? 0.85 : 0.35);
      graphics.fillCircle(zone.x, zone.y, zone.radius);
    }
  }
}

function drawBossWarnings() {
  for (const boss of activeBosses()) {
    if (boss.abilities.includes("pull") && boss.timers.pull > 2.5) {
      graphics.lineStyle(3, 0xff5fa2, 0.8);
      graphics.strokeCircle(boss.x, boss.y, 60 + (1 - boss.timers.pull % 1) * 140);
    }
    if (boss.timers.target) {
      graphics.lineStyle(3, 0x9a86ff, 1);
      graphics.strokeCircle(boss.timers.target.x, boss.timers.target.y, boss.radius);
    }
    // The line shows where a charge is about to go.
    if (boss.dashTimer <= 0.7 && boss.dashTimer > 0) {
      graphics.lineStyle(10, 0xff4040, 0.4);
      graphics.lineBetween(boss.x, boss.y,
        boss.x + Math.cos(boss.dashAngle) * 220, boss.y + Math.sin(boss.dashAngle) * 220);
    }
    const past = pastPosition(2);
    if (boss.abilities.includes("ghost") && past) {
      graphics.fillStyle(0x7fe3ff, 0.5);
      graphics.fillCircle(past.x, past.y, PLAYER_RADIUS);
      graphics.lineStyle(2, 0xff4040, 1);
      graphics.strokeCircle(past.x, past.y, PLAYER_RADIUS + 3);
    }
  }
}

// Pawns are rogue drones. Purple ones cut you off, green ones spit,
// and a white outline means armour.
function drawPawn(pawn) {
  const color = pawn.spits ? 0x8fbf3f : pawn.cutsOff ? 0xa678e0 : 0xe5604d;
  const r = pawn.radius;

  graphics.lineStyle(3, color);
  graphics.lineBetween(pawn.x - r, pawn.y - r, pawn.x + r, pawn.y + r);
  graphics.lineBetween(pawn.x + r, pawn.y - r, pawn.x - r, pawn.y + r);

  graphics.fillStyle(color);
  graphics.fillRoundedRect(pawn.x - r * 0.8, pawn.y - r * 0.8, r * 1.6, r * 1.6, 4);
  if (pawnLevel() >= 2) {
    graphics.lineStyle(2, 0xffffff, 0.8);
    graphics.strokeRoundedRect(pawn.x - r * 0.8, pawn.y - r * 0.8, r * 1.6, r * 1.6, 4);
  }

  const look = aimAtPlayer(pawn);
  graphics.fillStyle(0x14181f);
  graphics.fillCircle(pawn.x, pawn.y, 5);
  graphics.fillStyle(0xffe14a);
  graphics.fillCircle(pawn.x + Math.cos(look) * 2, pawn.y + Math.sin(look) * 2, 2.5);
}

// Each boss has its own colour, number of spikes and eyes, plus horns.
function drawBoss(boss) {
  const info = boss.boss;
  const size = boss.radius + Math.sin(clock * 6) * 3;

  graphics.fillStyle(isAngry(boss) ? 0xff2020 : info.color, 0.2);
  graphics.fillCircle(boss.x, boss.y, size * 1.8);

  graphics.fillStyle(0x0a0c10);
  for (const side of [-1, 1]) {
    graphics.fillTriangle(
      boss.x + side * size * 0.9, boss.y - size * 0.3,
      boss.x + side * size * 0.3, boss.y - size * 0.9,
      boss.x + side * size * 1.4, boss.y - size * 1.6);
  }

  const points = [];
  for (let i = 0; i < info.spikes * 2; i++) {
    const angle = i / (info.spikes * 2) * Math.PI * 2 + clock * 0.6;
    const reach = i % 2 === 0 ? size * 1.3 : size;
    points.push({ x: boss.x + Math.cos(angle) * reach, y: boss.y + Math.sin(angle) * reach });
  }
  // It flashes white just before a charge.
  const charging = boss.dashTimer <= 0.7 && boss.dashTimer > 0 && Math.floor(clock * 12) % 2 === 0;
  graphics.fillStyle(charging ? 0xffffff : info.color);
  graphics.fillPoints(points, true);
  graphics.lineStyle(4, 0x0a0c10);
  graphics.strokePoints(points, true);

  drawFace(boss, size);

  if (info.id === "overlord") {
    graphics.fillStyle(0xffd24a);
    for (let i = -1; i <= 1; i++) {
      graphics.fillTriangle(boss.x + i * 20 - 11, boss.y - size, boss.x + i * 20 + 11, boss.y - size,
        boss.x + i * 20, boss.y - size - 26);
    }
  }
  if (boss.abilities.includes("shield")) {
    graphics.fillStyle(0xc9b458);
    for (const stone of shieldStones(boss)) {
      graphics.fillCircle(stone.x, stone.y, 10);
    }
  }
}

function drawFace(boss, size) {
  const look = aimAtPlayer(boss);
  const count = boss.boss.eyes;
  const eye = size * (count > 3 ? 0.11 : 0.18);
  for (let i = 0; i < count; i++) {
    const x = boss.x + (i - (count - 1) / 2) * eye * 2.3;
    const y = boss.y - size * 0.2;
    graphics.fillStyle(0xffffff);
    graphics.fillCircle(x, y, eye);
    graphics.fillStyle(0xd00000);
    graphics.fillCircle(x + Math.cos(look) * eye * 0.4, y + Math.sin(look) * eye * 0.4, eye * 0.55);
  }
  graphics.lineStyle(4, 0x0a0c10);
  graphics.beginPath();
  for (let i = 0; i <= 6; i++) {
    const x = boss.x - size * 0.5 + i * size / 6;
    const y = boss.y + size * (i % 2 === 0 ? 0.3 : 0.55);
    if (i === 0) {
      graphics.moveTo(x, y);
    } else {
      graphics.lineTo(x, y);
    }
  }
  graphics.strokePath();
}

function drawShots() {
  graphics.fillStyle(hasPower("ember") ? 0xff7a1a : 0xf2c14e);
  for (const bullet of bullets) {
    graphics.fillCircle(bullet.x, bullet.y, 4);
  }
  for (const shot of enemyShots) {
    graphics.fillStyle(SHOT_COLORS[shot.kind]);
    graphics.fillCircle(shot.x, shot.y, 7);
    graphics.lineStyle(2, 0xff4040);
    graphics.strokeCircle(shot.x, shot.y, 9);
  }
}

function drawRobot(x, y) {
  const r = PLAYER_RADIUS;
  const body = hurtTimer > 0 ? 0xffffff : slowTimer > 0 ? 0xbfe0ff : 0x4fb3bf;

  // Tracks, body, antenna and visor.
  graphics.fillStyle(0x6b7686);
  graphics.fillRoundedRect(x - r - 3, y - r + 4, 7, r * 2 - 4, 3);
  graphics.fillRoundedRect(x + r - 4, y - r + 4, 7, r * 2 - 4, 3);
  graphics.fillStyle(body);
  graphics.fillRoundedRect(x - r + 2, y - r, r * 2 - 4, r * 2, 6);
  graphics.lineStyle(2, body);
  graphics.lineBetween(x, y - r, x, y - r - 7);
  graphics.fillStyle(0xf2c14e);
  graphics.fillCircle(x, y - r - 8, 3);
  graphics.fillStyle(0x14181f);
  graphics.fillRoundedRect(x - 8, y - 8, 16, 7, 3);
  graphics.fillStyle(0x8ff7ff);
  graphics.fillCircle(x + Math.cos(aim) * 4, y - 4.5 + Math.sin(aim) * 1.5, 2);

  // The gun points at the last target.
  graphics.lineStyle(5, 0xe8ecf1);
  graphics.lineBetween(x + Math.cos(aim) * 6, y + 4 + Math.sin(aim) * 6,
    x + Math.cos(aim) * 20, y + 4 + Math.sin(aim) * 20);
}

function drawPlayer() {
  const past = pastPosition(1);
  if (hasPower("echo") && past) {
    graphics.fillStyle(0x4fb3bf, 0.4);
    graphics.fillCircle(past.x, past.y, PLAYER_RADIUS - 3);
  }
  if (dashTime > 0) {
    graphics.fillStyle(0x8ff7ff, 0.35);
    for (let i = 1; i <= 3; i++) {
      graphics.fillCircle(player.x - dashX * i * 16, player.y - dashY * i * 16, PLAYER_RADIUS - i * 3);
    }
  }
  drawRobot(player.x, player.y);

  if (hasPower("phantom") && skinTimer <= 0) {
    graphics.lineStyle(2, 0x9a86ff, 1);
    graphics.strokeCircle(player.x, player.y, PLAYER_RADIUS + 5);
  }
  if (hasPower("warden")) {
    graphics.fillStyle(0xe8ecf1);
    for (const blade of bladePositions()) {
      graphics.fillCircle(blade.x, blade.y, 6);
    }
  }
  if (shockRing > 0) {
    graphics.lineStyle(4, 0xffffff, 0.6);
    graphics.strokeCircle(player.x, player.y, shockRing);
  }
  graphics.lineStyle(3, 0xf5e663, 1);
  for (const strike of strikes) {
    graphics.lineBetween(strike.x + 14, 0, strike.x, strike.y);
  }
}

function drawStick() {
  // readStick clears the stick when the thumb has lifted, so call it first.
  const push = readStick();
  if (stick && state === "playing") {
    graphics.lineStyle(2, 0xffffff, 0.25);
    graphics.strokeCircle(stick.x, stick.y, STICK_SIZE);
    graphics.fillStyle(0xffffff, 0.3);
    graphics.fillCircle(stick.x + push.x * STICK_SIZE, stick.y + push.y * STICK_SIZE, 20);
  }
}

function drawBars(bosses, width, height) {
  graphics.fillStyle(0x333b47);
  graphics.fillRect(16, 62, 160, 10);
  graphics.fillStyle(0x6fcf7c);
  graphics.fillRect(16, 62, 160 * Math.max(player.health, 0) / stats.maxHealth, 10);

  // One bar per boss, stacked from the bottom.
  const bar = bosses.length > 3 ? 4 : 14;
  bosses.forEach((boss, i) => {
    const y = height - 16 - bar - i * (bar + 3);
    graphics.fillStyle(0x333b47);
    graphics.fillRect(24, y, width - 48, bar);
    graphics.fillStyle(boss.boss.color);
    graphics.fillRect(24, y, (width - 48) * Math.max(boss.health, 0) / boss.maxHealth, bar);
  });

  const label = bosses.length === 1 ? bosses[0].boss.name : bosses.length + " bosses";
  bossLabel.setText(bosses.length > 0 ? label : "");
  bossLabel.setPosition(width / 2, height - 20 - bosses.length * (bar + 3));
}

function drawText(width, height) {
  let top = "Wave " + wave + "\nMachines destroyed " + kills;
  if (stripTimer > 0) {
    top += "\n\n\nPOWERS STRIPPED " + Math.ceil(stripTimer);
  }
  hud.setText(top);

  message.setPosition(width / 2, height / 3);
  if (state === "over") {
    message.setText("Game over\nYou reached wave " + wave + (newBest ? "\nNew best!" : "") + "\nTap to continue");
  } else if (state === "playing" && breakTimer > 0 && pendingBosses.length > 0) {
    const first = pendingBosses[0].info;
    let title = first.name + "\n\n" + first.warning;
    if (pendingBosses.length === BOSSES.length) {
      title = "THE OVERLORD\n\n" + BOSSES[BOSSES.length - 1].warning;
    } else if (pendingBosses.length > 1) {
      title = pendingBosses.map(entry => entry.info.name).join("\n") + "\n\nThey can strip your powers.";
    }
    message.setText("BOSS WAVE " + wave + "\n\n" + title);
  } else if (state === "playing" && breakTimer > 0) {
    message.setText("Wave " + wave);
  } else {
    message.setText("");
  }
}
