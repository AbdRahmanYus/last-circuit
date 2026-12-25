// Bosses, their abilities, and the dangers they create.
// A boss appears every 5 waves. After the 10th, random mixes of bosses appear.

const BOSSES = [
  { id: "echo", name: "The Echo", color: 0x7fe3ff, spikes: 8, eyes: 1, abilities: ["ghost"],
    warning: "A ghost repeats your steps.", reward: "An echo now follows you and shoots." },
  { id: "magnet", name: "The Magnet", color: 0xff5fa2, spikes: 6, eyes: 2, abilities: ["pull"],
    warning: "It drags you towards itself.", reward: "You now release shockwaves." },
  { id: "ember", name: "The Ember", color: 0xff7a1a, spikes: 14, eyes: 2, abilities: ["fire"],
    warning: "It shoots fire.", reward: "Fireballs cannot hurt you. Your shots burn." },
  { id: "frost", name: "The Frost King", color: 0xbfe0ff, spikes: 10, eyes: 3, abilities: ["ice"],
    warning: "Its ice slows you down.", reward: "Ice cannot hurt you. Your shots slow monsters." },
  { id: "warden", name: "The Warden", color: 0xc9b458, spikes: 4, eyes: 1, abilities: ["shield"],
    warning: "Orbiting stones block your shots.", reward: "Blades now circle you." },
  { id: "phantom", name: "The Phantom", color: 0x9a86ff, spikes: 7, eyes: 4, abilities: ["blink"],
    warning: "It jumps next to you. Watch the circle.", reward: "You ignore one hit every 6 seconds." },
  { id: "brood", name: "The Brood Mother", color: 0xd9534f, spikes: 16, eyes: 6, abilities: ["brood"],
    warning: "It keeps giving birth to pawns.", reward: "Defeating pawns heals you." },
  { id: "serpent", name: "The Serpent", color: 0x66c266, spikes: 9, eyes: 2, abilities: ["poison"],
    warning: "It leaves poison behind.", reward: "Poison cannot hurt you. You leave a fire trail." },
  { id: "storm", name: "The Storm", color: 0xf5e663, spikes: 12, eyes: 3, abilities: ["lightning"],
    warning: "Lightning strikes the marked circles.", reward: "Lightning now strikes your enemies." },
  { id: "overlord", name: "THE OVERLORD", color: 0xb0172f, spikes: 18, eyes: 3, abilities: ["fire", "lightning", "strip"],
    warning: "All nine return with it. It can strip your powers.", reward: "Two extra shots." }
];

let pendingBosses = [];   // bosses still to appear in this wave
let enemyShots = [];
let zones = [];           // circles on the ground that hurt
let trail = [];           // where the player has been, used by the ghosts
let clock = 0;
let slowTimer = 0;
let stripTimer = 0;       // while above 0 your boss powers do not work
let beaten = [];          // names and rewards won in this wave

// Decides which bosses, if any, belong to this wave.
function prepareBossWave() {
  pendingBosses = [];
  enemyShots = [];
  zones = [];
  trail = [];
  beaten = [];
  slowTimer = 0;
  stripTimer = 0;
  if (wave % 5 !== 0) {
    return;
  }

  const number = wave / 5;
  leftToSpawn = Math.min(wave, 25);

  if (number < BOSSES.length) {
    const info = BOSSES[number - 1];
    pendingBosses.push({ info: info, abilities: info.abilities, share: 1, slowness: 1 });
  } else if (number === BOSSES.length) {
    // The final fight: all ten bosses and no pawns.
    leftToSpawn = 0;
    for (const info of BOSSES) {
      const isFinal = info.id === "overlord";
      pendingBosses.push({
        info: info,
        abilities: info.abilities,
        share: isFinal ? 1 : 0.25,
        slowness: isFinal ? 1 : 3     // the nine helpers use their abilities less often
      });
    }
  } else {
    addRandomBosses();
  }
  breakTimer = 3.5;
}

// After the final boss: 2 or 3 bosses, each with 2 or 3 abilities.
function addRandomBosses() {
  const others = BOSSES.slice(0, -1);
  const allAbilities = others.map(info => info.abilities[0]);
  const chosen = Phaser.Utils.Array.Shuffle([...others]).slice(0, Phaser.Math.Between(2, 3));
  for (let i = 0; i < chosen.length; i++) {
    const info = chosen[i];
    const extra = Phaser.Utils.Array.Shuffle(allAbilities.filter(a => a !== info.abilities[0]));
    const abilities = [info.abilities[0], ...extra.slice(0, Phaser.Math.Between(1, 2))];
    if (i === 0) {
      abilities.push("strip");
    }
    pendingBosses.push({ info: info, abilities: abilities, share: 0.7, slowness: 1.5 });
  }
}

