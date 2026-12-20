/* Zero-dependency Web Audio API sound synthesizer for Explorer Passport. */
window.PassportSFX = (() => {
  const MUTE_KEY = "ancient_pathways_passport_muted_v1";
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch (_) {}

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, startOffset, duration, type = "triangle", gainPeak = 0.14, freqEnd = null) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
      } catch (_) {}
      if (!muted) this.playClick();
      return muted;
    },
    playClick() {
      tone(520, 0, 0.06, "triangle", 0.08, 380);
    },
    playChime() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, i * 0.07, 0.28, "sine", 0.11));
    },
    playStamp() {
      // Wooden ink-stamp thump + warm brassy fifth
      tone(135, 0, 0.16, "triangle", 0.28, 48);
      tone(92, 0.01, 0.12, "square", 0.06, 40);
      tone(392.0, 0.08, 0.38, "triangle", 0.1);
      tone(587.33, 0.12, 0.42, "sine", 0.09);
    },
    playCorrect() {
      tone(587.33, 0, 0.14, "sine", 0.13);
      tone(880.0, 0.09, 0.26, "triangle", 0.13);
    },
    playWrong() {
      tone(280, 0, 0.16, "sawtooth", 0.06, 200);
    },
    playFanfare() {
      const seq = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      seq.forEach((n, i) => tone(n, i * 0.085, i === seq.length - 1 ? 0.55 : 0.25, "triangle", 0.12));
    },
  };
})();
