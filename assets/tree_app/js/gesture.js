/* StarWishTree · 纯本地离线 MediaPipe Hands 8 手势识别控制器（v1.1 抗暗光高灵敏版）
 * 全部 WASM / 模型文件从本地 libs/mediapipe/ 加载，断网可用、零外网依赖
 * 升级亮点：
 * - 开启摄像头瞬间即渲染实时镜像画面 + 顶部明确状态条（加载中 / 未检测到手 / 已识别到手势 / 报错直显）
 * - 底部 5 颗手指实时状态指示灯（姆/食/中/无/小）+ 21 点亮金手骨连线，一眼确认手势是否识别
 * - 320x240 离屏帧节流（~18fps），不与 Three.js 抢 GPU，支持 1080p 摄像头流畅运行
 * - 抗暗光阈值（0.48）+ 透视鲁棒伸直判定 + 滑动投票防抖，响应轻快且不误触
 */
(function () {
  'use strict';

  const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  const GESTURE_LABELS = {
    open_palm: '🖐️ 五指张开 · 星空相册',
    fist: '✊ 握拳 · 聚回圣诞树',
    victory: '✌️ 剪刀手 · 浪漫爱心',
    ok: '👌 OK手势 · 2027 烟花字阵',
    pinch: '🤏 捏合 · 放大照片水晶球',
    thumb_up: '👍 竖大拇指 · 切换皮肤',
    point_up: '☝️ 单食指 · 18秒演播',
    neutral: '✋ 已识别手掌 · 左右挥手旋树'
  };

  function dist2D(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  class StarWishGesture {
    constructor(opts) {
      this.videoEl = opts.videoEl;
      this.canvasEl = opts.canvasEl;
      this.barStateEl = document.getElementById('gesture-bar-state');
      this.ctx = this.canvasEl ? this.canvasEl.getContext('2d') : null;
      this.onGestureAction = opts.onGestureAction || function () {};
      this.onCursorMove = opts.onCursorMove || function () {};
      this.onRotateDelta = opts.onRotateDelta || function () {};
      this.onStatusChange = opts.onStatusChange || function () {};

      // Offscreen 320x240 buffer so MediaPipe doesn't choke on 1080p webcams
      this.feedCanvas = document.createElement('canvas');
      this.feedCanvas.width = 320;
      this.feedCanvas.height = 240;
      this.feedCtx = this.feedCanvas.getContext('2d');

      this.active = false;
      this.previewHidden = false;
      this.stream = null;
      this.hands = null;
      this.rafId = null;
      this.sending = false;
      this.modelReady = false;
      this.lastSendAt = 0;
      this.lastResults = null;
      this.lastErrorMsg = '';
      this.lastDetected = null;
      this.lastFingers = null;
      this.blobUrlMap = null;

      // Sliding window vote buffer (responsive & jitter-free)
      this.voteRing = [];
      this.lastCommitted = 'neutral';
      this.cooldownUntil = {};
      this.prevPalmX = null;
      this.prevPalmY = null;
      this.isPinching = false;

      // Auto-release Windows webcam lock whenever tab closes or refreshes
      const selfRef = this;
      window.addEventListener('pagehide', function () { selfRef.stop(); });
      window.addEventListener('beforeunload', function () { selfRef.stop(); });
    }

    isSupported() {
      return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext);
    }

    _setBarState(text) {
      if (this.barStateEl) this.barStateEl.textContent = text;
    }

    _loadLocalMediaPipe() {
      if (window.Hands) return Promise.resolve();
      if (this._loadPromise) return this._loadPromise;
      const self = this;
      this._loadPromise = new Promise(function (resolve, reject) {
        const s = document.createElement('script');
        s.src = 'libs/mediapipe/hands.js';
        s.onload = function () {
          if (typeof window.Hands === 'function') resolve();
          else reject(new Error('hands.js 已加载但未暴露 window.Hands'));
        };
        s.onerror = function () {
          reject(new Error('未找到本地 libs/mediapipe/hands.js'));
        };
        document.head.appendChild(s);
      });
      return this._loadPromise;
    }

    _loadFileModeBundle() {
      if (location.protocol !== 'file:') return Promise.resolve(null);
      if (this.blobUrlMap) return Promise.resolve(this.blobUrlMap);
      const self = this;
      const buildMap = function () {
        const raw = window.STARWISH_MP_BUNDLE;
        if (!raw) throw new Error('缺少免终端离线手势包 libs/mediapipe/mp_bundle.js');
        const map = {};
        Object.keys(raw).forEach(function (name) {
          const entry = raw[name];
          const bin = atob(entry.b);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          map[name] = URL.createObjectURL(new Blob([arr], { type: entry.m }));
        });
        self.blobUrlMap = map;
        return map;
      };
      if (window.STARWISH_MP_BUNDLE) return Promise.resolve(buildMap());
      if (this._bundlePromise) return this._bundlePromise;
      this._bundlePromise = new Promise(function (resolve, reject) {
        const s = document.createElement('script');
        s.src = 'libs/mediapipe/mp_bundle.js';
        s.onload = function () {
          try { resolve(buildMap()); } catch (e) { reject(e); }
        };
        s.onerror = function () {
          reject(new Error('未找到本地 libs/mediapipe/mp_bundle.js'));
        };
        document.head.appendChild(s);
      });
      return this._bundlePromise;
    }

    async start() {
      if (this.active) return true;
      if (!this.isSupported()) {
        this.onStatusChange('当前浏览器限制了离线网页摄像头权限，请用 Chrome / Edge 直接打开本文件', 'warn');
        return false;
      }
      this.lastErrorMsg = '';
      this.modelReady = false;
      this.lastResults = null;
      this.lastDetected = null;
      this.lastFingers = null;
      this.voteRing = [];
      this._setBarState('正在申请摄像头...');
      this.onStatusChange('正在开启摄像头并加载本地离线手势模型...', 'loading');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: false
        });
        this.stream = stream;
        this.videoEl.srcObject = stream;
        await this.videoEl.play();

        // Start preview loop immediately (video only) while blocking hands.send() during WASM init!
        this.active = true;
        this.sending = true;
        this.prevPalmX = null;
        this.prevPalmY = null;
        this._setBarState('加载本地 AI 模型中...');
        this._loop();

        await this._loadLocalMediaPipe();
        const blobMap = await this._loadFileModeBundle();
        if (!this.active) {
          this.sending = false;
          return false;
        }

        if (!this.hands) {
          const h = new window.Hands({
            locateFile: function (file) {
              if (blobMap && blobMap[file]) return blobMap[file];
              return 'libs/mediapipe/' + file;
            }
          });
          h.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.48,
            minTrackingConfidence: 0.48
          });
          const self = this;
          h.onResults(function (res) {
            self._handleResults(res);
          });
          if (typeof h.initialize === 'function') {
            await h.initialize();
          }
          this.hands = h;
        }

        // Single serialized warmup frame while this.sending is still true (zero WASM init race!)
        if (this.active && this.videoEl.readyState >= 2 && this.videoEl.videoWidth > 0) {
          this.feedCtx.drawImage(this.videoEl, 0, 0, 320, 240);
          await this.hands.send({ image: this.feedCanvas });
        }

        this.sending = false;
        if (!this.active) return false;
        this.modelReady = true;
        this._setBarState('已就绪 · 请把手放镜头前');
        this.onStatusChange('手势模型已就绪 · 请把手掌放到镜头前（张手星空 / 握拳聚树 / OK 2027）', 'ok');
        return true;
      } catch (err) {
        const rawMsg = err && err.message ? err.message : String(err);
        let msg;
        if (err && err.name === 'NotAllowedError') {
          msg = '未授予摄像头权限，请在浏览器地址栏左侧点锁图标允许摄像头';
        } else if ((err && err.name === 'NotReadableError') || /in use|busy|readable/i.test(rawMsg)) {
          msg = '摄像头正被其他标签页或软件占用（如旧预览页/微信/会议软件），请先关掉占用窗口再点「开启手势」';
        } else if (err && err.name === 'NotFoundError') {
          msg = '未检测到可用摄像头，可直接用鼠标和底部按钮游玩';
        } else {
          msg = '手势启动失败：' + rawMsg;
        }
        this.lastErrorMsg = msg;
        this._setBarState('启动失败');
        this.sending = false;
        this.stop();
        this.onStatusChange(msg, 'error');
        return false;
      }
    }

    stop() {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.stream) {
        this.stream.getTracks().forEach(function (t) { t.stop(); });
        this.stream = null;
      }
      if (this.videoEl) {
        this.videoEl.srcObject = null;
      }
      this.onCursorMove(null, null);
      this.prevPalmX = null;
      this.prevPalmY = null;
      this.isPinching = false;
      this.lastResults = null;
      this.voteRing = [];
    }

    setPreviewHidden(hidden) {
      this.previewHidden = Boolean(hidden);
    }

    _loop() {
      if (!this.active) return;
      const self = this;
      this.rafId = requestAnimationFrame(function () {
        self._loop();
      });

      // Always draw live mirrored webcam feed + latest hand skeleton so preview is NEVER black/frozen
      this._renderLiveCanvas();

      const now = performance.now();
      if (this.sending || !this.hands || !this.videoEl || this.videoEl.readyState < 2 || this.videoEl.videoWidth === 0) {
        return;
      }
      if (now - this.lastSendAt < 55) return; // ~18 FPS throttle keeps Three.js 60 FPS smooth!

      this.lastSendAt = now;
      this.sending = true;
      try {
        this.feedCtx.drawImage(this.videoEl, 0, 0, 320, 240);
        this.hands.send({ image: this.feedCanvas }).then(function () {
          if (!self.modelReady) {
            self.modelReady = true;
            self._setBarState('已就绪 · 请把手放镜头前');
          }
        }).catch(function (err) {
          self.lastErrorMsg = '模型推理异常: ' + (err && err.message ? err.message : String(err));
          self._setBarState('推理异常');
          self.onStatusChange(self.lastErrorMsg + '（建议双击 .bat 用 Chrome/Edge 打开）', 'error');
        }).finally(function () {
          self.sending = false;
        });
      } catch (e) {
        this.sending = false;
        this.lastErrorMsg = '送帧异常: ' + String(e);
      }
    }

    _classify(lm) {
      const wrist = lm[0];
      const palmSize = Math.max(0.045, dist2D(wrist, lm[9]));

      // Perspective-robust finger extension check (works even when hand tilts slightly toward camera)
      function isExtended(tipIdx, pipIdx, mcpIdx) {
        const dTipW = dist2D(lm[tipIdx], wrist);
        const dPipW = dist2D(lm[pipIdx], wrist);
        const dTipM = dist2D(lm[tipIdx], lm[mcpIdx]);
        const dPipM = dist2D(lm[pipIdx], lm[mcpIdx]);
        return (dTipW > dPipW * 1.03 && dTipM > dPipM * 1.12);
      }

      const indexUp = isExtended(8, 6, 5);
      const middleUp = isExtended(12, 10, 9);
      const ringUp = isExtended(16, 14, 13);
      const pinkyUp = isExtended(20, 18, 17);

      const thumbTipToPinkyMcp = dist2D(lm[4], lm[17]);
      const thumbIpToPinkyMcp = dist2D(lm[3], lm[17]);
      const thumbToIndexMcp = dist2D(lm[4], lm[5]);
      const thumbExtended = (thumbTipToPinkyMcp > thumbIpToPinkyMcp * 1.08) || (thumbToIndexMcp > palmSize * 0.42);
      const thumbPointingUp = (lm[4].y < lm[3].y - palmSize * 0.09) && (lm[4].y < lm[5].y - palmSize * 0.08);

      const pinchDist = dist2D(lm[4], lm[8]) / palmSize;
      const indexTipReach = dist2D(lm[8], wrist) / palmSize;
      const fingers = { thumb: thumbExtended, index: indexUp, middle: middleUp, ring: ringUp, pinky: pinkyUp };
      const mainUpCount = (indexUp ? 1 : 0) + (middleUp ? 1 : 0) + (ringUp ? 1 : 0) + (pinkyUp ? 1 : 0);

      let gesture = 'neutral';

      // 1. OK gesture: thumb & index form a circle AND middle + ring clearly extended
      if (pinchDist < 0.38 && middleUp && ringUp) {
        gesture = 'ok';
      }
      // 2. Open Palm: all 4 main fingers extended (or 3+ main fingers + thumb wide open)
      else if (mainUpCount === 4 || (mainUpCount >= 3 && thumbExtended && indexUp && middleUp && ringUp)) {
        gesture = 'open_palm';
      }
      // 3. Thumbs up: thumb clearly pointing up while other 4 fingers curled
      else if (mainUpCount === 0 && thumbPointingUp && thumbExtended) {
        gesture = 'thumb_up';
      }
      // 4. Fist MUST be checked before pinch (curled index near thumb in a fist is NOT a pinch!)
      else if (mainUpCount === 0 && !thumbPointingUp && indexTipReach < 1.28) {
        gesture = 'fist';
      }
      // 5. Deliberate Pinch: thumb & index tips tightly pinched while extended forward away from palm
      else if (pinchDist < 0.26 && indexTipReach >= 1.15 && !(middleUp && ringUp)) {
        gesture = 'pinch';
      }
      // 6. Victory / Scissors: index + middle extended, ring + pinky curled
      else if (indexUp && middleUp && !ringUp && !pinkyUp && (dist2D(lm[8], lm[12]) / palmSize > 0.16)) {
        gesture = 'victory';
      }
      // 7. Single index pointing up: start/stop 18s cinema playback
      else if (indexUp && !middleUp && !ringUp && !pinkyUp && lm[8].y < lm[6].y - palmSize * 0.10) {
        gesture = 'point_up';
      }

      return { gesture: gesture, fingers: fingers };
    }

    _renderLiveCanvas() {
      if (!this.ctx || !this.canvasEl || this.previewHidden) return;
      const w = this.canvasEl.width;
      const h = this.canvasEl.height;
      const ctx = this.ctx;

      ctx.save();
      ctx.clearRect(0, 0, w, h);

      // Draw live mirrored webcam video immediately
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      if (this.videoEl && this.videoEl.readyState >= 2 && this.videoEl.videoWidth > 0) {
        ctx.drawImage(this.videoEl, 0, 0, w, h);
      } else {
        ctx.fillStyle = '#080e1a';
        ctx.fillRect(0, 0, w, h);
      }

      const lm = this.lastResults && this.lastResults.multiHandLandmarks && this.lastResults.multiHandLandmarks[0];
      if (lm) {
        // Draw glowing golden hand skeleton
        ctx.strokeStyle = '#ffd86b';
        ctx.lineWidth = 2.8;
        HAND_CONNECTIONS.forEach(function (pair) {
          const a = lm[pair[0]];
          const b = lm[pair[1]];
          ctx.beginPath();
          ctx.moveTo(a.x * w, a.y * h);
          ctx.lineTo(b.x * w, b.y * h);
          ctx.stroke();
        });

        lm.forEach(function (pt, idx) {
          const isTip = (idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20);
          ctx.fillStyle = isTip ? '#5ef2b6' : '#ffcf56';
          ctx.beginPath();
          ctx.arc(pt.x * w, pt.y * h, isTip ? 5.0 : 2.8, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      ctx.restore();

      // Top status HUD banner (ALWAYS visible so user knows exact recognition state!)
      ctx.fillStyle = 'rgba(6, 10, 20, 0.78)';
      ctx.fillRect(0, 0, w, 30);
      ctx.font = '600 12.5px "Microsoft YaHei","PingFang SC",sans-serif';
      if (this.lastErrorMsg) {
        ctx.fillStyle = '#ff7b7b';
        ctx.fillText('⚠ ' + this.lastErrorMsg.slice(0, 22), 8, 20);
      } else if (!this.modelReady) {
        ctx.fillStyle = '#93c5fd';
        ctx.fillText('⏳ 正在加载本地 AI 手势模型...', 8, 20);
      } else if (lm) {
        ctx.fillStyle = '#6ee7b7';
        const txt = GESTURE_LABELS[this.lastDetected] || GESTURE_LABELS.neutral;
        ctx.fillText(txt, 8, 20);
      } else {
        ctx.fillStyle = '#fde68a';
        ctx.fillText('● 已就绪 · 请把手掌举到镜头前', 8, 20);
      }

      // Bottom 5-finger live diagnostic pills when a hand is in frame
      if (lm && this.lastFingers) {
        const names = [
          ['姆', this.lastFingers.thumb],
          ['食', this.lastFingers.index],
          ['中', this.lastFingers.middle],
          ['无', this.lastFingers.ring],
          ['小', this.lastFingers.pinky]
        ];
        ctx.fillStyle = 'rgba(6, 10, 20, 0.72)';
        ctx.fillRect(0, h - 26, w, 26);
        names.forEach(function (item, idx) {
          const bx = 12 + idx * 60;
          ctx.fillStyle = item[1] ? 'rgba(110, 231, 183, 0.25)' : 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(bx, h - 22, 50, 18);
          ctx.fillStyle = item[1] ? '#6ee7b7' : 'rgba(255, 255, 255, 0.45)';
          ctx.font = '600 11px "Microsoft YaHei",sans-serif';
          ctx.fillText(item[0] + (item[1] ? ' ↑' : ' ·'), bx + 10, h - 9);
        });
      }
    }

    _handleResults(results) {
      if (!this.active) return;
      this.lastResults = results;
      const lm = results && results.multiHandLandmarks && results.multiHandLandmarks[0];
      if (!lm) {
        this.lastDetected = null;
        this.lastFingers = null;
        this.voteRing = [];
        this.prevPalmX = null;
        this.prevPalmY = null;
        this._setBarState('未检测到手 · 请抬手入镜');
        this.onCursorMove(null, null);
        return;
      }

      const info = this._classify(lm);
      const detected = info.gesture;
      this.lastDetected = detected;
      this.lastFingers = info.fingers;
      this._setBarState(GESTURE_LABELS[detected] || '已识别手掌');

      // Mirrored normalized screen coordinates (0..1)
      const palmX = 1.0 - lm[9].x;
      const palmY = lm[9].y;
      const cursorX = 1.0 - (lm[4].x + lm[8].x) * 0.5;
      const cursorY = (lm[4].y + lm[8].y) * 0.5;
      this.onCursorMove(cursorX, cursorY);

      // Smooth horizontal swipe to rotate tree (only when not pinching)
      if (this.prevPalmX !== null && detected !== 'pinch') {
        const dx = palmX - this.prevPalmX;
        const dy = palmY - this.prevPalmY;
        if (Math.abs(dx) > 0.003 && Math.abs(dx) < 0.22) {
          this.onRotateDelta(dx * 5.8, dy * 1.5);
        }
      }
      this.prevPalmX = palmX;
      this.prevPalmY = palmY;

      // Sliding window majority vote (stricter hold for pinch/thumb_up/point_up to eliminate mis-triggers!)
      this.voteRing.push(detected);
      if (this.voteRing.length > 6) this.voteRing.shift();

      let votes = 0;
      for (let i = 0; i < this.voteRing.length; i++) {
        if (this.voteRing[i] === detected) votes++;
      }

      const needed = (detected === 'pinch') ? 5 : ((detected === 'thumb_up' || detected === 'point_up') ? 4 : 3);
      if (votes < needed) return;

      const now = Date.now();
      if (detected === 'pinch') {
        if (!this.isPinching && now > (this.cooldownUntil.pinch || 0)) {
          this.isPinching = true;
          this.cooldownUntil.pinch = now + 1400;
          this.onGestureAction('pinch', { x: cursorX, y: cursorY });
        }
        return;
      } else if (this.isPinching && (detected === 'open_palm' || detected === 'fist')) {
        this.isPinching = false;
        this.onGestureAction('pinch_release', {});
      }

      if (detected === 'neutral') return;

      const cooldownMs = (detected === 'thumb_up' || detected === 'point_up') ? 1500 : 650;
      if (now < (this.cooldownUntil[detected] || 0)) return;
      if (detected === this.lastCommitted && (detected === 'open_palm' || detected === 'fist' || detected === 'victory' || detected === 'ok')) {
        return;
      }

      this.cooldownUntil[detected] = now + cooldownMs;
      this.lastCommitted = detected;
      this.onGestureAction(detected, { x: cursorX, y: cursorY });
    }
  }

  window.StarWishGesture = StarWishGesture;
})();