function spawnBosses() {
  if (pendingBosses.length === 0) {
    return;
  }
  const count = pendingBosses.length;
  pendingBosses.forEach((entry, i) => monsters.push(newBoss(entry, i, count)));
  pendingBosses = [];
  scene.cameras.main.shake(600, 0.015);
  scene.cameras.main.flash(300, 120, 0, 0);
  playSound("roar");
}

// Boss health grows with your strength, so a fight stays long however you upgrade.
function newBoss(entry, index, count) {
  const number = Math.min(wave / 5, BOSSES.length);
  const damagePerSecond = stats.damage * stats.shots / stats.shotDelay;
  const fightSeconds = 12 + number;
  const health = Math.max(80 * number, damagePerSecond * fightSeconds) * entry.share;
  const big = entry.info.id === "overlord" ? 56 : count > 3 ? 24 : 42;

  return {
    boss: entry.info,
    abilities: entry.abilities,
    slowness: entry.slowness,
    x: scene.scale.width * (index % 5 + 1) / (Math.min(count, 5) + 1),
    y: count === 1 ? -big : 60 + Math.floor(index / 5) * 70,
    radius: big,
    health: health,
    maxHealth: health,
    speed: 75,
    damage: 18 + number * 2,
    hitTimer: 0,
    burn: 0,
    slow: 0,
    timers: {},
    dashTimer: 5 + Math.random() * 3,
    dashAngle: 0
  };
}

function activeBosses() {
  return monsters.filter(monster => monster.boss);
}

// A boss under half health is angry: faster and uses abilities more often.
function isAngry(boss) {
  return boss.health < boss.maxHealth / 2;
}

// Bosses walk at you, then stop, glow and charge.
function moveBoss(boss, distance, speed, seconds) {
  boss.dashTimer -= seconds;
  if (boss.dashTimer > 0.7) {
    const angle = aimAtPlayer(boss);
    const pace = speed * (isAngry(boss) ? 1.4 : 1);
    if (distance > boss.radius) {
      boss.x += Math.cos(angle) * pace * seconds;
      boss.y += Math.sin(angle) * pace * seconds;
    }
    boss.dashAngle = angle;
  } else if (boss.dashTimer <= 0) {
    boss.x += Math.cos(boss.dashAngle) * 420 * seconds;
    boss.y += Math.sin(boss.dashAngle) * 420 * seconds;
    if (boss.dashTimer < -0.5) {
      boss.dashTimer = (isAngry(boss) ? 4 : 6) * boss.slowness;
    }
  }
  boss.x = Phaser.Math.Clamp(boss.x, 0, scene.scale.width);
  boss.y = Phaser.Math.Clamp(boss.y, -boss.radius, scene.scale.height);
}

// Runs one of the boss timers. Returns true when it is time to act.
function ready(boss, name, every, seconds) {
  if (boss.timers[name] === undefined) {
    boss.timers[name] = every * 0.5;
  }
  boss.timers[name] -= seconds * (isAngry(boss) ? 1.5 : 1) / boss.slowness;
  if (boss.timers[name] <= 0) {
    boss.timers[name] = every;
    return true;
  }
  return false;
}

const ABILITIES = {
  ghost: (boss, seconds) => {
    const past = pastPosition(2);
    if (past && Math.hypot(past.x - player.x, past.y - player.y) < PLAYER_RADIUS * 2) {
      hurtPlayer(16);
    }
  },
  pull: (boss, seconds) => {
    // Every 5 seconds: 1 second of warning, then 1.5 seconds of pull.
    boss.timers.pull = ((boss.timers.pull || 0) + seconds / boss.slowness) % 5;
    if (boss.timers.pull > 3.5) {
      const angle = Math.atan2(boss.y - player.y, boss.x - player.x);
      player.x += Math.cos(angle) * 170 * seconds;
      player.y += Math.sin(angle) * 170 * seconds;
      keepPlayerInside();
    }
  },
  fire: (boss, seconds) => {
    if (ready(boss, "fire", 2, seconds)) {
      for (let i = -2; i <= 2; i++) {
        enemyShot(boss, aimAtPlayer(boss) + i * 0.25, 230, "fire", 14);
      }
    }
  },
  ice: (boss, seconds) => {
    if (ready(boss, "ice", 3, seconds)) {
      for (let i = 0; i < 12; i++) {
        enemyShot(boss, i / 12 * Math.PI * 2, 160, "ice", 10);
      }
    }
  },
  shield: (boss, seconds) => {
    for (const stone of shieldStones(boss)) {
      if (Math.hypot(stone.x - player.x, stone.y - player.y) < PLAYER_RADIUS + 10) {
        hurtPlayer(14);
      }
    }
  },
  blink: (boss, seconds) => {
    if (boss.timers.target) {
      boss.timers.wait -= seconds;
      if (boss.timers.wait <= 0) {
        boss.x = boss.timers.target.x;
        boss.y = boss.timers.target.y;
        boss.timers.target = null;
      }
    } else if (ready(boss, "blink", 4, seconds)) {
      boss.timers.target = { x: player.x, y: player.y };
      boss.timers.wait = 0.8;
    }
  },
  brood: (boss, seconds) => {
    if (ready(boss, "brood", 3.5, seconds) && monsters.length < 60) {
      for (let i = 0; i < 4; i++) {
        const pawn = newPawn();
        pawn.x = boss.x + Phaser.Math.Between(-30, 30);
        pawn.y = boss.y + Phaser.Math.Between(-30, 30);
        monsters.push(pawn);
      }
    }
  },
  poison: (boss, seconds) => {
    if (ready(boss, "poison", 0.35, seconds)) {
      addZone(boss.x, boss.y, 30, 0.4, 6, "poison", 22);
    }
  },
  lightning: (boss, seconds) => {
    if (ready(boss, "lightning", 2.5, seconds)) {
      addZone(player.x, player.y, 46, 0.9, 0.25, "lightning", 120);
      for (let i = 0; i < 3; i++) {
        addZone(Math.random() * scene.scale.width, Math.random() * scene.scale.height,
          46, 0.9, 0.25, "lightning", 120);
      }
    }
  },
  strip: (boss, seconds) => {
    if (ready(boss, "strip", 14, seconds)) {
      stripTimer = Phaser.Math.Between(5, 10);
      scene.cameras.main.flash(300, 90, 0, 120);
    }
  }
};

