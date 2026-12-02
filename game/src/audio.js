// Synthesised WebAudio only — no audio files, no network. Created on first gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq || 1200;
    const g = c.createGain();
    g.gain.value = vol || 0.1;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }
  return {
    unlock() { ensure(); },
    isMuted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    playDig() { noise(0.09, 0.16, 500); tone(90, 0.09, 'triangle', 0.14, 55); },
    playPlant() { tone(520, 0.1, 'sine', 0.12, 760); },
    playWater() { noise(0.28, 0.09, 2600); },
    playHarvest() { tone(660, 0.08, 'triangle', 0.12); tone(880, 0.12, 'triangle', 0.1); },
    playCoin() { tone(990, 0.09, 'sine', 0.1); setTimeout(() => tone(1320, 0.14, 'sine', 0.1), 70); },
    playWeedPull() { tone(300, 0.12, 'sawtooth', 0.06, 140); },
    playSnailBoing() { tone(180, 0.18, 'sine', 0.12, 520); },
    playBeeHum() { tone(220, 0.2, 'sine', 0.04, 240); },
    playHint() { tone(440, 0.06, 'sine', 0.05); },
    playDawn() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.09), i * 90)); },
    playFestival() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.11), i * 110)); },
  };
}
