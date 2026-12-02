// Sound for the greenhouse season: a tiny WebAudio synth, no audio files.
// The context wakes on the first user gesture; M mutes. Combo harvests
// climb in pitch so a chain of ripe beds sounds as good as it pays.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      return true;
    } catch {
      return false;
    }
  }

  function tone(from, to, seconds, type, gain, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + seconds);
    amp.gain.setValueAtTime(gain || 0.08, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, gain, delay, freq) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 1700;
    const amp = ctx.createGain();
    amp.gain.value = gain || 0.05;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() { tone(640, 500, 0.06, 'triangle', 0.05); },
    plant() { tone(300, 580, 0.12, 'sine', 0.09); noise(0.07, 0.03); },
    water() { noise(0.4, 0.07, 0, 1500); tone(440, 230, 0.28, 'sine', 0.03); },
    harvest() { tone(620, 620, 0.09, 'triangle', 0.08); tone(930, 930, 0.14, 'triangle', 0.08, 0.08); },
    combo(level) {
      const base = 700 + Math.min(level, 8) * 70;
      tone(base, base, 0.09, 'triangle', 0.09);
      tone(base * 1.335, base * 1.335, 0.13, 'triangle', 0.09, 0.07);
    },
    coin() { tone(990, 990, 0.07, 'square', 0.04); tone(1320, 1320, 0.12, 'square', 0.04, 0.06); },
    order() { tone(784, 784, 0.1, 'triangle', 0.08); tone(1046, 1046, 0.16, 'triangle', 0.08, 0.09); },
    upgrade() { tone(523, 523, 0.1, 'triangle', 0.08); tone(659, 659, 0.1, 'triangle', 0.08, 0.09); tone(784, 784, 0.18, 'triangle', 0.09, 0.18); },
    pest() { tone(190, 120, 0.18, 'sawtooth', 0.05); },
    denied() { tone(200, 140, 0.14, 'square', 0.05); },
    day() {
      tone(1175, 1568, 0.12, 'sine', 0.05);
      tone(1318, 1760, 0.12, 'sine', 0.05, 0.14);
      tone(1568, 2093, 0.18, 'sine', 0.05, 0.28);
    },
    win() {
      [523, 659, 784, 1046, 784, 1046, 1318].forEach((n, i) => tone(n, n, 0.22, 'triangle', 0.09, i * 0.13));
    },
    lose() {
      [392, 330, 262].forEach((n, i) => tone(n, n * 0.94, 0.3, 'triangle', 0.08, i * 0.2));
    },
  };
}