function updateBosses(seconds) {
  clock += seconds;
  trail.push({ time: clock, x: player.x, y: player.y });
  while (trail.length > 0 && trail[0].time < clock - 3) {
    trail.shift();
  }
  for (const boss of activeBosses()) {
    for (const ability of boss.abilities) {
      ABILITIES[ability](boss, seconds);
    }
  }
}

// Where the player was this many seconds ago, or null if not known yet.
function pastPosition(seconds) {
  for (let i = trail.length - 1; i >= 0; i--) {
    if (trail[i].time <= clock - seconds) {
      return trail[i];
    }
  }
  return null;
}

function shieldStones(boss) {
  const stones = [];
  for (let i = 0; i < 4; i++) {
    const angle = clock * 2 + i / 4 * Math.PI * 2;
    const reach = boss.radius + 28;
    stones.push({ x: boss.x + Math.cos(angle) * reach, y: boss.y + Math.sin(angle) * reach });
  }
  return stones;
}

function shieldBlocks(bullet) {
  return activeBosses().some(boss => boss.abilities.includes("shield") &&
    shieldStones(boss).some(stone => Math.hypot(stone.x - bullet.x, stone.y - bullet.y) < 14));
}

function aimAtPlayer(from) {
  return Math.atan2(player.y - from.y, player.x - from.x);
}

function enemyShot(from, angle, speed, kind, damage) {
  enemyShots.push({
    x: from.x, y: from.y,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    kind: kind, damage: damage, life: 5
  });
}

// A zone warns for "delay" seconds, then hurts for "life" seconds.
// "damage" is per second, so standing in it longer hurts more.
function addZone(x, y, radius, delay, life, kind, damage) {
  zones.push({ x: x, y: y, radius: radius, delay: delay, life: life, kind: kind, damage: damage });
}

function updateHazards(seconds) {
  slowTimer -= seconds;
  stripTimer -= seconds;

  for (const shot of enemyShots) {
    shot.x += shot.vx * seconds;
    shot.y += shot.vy * seconds;
    shot.life -= seconds;
    if (Math.hypot(shot.x - player.x, shot.y - player.y) < PLAYER_RADIUS + 6) {
      shot.life = 0;
      const immune = (shot.kind === "fire" && hasPower("ember")) || (shot.kind === "ice" && hasPower("frost"));
      if (!immune) {
        hurtPlayer(shot.damage);
        if (shot.kind === "ice") { slowTimer = 2; }
      }
    }
  }
  enemyShots = enemyShots.filter(shot => shot.life > 0);

  for (const zone of zones) {
    if (zone.delay > 0) {
      zone.delay -= seconds;
      continue;
    }
    zone.life -= seconds;
    if (zone.kind === "mine") {
      for (const monster of monsters) {
        if (Math.hypot(monster.x - zone.x, monster.y - zone.y) < zone.radius + monster.radius) {
          monster.health -= zone.damage * seconds;
        }
      }
    } else if (Math.hypot(player.x - zone.x, player.y - zone.y) < zone.radius) {
      const immune = (zone.kind === "poison" && hasPower("serpent")) ||
        (zone.kind === "lightning" && hasPower("storm"));
      if (!immune && dashTime <= 0) {
        player.health -= zone.damage * seconds;
        hurtTimer = 0.1;
      }
    }
  }
  zones = zones.filter(zone => zone.life > 0);
}

function bossDefeated(boss) {
  if (!powers.has(boss.boss.id)) {
    powers.add(boss.boss.id);
    beaten.push(boss.boss);
  }
}

function rewardText() {
  return beaten.map(info => "You beat " + info.name + ". " + info.reward + " ").join("");
}
