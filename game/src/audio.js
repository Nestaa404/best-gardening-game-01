// Tiny WebAudio synth: every sound is made here, no files. The context is created
// on the first user gesture (browsers insist), and M mutes.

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

  function tone(freqFrom, freqTo, seconds, type, gain, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
    amp.gain.setValueAtTime(gain || 0.08, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, gain, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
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
    click() { tone(660, 520, 0.06, 'triangle', 0.05); },
    plant() { tone(280, 560, 0.12, 'sine', 0.09); noise(0.08, 0.03); },
    water() { noise(0.35, 0.07); tone(420, 240, 0.25, 'sine', 0.03); },
    harvest() { tone(620, 620, 0.09, 'triangle', 0.08); tone(930, 930, 0.14, 'triangle', 0.08, 0.08); },
    coin() { tone(990, 990, 0.07, 'square', 0.04); tone(1320, 1320, 0.12, 'square', 0.04, 0.06); },
    order() { tone(784, 784, 0.1, 'triangle', 0.08); tone(1046, 1046, 0.16, 'triangle', 0.08, 0.09); },
    pest() { tone(180, 120, 0.18, 'sawtooth', 0.05); },
    denied() { tone(200, 140, 0.14, 'square', 0.05); },
    day() {
      tone(1175, 1568, 0.12, 'sine', 0.05);
      tone(1318, 1760, 0.12, 'sine', 0.05, 0.14);
      tone(1568, 2093, 0.18, 'sine', 0.05, 0.28);
    },
    win() {
      const notes = [523, 659, 784, 1046, 784, 1046];
      notes.forEach((n, i) => tone(n, n, 0.22, 'triangle', 0.09, i * 0.13));
    },
    lose() {
      const notes = [392, 330, 262];
      notes.forEach((n, i) => tone(n, n * 0.94, 0.3, 'triangle', 0.08, i * 0.2));
    },
  };
}
