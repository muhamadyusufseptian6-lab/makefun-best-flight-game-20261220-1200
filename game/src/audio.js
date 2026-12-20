// All sound is synthesised in the browser: twin props, slipstream, scoop
// roar, the drop whoosh and a radio squelch. No files, no network.
export function makeAudio() {
  let ctx = null, engine = null, wind = null, master = null;

  function noiseBuffer() {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  return {
    start() {
      if (ctx) { ctx.resume(); return; }
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
        const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 82;
        const osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 41;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
        engine = ctx.createGain(); engine.gain.value = 0.0;
        osc.connect(lp); osc2.connect(lp); lp.connect(engine); engine.connect(master);
        osc.start(); osc2.start();
        engine.osc = osc; engine.osc2 = osc2;
        const src = ctx.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900;
        wind = ctx.createGain(); wind.gain.value = 0.0;
        src.connect(bp); bp.connect(wind); wind.connect(master);
        src.start();
      } catch { ctx = null; }
    },
    update(throttle, speedKt, scooping) {
      if (!ctx || !engine) return;
      const t = ctx.currentTime;
      engine.gain.linearRampToValueAtTime(0.05 + throttle * 0.11, t + 0.1);
      engine.osc.frequency.linearRampToValueAtTime(64 + throttle * 58, t + 0.1);
      engine.osc2.frequency.linearRampToValueAtTime(32 + throttle * 29, t + 0.1);
      wind.gain.linearRampToValueAtTime(0.012 + speedKt / 5200 + (scooping ? 0.09 : 0), t + 0.1);
    },
    drop() {
      if (!ctx) return;
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, ctx.currentTime);
      lp.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.9);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.34, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.0);
      src.connect(lp); lp.connect(g); g.connect(master); src.start();
    },
    squelch() {
      if (!ctx) return;
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 1180;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.06, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
      osc.connect(g); g.connect(master); osc.start(); osc.stop(ctx.currentTime + 0.1);
    },
  };
}
