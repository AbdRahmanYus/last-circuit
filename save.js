// Keeps the checkpoint and best score on the player's own device.
// Storage can be blocked, so the game must work without it.

function readSave(key) {
  try {
    return JSON.parse(localStorage.getItem("lastCircuit." + key));
  } catch (error) {
    return null;
  }
}

function writeSave(key, value) {
  try {
    localStorage.setItem("lastCircuit." + key, JSON.stringify(value));
  } catch (error) {
    // Nothing to do. The player just will not have a saved game.
  }
}

// Saved after each boss wave, so a death does not send you back to wave 1.
function saveCheckpoint() {
  writeSave("checkpoint", { wave: wave + 1, kills: kills, stats: stats, powers: [...powers] });
}

// Returns true if this run beat the best score.
function saveBest() {
  const best = readSave("best");
  if (best && (best.wave > wave || (best.wave === wave && best.kills >= kills))) {
    return false;
  }
  writeSave("best", { wave: wave, kills: kills });
  return true;
}
