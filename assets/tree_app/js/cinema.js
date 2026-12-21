/* StarWishTree · 18 秒电影级代码螺旋画树演播导演（适合全屏录屏发朋友圈/视频号）
 * 0.0s - 11.2s : 左侧一行行敲出 12 行诗意代码 + 中间唯一主星拖着星尘螺旋上升点亮整棵树
 * 10.6s - 15.2s: 右侧优雅浮现大标题与 4 句定制祝福语 + 照片水晶球次第亮起
 * 15.2s - 18.0s: 2027 跨年彩蛋烟花绽放 & 完整定格赏树（自动隐藏工具栏按钮，画面纯净）
 */
(function () {
  'use strict';

  const DEFAULT_CODE_LINES = [
    '// starwish_2027.js · 写给此刻正在看的人',
    'const year = { from: 2026, next: 2027 };',
    'const memories = photos.sealInCrystal();',
    '',
    'starlight.ignite("fromBaseToCrown");',
    'while (snow.isFalling()) {',
    '  tree.weaveSpiral(starlight.trail);',
    '  musicBox.playWarmMelody();',
    '}',
    'memories.forEach(m => m.hideWhisper());',
    'sky.bloomFireworks(year.next);',
    'return "圣诞快乐，2027 岁岁平安 ✨";'
  ];

  class StarWishCinema {
    constructor(opts) {
      this.stage = opts.stage;
      this.audio = opts.audio;
      this.overlayEl = opts.overlayEl;
      this.codeEl = opts.codeEl;
      this.titleEl = opts.titleEl;
      this.wishesEl = opts.wishesEl;
      this.progressFillEl = opts.progressFillEl;
      this.onStateChange = opts.onStateChange || function () {};

      this.durationSec = 18.0;
      this.playing = false;
      this.startTime = 0;
      this.rafId = null;
      this.codeLines = DEFAULT_CODE_LINES;
      this.wishes = [];
      this.title = '';
      this._firedFinale = false;
      this._lastCodeChars = -1;
      this._revealedWishes = 0;
    }

    configure(cfg) {
      this.title = (cfg && cfg.title) || '把回忆，藏进一树星光';
      this.wishes = (cfg && Array.isArray(cfg.wishes) && cfg.wishes.length)
        ? cfg.wishes
        : [
          '愿这个冬天，有人为你留一盏暖灯',
          '愿所有奔赴，都有温柔的回响',
          '愿我们并肩走过，每一场落雪',
          '2027 此刻，还要一起看这棵树亮起'
        ];
      if (cfg && Array.isArray(cfg.codeLines) && cfg.codeLines.length) {
        this.codeLines = cfg.codeLines;
      }
    }

    isPlaying() {
      return this.playing;
    }

    start() {
      if (this.playing) return;
      this.playing = true;
      this.startTime = performance.now();
      this._firedFinale = false;
      this._lastCodeChars = -1;
      this._revealedWishes = 0;

      document.body.classList.add('cinema-mode');
      if (this.overlayEl) this.overlayEl.classList.add('visible');
      if (this.codeEl) this.codeEl.innerHTML = '';
      if (this.titleEl) {
        // Smart break after Chinese comma so titles never split inside a phrase
        const escapedTitle = this.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        this.titleEl.innerHTML = escapedTitle.replace(/([，。·])(?=.)/, '$1<br/>');
        this.titleEl.classList.remove('shown');
      }
      if (this.wishesEl) {
        this.wishesEl.innerHTML = '';
        this.wishes.forEach(function (line) {
          const p = document.createElement('p');
          p.className = 'cinema-wish-line';
          p.textContent = line;
          this.wishesEl.appendChild(p);
        }, this);
      }
      if (this.progressFillEl) this.progressFillEl.style.width = '0%';

      // Ensure music box starts softly if user hasn't started yet
      if (this.audio && !this.audio.isEnabled()) {
        this.audio.start();
      }
      if (this.audio) this.audio.playChime('cinema');

      this.stage.setFormation('tree', false);
      this.stage.setCinemaState(true, 0.0);
      this.onStateChange(true);

      const self = this;
      const tick = function (now) {
        if (!self.playing) return;
        const sec = (now - self.startTime) / 1000;
        const totalFrac = Math.min(1.0, sec / self.durationSec);
        if (self.progressFillEl) {
          self.progressFillEl.style.width = (totalFrac * 100).toFixed(1) + '%';
        }

        // 0.0s -> 11.2s: Single star spiral climb & tree reveal
        const spiralFrac = Math.min(1.0, sec / 11.2);
        self.stage.setCinemaState(true, spiralFrac);

        // 0.2s -> 11.0s: Poetic code typing on left
        const fullText = self.codeLines.join('\n');
        const codeFrac = Math.max(0, Math.min(1.0, (sec - 0.2) / 10.6));
        const charCount = Math.floor(fullText.length * codeFrac);
        if (charCount !== self._lastCodeChars && self.codeEl) {
          self._lastCodeChars = charCount;
          self._renderCode(fullText.slice(0, charCount));
        }

        // 10.4s+: Reveal right title & 4 wish lines gracefully
        if (sec >= 10.4 && self.titleEl && !self.titleEl.classList.contains('shown')) {
          self.titleEl.classList.add('shown');
        }
        if (sec >= 11.2 && self.wishesEl) {
          const children = self.wishesEl.children;
          const targetReveal = Math.min(children.length, Math.floor((sec - 11.0) / 0.85) + 1);
          while (self._revealedWishes < targetReveal) {
            children[self._revealedWishes].classList.add('shown');
            self._revealedWishes++;
          }
        }

        // 14.8s: Celebratory fireworks sparkle burst
        if (sec >= 14.8 && !self._firedFinale) {
          self._firedFinale = true;
          self.stage.launchFirework({ x: -3.6, y: 4.1, z: -2.2 });
          setTimeout(function () {
            if (self.playing) self.stage.launchFirework({ x: 3.8, y: 4.4, z: -2.4 });
          }, 360);
          setTimeout(function () {
            if (self.playing) self.stage.launchFirework({ x: 0.2, y: 5.0, z: -3.0 });
          }, 760);
        }

        if (sec >= self.durationSec + 1.2) {
          self.stop();
          return;
        }
        self.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _renderCode(partial) {
      const lines = partial.split('\n');
      const tokenRe = /"[^"]*"|\b(?:const|while|return)\b|\b(?:2026|2027)\b/g;
      const html = lines.map(function (ln, idx) {
        const escaped = ln
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        let colored;
        if (escaped.trim().startsWith('//')) {
          colored = '<span class="tok-comment">' + escaped + '</span>';
        } else {
          colored = escaped.replace(tokenRe, function (tok) {
            if (tok.startsWith('"')) return '<span class="tok-str">' + tok + '</span>';
            if (tok === '2026' || tok === '2027') return '<span class="tok-num">' + tok + '</span>';
            return '<span class="tok-kw">' + tok + '</span>';
          });
        }
        const num = String(idx + 1).padStart(2, '0');
        return '<div class="code-ln"><span class="ln-no">' + num + '</span><span>' + colored + '</span></div>';
      }).join('');
      this.codeEl.innerHTML = html + '<span class="code-caret"></span>';
    }

    stop() {
      if (!this.playing) return;
      this.playing = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      document.body.classList.remove('cinema-mode');
      if (this.overlayEl) this.overlayEl.classList.remove('visible');
      this.stage.setCinemaState(false, 1.05);
      this.onStateChange(false);
    }

    toggle() {
      if (this.playing) this.stop();
      else this.start();
    }
  }

  window.StarWishCinema = StarWishCinema;
})();
