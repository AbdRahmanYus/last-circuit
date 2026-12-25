// The powers you win from bosses. Each one is named after its boss.

let powers = new Set();
let echoTimer = 0;
let shockTimer = 0;
let shockRing = 0;     // radius of the shockwave ring being drawn
let trailTimer = 0;
let strikeTimer = 0;
let strikes = [];      // lightning flashes being drawn
let skinTimer = 0;     // time until Ghost Skin can block again

// A stripped power is still yours, but does nothing until the time runs out.
function hasPower(id) {
  return powers.has(id) && stripTimer <= 0;
}

function resetPowers() {
  powers = new Set();
  echoTimer = 0;
  shockTimer = 3;
  shockRing = 0;
  trailTimer = 0;
  strikeTimer = 0;
  strikes = [];
  skinTimer = 0;
}

function ghostSkinBlocks() {
  if (hasPower("phantom") && skinTimer <= 0) {
    skinTimer = 6;
    return true;
  }
  return false;
}

function bladePositions() {
  const blades = [];
  for (let i = 0; i < 3; i++) {
    const angle = clock * 4 + i / 3 * Math.PI * 2;
    blades.push({ x: player.x + Math.cos(angle) * 46, y: player.y + Math.sin(angle) * 46 });
  }
  return blades;
}

function updatePowers(seconds) {
  skinTimer -= seconds;
  updateEcho(seconds);
  updateShockwave(seconds);
  updateBlades(seconds);
  updateTrail(seconds);
  updateStrikes(seconds);
}

function updateEcho(seconds) {
  echoTimer -= seconds;
  const past = pastPosition(1);
  if (!hasPower("echo") || !past || echoTimer > 0) {
    return;
  }
  const target = closestMonster(past.x, past.y, stats.range);
  if (target) {
    fireBullet(past.x, past.y, Math.atan2(target.y - past.y, target.x - past.x));
    echoTimer = 0.7;
  }
}

function updateShockwave(seconds) {
  shockRing = shockRing > 0 && shockRing < 160 ? shockRing + 600 * seconds : 0;
  shockTimer -= seconds;
  if (!hasPower("magnet") || shockTimer > 0) {
    return;
  }
  shockTimer = 6;
  shockRing = 20;
  for (const monster of monsters) {
    const distance = Math.hypot(monster.x - player.x, monster.y - player.y);
    if (distance < 160 && distance > 0) {
      monster.health -= stats.damage;
      // Bosses are too heavy to be thrown.
      if (!monster.boss) {
        monster.x += (monster.x - player.x) / distance * 100;
        monster.y += (monster.y - player.y) / distance * 100;
      }
    }
  }
}

function updateBlades(seconds) {
  if (!hasPower("warden")) {
    return;
  }
  for (const blade of bladePositions()) {
    for (const monster of monsters) {
      if (Math.hypot(monster.x - blade.x, monster.y - blade.y) < monster.radius + 8) {
        monster.health -= stats.damage * 4 * seconds;
      }
    }
  }
}

function updateTrail(seconds) {
  trailTimer -= seconds;
  if (hasPower("serpent") && trailTimer <= 0) {
    addZone(player.x, player.y, 16, 0, 2, "mine", stats.damage * 2);
    trailTimer = 0.15;
  }
}

function updateStrikes(seconds) {
  for (const strike of strikes) {
    strike.life -= seconds;
  }
  strikes = strikes.filter(strike => strike.life > 0);

  strikeTimer -= seconds;
  if (!hasPower("storm") || strikeTimer > 0 || monsters.length === 0) {
    return;
  }
  strikeTimer = 3;
  for (const monster of Phaser.Utils.Array.Shuffle([...monsters]).slice(0, 3)) {
    monster.health -= stats.damage * 4;
    strikes.push({ x: monster.x, y: monster.y, life: 0.2 });
  }
}
