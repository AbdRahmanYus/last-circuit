// Sounds are made by the browser, so there are no audio files to load.

let audio = null;
let muted = false;
const lastPlayed = {};

// Each sound: wave shape, start pitch, end pitch, length in seconds, volume.
const SOUNDS = {
  shot: ["square", 620, 300, 0.07, 0.04],
  hit: ["triangle", 220, 120, 0.06, 0.1],
  death: ["sawtooth", 300, 60, 0.15, 0.08],
  hurt: ["sawtooth", 140, 70, 0.2, 0.25],
  dash: ["sine", 300, 900, 0.15, 0.15],
  upgrade: ["triangle", 440, 880, 0.3, 0.2],
  roar: ["sawtooth", 110, 35, 1.1, 0.3],
  over: ["triangle", 330, 80, 0.9, 0.25]
};

// Browsers only allow sound after the player taps or presses a key.
function unlockSound() {
  if (!audio && window.AudioContext) {
    audio = new AudioContext();
  }
  if (audio && audio.state === "suspended") {
    audio.resume();
  }
}

function playSound(name) {
  if (!audio || muted) {
    return;
  }
  // Skip repeats that come too close together, which only makes noise.
  if (audio.currentTime - (lastPlayed[name] || 0) < 0.06) {
    return;
  }
  lastPlayed[name] = audio.currentTime;

  const [shape, from, to, length, loudness] = SOUNDS[name];
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = shape;
  tone.frequency.setValueAtTime(from, audio.currentTime);
  tone.frequency.exponentialRampToValueAtTime(to, audio.currentTime + length);
  volume.gain.setValueAtTime(loudness, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
  tone.connect(volume).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + length);
}
