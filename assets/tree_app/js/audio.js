/* StarWishTree · 纯本地 Web Audio 八音盒与烟花音效引擎（零外部音频文件）
 * - 圣诞温柔八音盒旋律（We Wish You a Merry Christmas 变奏）
 * - 2027 跨年暖钟八音盒旋律（友谊地久天长 Auld Lang Syne 变奏）
 * - 手势切换晶莹铃声、水晶球打开风铃声、跨年烟花升空与绽放声
 */
(function () {
  'use strict';

  const NOTE_FREQ = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51
  };

  // [note, beats, bassNote]
  const CHRISTMAS_SCORE = [
    ['G4', 1, 'C4'], ['C5', 1, null], ['C5', 0.5, null], ['D5', 0.5, null], ['C5', 0.5, null], ['B4', 0.5, null],
    ['A4', 1, 'F4'], ['A4', 1, null], ['A4', 1, null],
    ['D5', 1, 'G4'], ['D5', 0.5, null], ['E5', 0.5, null], ['D5', 0.5, null], ['C5', 0.5, null],
    ['B4', 1, 'E4'], ['G4', 1, null], ['G4', 1, null],
    ['E5', 1, 'A4'], ['E5', 0.5, null], ['F5', 0.5, null], ['E5', 0.5, null], ['D5', 0.5, null],
    ['C5', 1, 'F4'], ['A4', 1, null], ['G4', 0.5, null], ['G4', 0.5, null],
    ['A4', 1, 'D4'], ['D5', 1, 'G4'], ['B4', 1, null], ['C5', 2, 'C4'], [null, 1, null]
  ];

  const NEWYEAR_SCORE = [
    ['G4', 1, 'C4'], ['C5', 1.5, 'C4'], ['C5', 0.5, null], ['C5', 1, null], ['E5', 1, 'E4'],
    ['D5', 1.5, 'G4'], ['C5', 0.5, null], ['D5', 1, null], ['E5', 1, null],
    ['C5', 1.5, 'C4'], ['C5', 0.5, null], ['E5', 1, null], ['G5', 1, 'E4'],
    ['A5', 3, 'F4'], ['A5', 1, null],
    ['G5', 1.5, 'C4'], ['E5', 0.5, null], ['E5', 1, null], ['C5', 1, null],
    ['D5', 1.5, 'G4'], ['C5', 0.5, null], ['D5', 1, null], ['E5', 1, null],
    ['C5', 1.5, 'A4'], ['A4', 0.5, null], ['A4', 1, 'F4'], ['G4', 1, 'G4'],
    ['C5', 3, 'C4'], [null, 1, null]
  ];

  class StarWishAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.enabled = false;
      this.melody = 'christmas';
      this.stepIdx = 0;
      this.timer = null;
      this.bpm = 108;
    }

    _ensureCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.28;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      return true;
    }

    setMelody(name) {
      const next = name === 'newyear' ? 'newyear' : 'christmas';
      if (this.melody !== next) {
        this.melody = next;
        this.stepIdx = 0;
      }
    }

    isEnabled() {
      return this.enabled;
    }

    start() {
      if (!this._ensureCtx()) return false;
      if (this.enabled) return true;
      this.enabled = true;
      this._scheduleNext();
      return true;
    }

    stop() {
      this.enabled = false;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    }

    toggle() {
      if (this.enabled) {
        this.stop();
        return false;
      }
      return this.start();
    }

    _playMusicBoxNote(freq, durationSec, volume) {
      if (!this.ctx || !this.master || !freq) return;
      const now = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.0, now);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.14;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.55, durationSec * 1.45));

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(this.master);

      osc1.start(now);
      osc2.start(now);
      const end = now + Math.max(0.65, durationSec * 1.55);
      osc1.stop(end);
      osc2.stop(end);
    }

    _scheduleNext() {
      if (!this.enabled) return;
      const score = this.melody === 'newyear' ? NEWYEAR_SCORE : CHRISTMAS_SCORE;
      const item = score[this.stepIdx % score.length];
      this.stepIdx = (this.stepIdx + 1) % score.length;

      const beatSec = 60 / this.bpm;
      const durSec = item[1] * beatSec;
      if (item[0] && NOTE_FREQ[item[0]]) {
        this._playMusicBoxNote(NOTE_FREQ[item[0]], durSec, 0.42);
      }
      if (item[2] && NOTE_FREQ[item[2]]) {
        this._playMusicBoxNote(NOTE_FREQ[item[2]], durSec * 1.4, 0.18);
      }

      const self = this;
      this.timer = setTimeout(function () {
        self._scheduleNext();
      }, Math.max(120, Math.round(durSec * 1000)));
    }

    playChime(kind) {
      if (!this.enabled && !this.ctx) return;
      if (!this._ensureCtx()) return;
      const chords = {
        morph: [523.25, 659.25, 783.99, 1046.50],
        open: [659.25, 880.00, 1174.66],
        skin: [587.33, 783.99, 987.77],
        cinema: [523.25, 659.25, 783.99, 987.77, 1318.51]
      };
      const notes = chords[kind] || chords.morph;
      const self = this;
      notes.forEach(function (f, i) {
        setTimeout(function () {
          self._playMusicBoxNote(f, 0.55, 0.22);
        }, i * 65);
      });
    }

    playFirework() {
      if (!this.enabled) return;
      if (!this._ensureCtx()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const bufSize = Math.floor(ctx.sampleRate * 0.42);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2.2);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + 0.38);
      filter.Q.value = 1.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.40);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.42);

      // Add a soft shimmering sparkle ping
      this._playMusicBoxNote(1046.5 + Math.random() * 320, 0.45, 0.14);
    }
  }

  window.StarWishAudio = StarWishAudio;
})();
