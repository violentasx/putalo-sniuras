/**
 * Big Bass Vegas 1000 — Procedural Web Audio Synthesizer
 * Zero external assets: crisp slot SFX + optional funky Vegas synth bassline.
 */
window.BBV = window.BBV || {};

window.BBV.AUDIO = (function () {
  let ctx = null;
  let sfxEnabled = true;
  let musicEnabled = true;
  let musicTimer = null;
  let musicMode = 'base'; // 'base' | 'bonus'
  let stepIdx = 0;

  function ensureCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainPeak = 0.14, delay = 0, slideTo = null) {
    if (!sfxEnabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, gainPeak = 0.12, filterFreq = 1200, delay = 0) {
    if (!sfxEnabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const src = c.createBufferSource();
    src.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = c.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // --- Slot Sound Effects ---
  function playClick() {
    tone(660, 0.05, 'triangle', 0.08, 0, 880);
  }

  function playSpinStart() {
    tone(190, 0.14, 'sawtooth', 0.08, 0, 420);
    noiseBurst(0.12, 0.05, 900);
  }

  function playReelStop(reelIdx) {
    const base = 105 + reelIdx * 14;
    tone(base, 0.09, 'triangle', 0.16, 0, 58);
    noiseBurst(0.045, 0.06, 600);
  }

  function speakPhrase(text, opts = {}) {
    if (!sfxEnabled || typeof window.speechSynthesis === 'undefined') return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.pitch = opts.pitch ?? 1.0;
      utter.rate = opts.rate ?? 1.0;
      utter.volume = opts.volume ?? 1.0;

      const voices = synth.getVoices();
      if (voices && voices.length > 0) {
        const preferred = voices.find(v => /en[-_]US/i.test(v.lang) && /Google|Mark|Guy|Aria|Zira|David/i.test(v.name))
          || voices.find(v => /^en/i.test(v.lang));
        if (preferred) utter.voice = preferred;
      }
      synth.speak(utter);
    } catch (_) {
      // Ignore speech synthesis errors on restricted platforms
    }
  }

  function playElectricZap(intensity = 1) {
    noiseBurst(0.11 * intensity, 0.14, 3800, 0);
    tone(1400, 0.09, 'sawtooth', 0.08 * intensity, 0, 220);
    tone(2400, 0.07, 'square', 0.05 * intensity, 0.04, 620);
  }

  // Sound #1: Swiping/scraping a plastic card across a table
  function playCardSwipeSound() {
    const c = ensureCtx();
    if (!c || !sfxEnabled) return;
    const now = c.currentTime;

    // 1) Sharp plastic edge tap down on table
    noiseBurst(0.018, 0.18, 3400, 0);
    tone(1850, 0.025, 'triangle', 0.09, 0, 720);

    // 2) Fast card-scrape friction across glossy table surface
    const dur = 0.28;
    const bufSize = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06; // crisp pink-ish texture
      data[i] = white * 0.55 + last * 1.4;
    }

    const src = c.createBufferSource();
    src.buffer = buf;

    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(3.6, now + 0.02);
    bp.frequency.setValueAtTime(1600, now + 0.02);
    bp.frequency.exponentialRampToValueAtTime(4200, now + 0.16);
    bp.frequency.exponentialRampToValueAtTime(2100, now + 0.30);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, now + 0.015);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.05);
    gain.gain.setValueAtTime(0.24, now + 0.21);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(c.destination);
    src.start(now + 0.015);
    src.stop(now + 0.32);

    // 3) Crisp card flick lift-off at end
    noiseBurst(0.022, 0.16, 4400, 0.26);
    playElectricZap(0.5);
  }

  // Sound #2: Sharp sniff / inhale through a straw/tube
  function playStrawSniffSound() {
    const c = ensureCtx();
    if (!c || !sfxEnabled) return;
    const now = c.currentTime;
    const dur = 0.38;

    const bufSize = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = c.createBufferSource();
    src.buffer = buf;

    // Narrow cylindrical tube resonance
    const tubeFilter = c.createBiquadFilter();
    tubeFilter.type = 'bandpass';
    tubeFilter.Q.setValueAtTime(6.8, now);
    tubeFilter.frequency.setValueAtTime(1150, now);
    tubeFilter.frequency.exponentialRampToValueAtTime(2950, now + 0.24);
    tubeFilter.frequency.exponentialRampToValueAtTime(2200, now + dur);

    // Airy high-frequency nasal rush
    const airFilter = c.createBiquadFilter();
    airFilter.type = 'highpass';
    airFilter.frequency.setValueAtTime(3600, now);

    const tubeGain = c.createGain();
    tubeGain.gain.setValueAtTime(0.001, now);
    tubeGain.gain.linearRampToValueAtTime(0.34, now + 0.045);
    tubeGain.gain.setValueAtTime(0.30, now + 0.27);
    tubeGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    const airGain = c.createGain();
    airGain.gain.setValueAtTime(0.001, now);
    airGain.gain.linearRampToValueAtTime(0.14, now + 0.05);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(tubeFilter);
    tubeFilter.connect(tubeGain);
    tubeGain.connect(c.destination);

    src.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(c.destination);

    src.start(now);
    src.stop(now + dur + 0.02);

    playElectricZap(0.65);
  }

  function playScatterLand(countSoFar) {
    if (!sfxEnabled) return;
    if (countSoFar <= 1) {
      // 1st Scatter: card scraping across table
      playCardSwipeSound();
    } else if (countSoFar === 2) {
      // 2nd Scatter: sniffing through a straw/tube
      playStrawSniffSound();
    } else if (countSoFar === 3) {
      // 3rd Scatter: "Ou jeee!"
      playElectricZap(1.0);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, i * 0.04));
      speakPhrase('Oh yeah!', { pitch: 0.85, rate: 0.88, volume: 1.0 });
    } else if (countSoFar === 4) {
      // 4th Scatter: "OMG!"
      playElectricZap(1.2);
      [659.25, 880, 1174.66, 1567.98].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.08, i * 0.04));
      speakPhrase('O M G!', { pitch: 1.25, rate: 1.12, volume: 1.0 });
    } else {
      // 5th Scatter: "What the fuck!"
      playElectricZap(1.5);
      tone(110, 0.55, 'sawtooth', 0.22, 0, 38);
      noiseBurst(0.35, 0.18, 900, 0.02);
      speakPhrase('What the fuck!', { pitch: 1.05, rate: 0.96, volume: 1.0 });
    }
  }

  function playAnticipationTick() {
    tone(320, 0.08, 'sawtooth', 0.07, 0, 480);
    tone(640, 0.06, 'sine', 0.05, 0.04, 840);
  }

  function playSmallWin() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => tone(f, 0.26, 'triangle', 0.11, i * 0.065));
  }

  function playBigWin() {
    const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    arp.forEach((f, i) => {
      tone(f, 0.35, 'sawtooth', 0.08, i * 0.07);
      tone(f * 0.5, 0.35, 'triangle', 0.10, i * 0.07);
    });
  }

  function playFishCollect(idx = 0) {
    const f = 580 + idx * 70;
    tone(f, 0.14, 'sine', 0.14, 0, f * 1.35);
    tone(f * 1.5, 0.12, 'triangle', 0.09, 0.05);
  }

  function playWildLand(color) {
    const base = color === 'red' ? 440 : 392;
    tone(base, 0.18, 'sawtooth', 0.11, 0, base * 1.5);
    tone(base * 2, 0.25, 'triangle', 0.12, 0.08);
  }

  function playDynamite() {
    noiseBurst(0.55, 0.22, 240, 0);
    tone(120, 0.45, 'sawtooth', 0.18, 0, 32);
    noiseBurst(0.28, 0.14, 1400, 0.05);
  }

  function playHook() {
    tone(280, 0.45, 'triangle', 0.12, 0, 820);
    tone(560, 0.22, 'sine', 0.11, 0.28, 1120);
  }

  function playLevelUp() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((f, i) => {
      tone(f, 0.24, 'triangle', 0.14, i * 0.08);
      tone(f * 0.5, 0.24, 'sawtooth', 0.06, i * 0.08);
    });
  }

  function playBonusTrigger() {
    const fanfare = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((f, i) => {
      tone(f, 0.38, 'sawtooth', 0.09, i * 0.09);
      tone(f * 1.25, 0.34, 'triangle', 0.08, i * 0.09 + 0.03);
    });
  }

  function playCoinTick() {
    tone(1480 + Math.random() * 260, 0.045, 'sine', 0.055);
  }

  // --- Subtle Vegas Electro-Swing Ambient Groove ---
  const BASE_GROOVE = [130.81, 0, 164.81, 196.0, 220.0, 0, 196.0, 164.81];
  const BONUS_GROOVE = [146.83, 174.61, 220.0, 261.63, 293.66, 220.0, 261.63, 329.63];

  function tickMusic() {
    if (!musicEnabled || !ctx || ctx.state !== 'running') return;
    const seq = musicMode === 'bonus' ? BONUS_GROOVE : BASE_GROOVE;
    const note = seq[stepIdx % seq.length];
    stepIdx++;
    if (note > 0) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = musicMode === 'bonus' ? 'sawtooth' : 'triangle';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = musicMode === 'bonus' ? 900 : 520;

      osc.frequency.setValueAtTime(note, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(musicMode === 'bonus' ? 0.04 : 0.03, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  function startMusicLoop() {
    if (musicTimer) return;
    musicTimer = setInterval(tickMusic, 240);
  }

  function setMusicMode(mode) {
    musicMode = mode;
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = setInterval(tickMusic, mode === 'bonus' ? 185 : 240);
    }
  }

  function setSfxEnabled(v) { sfxEnabled = !!v; }
  function setMusicEnabled(v) {
    musicEnabled = !!v;
    if (musicEnabled) {
      ensureCtx();
      startMusicLoop();
    }
  }
  function unlock() {
    ensureCtx();
    if (typeof window.speechSynthesis !== 'undefined') {
      window.speechSynthesis.getVoices();
    }
    if (musicEnabled) startMusicLoop();
  }

  return {
    unlock,
    setSfxEnabled,
    setMusicEnabled,
    setMusicMode,
    isSfxEnabled: () => sfxEnabled,
    isMusicEnabled: () => musicEnabled,
    playClick,
    playSpinStart,
    playReelStop,
    playScatterLand,
    playAnticipationTick,
    playSmallWin,
    playBigWin,
    playFishCollect,
    playWildLand,
    playDynamite,
    playHook,
    playLevelUp,
    playBonusTrigger,
    playCoinTick
  };
})();
