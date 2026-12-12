'use strict';
// Efectos de sonido sintetizados con WebAudio (sin archivos externos).
(function (OG) {
  OG.Audio = {
    ctx: null, master: null, volume: 0.5, _last: {},

    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; }
    },
    setVolume(v) {
      this.volume = v;
      if (this.master) this.master.gain.value = v;
    },

    tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur, vol = 0.2, freq = 1200, delay = 0) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime + delay;
      if (!this._nb) {
        const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this._nb = b;
      }
      const s = c.createBufferSource(); s.buffer = this._nb;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t); s.stop(t + dur + 0.02);
    },

    play(name) {
      if (!this.ctx) return;
      const now = performance.now();
      if (this._last[name] && now - this._last[name] < 45) return; // evita saturar
      this._last[name] = now;
      switch (name) {
        case 'swing': this.noise(0.09, 0.16, 2600); break;
        case 'shoot': this.tone(720, 0.08, 'square', 0.05, -420); break;
        case 'magic': this.tone(480, 0.16, 'sine', 0.12, 620); this.tone(900, 0.1, 'triangle', 0.05, 300, 0.03); break;
        case 'hit': this.noise(0.06, 0.2, 900); this.tone(170, 0.06, 'square', 0.05, -70); break;
        case 'crit': this.noise(0.09, 0.26, 1600); this.tone(960, 0.1, 'square', 0.07, -520); break;
        case 'hurt': this.tone(320, 0.22, 'sawtooth', 0.12, -220); break;
        case 'coin': this.tone(1250, 0.05, 'square', 0.04); this.tone(1870, 0.08, 'square', 0.04, 0, 0.05); break;
        case 'orb': this.tone(620, 0.1, 'sine', 0.08, 420); break;
        case 'exp': this.tone(980, 0.06, 'triangle', 0.05, 300); break;
        case 'dodge': this.noise(0.16, 0.12, 650); break;
        case 'chest': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, 'square', 0.06, 0, i * 0.07)); break;
        case 'door': this.tone(110, 0.25, 'square', 0.1, -40); this.noise(0.2, 0.1, 300); break;
        case 'level': [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.1, 0, i * 0.08)); break;
        case 'enemyShoot': this.tone(420, 0.07, 'square', 0.035, -160); break;
        case 'die': this.noise(0.2, 0.18, 520); this.tone(210, 0.2, 'square', 0.05, -160); break;
        case 'skill': this.tone(300, 0.3, 'sawtooth', 0.1, 520); this.noise(0.3, 0.12, 1800); break;
        case 'ult': this.tone(160, 0.6, 'sawtooth', 0.14, 600); this.noise(0.5, 0.2, 400); break;
        case 'select': this.tone(880, 0.05, 'square', 0.05); break;
        case 'click': this.tone(660, 0.04, 'square', 0.05); break;
        case 'portal': this.tone(200, 0.7, 'sine', 0.15, 900); break;
        case 'break': this.noise(0.12, 0.2, 700); break;
        case 'spawn': this.tone(150, 0.3, 'triangle', 0.06, 220); break;
        case 'heal': this.tone(520, 0.22, 'sine', 0.1, 520); break;
        case 'deny': this.tone(140, 0.12, 'square', 0.06); break;
        case 'roar': this.noise(0.6, 0.25, 260); this.tone(90, 0.6, 'sawtooth', 0.12, -30); break;
        case 'pickup': this.tone(700, 0.06, 'square', 0.05); this.tone(1050, 0.08, 'square', 0.05, 0, 0.05); break;
      }
    },
  };
})(OG);
