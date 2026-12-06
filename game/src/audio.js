// Synthesised sound, made in code with the Web Audio API: no audio files, nothing
// to load. A soft thrust hum follows the drive, a scan chirps while it channels,
// and every discovery lands with a small three-note chime. Sound starts on the
// first key or click, as browsers require a gesture before any audio.

export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustOsc = null;
  let thrustGain = null;

  function ensure() {
    if (ctx !== null) return true;
    try {
      const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioCtor) return false;
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.5) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + at;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    scanChirp(progress) {
      tone(520 + progress * 420, 0, 0.09, 'sine', 0.18);
    },
    discoveryChime() {
      tone(523.25, 0, 0.34, 'sine', 0.4);
      tone(659.25, 0.09, 0.34, 'sine', 0.4);
      tone(783.99, 0.18, 0.5, 'triangle', 0.42);
    },
    beaconChime() {
      tone(392, 0, 0.4, 'triangle', 0.42);
      tone(587.33, 0.11, 0.4, 'triangle', 0.42);
      tone(880, 0.22, 0.62, 'sine', 0.4);
    },
    thud() {
      tone(82, 0, 0.28, 'sawtooth', 0.5);
      tone(55, 0.02, 0.34, 'square', 0.3);
    },
    dockClank() {
      tone(220, 0, 0.16, 'square', 0.25);
      tone(330, 0.08, 0.22, 'sine', 0.3);
    },
    alarm() {
      tone(740, 0, 0.16, 'square', 0.22);
      tone(740, 0.22, 0.16, 'square', 0.22);
    },
    victoryFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => tone(freq, i * 0.13, 0.55, 'triangle', 0.42));
    },
    setThrust(on, boosting) {
      if (!ensure()) return;
      if (on && thrustOsc === null) {
        thrustOsc = ctx.createOscillator();
        thrustGain = ctx.createGain();
        thrustOsc.type = 'sawtooth';
        thrustOsc.frequency.value = boosting ? 74 : 52;
        thrustGain.gain.value = 0.05;
        thrustOsc.connect(thrustGain).connect(master);
        thrustOsc.start();
      } else if (on && thrustOsc !== null) {
        thrustOsc.frequency.value = boosting ? 74 : 52;
      } else if (!on && thrustOsc !== null) {
        thrustOsc.stop();
        thrustOsc.disconnect();
        thrustGain.disconnect();
        thrustOsc = null;
        thrustGain = null;
      }
    },
  };
}
