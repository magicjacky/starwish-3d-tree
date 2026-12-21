/* StarWishTree · 主应用调度层（串联 3D 舞台、8 手势识别、18 秒演播、八音盒音效、拍立得照片弹窗与拖放换图） */
(function () {
  'use strict';

  const cfg = Object.assign({
    title: '把回忆，藏进一树星光',
    subtitle: 'Merry Christmas & 2027 · 致最特别的你',
    defaultTheme: 'emerald',
    newYearText: '2027',
    isMobileSingleFile: false,
    wishes: [
      '愿这个冬天，有人为你留一盏暖灯',
      '愿所有奔赴，都有温柔的回响',
      '愿我们并肩走过，每一场落雪',
      '2027 此刻，还要一起看这棵树亮起'
    ],
    photos: []
  }, window.STARWISH_CONFIG || {});

  const els = {
    stageContainer: document.getElementById('stage-container'),
    brandTitle: document.getElementById('brand-title'),
    brandSub: document.getElementById('brand-sub'),
    statusHint: document.getElementById('status-hint'),
    toast: document.getElementById('toast-pill'),
    gestureCursor: document.getElementById('gesture-cursor'),
    btnMusic: document.getElementById('btn-music'),
    btnSkin: document.getElementById('btn-skin'),
    btnGesture: document.getElementById('btn-gesture'),
    btnFirework: document.getElementById('btn-firework'),
    btnCustomize: document.getElementById('btn-customize'),
    btnAddPhotos: document.getElementById('btn-add-photos'),
    fileInput: document.getElementById('photo-file-input'),
    skinPopover: document.getElementById('skin-popover'),
    skinGrid: document.getElementById('skin-grid'),
    brightnessRange: document.getElementById('brightness-range'),
    brightnessVal: document.getElementById('brightness-val'),
    dockBtns: Array.prototype.slice.call(document.querySelectorAll('[data-formation]')),
    btnCinema: document.getElementById('btn-cinema'),
    btnExitCinema: document.getElementById('btn-exit-cinema'),
    cinemaOverlay: document.getElementById('cinema-overlay'),
    cinemaCode: document.getElementById('cinema-code'),
    cinemaTitle: document.getElementById('cinema-title'),
    cinemaWishes: document.getElementById('cinema-wishes'),
    cinemaProgress: document.getElementById('cinema-progress'),
    gestureBox: document.getElementById('gesture-preview-box'),
    gestureVideo: document.getElementById('gesture-video'),
    gestureCanvas: document.getElementById('gesture-canvas'),
    btnTogglePreview: document.getElementById('btn-toggle-preview'),
    btnGestureHelp: document.getElementById('btn-gesture-help'),
    photoModal: document.getElementById('photo-modal'),
    modalImg: document.getElementById('modal-photo-img'),
    modalTitle: document.getElementById('modal-photo-title'),
    modalWhisper: document.getElementById('modal-photo-whisper'),
    btnModalPrev: document.getElementById('btn-modal-prev'),
    btnModalNext: document.getElementById('btn-modal-next'),
    btnModalClose: document.getElementById('btn-modal-close'),
    customModal: document.getElementById('custom-modal'),
    btnCustomClose: document.getElementById('btn-custom-close'),
    btnCustomSave: document.getElementById('btn-custom-save'),
    inTitle: document.getElementById('in-title'),
    inSub: document.getElementById('in-sub'),
    inYearText: document.getElementById('in-year-text'),
    inWishes: document.getElementById('in-wishes'),
    helpModal: document.getElementById('help-modal'),
    btnHelpClose: document.getElementById('btn-help-close'),
    dropHint: document.getElementById('drop-hint')
  };

  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 2400);
  }

  function applyHeaderText() {
    if (els.brandTitle) els.brandTitle.textContent = cfg.title;
    if (els.brandSub) els.brandSub.textContent = cfg.subtitle;
    document.title = cfg.title + ' · 3D 圣诞跨年星愿树';
  }
  applyHeaderText();

  // Initialize Web Audio music box
  const audio = new window.StarWishAudio();
  const initialTheme = window.StarWishThemes.get(cfg.defaultTheme);
  audio.setMelody(initialTheme.melody);

  // Initialize Three.js 3D Stage
  const stage = new window.StarWishStage3D(els.stageContainer, {
    defaultTheme: cfg.defaultTheme,
    newYearText: cfg.newYearText,
    photos: cfg.photos,
    isMobile: cfg.isMobileSingleFile || window.innerWidth < 768
  });

  stage.onFireworkBurst = function () {
    audio.playFirework();
  };

  // Initialize 18-Second Cinema Director
  const cinema = new window.StarWishCinema({
    stage: stage,
    audio: audio,
    overlayEl: els.cinemaOverlay,
    codeEl: els.cinemaCode,
    titleEl: els.cinemaTitle,
    wishesEl: els.cinemaWishes,
    progressFillEl: els.cinemaProgress,
    onStateChange: function (playing) {
      if (els.btnCinema) {
        els.btnCinema.classList.toggle('active', playing);
      }
      syncMusicBtn();
    }
  });
  cinema.configure({ title: cfg.title, wishes: cfg.wishes });

  // Photo Polaroid Modal
  let currentPhotoIdx = -1;
  function openPhotoCard(idx) {
    if (!cfg.photos || !cfg.photos.length) return;
    const safeIdx = ((idx % cfg.photos.length) + cfg.photos.length) % cfg.photos.length;
    currentPhotoIdx = safeIdx;
    const item = cfg.photos[safeIdx];
    els.modalImg.src = item.src;
    els.modalTitle.textContent = item.title || ('冬日回忆 #' + (safeIdx + 1));
    els.modalWhisper.textContent = item.caption || '愿这一刻的星光，陪你温暖整个冬天。';
    els.photoModal.classList.add('open');
    audio.playChime('open');
  }

  function closePhotoCard() {
    els.photoModal.classList.remove('open');
    currentPhotoIdx = -1;
  }

  stage.onGlobeClick = function (idx) {
    openPhotoCard(idx);
  };

  if (els.btnModalPrev) els.btnModalPrev.addEventListener('click', function () { openPhotoCard(currentPhotoIdx - 1); });
  if (els.btnModalNext) els.btnModalNext.addEventListener('click', function () { openPhotoCard(currentPhotoIdx + 1); });
  if (els.btnModalClose) els.btnModalClose.addEventListener('click', closePhotoCard);
  if (els.photoModal) {
    els.photoModal.addEventListener('click', function (e) {
      if (e.target === els.photoModal) closePhotoCard();
    });
  }

  // Formation Dock Switching
  function setFormation(name, silent) {
    if (cinema.isPlaying()) cinema.stop();
    stage.setFormation(name, false);
    els.dockBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-formation') === name);
    });
    if (!silent) {
      audio.playChime('morph');
      const labels = {
        tree: '🎄 已聚回 3D 圣诞树',
        galaxy: '✨ 已展开满屏星空照片水晶球',
        heart: '❤️ 已聚成 3D 浪漫爱心',
        newyear: '🎆 已切换至「' + cfg.newYearText + '」跨年烟花字阵',
        wreath: '🌟 已聚成圣诞花环'
      };
      if (labels[name]) showToast(labels[name]);
    }
  }

  els.dockBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setFormation(btn.getAttribute('data-formation'), false);
    });
  });

  // Skin Popover Setup
  function renderSkinGrid() {
    if (!els.skinGrid) return;
    els.skinGrid.innerHTML = '';
    window.StarWishThemes.ORDER.forEach(function (key) {
      const th = window.StarWishThemes.get(key);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skin-item' + (stage.themeKey === key ? ' active' : '');
      btn.innerHTML = '<span class="skin-dot" style="background:' + th.swatch + '"></span><span>' + th.shortName + '</span>';
      btn.addEventListener('click', function () {
        selectTheme(key);
      });
      els.skinGrid.appendChild(btn);
    });
  }

  function selectTheme(key, silent) {
    const th = window.StarWishThemes.get(key);
    stage.applyTheme(key, false);
    audio.setMelody(th.melody);
    renderSkinGrid();
    if (!silent) {
      audio.playChime('skin');
      showToast('🎨 已切换皮肤：' + th.name);
    }
  }
  renderSkinGrid();

  if (els.btnSkin) {
    els.btnSkin.addEventListener('click', function (e) {
      e.stopPropagation();
      els.skinPopover.classList.toggle('open');
    });
  }
  document.addEventListener('click', function (e) {
    if (els.skinPopover && els.skinPopover.classList.contains('open')) {
      if (!els.skinPopover.contains(e.target) && e.target !== els.btnSkin) {
        els.skinPopover.classList.remove('open');
      }
    }
  });

  if (els.brightnessRange) {
    els.brightnessRange.addEventListener('input', function () {
      const v = parseFloat(els.brightnessRange.value);
      stage.setBrightness(v);
      if (els.brightnessVal) els.brightnessVal.textContent = Math.round(v * 100) + '%';
    });
  }

  // Music Button
  function syncMusicBtn() {
    if (!els.btnMusic) return;
    const on = audio.isEnabled();
    els.btnMusic.classList.toggle('active', on);
    els.btnMusic.textContent = on ? '🎵 音乐：开' : '🎵 音乐：关';
  }
  syncMusicBtn();
  if (els.btnMusic) {
    els.btnMusic.addEventListener('click', function () {
      audio.toggle();
      syncMusicBtn();
    });
  }

  // Fireworks Button
  if (els.btnFirework) {
    els.btnFirework.addEventListener('click', function () {
      stage.launchFirework();
      setTimeout(function () { stage.launchFirework(); }, 220);
      setTimeout(function () { stage.launchFirework(); }, 460);
    });
  }

  // Cinema Button
  if (els.btnCinema) {
    els.btnCinema.addEventListener('click', function () {
      closePhotoCard();
      cinema.toggle();
    });
  }
  if (els.btnExitCinema) {
    els.btnExitCinema.addEventListener('click', function () {
      cinema.stop();
    });
  }

  // Gesture Engine (Desktop HTTP only; cleanly hidden on mobile single-file builds)
  let gestureCtrl = null;
  if (cfg.isMobileSingleFile || !window.StarWishGesture) {
    if (els.btnGesture) els.btnGesture.style.display = 'none';
    if (els.statusHint) {
      els.statusHint.textContent = '触屏单指旋转 · 双指缩放 · 点照片水晶球拆悄悄话';
    }
  } else {
    gestureCtrl = new window.StarWishGesture({
      videoEl: els.gestureVideo,
      canvasEl: els.gestureCanvas,
      onStatusChange: function (text, level) {
        if (els.statusHint) els.statusHint.textContent = text;
        if (level === 'warn' || level === 'error') {
          showToast(text);
          if (els.btnGesture) {
            els.btnGesture.classList.remove('active');
            els.btnGesture.textContent = '🖐️ 开启手势';
          }
          if (els.gestureBox) els.gestureBox.classList.remove('active');
        }
      },
      onCursorMove: function (nx, ny) {
        if (nx === null || ny === null) {
          els.gestureCursor.classList.remove('visible', 'locked');
          stage.setGestureCursor(null, null);
          return;
        }
        const hitIdx = stage.setGestureCursor(nx, ny);
        els.gestureCursor.style.left = (nx * 100).toFixed(2) + '%';
        els.gestureCursor.style.top = (ny * 100).toFixed(2) + '%';
        els.gestureCursor.classList.add('visible');
        els.gestureCursor.classList.toggle('locked', hitIdx >= 0);
      },
      onRotateDelta: function (dy, dx) {
        stage.nudgeRotation(dy, dx);
      },
      onGestureAction: function (action, payload) {
        if (action === 'open_palm') {
          closePhotoCard();
          setFormation('galaxy', false);
        } else if (action === 'fist') {
          closePhotoCard();
          setFormation('tree', false);
        } else if (action === 'victory') {
          closePhotoCard();
          setFormation('heart', false);
        } else if (action === 'ok') {
          closePhotoCard();
          setFormation('newyear', false);
        } else if (action === 'thumb_up') {
          const next = window.StarWishThemes.nextKey(stage.themeKey);
          selectTheme(next, false);
        } else if (action === 'point_up') {
          closePhotoCard();
          cinema.toggle();
        } else if (action === 'pinch') {
          // Only open a photo card when the air cursor is actually locked onto a crystal globe!
          // (Eliminates accidental card popups when waving, making a fist, or pinching empty space)
          const idx = stage.hoveredGlobeIndex >= 0
            ? stage.hoveredGlobeIndex
            : stage.findClosestGlobe(payload.x, payload.y, 0.14);
          if (idx >= 0) {
            openPhotoCard(idx);
          }
        } else if (action === 'pinch_release') {
          closePhotoCard();
        }
      }
    });

    if (els.btnGesture) {
      els.btnGesture.addEventListener('click', async function () {
        if (gestureCtrl.active) {
          gestureCtrl.stop();
          els.btnGesture.classList.remove('active');
          els.btnGesture.textContent = '🖐️ 开启手势';
          els.gestureBox.classList.remove('active');
          if (els.statusHint) els.statusHint.textContent = '鼠标拖拽旋转 · 点水晶球看悄悄话 · 按 H 隐藏按钮录屏';
          showToast('已关闭隔空手势');
        } else {
          els.btnGesture.textContent = '⏳ 正在启动...';
          els.gestureBox.classList.add('active');
          const ok = await gestureCtrl.start();
          if (ok) {
            els.btnGesture.classList.add('active');
            els.btnGesture.textContent = '🖐️ 手势：开';
            showToast('🖐️ 手势已就绪，请把手举到摄像头前');
          } else {
            els.btnGesture.textContent = '🖐️ 开启手势';
            els.gestureBox.classList.remove('active');
          }
        }
      });
    }

    if (els.btnTogglePreview) {
      els.btnTogglePreview.addEventListener('click', function () {
        const hidden = els.gestureBox.classList.toggle('minimized');
        gestureCtrl.setPreviewHidden(hidden);
        els.btnTogglePreview.textContent = hidden ? '显示预览' : '隐藏预览';
      });
    }
  }

  // Help Modal (8 Gestures Guide)
  if (els.btnGestureHelp && els.helpModal) {
    els.btnGestureHelp.addEventListener('click', function () {
      els.helpModal.classList.add('open');
    });
  }
  if (els.btnHelpClose && els.helpModal) {
    els.btnHelpClose.addEventListener('click', function () {
      els.helpModal.classList.remove('open');
    });
    els.helpModal.addEventListener('click', function (e) {
      if (e.target === els.helpModal) els.helpModal.classList.remove('open');
    });
  }

  // Customize Wishes & Title Modal
  if (els.btnCustomize && els.customModal) {
    els.btnCustomize.addEventListener('click', function () {
      els.inTitle.value = cfg.title;
      els.inSub.value = cfg.subtitle;
      els.inYearText.value = cfg.newYearText;
      els.inWishes.value = (cfg.wishes || []).join('\n');
      els.customModal.classList.add('open');
    });
  }
  if (els.btnCustomClose && els.customModal) {
    els.btnCustomClose.addEventListener('click', function () {
      els.customModal.classList.remove('open');
    });
    els.customModal.addEventListener('click', function (e) {
      if (e.target === els.customModal) els.customModal.classList.remove('open');
    });
  }
  if (els.btnCustomSave) {
    els.btnCustomSave.addEventListener('click', function () {
      cfg.title = els.inTitle.value.trim() || cfg.title;
      cfg.subtitle = els.inSub.value.trim() || cfg.subtitle;
      cfg.newYearText = els.inYearText.value.trim() || '2027';
      const lines = els.inWishes.value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (lines.length) cfg.wishes = lines;
      applyHeaderText();
      stage.setNewYearText(cfg.newYearText);
      cinema.configure({ title: cfg.title, wishes: cfg.wishes });
      els.customModal.classList.remove('open');
      showToast('✨ 标题、2027 字阵与祝福已更新');
    });
  }

  // Local Photo Upload & Drag-and-Drop Replacement
  function handleImageFiles(fileList) {
    const imgs = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f.type && f.type.startsWith('image/');
    });
    if (!imgs.length) return;
    const loaded = [];
    let remain = imgs.length;
    imgs.slice(0, 12).forEach(function (file, idx) {
      const reader = new FileReader();
      reader.onload = function (ev) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/^\d+[_-]?/, '') || ('专属回忆 #' + (idx + 1));
        loaded[idx] = {
          title: cleanName,
          caption: (cfg.wishes[idx % cfg.wishes.length]) || '愿这一刻的温暖，陪你度过整个冬天。',
          src: ev.target.result
        };
        remain--;
        if (remain === 0) {
          cfg.photos = loaded.filter(Boolean);
          stage.setPhotos(cfg.photos);
          showToast('📷 已换入 ' + cfg.photos.length + ' 张照片到发光水晶球');
        }
      };
      reader.readAsDataURL(file);
    });
  }

  if (els.btnAddPhotos && els.fileInput) {
    els.btnAddPhotos.addEventListener('click', function () {
      els.fileInput.click();
    });
    els.fileInput.addEventListener('change', function () {
      handleImageFiles(els.fileInput.files);
      els.fileInput.value = '';
    });
  }

  let dragDepth = 0;
  window.addEventListener('dragenter', function (e) {
    e.preventDefault();
    dragDepth++;
    if (els.dropHint) els.dropHint.classList.add('show');
  });
  window.addEventListener('dragover', function (e) {
    e.preventDefault();
  });
  window.addEventListener('dragleave', function () {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0 && els.dropHint) els.dropHint.classList.remove('show');
  });
  window.addEventListener('drop', function (e) {
    e.preventDefault();
    dragDepth = 0;
    if (els.dropHint) els.dropHint.classList.remove('show');
    if (e.dataTransfer && e.dataTransfer.files) {
      handleImageFiles(e.dataTransfer.files);
    }
  });

  // Keyboard Shortcuts for Fast Recording & Demo
  window.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === '1') setFormation('tree');
    else if (e.key === '2') setFormation('galaxy');
    else if (e.key === '3') setFormation('heart');
    else if (e.key === '4') setFormation('newyear');
    else if (e.key === '5') setFormation('wreath');
    else if (e.key === 't' || e.key === 'T') selectTheme(window.StarWishThemes.nextKey(stage.themeKey));
    else if (e.key === 'p' || e.key === 'P') { closePhotoCard(); cinema.toggle(); }
    else if (e.key === 'f' || e.key === 'F') { stage.launchFirework(); }
    else if (e.key === 'm' || e.key === 'M') { audio.toggle(); syncMusicBtn(); }
    else if (e.key === 'h' || e.key === 'H') {
      document.body.classList.toggle('ui-hidden');
      showToast(document.body.classList.contains('ui-hidden') ? '已隐藏界面按钮（按 H 恢复）' : '已恢复界面按钮');
    } else if (e.key === 'Escape') {
      if (cinema.isPlaying()) cinema.stop();
      closePhotoCard();
      if (els.customModal) els.customModal.classList.remove('open');
      if (els.helpModal) els.helpModal.classList.remove('open');
      if (els.skinPopover) els.skinPopover.classList.remove('open');
    }
  });

  // Expose lightweight debug / automation API for headless screenshot verification & cinema capture
  window.StarWishApp = {
    stage: stage,
    cinema: cinema,
    audio: audio,
    gesture: gestureCtrl,
    config: cfg,
    setFormation: setFormation,
    selectTheme: selectTheme,
    openPhotoCard: openPhotoCard,
    closePhotoCard: closePhotoCard
  };
})();
