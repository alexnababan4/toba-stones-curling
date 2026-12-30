// Synthesized sound with WebAudio — no audio files, nothing to download.
// A low granite rumble while a stone slides, a sharp click when stones
// collide, brush swishes while sweeping, and a small chime when an end is
// scored. Everything is created lazily on the first user gesture, as
// browsers require, and the module is a silent no-op where WebAudio is
// unavailable (headless renders included).

export function makeAudio() {
  let ctx = null;
  let rumbleGain = null;
  let rumbleFilter = null;
  let sweepGain = null;
  let muted = false;

  function noiseBuffer() {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Brown-ish noise: deep and rumbly, like granite on pebbled ice.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  function ensure() {
    if (ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = noiseBuffer();
    rumbleSrc.loop = true;
    rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 220;
    rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0;
    rumbleSrc.connect(rumbleFilter).connect(rumbleGain).connect(ctx.destination);
    rumbleSrc.start();

    const sweepSrc = ctx.createBufferSource();
    sweepSrc.buffer = noiseBuffer();
    sweepSrc.loop = true;
    sweepSrc.playbackRate.value = 2.6;
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'bandpass';
    sweepFilter.frequency.value = 2400;
    sweepFilter.Q.value = 0.8;
    sweepGain = ctx.createGain();
    sweepGain.gain.value = 0;
    sweepSrc.connect(sweepFilter).connect(sweepGain).connect(ctx.destination);
    sweepSrc.start();
  }

  function blip(freq, dur, gain, type = 'sine', when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      if (muted && ctx) {
        rumbleGain.gain.value = 0;
        sweepGain.gain.value = 0;
      }
      return muted;
    },
    get muted() {
      return muted;
    },
    // Called every frame with the fastest stone speed and sweep intensity.
    update(maxSpeed, sweepIntensity) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const rumble = Math.min(0.5, (maxSpeed / 520) * 0.55);
      rumbleGain.gain.setTargetAtTime(maxSpeed > 12 ? rumble : 0, t, 0.08);
      rumbleFilter.frequency.setTargetAtTime(160 + maxSpeed * 0.9, t, 0.1);
      sweepGain.gain.setTargetAtTime(sweepIntensity * 0.16, t, 0.05);
    },
    impact(strength) {
      if (!ctx || muted) return;
      // Granite click: a short high tick over a low thock.
      blip(2100 + strength * 900, 0.07, 0.12 + strength * 0.3, 'triangle');
      blip(240, 0.12, 0.1 + strength * 0.25, 'sine');
    },
    deliver() {
      blip(520, 0.14, 0.08, 'sine');
      blip(780, 0.18, 0.06, 'sine', 0.07);
    },
    score(points) {
      const notes = [523, 659, 784, 1046];
      for (let i = 0; i < Math.min(4, 1 + points); i++) {
        blip(notes[i], 0.34, 0.12, 'triangle', i * 0.11);
      }
    },
    turn() {
      blip(660, 0.1, 0.05, 'sine');
    },
  };
}
