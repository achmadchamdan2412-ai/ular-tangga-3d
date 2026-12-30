// Lightweight synthesized Web Audio SFX (zero external audio files)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
  }

  _tone(freq, duration, { type = 'sine', volume = 0.12, delay = 0, freqEnd = null } = {}) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this._tone(620, 0.06, { type: 'triangle', volume: 0.09, freqEnd: 820 });
  }

  playDiceRoll() {
    // Rapid wooden dice rattle ticks
    const times = [0, 0.07, 0.14, 0.22, 0.31, 0.42, 0.55];
    times.forEach((delay, i) => {
      const freq = 260 + (i % 3) * 85 + Math.random() * 40;
      this._tone(freq, 0.045, { type: 'triangle', volume: 0.08, delay, freqEnd: freq * 0.65 });
    });
  }

  playDiceLand(val) {
    this._tone(320 + val * 35, 0.11, { type: 'sine', volume: 0.11, freqEnd: 240 + val * 45 });
  }

  playHop(stepIndex = 0) {
    const base = 420 + (stepIndex % 6) * 42;
    this._tone(base, 0.09, { type: 'sine', volume: 0.11, freqEnd: base * 1.32 });
  }

  playBounceBack() {
    this._tone(360, 0.12, { type: 'triangle', volume: 0.1, freqEnd: 220 });
  }

  playLadderStart() {
    // Cheerful ascending chime
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.14, { type: 'triangle', volume: 0.11, delay: i * 0.075 });
    });
  }

  playLadderStep(rungIndex = 0) {
    const scale = [523.25, 587.33, 659.25, 739.99, 783.99, 880, 987.77, 1046.5];
    const freq = scale[rungIndex % scale.length];
    this._tone(freq, 0.075, { type: 'triangle', volume: 0.085 });
  }

  playSnakeStart() {
    // Playful startled alert + slide whistle downward
    this._tone(680, 0.12, { type: 'sawtooth', volume: 0.06, freqEnd: 520 });
    this._tone(600, 0.65, { type: 'sine', volume: 0.1, delay: 0.14, freqEnd: 175 });
  }

  playSnakeLand() {
    this._tone(180, 0.18, { type: 'triangle', volume: 0.12, freqEnd: 110 });
  }

  playBonusSix() {
    [587.33, 783.99, 1174.66].forEach((n, i) => {
      this._tone(n, 0.14, { type: 'sine', volume: 0.1, delay: i * 0.08 });
    });
  }

  playVictory() {
    const melody = [
      { f: 523.25, d: 0.14, t: 0.0 },
      { f: 659.25, d: 0.14, t: 0.13 },
      { f: 783.99, d: 0.14, t: 0.26 },
      { f: 1046.5, d: 0.32, t: 0.40 },
      { f: 783.99, d: 0.13, t: 0.72 },
      { f: 1046.5, d: 0.48, t: 0.86 },
    ];
    melody.forEach((m) => {
      this._tone(m.f, m.d, { type: 'triangle', volume: 0.13, delay: m.t });
    });
  }

  playMysteryPickup() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => {
      this._tone(n, 0.11, { type: 'triangle', volume: 0.1, delay: i * 0.065 });
    });
  }

  playSkillCutscene() {
    // Dramatic crisp whoosh + bright power chord
    this._tone(240, 0.26, { type: 'sine', volume: 0.11, freqEnd: 740 });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.28, { type: 'triangle', volume: 0.085, delay: 0.12 + i * 0.035 });
    });
  }

  playShieldOn() {
    this._tone(440, 0.22, { type: 'sine', volume: 0.11, freqEnd: 880 });
    this._tone(660, 0.26, { type: 'triangle', volume: 0.09, delay: 0.09, freqEnd: 1320 });
  }

  playShieldBlock() {
    // Energetic deflect bonk + shimmer
    this._tone(780, 0.14, { type: 'triangle', volume: 0.13, freqEnd: 1240 });
    this._tone(1046.5, 0.22, { type: 'sine', volume: 0.1, delay: 0.08, freqEnd: 1568 });
  }

  playFreeze() {
    // Crisp crystalline descending/sparkling ice chime
    [1568, 1318.5, 1760, 2093].forEach((f, i) => {
      this._tone(f, 0.16, { type: 'sine', volume: 0.08, delay: i * 0.055 });
    });
    this._tone(320, 0.2, { type: 'triangle', volume: 0.1, delay: 0.12, freqEnd: 140 });
  }

  playIceShatter() {
    [1400, 1100, 1650, 920].forEach((f, i) => {
      this._tone(f, 0.07, { type: 'triangle', volume: 0.08, delay: i * 0.04, freqEnd: f * 0.65 });
    });
  }

  playSwap() {
    // Sci-fi portal warp up then down
    this._tone(320, 0.35, { type: 'sine', volume: 0.11, freqEnd: 980 });
    this._tone(980, 0.35, { type: 'sine', volume: 0.11, delay: 0.34, freqEnd: 380 });
  }

  playEmote(emoji = '😂') {
    if (emoji === '😱' || emoji === '😭') {
      this._tone(680, 0.14, { type: 'triangle', volume: 0.09, freqEnd: 360 });
    } else if (emoji === '🔥' || emoji === '😎') {
      this._tone(520, 0.09, { type: 'triangle', volume: 0.09, freqEnd: 780 });
      this._tone(780, 0.11, { type: 'sine', volume: 0.08, delay: 0.07, freqEnd: 1040 });
    } else {
      // Cute Gartic pop-bubble chirp
      this._tone(560, 0.07, { type: 'sine', volume: 0.09, freqEnd: 880 });
      this._tone(760, 0.08, { type: 'triangle', volume: 0.07, delay: 0.06, freqEnd: 980 });
    }
  }

  playGust() {
    // Swirling tornado wind whoosh sweeps
    this._tone(220, 0.34, { type: 'sine', volume: 0.11, freqEnd: 640 });
    this._tone(640, 0.38, { type: 'triangle', volume: 0.09, delay: 0.18, freqEnd: 190 });
    this._tone(420, 0.25, { type: 'sine', volume: 0.07, delay: 0.35, freqEnd: 760 });
  }

  playGoldenDice() {
    // Sparkling royal golden chime
    [659.25, 880, 1174.66, 1567.98].forEach((f, i) => {
      this._tone(f, 0.18, { type: 'triangle', volume: 0.1, delay: i * 0.065 });
    });
  }

  playPassiveTrigger() {
    this._tone(698.46, 0.11, { type: 'sine', volume: 0.09, freqEnd: 987.77 });
    this._tone(1046.5, 0.14, { type: 'triangle', volume: 0.085, delay: 0.07 });
  }

  playTrapPlant() {
    // Bouncy cartoon plop sound
    this._tone(340, 0.09, { type: 'sine', volume: 0.11, freqEnd: 620 });
    this._tone(520, 0.08, { type: 'triangle', volume: 0.08, delay: 0.07, freqEnd: 410 });
  }

  playBananaSlip() {
    // Classic comic slip upward-then-downward slide whistle + boing!
    this._tone(360, 0.14, { type: 'sine', volume: 0.11, freqEnd: 1120 });
    this._tone(1080, 0.34, { type: 'sine', volume: 0.11, delay: 0.13, freqEnd: 210 });
    this._tone(190, 0.16, { type: 'triangle', volume: 0.12, delay: 0.44, freqEnd: 120 });
  }

  playChaosEvent() {
    // Exciting party-game fanfare sweep!
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, i) => {
      this._tone(f, 0.17, { type: 'triangle', volume: 0.1, delay: i * 0.065 });
    });
  }
}

export const sound = new SoundEngine();
