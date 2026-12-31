/**
 * 100% procedural WebAudio engine (zero external audio files).
 * Synthesizes stereo-panned fireworks (launch whoosh, deep burst, crackles),
 * countdown ticks, and a gentle ambient felt-piano score in D major.
 */

const D_MAJOR_CHORDS = [
  // Dmaj9, Bm7, Gmaj7, Aadd9
  [293.66, 369.99, 440.0, 554.37, 659.25],
  [246.94, 293.66, 369.99, 440.0, 587.33],
  [196.0, 246.94, 293.66, 369.99, 493.88],
  [220.0, 277.18, 329.63, 440.0, 554.37],
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbNode = null;
    this.noiseBuffer = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.isHidden = false;

    this.musicTimer = null;
    this.chordIndex = 0;
    this.stepIndex = 0;
    this.currentStage = 'intro';

    this.#bindVisibility();
  }

  #bindVisibility() {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      this.isHidden = document.hidden;
      if (!this.ctx) return;
      if (this.isHidden) {
        this.ctx.suspend().catch(() => {});
      } else {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.25;
      comp.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(comp);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.34 : 0;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.72 : 0;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.#createNoiseBuffer(1.8);
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.#createReverbImpulse(2.3, 2.8);

      const reverbReturn = this.ctx.createGain();
      reverbReturn.gain.value = 0.36;
      this.reverbNode.connect(reverbReturn);
      reverbReturn.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended' && !this.isHidden) {
      this.ctx.resume().catch(() => {});
    }

    this.startMusicLoop();
    return true;
  }

  #createNoiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  #createReverbImpulse(duration, decay) {
    const len = Math.floor(this.ctx.sampleRate * duration);
    const impulse = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        channel[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicEnabled ? 0.34 : 0,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.sfxEnabled ? 0.72 : 0,
        this.ctx.currentTime,
        0.06
      );
    }
  }

  setStage(stage) {
    this.currentStage = stage;
  }

  #createPanner(pan) {
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    const g = this.ctx.createGain();
    return g;
  }

  playCountdownTick(number) {
    if (!this.ctx || !this.sfxEnabled || this.isHidden) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const baseFreq = number <= 3 ? 659.25 : 523.25;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(number === 1 ? 0.24 : 0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(now);
    osc.stop(now + 0.52);
  }

  playLaunch(pan = 0, scale = 1) {
    if (!this.ctx || !this.sfxEnabled || this.isHidden) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.52);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08 * Math.min(1.2, scale), now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);

    const panner = this.#createPanner(pan);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.sfxGain);

    src.start(now);
    src.stop(now + 0.6);
  }

  playBurst(pan = 0, scale = 1, hasCrackle = false) {
    if (!this.ctx || !this.sfxEnabled || this.isHidden) return;
    const now = this.ctx.currentTime;
    const panner = this.#createPanner(pan);
    panner.connect(this.sfxGain);

    // 1. Chesty sub-bass thump
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(105, now);
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.34);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.38 * Math.min(1.3, scale), now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    subOsc.connect(subGain);
    subGain.connect(panner);
    subOsc.start(now);
    subOsc.stop(now + 0.45);

    // 2. Filtered explosion noise boom
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(920, now);
    lowpass.frequency.exponentialRampToValueAtTime(110, now + 0.75);

    const boomGain = this.ctx.createGain();
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.32 * Math.min(1.3, scale), now + 0.012);
    boomGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);

    noiseSrc.connect(lowpass);
    lowpass.connect(boomGain);
    boomGain.connect(panner);
    if (this.reverbNode) boomGain.connect(this.reverbNode);

    noiseSrc.start(now);
    noiseSrc.stop(now + 0.9);

    // 3. Staggered high-pass sparkle crackles
    if (hasCrackle) {
      const popCount = 7;
      for (let i = 0; i < popCount; i++) {
        const delay = 0.14 + Math.random() * 0.52;
        const popTime = now + delay;
        const pSrc = this.ctx.createBufferSource();
        pSrc.buffer = this.noiseBuffer;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2400 + Math.random() * 1400;

        const pGain = this.ctx.createGain();
        pGain.gain.setValueAtTime(0.001, popTime);
        pGain.gain.linearRampToValueAtTime(0.08, popTime + 0.005);
        pGain.gain.exponentialRampToValueAtTime(0.0008, popTime + 0.065);

        const jitterPan = this.#createPanner(pan + (Math.random() - 0.5) * 0.4);
        pSrc.connect(hp);
        hp.connect(pGain);
        pGain.connect(jitterPan);
        jitterPan.connect(this.sfxGain);

        pSrc.start(popTime, Math.random() * 0.5, 0.08);
      }
    }
  }

  playTextReveal(pan = 0) {
    this.playBurst(pan, 1.2, true);
    if (!this.ctx || !this.sfxEnabled || this.isHidden) return;
    const now = this.ctx.currentTime;
    // Warm golden bell shimmer chord (D5, F#5, A5)
    [587.33, 739.99, 880.0].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + idx * 0.04;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.8);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      if (this.reverbNode) gain.connect(this.reverbNode);
      osc.start(start);
      osc.stop(start + 1.9);
    });
  }

  startMusicLoop() {
    if (this.musicTimer) return;
    const stepMs = 460;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.isHidden || this.ctx.state !== 'running') {
        return;
      }
      this.#playFeltPianoStep();
    }, stepMs);
  }

  #playFeltPianoNote(freq, velocity = 0.14, duration = 2.2) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.12;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, now);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(velocity, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration + 0.05);
  }

  #playFeltPianoStep() {
    const chord = D_MAJOR_CHORDS[this.chordIndex % D_MAJOR_CHORDS.length];
    const pattern = [0, 2, 1, 3, 4, 2, 3, 1];
    const pos = this.stepIndex % pattern.length;
    const isSparse = this.currentStage === 'freeplay' || this.currentStage === 'closing';

    // Warm root bass at bar start
    if (pos === 0) {
      this.#playFeltPianoNote(chord[0] * 0.5, isSparse ? 0.11 : 0.16, 3.4);
    }

    if (!isSparse || pos % 2 === 0) {
      const noteFreq = chord[pattern[pos]];
      const vel = isSparse ? 0.085 : 0.125;
      this.#playFeltPianoNote(noteFreq, vel, 2.2);
    }

    this.stepIndex++;
    if (this.stepIndex % pattern.length === 0) {
      this.chordIndex = (this.chordIndex + 1) % D_MAJOR_CHORDS.length;
    }
  }
}
