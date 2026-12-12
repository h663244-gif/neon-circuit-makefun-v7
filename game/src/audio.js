// WebAudio oscillator sounds for Neon Circuit. No audio files, no network.
// One job: short synth blips for every game event.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, durationMs, type, volume, slideTo) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + durationMs / 1000);
    gain.gain.setValueAtTime(volume || 0.06, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + durationMs / 1000);
  }

  return {
    unlock() {
      ensure();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    step() {
      tone(520, 70, 'square', 0.04, 640);
    },
    bump() {
      tone(120, 120, 'sawtooth', 0.07, 70);
    },
    click() {
      tone(880, 60, 'sine', 0.05);
    },
    switchFlip() {
      tone(220, 160, 'sawtooth', 0.07, 990);
    },
    cell() {
      tone(740, 90, 'sine', 0.06);
      setTimeout(() => tone(1108, 120, 'sine', 0.06), 70);
    },
    laserBuzz() {
      tone(180, 140, 'sawtooth', 0.05, 160);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 160, 'triangle', 0.07), i * 110));
    },
  };
}
