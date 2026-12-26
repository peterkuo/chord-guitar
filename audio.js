'use strict';

// Zero-asset realistic acoustic guitar synthesizer using Karplus-Strong synthesis.
// Designed for iOS Safari safety: lazy AudioContext creation, bounded buffer sizes,
// visibilitychange suspend, and zero silent audio keep-alive loops.

const GuitarAudio = (() => {
  let ctx = null;
  let masterGain = null;
  let bodyFilter = null;
  let volume = 0.8;
  const activeTimers = new Set();
  const activeSources = new Set();

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx || ctx.state === 'closed') {
      ctx = new AudioCtx();
      bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.value = 3400;
      bodyFilter.Q.value = 0.7;

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'peaking';
      warmth.frequency.value = 185;
      warmth.Q.value = 1.2;
      warmth.gain.value = 3.5;

      masterGain = ctx.createGain();
      masterGain.gain.value = volume * 0.65;

      bodyFilter.connect(warmth);
      warmth.connect(masterGain);
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setVolume(next) {
    const v = Number(next);
    if (!Number.isFinite(v)) return;
    volume = Math.max(0, Math.min(1, v));
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(volume * 0.65, ctx.currentTime, 0.02);
    }
  }

  function getVolume() {
    return volume;
  }

  function stopScheduled() {
    for (const id of activeTimers) clearTimeout(id);
    activeTimers.clear();
  }

  function stopAll() {
    stopScheduled();
    for (const src of activeSources) {
      try { src.stop(); } catch {}
    }
    activeSources.clear();
  }

  // Generate one Karplus-Strong plucked acoustic guitar string buffer
  function synthesizeStringBuffer(audioCtx, freq, durationSec = 2.1, brightness = 0.5) {
    const sr = Math.min(48000, Math.max(22050, audioCtx.sampleRate || 44100));
    const len = Math.floor(sr * durationSec);
    const buffer = audioCtx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);

    const period = Math.max(2, Math.round(sr / freq));
    const delayLine = new Float32Array(period);

    // Warm shaped noise excitation (pick transient softened by brightness)
    let prev = 0;
    const smooth = 0.25 + (1 - brightness) * 0.55;
    for (let i = 0; i < period; i++) {
      const white = Math.random() * 2 - 1;
      prev = white * (1 - smooth) + prev * smooth;
      delayLine[i] = prev;
    }

    // Frequency-dependent damping so low wound strings sustain warmly, high strings sparkle naturally
    const baseDecay = freq < 140 ? 0.9968 : freq < 260 ? 0.9956 : 0.9938;
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const nextIdx = (idx + 1) % period;
      const sample = delayLine[idx];
      data[i] = sample;
      // 2-point Karplus-Strong averaging filter with gentle decay
      delayLine[idx] = baseDecay * 0.5 * (sample + delayLine[nextIdx]);
      idx = nextIdx;
    }

    // Apply tiny attack/release envelope to eliminate clicks
    const attack = Math.min(48, len);
    const release = Math.min(Math.floor(sr * 0.08), len);
    for (let i = 0; i < attack; i++) data[i] *= i / attack;
    for (let i = 0; i < release; i++) data[len - 1 - i] *= i / release;

    return buffer;
  }

  function pluckMidi(midi, opts = {}) {
    if (!Number.isFinite(midi) || volume <= 0.001) return false;
    const audioCtx = ensureContext();
    if (!audioCtx || !bodyFilter) return false;

    const now = audioCtx.currentTime;
    const when = now + (opts.delaySec || 0);
    const freq = ChordEngine.midiToFreq(midi);
    const brightness = opts.brightness ?? (midi < 52 ? 0.42 : midi < 60 ? 0.58 : 0.72);
    const gainLevel = opts.gain ?? 0.55;
    const duration = midi < 50 ? 2.4 : midi < 60 ? 2.0 : 1.75;

    try {
      const buf = synthesizeStringBuffer(audioCtx, freq, duration, brightness);
      const source = audioCtx.createBufferSource();
      source.buffer = buf;

      const stringGain = audioCtx.createGain();
      stringGain.gain.setValueAtTime(gainLevel, when);

      // Slight stereo pan across guitar neck (low strings slightly left, high slightly right)
      if (typeof audioCtx.createStereoPanner === 'function' && Number.isInteger(opts.stringIndex)) {
        const panner = audioCtx.createStereoPanner();
        panner.pan.value = ((opts.stringIndex / 5) - 0.5) * 0.36;
        source.connect(stringGain);
        stringGain.connect(panner);
        panner.connect(bodyFilter);
      } else {
        source.connect(stringGain);
        stringGain.connect(bodyFilter);
      }

      activeSources.add(source);
      source.onended = () => activeSources.delete(source);
      source.start(when);
      return true;
    } catch {
      return false;
    }
  }

  function playChord(midis, mode = 'down', onString = null) {
    stopScheduled();
    if (!Array.isArray(midis)) return false;

    const played = [];
    for (let s = 0; s < midis.length; s++) {
      if (midis[s] !== null && Number.isFinite(midis[s])) played.push({ s, midi: midis[s] });
    }
    if (!played.length) return false;

    if (mode === 'up') played.reverse();
    const stepMs = mode === 'arpeggio' ? 165 : mode === 'up' ? 24 : 30;
    const baseGain = mode === 'arpeggio' ? 0.65 : 0.42;

    played.forEach(({ s, midi }, i) => {
      const delayMs = i * stepMs + (mode === 'arpeggio' ? 0 : Math.random() * 4);
      const timer = setTimeout(() => {
        activeTimers.delete(timer);
        if (typeof onString === 'function') onString(s, midi);
      }, delayMs);
      activeTimers.add(timer);
      pluckMidi(midi, {
        delaySec: delayMs / 1000,
        gain: baseGain * (mode === 'down' ? 1.0 - i * 0.04 : 0.92),
        stringIndex: s
      });
    });

    return true;
  }

  function isPlaying() {
    return activeTimers.size > 0;
  }

  function suspend() {
    stopScheduled();
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') suspend();
    });
  }

  return {
    setVolume,
    getVolume,
    pluckMidi,
    playChord,
    stopAll,
    suspend,
    isPlaying
  };
})();
