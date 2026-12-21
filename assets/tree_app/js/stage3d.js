/* StarWishTree · Three.js r170 电影级 3D 粒子圣诞树 & 2027 跨年星愿引擎（纯本地无 ESM 依赖）
 * 核心设计亮点：
 * - 5 种丝滑粒子形态：tree（分层松枝圣诞树）/ galaxy（星空相册）/ heart（空心体积爱心，零中心过曝）/ newyear（2027 立体星光字阵 + 3D 烟花）/ wreath（圣诞花环）
 * - 4 套电影级皮肤：emerald / aurora / sakura / newyear（零过曝、树尖自动密度衰减）
 * - 单一主星/爱心树顶机制：18 秒演播时同一颗星星从底盘螺旋升空点亮整棵树并落位树顶，绝不出现双星打架
 * - 发光 3D 照片水晶球 + 射线点击 & 手势空间光标高亮定位
 * - 纯 WebGL 3D 粒子烟花系统 + 底部星尘光环 + 飘雪/金烬粒子
 */
(function () {
  'use strict';

  const T = window.THREE;
  if (!T) throw new Error('Three.js 未加载（请检查 libs/three.min.js）');

  const TREE_BOTTOM_Y = -3.85;
  const TREE_TOP_Y = 4.55;
  const TREE_HEIGHT = TREE_TOP_Y - TREE_BOTTOM_Y;
  const TREE_BASE_R = 3.55;
  const TOPPER_APEX_Y = TREE_TOP_Y + 0.52;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function makeGlowTexture(size, innerStop, midStop) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(innerStop || 0.22, 'rgba(255,255,255,0.82)');
    g.addColorStop(midStop || 0.52, 'rgba(255,255,255,0.20)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new T.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createCrystalPhotoTexture(img, rimHexCss) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.44;

    ctx.clearRect(0, 0, size, size);

    // Outer ambient glow halo
    const outerGlow = ctx.createRadialGradient(cx, cy, radius * 0.84, cx, cy, size * 0.5);
    outerGlow.addColorStop(0.0, 'rgba(255,245,215,0.52)');
    outerGlow.addColorStop(0.55, 'rgba(255,220,150,0.18)');
    outerGlow.addColorStop(1.0, 'rgba(255,220,150,0.0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Clip to crystal sphere interior
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (img && img.width && img.height) {
      const iw = img.width;
      const ih = img.height;
      const scale = Math.max((radius * 2) / iw, (radius * 2) / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
      const bg = ctx.createLinearGradient(0, 0, size, size);
      bg.addColorStop(0, '#2a3d45');
      bg.addColorStop(1, '#101820');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
    }

    // Subtle spherical glass shading (inner depth rim)
    const innerShade = ctx.createRadialGradient(cx, cy, radius * 0.56, cx, cy, radius);
    innerShade.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    innerShade.addColorStop(0.78, 'rgba(10,16,28,0.14)');
    innerShade.addColorStop(1.0, 'rgba(255,248,230,0.42)');
    ctx.fillStyle = innerShade;
    ctx.fillRect(0, 0, size, size);

    // Top-left glossy curved crystal specular highlight
    ctx.save();
    ctx.translate(cx - radius * 0.34, cy - radius * 0.38);
    ctx.rotate(-0.52);
    const spec = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 0.42);
    spec.addColorStop(0.0, 'rgba(255,255,255,0.72)');
    spec.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    spec.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = spec;
    ctx.scale(1.35, 0.62);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bottom subtle bounce reflection
    const bottomRefl = ctx.createRadialGradient(cx + radius * 0.18, cy + radius * 0.62, 4, cx + radius * 0.18, cy + radius * 0.62, radius * 0.55);
    bottomRefl.addColorStop(0.0, 'rgba(255,245,220,0.34)');
    bottomRefl.addColorStop(1.0, 'rgba(255,245,220,0.0)');
    ctx.fillStyle = bottomRefl;
    ctx.fillRect(0, 0, size, size);

    ctx.restore();

    // Fine metallic crystal rim
    ctx.strokeStyle = rimHexCss || 'rgba(255, 224, 152, 0.88)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny golden ornament hanger cap at top
    ctx.fillStyle = '#f6d482';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(cx - 20, cy - radius - 14, 40, 18, 5) : ctx.fillRect(cx - 20, cy - radius - 14, 40, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,220,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - radius - 20, 9, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function sampleTextPoints(text, count) {
    const label = String(text || '2027').trim() || '2027';
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let fontSize = 270;
    const fontFamily = '"Arial Black","Impact","Microsoft YaHei","PingFang SC",sans-serif';
    ctx.font = '900 ' + fontSize + 'px ' + fontFamily;
    while (ctx.measureText(label).width > 860 && fontSize > 88) {
      fontSize -= 10;
      ctx.font = '900 ' + fontSize + 'px ' + fontFamily;
    }
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 10);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const hits = [];
    const step = 3;
    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        const a = imgData[(y * canvas.width + x) * 4 + 3];
        if (a > 128) {
          hits.push([x, y]);
        }
      }
    }

    const out = new Float32Array(count * 3);
    if (!hits.length) {
      for (let i = 0; i < count; i++) {
        out[i * 3] = (Math.random() - 0.5) * 6;
        out[i * 3 + 1] = (Math.random() - 0.5) * 3;
        out[i * 3 + 2] = (Math.random() - 0.5) * 1;
      }
      return out;
    }

    const scaleX = 11.4 / canvas.width;
    const scaleY = 4.9 / canvas.height;

    // 78% crisp 3D sculptural letters, 22% festive framing sparkle halo & arc below
    const textBudget = Math.floor(count * 0.78);
    for (let i = 0; i < count; i++) {
      if (i < textBudget) {
        const pt = hits[(i * 7919 + Math.floor(Math.random() * 17)) % hits.length];
        const jx = (Math.random() - 0.5) * 0.08;
        const jy = (Math.random() - 0.5) * 0.08;
        const x = (pt[0] - canvas.width / 2) * scaleX + jx;
        const y = (canvas.height / 2 - pt[1]) * scaleY + 0.35 + jy;
        const z = (Math.random() - 0.5) * 0.72;
        out[i * 3] = x;
        out[i * 3 + 1] = y;
        out[i * 3 + 2] = z;
      } else {
        // Sweeping luminous celebration ribbons & ambient fireworks ring around 2027
        const t = (i - textBudget) / Math.max(1, count - textBudget);
        const angle = t * Math.PI * 6;
        if (i % 2 === 0) {
          const rx = 6.3 + Math.sin(angle * 2) * 0.65;
          const ry = 2.85 + Math.cos(angle * 3) * 0.45;
          out[i * 3] = Math.cos(angle) * rx;
          out[i * 3 + 1] = Math.sin(angle) * ry * 0.55 - 2.35;
          out[i * 3 + 2] = Math.sin(angle) * 2.1;
        } else {
          const rad = 5.4 + Math.random() * 5.2;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          out[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
          out[i * 3 + 1] = rad * Math.cos(phi) * 0.62 + 0.4;
          out[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta) * 0.75 - 1.2;
        }
      }
    }
    return out;
  }

  class StarWishStage3D {
    constructor(container, config) {
      this.container = container;
      this.config = config || {};
      this.isMobile = Boolean(this.config.isMobile || window.innerWidth < 768);
      this.particleCount = this.isMobile ? 7600 : 13600;
      this.snowCount = this.isMobile ? 520 : 1050;

      this.themeKey = this.config.defaultTheme || 'emerald';
      this.theme = window.StarWishThemes.get(this.themeKey);
      this.formation = 'tree'; // tree | galaxy | heart | newyear | wreath
      this.newYearText = this.config.newYearText || '2027';

      this.brightness = 1.0;
      this.rotY = 0;
      this.rotX = 0.06;
      this.targetRotY = 0;
      this.targetRotX = 0.06;
      this.autoSpin = true;
      this.baseZoom = this.isMobile ? 19.6 : 15.6;
      this.zoom = this.baseZoom;
      this.targetZoom = this.zoom;

      // Cinema spiral state
      this.cinemaActive = false;
      this.cinemaProgress = 1.0; // 0..1 during spiral drawing

      // Gesture cursor highlight
      this.hoveredGlobeIndex = -1;
      this.gestureCursorNorm = null; // {x: 0..1, y: 0..1}

      // Callbacks
      this.onGlobeClick = null;
      this.onFireworkBurst = null;

      this._initRenderer();
      this._initScene();
      this._initFormations();
      this._initMainParticles();
      this._initTopper();
      this._initCometTrail();
      this._initGroundRings();
      this._initSnow();
      this._initFireworks();
      this._initPhotoGlobes(this.config.photos || []);
      this._initInteraction();

      this.applyTheme(this.themeKey, true);
      this.setFormation('tree', true);

      this.clock = new T.Clock();
      this._fireworkCooldown = 0;
      this._running = true;
      this._animate = this._animate.bind(this);
      requestAnimationFrame(this._animate);
    }

    _initRenderer() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
      this.renderer.outputColorSpace = T.SRGBColorSpace;
      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      this.camera = new T.PerspectiveCamera(44, w / h, 0.1, 160);
      this.camera.position.set(0, 0.35, this.zoom);

      const self = this;
      window.addEventListener('resize', function () {
        self.resize();
      });
    }

    resize() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.mainMaterial && this.mainMaterial.uniforms.uPixelRatio) {
        this.mainMaterial.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
      }
    }

    _initScene() {
      this.scene = new T.Scene();
      this.rootGroup = new T.Group();
      this.scene.add(this.rootGroup);

      this.glowTex = makeGlowTexture(128, 0.18, 0.48);
      this.sharpGlowTex = makeGlowTexture(128, 0.28, 0.56);

      const amb = new T.AmbientLight(0xffffff, 0.9);
      this.scene.add(amb);
      const keyLight = new T.PointLight(0xffe4aa, 2.2, 40);
      keyLight.position.set(5, 8, 9);
      this.scene.add(keyLight);
      this.keyLight = keyLight;
    }

    _initFormations() {
      const N = this.particleCount;
      this.positions = {
        tree: new Float32Array(N * 3),
        galaxy: new Float32Array(N * 3),
        heart: new Float32Array(N * 3),
        newyear: null,
        wreath: new Float32Array(N * 3)
      };

      // Particle role: 0 = foliage, 1 = golden spiral ribbon, 2 = colored ornament light
      this.roles = new Uint8Array(N);
      this.heightNorm = new Float32Array(N);
      this.seeds = new Float32Array(N);
      this.baseSizes = new Float32Array(N);
      this.alphaScale = new Float32Array(N);

      const foliageEnd = Math.floor(N * 0.64);
      const ribbonEnd = Math.floor(N * 0.87);

      for (let i = 0; i < N; i++) {
        this.seeds[i] = Math.random();

        // ---------- 1. TREE (Lush layered pine boughs + luminous golden spiral garland + ornaments, ZERO apex blow-out) ----------
        let h;
        let role = 0;
        let tx = 0, ty = 0, tz = 0;
        let sz = 1.0;
        let aScale = 1.0;

        if (i < foliageEnd) {
          role = 0;
          const u = Math.random();
          h = 1.0 - Math.sqrt(1.0 - u * 0.985);
          const tierCount = 8.5;
          const tierWave = 0.80 + 0.26 * Math.pow(Math.abs(Math.sin(h * Math.PI * tierCount)), 0.72);
          const coneR = Math.pow(1.0 - h, 0.90) * TREE_BASE_R * tierWave;
          const angle = Math.random() * Math.PI * 2;
          const radialMix = Math.random() < 0.72 ? (0.78 + 0.24 * Math.random()) : Math.sqrt(Math.random()) * 0.78;
          const r = coneR * radialMix;
          const droop = -0.18 * radialMix * (1.0 - h * 0.68);
          tx = Math.cos(angle) * r;
          ty = TREE_BOTTOM_Y + h * TREE_HEIGHT + droop + (Math.random() - 0.5) * 0.14;
          tz = Math.sin(angle) * r;
          sz = lerp(1.48, 0.96, h) * (0.78 + Math.random() * 0.62);
          aScale = lerp(1.0, 0.72, Math.pow(h, 1.8));
        } else if (i < ribbonEnd) {
          role = 1;
          const t = (i - foliageEnd) / Math.max(1, ribbonEnd - foliageEnd);
          h = clamp(t * 0.965 + (Math.random() - 0.5) * 0.008, 0.01, 0.968);
          const strand = (i % 2 === 0) ? 0 : Math.PI;
          const turns = 5.2;
          const angle = h * Math.PI * 2 * turns + strand;
          const r = Math.pow(1.0 - h, 0.90) * (TREE_BASE_R + 0.24) + (Math.random() - 0.5) * 0.10;
          tx = Math.cos(angle) * r;
          ty = TREE_BOTTOM_Y + h * TREE_HEIGHT + (Math.random() - 0.5) * 0.08;
          tz = Math.sin(angle) * r;
          sz = lerp(2.15, 1.25, h) * (0.85 + Math.random() * 0.45);
          aScale = lerp(1.15, 0.72, Math.pow(h, 2.0));
        } else {
          role = 2;
          const u = Math.random();
          h = 1.0 - Math.sqrt(1.0 - u * 0.94);
          h = clamp(h, 0.04, 0.93);
          const angle = Math.random() * Math.PI * 2;
          const r = Math.pow(1.0 - h, 0.90) * TREE_BASE_R * (0.88 + Math.random() * 0.18);
          tx = Math.cos(angle) * r;
          ty = TREE_BOTTOM_Y + h * TREE_HEIGHT + (Math.random() - 0.5) * 0.12;
          tz = Math.sin(angle) * r;
          sz = (2.25 + Math.random() * 1.25) * lerp(1.08, 0.78, h);
          aScale = 1.08;
        }

        this.roles[i] = role;
        this.heightNorm[i] = clamp(h, 0, 1);
        this.baseSizes[i] = sz;
        this.alphaScale[i] = aScale;

        this.positions.tree[i * 3] = tx;
        this.positions.tree[i * 3 + 1] = ty;
        this.positions.tree[i * 3 + 2] = tz;

        // ---------- 2. GALAXY (Swirling deep-space cosmic nebula around floating crystal photo globes) ----------
        const arm = i % 4;
        const dist = 1.6 + Math.pow(Math.random(), 0.72) * 12.8;
        const swirl = dist * 0.48 + (arm * Math.PI / 2) + (Math.random() - 0.5) * 0.95;
        const gx = Math.cos(swirl) * dist;
        const gz = Math.sin(swirl) * dist;
        const gy = (Math.random() - 0.5) * (3.8 + dist * 0.36);
        this.positions.galaxy[i * 3] = gx;
        this.positions.galaxy[i * 3 + 1] = gy;
        this.positions.galaxy[i * 3 + 2] = gz;

        // ---------- 3. HEART (Evenly distributed hollow-core 3D heart shell — ZERO cleft pinch or center white lump!) ----------
        // Avoid clustering around ht=0 cleft by bias-rejecting extreme top-cleft compression
        let ht = Math.random() * Math.PI * 2;
        if (Math.abs(Math.sin(ht)) < 0.18 && Math.cos(ht) > 0 && Math.random() < 0.65) {
          ht = 0.35 + Math.random() * (Math.PI * 2 - 0.7);
        }
        const hxRaw = 16 * Math.pow(Math.sin(ht), 3);
        const hyRaw = 13 * Math.cos(ht) - 5 * Math.cos(2 * ht) - 2 * Math.cos(3 * ht) - Math.cos(4 * ht);
        const shellR = 0.66 + Math.pow(Math.random(), 0.42) * 0.36;
        const domeZ = Math.sqrt(Math.max(0.04, 1.0 - Math.pow((shellR - 0.65) / 0.42, 2))) * 1.95;
        const sideSign = Math.random() < 0.5 ? 1 : -1;
        const zJitter = sideSign * (0.25 + Math.random() * 0.75) * domeZ * (0.45 + 0.55 * Math.abs(Math.sin(ht)));
        this.positions.heart[i * 3] = hxRaw * 0.255 * shellR + (Math.random() - 0.5) * 0.12;
        this.positions.heart[i * 3 + 1] = hyRaw * 0.255 * shellR + 0.65 + (Math.random() - 0.5) * 0.12;
        this.positions.heart[i * 3 + 2] = zJitter;

        // ---------- 4. WREATH (Classic 3D holiday torus wreath + festive bow shimmer) ----------
        const wMajor = 3.65;
        const wMinor = role === 1 ? 1.08 : (0.52 + Math.random() * 0.52);
        const wu = Math.random() * Math.PI * 2;
        const wv = role === 1 ? (wu * 6.0 + (i % 2) * Math.PI) : (Math.random() * Math.PI * 2);
        const wr = wMajor + Math.cos(wv) * wMinor;
        this.positions.wreath[i * 3] = Math.cos(wu) * wr;
        this.positions.wreath[i * 3 + 1] = Math.sin(wu) * wr + 0.25;
        this.positions.wreath[i * 3 + 2] = Math.sin(wv) * wMinor * 0.85;
      }

      // ---------- 5. 2027 NEW YEAR SCULPTURAL TEXT MATRIX ----------
      this.positions.newyear = sampleTextPoints(this.newYearText, N);
    }

    setNewYearText(text) {
      this.newYearText = String(text || '2027').trim() || '2027';
      this.positions.newyear = sampleTextPoints(this.newYearText, this.particleCount);
      if (this.formation === 'newyear') {
        this._syncTargetPositions();
      }
    }

    _initMainParticles() {
      const N = this.particleCount;
      const geo = new T.BufferGeometry();
      this.curPos = new Float32Array(this.positions.tree);
      this.tgtPos = new Float32Array(this.positions.tree);
      this.curCol = new Float32Array(N * 3);
      this.tgtCol = new Float32Array(N * 3);

      geo.setAttribute('position', new T.BufferAttribute(this.curPos, 3));
      geo.setAttribute('aColor', new T.BufferAttribute(this.curCol, 3));
      geo.setAttribute('aSize', new T.BufferAttribute(this.baseSizes, 1));
      geo.setAttribute('aSeed', new T.BufferAttribute(this.seeds, 1));
      geo.setAttribute('aHeight', new T.BufferAttribute(this.heightNorm, 1));
      geo.setAttribute('aAlpha', new T.BufferAttribute(this.alphaScale, 1));

      this.mainMaterial = new T.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uReveal: { value: 1.05 },
          uBrightness: { value: 1.18 },
          uSizeScale: { value: this.isMobile ? 27.0 : 34.0 },
          uTex: { value: this.glowTex }
        },
        vertexShader: [
          'attribute vec3 aColor;',
          'attribute float aSize;',
          'attribute float aSeed;',
          'attribute float aHeight;',
          'attribute float aAlpha;',
          'uniform float uTime;',
          'uniform float uPixelRatio;',
          'uniform float uReveal;',
          'uniform float uBrightness;',
          'uniform float uSizeScale;',
          'varying vec3 vColor;',
          'varying float vAlpha;',
          'void main() {',
          '  vec3 p = position;',
          '  float twinkle = 0.76 + 0.34 * sin(uTime * (1.8 + aSeed * 3.4) + aSeed * 62.83);',
          '  float revealMask = smoothstep(aHeight - 0.045, aHeight + 0.035, uReveal);',
          '  float igniteFlash = exp(-pow((uReveal - aHeight) * 16.0, 2.0)) * step(uReveal, 1.02);',
          '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
          '  float dist = max(1.5, -mv.z);',
          '  float ptSize = aSize * uSizeScale * uPixelRatio * (1.0 + igniteFlash * 0.9) / dist;',
          '  gl_PointSize = clamp(ptSize * (0.86 + 0.24 * twinkle), 2.0, 48.0) * revealMask;',
          '  gl_Position = projectionMatrix * mv;',
          '  vColor = aColor * (1.08 + 0.28 * twinkle + igniteFlash * 0.75) * uBrightness;',
          '  vAlpha = aAlpha * revealMask * (0.82 + 0.22 * twinkle);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D uTex;',
          'varying vec3 vColor;',
          'varying float vAlpha;',
          'void main() {',
          '  vec4 tex = texture2D(uTex, gl_PointCoord);',
          '  float a = tex.a * vAlpha;',
          '  if (a < 0.015) discard;',
          '  vec3 col = vColor / (1.0 + vColor * 0.16);',
          '  gl_FragColor = vec4(col * (1.06 + tex.r * 0.35), a * 0.92);',
          '}'
        ].join('\n'),
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending
      });

      this.mainPoints = new T.Points(geo, this.mainMaterial);
      this.rootGroup.add(this.mainPoints);
    }

    _buildStarMesh(points, outerR, innerR, depth) {
      const shape = new T.Shape();
      for (let i = 0; i < points * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, {
        depth: depth,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.04,
        bevelThickness: 0.04
      });
      geo.center();
      return geo;
    }

    _buildHeartMesh() {
      const shape = new T.Shape();
      const s = 0.032;
      for (let i = 0; i <= 64; i++) {
        const t = (i / 64) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3) * s;
        const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.05,
        bevelThickness: 0.05
      });
      geo.center();
      return geo;
    }

    _initTopper() {
      // SINGLE unified hero topper — moves along spiral during 18s cinema mode & lands on apex (ZERO duplicate star bug!)
      this.topperGroup = new T.Group();
      this.topperGroup.position.set(0, TOPPER_APEX_Y, 0);

      this.topperMat = new T.MeshStandardMaterial({
        color: 0xfff6d8,
        emissive: 0xffc65c,
        emissiveIntensity: 0.92,
        metalness: 0.45,
        roughness: 0.2
      });

      this.starMesh = new T.Mesh(this._buildStarMesh(5, 0.56, 0.25, 0.14), this.topperMat);
      this.heartMesh = new T.Mesh(this._buildHeartMesh(), this.topperMat);
      this.starburstMesh = new T.Mesh(this._buildStarMesh(8, 0.58, 0.24, 0.14), this.topperMat);

      this.topperGroup.add(this.starMesh);
      this.topperGroup.add(this.heartMesh);
      this.topperGroup.add(this.starburstMesh);

      this.topperHaloMat = new T.SpriteMaterial({
        map: this.sharpGlowTex,
        color: 0xffcf6b,
        transparent: true,
        opacity: 0.76,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      this.topperHalo = new T.Sprite(this.topperHaloMat);
      this.topperHalo.scale.set(2.85, 2.85, 1);
      this.topperGroup.add(this.topperHalo);

      // Horizontal & vertical starlight flare spikes so topper sparkles like a real jewel
      const flareCanvas = document.createElement('canvas');
      flareCanvas.width = 256;
      flareCanvas.height = 256;
      const fctx = flareCanvas.getContext('2d');
      const drawRay = function (rx, ry) {
        fctx.save();
        fctx.translate(128, 128);
        fctx.scale(rx, ry);
        const rg = fctx.createRadialGradient(0, 0, 0, 0, 0, 120);
        rg.addColorStop(0, 'rgba(255,255,255,0.95)');
        rg.addColorStop(0.25, 'rgba(255,245,210,0.42)');
        rg.addColorStop(1, 'rgba(255,245,210,0)');
        fctx.fillStyle = rg;
        fctx.beginPath();
        fctx.arc(0, 0, 120, 0, Math.PI * 2);
        fctx.fill();
        fctx.restore();
      };
      drawRay(1.0, 0.06);
      drawRay(0.06, 1.0);
      const flareTex = new T.CanvasTexture(flareCanvas);
      this.topperFlareMat = new T.SpriteMaterial({
        map: flareTex,
        color: 0xffe4a0,
        transparent: true,
        opacity: 0.72,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      this.topperFlare = new T.Sprite(this.topperFlareMat);
      this.topperFlare.scale.set(3.4, 3.4, 1);
      this.topperGroup.add(this.topperFlare);

      this.rootGroup.add(this.topperGroup);
    }

    _initCometTrail() {
      const count = 90;
      this.cometCount = count;
      this.cometPos = new Float32Array(count * 3);
      this.cometLife = new Float32Array(count);
      const sizes = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        this.cometLife[i] = 0;
        sizes[i] = 1.2 + Math.random() * 1.4;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(this.cometPos, 3));
      geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
      geo.setAttribute('aLife', new T.BufferAttribute(this.cometLife, 1));

      this.cometMat = new T.ShaderMaterial({
        uniforms: {
          uColor: { value: new T.Color(0xffde88) },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uTex: { value: this.glowTex }
        },
        vertexShader: [
          'attribute float aSize;',
          'attribute float aLife;',
          'uniform float uPixelRatio;',
          'varying float vLife;',
          'void main() {',
          '  vLife = aLife;',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_PointSize = aSize * aLife * 26.0 * uPixelRatio / max(1.5, -mv.z);',
          '  gl_Position = projectionMatrix * mv;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform vec3 uColor;',
          'uniform sampler2D uTex;',
          'varying float vLife;',
          'void main() {',
          '  if (vLife <= 0.01) discard;',
          '  vec4 tex = texture2D(uTex, gl_PointCoord);',
          '  gl_FragColor = vec4(uColor, tex.a * vLife * 0.9);',
          '}'
        ].join('\n'),
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending
      });

      this.cometPoints = new T.Points(geo, this.cometMat);
      this.cometCursor = 0;
      this.rootGroup.add(this.cometPoints);
    }

    _emitCometSpark(pos) {
      for (let k = 0; k < 3; k++) {
        const idx = this.cometCursor % this.cometCount;
        this.cometCursor++;
        this.cometPos[idx * 3] = pos.x + (Math.random() - 0.5) * 0.24;
        this.cometPos[idx * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.24;
        this.cometPos[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.24;
        this.cometLife[idx] = 0.85 + Math.random() * 0.25;
      }
    }

    _initGroundRings() {
      this.ringGroup = new T.Group();
      this.ringGroup.position.set(0, TREE_BOTTOM_Y - 0.16, 0);
      this.rings = [];
      const specs = [
        { r: 3.9, count: 280, op: 0.64, speed: 0.18 },
        { r: 4.85, count: 320, op: 0.44, speed: -0.12 },
        { r: 5.85, count: 220, op: 0.26, speed: 0.08 }
      ];
      const self = this;
      specs.forEach(function (sp) {
        const pts = new Float32Array(sp.count * 3);
        for (let i = 0; i < sp.count; i++) {
          const a = (i / sp.count) * Math.PI * 2;
          const r = sp.r + (Math.random() - 0.5) * 0.14;
          pts[i * 3] = Math.cos(a) * r;
          pts[i * 3 + 1] = (Math.random() - 0.5) * 0.06;
          pts[i * 3 + 2] = Math.sin(a) * r;
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(pts, 3));
        const mat = new T.PointsMaterial({
          map: self.glowTex,
          color: 0xf5cc6f,
          size: 0.24,
          transparent: true,
          opacity: sp.op,
          blending: T.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new T.Points(geo, mat);
        mesh.userData.speed = sp.speed;
        self.ringGroup.add(mesh);
        self.rings.push(mesh);
      });
      this.rootGroup.add(this.ringGroup);
    }

    _initSnow() {
      const N = this.snowCount;
      this.snowPos = new Float32Array(N * 3);
      this.snowVel = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        this.snowPos[i * 3] = (Math.random() - 0.5) * 28;
        this.snowPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
        this.snowPos[i * 3 + 2] = (Math.random() - 0.5) * 22;
        this.snowVel[i * 3] = (Math.random() - 0.5) * 0.25;
        this.snowVel[i * 3 + 1] = -(0.35 + Math.random() * 0.55);
        this.snowVel[i * 3 + 2] = (Math.random() - 0.5) * 0.22;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(this.snowPos, 3));
      this.snowMat = new T.PointsMaterial({
        map: this.glowTex,
        color: 0xf2f6ff,
        size: 0.22,
        transparent: true,
        opacity: 0.52,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      this.snowPoints = new T.Points(geo, this.snowMat);
      this.scene.add(this.snowPoints);
    }

    _initFireworks() {
      const maxPts = 2400;
      this.fwMax = maxPts;
      this.fwPos = new Float32Array(maxPts * 3);
      this.fwVel = new Float32Array(maxPts * 3);
      this.fwCol = new Float32Array(maxPts * 3);
      this.fwLife = new Float32Array(maxPts);
      this.fwCursor = 0;

      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(this.fwPos, 3));
      geo.setAttribute('aColor', new T.BufferAttribute(this.fwCol, 3));
      geo.setAttribute('aLife', new T.BufferAttribute(this.fwLife, 1));

      this.fwMat = new T.ShaderMaterial({
        uniforms: {
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uTex: { value: this.sharpGlowTex }
        },
        vertexShader: [
          'attribute vec3 aColor;',
          'attribute float aLife;',
          'uniform float uPixelRatio;',
          'varying vec3 vColor;',
          'varying float vLife;',
          'void main() {',
          '  vColor = aColor;',
          '  vLife = aLife;',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_PointSize = clamp((28.0 + 48.0 * aLife) * uPixelRatio / max(1.5, -mv.z), 2.5, 42.0);',
          '  gl_Position = projectionMatrix * mv;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D uTex;',
          'varying vec3 vColor;',
          'varying float vLife;',
          'void main() {',
          '  if (vLife <= 0.01) discard;',
          '  vec4 tex = texture2D(uTex, gl_PointCoord);',
          '  gl_FragColor = vec4(vColor * 1.45, tex.a * min(1.0, vLife * 1.25));',
          '}'
        ].join('\n'),
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending
      });

      this.fwPoints = new T.Points(geo, this.fwMat);
      this.scene.add(this.fwPoints);
    }

    launchFirework(originVec) {
      const cx = originVec ? originVec.x : (Math.random() - 0.5) * 10.0;
      const cy = originVec ? originVec.y : (1.8 + Math.random() * 4.0);
      const cz = originVec ? originVec.z : (-1.6 - Math.random() * 3.2);
      const palette = this.theme.fireworkColors || [[1, 0.84, 0.4]];
      const cA = palette[Math.floor(Math.random() * palette.length)];
      const cB = palette[Math.floor(Math.random() * palette.length)];
      const rays = this.isMobile ? 36 : 56;
      const trailSteps = 4;

      for (let r = 0; r < rays; r++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const dirX = Math.sin(phi) * Math.cos(theta);
        const dirY = Math.cos(phi);
        const dirZ = Math.sin(phi) * Math.sin(theta);
        const baseSpeed = 2.8 + Math.random() * 3.4;

        for (let s = 0; s < trailSteps; s++) {
          const idx = this.fwCursor % this.fwMax;
          this.fwCursor++;
          const factor = 1.0 - s * 0.16;
          this.fwPos[idx * 3] = cx + dirX * s * 0.06;
          this.fwPos[idx * 3 + 1] = cy + dirY * s * 0.06;
          this.fwPos[idx * 3 + 2] = cz + dirZ * s * 0.06;
          this.fwVel[idx * 3] = dirX * baseSpeed * factor;
          this.fwVel[idx * 3 + 1] = dirY * baseSpeed * factor;
          this.fwVel[idx * 3 + 2] = dirZ * baseSpeed * factor;
          const mix = s / trailSteps;
          this.fwCol[idx * 3] = lerp(cA[0], cB[0], mix);
          this.fwCol[idx * 3 + 1] = lerp(cA[1], cB[1], mix);
          this.fwCol[idx * 3 + 2] = lerp(cA[2], cB[2], mix);
          this.fwLife[idx] = (0.95 + Math.random() * 0.35) * (1.0 - s * 0.12);
        }
      }

      if (typeof this.onFireworkBurst === 'function') {
        this.onFireworkBurst();
      }
    }

    _initPhotoGlobes(photos) {
      this.globeGroup = new T.Group();
      this.rootGroup.add(this.globeGroup);
      this.globes = [];
      this.setPhotos(photos);
    }

    setPhotos(photos) {
      const list = Array.isArray(photos) ? photos : [];
      // Clear previous globes
      while (this.globeGroup.children.length > 0) {
        const ch = this.globeGroup.children[0];
        this.globeGroup.remove(ch);
      }
      this.globes = [];

      const count = list.length;
      if (!count) return;
      const self = this;

      list.forEach(function (item, idx) {
        const holder = new T.Group();

        // Outer crystal aura ring sprite
        const auraMat = new T.SpriteMaterial({
          map: self.glowTex,
          color: self.theme.globeRim,
          transparent: true,
          opacity: 0.42,
          blending: T.AdditiveBlending,
          depthWrite: false
        });
        const aura = new T.Sprite(auraMat);
        aura.scale.set(1.55, 1.55, 1);
        holder.add(aura);

        // Main photo crystal orb sprite
        const placeholderTex = createCrystalPhotoTexture(null, self.theme.accentCss);
        const orbMat = new T.SpriteMaterial({
          map: placeholderTex,
          transparent: true,
          opacity: 0.96,
          depthWrite: false
        });
        const orb = new T.Sprite(orbMat);
        orb.scale.set(1.12, 1.12, 1);
        orb.userData.globeIndex = idx;
        holder.add(orb);

        // Compute target positions per formation
        // 1) Tree spiral placement (well spaced around mid-lower to upper tree boughs)
        const frac = (idx + 0.5) / count;
        const th = lerp(0.14, 0.78, frac);
        const tAngle = idx * 2.39996 + 0.5; // golden angle prevents overlap!
        const tR = Math.pow(1.0 - th, 0.92) * TREE_BASE_R * 0.96 + 0.36;
        const treePos = new T.Vector3(
          Math.cos(tAngle) * tR,
          TREE_BOTTOM_Y + th * TREE_HEIGHT,
          Math.sin(tAngle) * tR
        );

        // 2) Galaxy showcase ring (floating around viewer, super easy to click or pinch!)
        const gAngle = (idx / count) * Math.PI * 2;
        const gR = self.isMobile ? 4.4 : 5.5;
        const galaxyPos = new T.Vector3(
          Math.cos(gAngle) * gR,
          Math.sin(idx * 1.45) * 1.65 + 0.25,
          Math.sin(gAngle) * gR * 0.85
        );

        // 3) Heart orbiting halo
        const hAngle = (idx / count) * Math.PI * 2 - Math.PI / 2;
        const heartPos = new T.Vector3(
          Math.cos(hAngle) * 4.8,
          Math.sin(hAngle) * 3.8 + 0.45,
          Math.sin(hAngle * 2) * 1.3
        );

        // 4) NewYear 2027 floating lantern arc (below & around 2027 so never obscures the numbers!)
        const nySpread = count === 1 ? 0 : (idx / (count - 1)) * 2 - 1;
        const newyearPos = new T.Vector3(
          nySpread * 5.2,
          -2.45 + Math.cos(nySpread * Math.PI * 0.5) * 0.65,
          Math.cos(nySpread * Math.PI * 0.5) * 1.6
        );

        // 5) Wreath medallion placement
        const wAngle = (idx / count) * Math.PI * 2;
        const wreathPos = new T.Vector3(
          Math.cos(wAngle) * 3.7,
          Math.sin(wAngle) * 3.7 + 0.25,
          0.95
        );

        holder.position.copy(treePos);
        self.globeGroup.add(holder);

        const rec = {
          index: idx,
          data: item,
          holder: holder,
          orb: orb,
          orbMat: orbMat,
          aura: aura,
          auraMat: auraMat,
          imgEl: null,
          targets: {
            tree: treePos,
            galaxy: galaxyPos,
            heart: heartPos,
            newyear: newyearPos,
            wreath: wreathPos
          },
          baseScale: 1.05,
          floatSeed: idx * 1.37
        };
        self.globes.push(rec);

        if (item.src) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = function () {
            rec.imgEl = img;
            const tex = createCrystalPhotoTexture(img, self.theme.accentCss);
            rec.orbMat.map.dispose();
            rec.orbMat.map = tex;
            rec.orbMat.needsUpdate = true;
          };
          img.src = item.src;
        }
      });
    }

    _refreshGlobeRims() {
      const self = this;
      this.globes.forEach(function (g) {
        g.auraMat.color.setHex(self.theme.globeRim);
        if (g.imgEl) {
          const tex = createCrystalPhotoTexture(g.imgEl, self.theme.accentCss);
          g.orbMat.map.dispose();
          g.orbMat.map = tex;
          g.orbMat.needsUpdate = true;
        }
      });
    }

    applyTheme(key, instant) {
      this.themeKey = key;
      this.theme = window.StarWishThemes.get(key);
      const t = this.theme;

      document.body.style.background = t.bgCss;
      document.documentElement.style.setProperty('--accent', t.accentCss);
      document.documentElement.style.setProperty('--accent-soft', t.accentSoftCss);
      document.documentElement.style.setProperty('--accent-border', t.borderCss);

      // Update topper shape & glow
      this.starMesh.visible = (t.topper === 'star');
      this.heartMesh.visible = (t.topper === 'heart');
      this.starburstMesh.visible = (t.topper === 'starburst');
      this.topperMat.color.setHex(t.topperCore);
      this.topperMat.emissive.setHex(t.topperGlow);
      this.topperHaloMat.color.setHex(t.topperGlow);
      if (this.topperFlareMat) this.topperFlareMat.color.setHex(t.topperGlow);
      this.cometMat.uniforms.uColor.value.setHex(t.topperGlow);

      this.rings.forEach(function (r) {
        r.material.color.setHex(t.ringColor);
      });
      this.snowMat.color.setRGB(t.snowColor[0], t.snowColor[1], t.snowColor[2]);

      this._computeTargetColors();
      if (instant) {
        this.curCol.set(this.tgtCol);
        this.mainPoints.geometry.attributes.aColor.needsUpdate = true;
      }
      this._refreshGlobeRims();
    }

    _computeTargetColors() {
      const N = this.particleCount;
      const t = this.theme;
      const form = this.formation;

      for (let i = 0; i < N; i++) {
        const role = this.roles[i];
        const h = this.heightNorm[i];
        const seed = this.seeds[i];
        let c;

        if (form === 'heart') {
          const pal = t.heartColors;
          c = pal[Math.floor(seed * pal.length) % pal.length];
        } else if (form === 'newyear') {
          const pal = t.textColors;
          c = pal[Math.floor(seed * pal.length) % pal.length];
        } else {
          if (role === 0) {
            const pal = t.foliagePalette;
            const idx = clamp(Math.floor((h * 0.72 + seed * 0.28) * pal.length), 0, pal.length - 1);
            c = pal[idx];
          } else if (role === 1) {
            const pal = t.ribbonColors;
            c = pal[Math.floor(seed * pal.length) % pal.length];
          } else {
            const pal = t.ornamentColors;
            c = pal[Math.floor(seed * pal.length) % pal.length];
          }
        }

        const jitter = 0.90 + seed * 0.20;
        this.tgtCol[i * 3] = clamp(c[0] * jitter, 0, 1.0);
        this.tgtCol[i * 3 + 1] = clamp(c[1] * jitter, 0, 1.0);
        this.tgtCol[i * 3 + 2] = clamp(c[2] * jitter, 0, 1.0);
      }
    }

    _syncTargetPositions() {
      const src = this.positions[this.formation] || this.positions.tree;
      this.tgtPos.set(src);
    }

    setFormation(name, instant) {
      if (!this.positions[name]) return;
      this.formation = name;
      this._syncTargetPositions();
      this._computeTargetColors();

      if (instant) {
        this.curPos.set(this.tgtPos);
        this.curCol.set(this.tgtCol);
        this.mainPoints.geometry.attributes.position.needsUpdate = true;
        this.mainPoints.geometry.attributes.aColor.needsUpdate = true;
      }

      if (name === 'newyear') {
        this.targetRotY = 0;
        this.targetRotX = 0.04;
        this.targetZoom = this.isMobile ? 25.5 : 15.8;
        this.autoSpin = false;
        this.launchFirework(new T.Vector3(-4.2, 3.6, -2.0));
        const self = this;
        setTimeout(function () { self.launchFirework(new T.Vector3(4.2, 3.9, -2.2)); }, 280);
        setTimeout(function () { self.launchFirework(new T.Vector3(0.2, 4.7, -2.6)); }, 620);
      } else if (name === 'heart') {
        this.targetRotY = 0;
        this.targetRotX = 0.05;
        this.targetZoom = this.isMobile ? 20.5 : 14.8;
        this.autoSpin = true;
      } else {
        this.targetZoom = this.baseZoom;
        this.autoSpin = true;
      }
    }

    setBrightness(val) {
      this.brightness = clamp(Number(val) || 1.0, 0.55, 1.45);
      this.mainMaterial.uniforms.uBrightness.value = this.brightness;
    }

    setCinemaState(active, progress) {
      this.cinemaActive = Boolean(active);
      this.cinemaProgress = clamp(progress, 0, 1.05);
      if (this.cinemaActive) {
        if (this.formation !== 'tree') {
          this.setFormation('tree', false);
        }
        this.mainMaterial.uniforms.uReveal.value = this.cinemaProgress;
      } else {
        this.mainMaterial.uniforms.uReveal.value = 1.08;
        this.topperGroup.position.set(0, TOPPER_APEX_Y, 0);
        this.topperGroup.scale.set(1, 1, 1);
      }
    }

    nudgeRotation(deltaY, deltaX) {
      this.targetRotY += deltaY;
      if (typeof deltaX === 'number') {
        this.targetRotX = clamp(this.targetRotX + deltaX, -0.55, 0.65);
      }
    }

    setGestureCursor(normX, normY) {
      if (normX === null || normY === null) {
        this.gestureCursorNorm = null;
        this.hoveredGlobeIndex = -1;
        return -1;
      }
      this.gestureCursorNorm = { x: normX, y: normY };
      const best = this.findClosestGlobe(normX, normY, 0.14);
      this.hoveredGlobeIndex = best;
      return best;
    }

    findClosestGlobe(normX, normY, maxDist) {
      if (!this.globes.length) return -1;
      const threshold = maxDist || 0.28;
      let bestIdx = -1;
      let bestDist = threshold;
      const v = new T.Vector3();

      for (let i = 0; i < this.globes.length; i++) {
        this.globes[i].holder.getWorldPosition(v);
        v.project(this.camera);
        if (v.z > 1) continue;
        const sx = (v.x + 1) * 0.5;
        const sy = (1 - v.y) * 0.5;
        const d = Math.hypot(sx - normX, sy - normY);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    }

    _initInteraction() {
      const dom = this.renderer.domElement;
      const raycaster = new T.Raycaster();
      const pointer = new T.Vector2();
      const self = this;

      let dragging = false;
      let moved = false;
      let downX = 0;
      let downY = 0;
      let prevX = 0;
      let prevY = 0;
      let pinchStartDist = 0;

      function getOrbitSprites() {
        return self.globes.map(function (g) { return g.orb; });
      }

      function tryPick(clientX, clientY) {
        const rect = dom.getBoundingClientRect();
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, self.camera);
        const hits = raycaster.intersectObjects(getOrbitSprites(), false);
        if (hits.length > 0 && typeof self.onGlobeClick === 'function') {
          const idx = hits[0].object.userData.globeIndex;
          self.onGlobeClick(idx, self.globes[idx].data);
          return true;
        }
        return false;
      }

      dom.addEventListener('pointerdown', function (e) {
        dragging = true;
        moved = false;
        downX = e.clientX;
        downY = e.clientY;
        prevX = e.clientX;
        prevY = e.clientY;
      });

      window.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) moved = true;
        prevX = e.clientX;
        prevY = e.clientY;
        self.targetRotY += dx * 0.0085;
        self.targetRotX = clamp(self.targetRotX + dy * 0.0045, -0.52, 0.62);
      });

      window.addEventListener('pointerup', function (e) {
        if (dragging && !moved) {
          tryPick(e.clientX, e.clientY);
        }
        dragging = false;
      });

      dom.addEventListener('wheel', function (e) {
        e.preventDefault();
        self.targetZoom = clamp(self.targetZoom + e.deltaY * 0.008, 8.2, 23.0);
      }, { passive: false });

      // Two-finger pinch zoom on mobile
      dom.addEventListener('touchstart', function (e) {
        if (e.touches.length === 2) {
          pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      }, { passive: true });

      dom.addEventListener('touchmove', function (e) {
        if (e.touches.length === 2 && pinchStartDist > 0) {
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const delta = (pinchStartDist - d) * 0.03;
          self.targetZoom = clamp(self.targetZoom + delta, 8.2, 24.0);
          pinchStartDist = d;
        }
      }, { passive: true });
    }

    _animate() {
      if (!this._running) return;
      requestAnimationFrame(this._animate);

      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      this.mainMaterial.uniforms.uTime.value = elapsed;

      // Smooth rotation & zoom
      if (this.autoSpin && !this.cinemaActive) {
        const spinSpeed = this.formation === 'galaxy' ? 0.14 : 0.24;
        this.targetRotY += dt * spinSpeed;
      } else if (this.cinemaActive) {
        this.targetRotY += dt * 0.34;
      }

      this.rotY = lerp(this.rotY, this.targetRotY, 1 - Math.exp(-dt * 5.2));
      this.rotX = lerp(this.rotX, this.targetRotX, 1 - Math.exp(-dt * 5.2));
      this.zoom = lerp(this.zoom, this.targetZoom, 1 - Math.exp(-dt * 5.2));

      this.rootGroup.rotation.y = this.rotY;
      this.rootGroup.rotation.x = this.rotX;
      this.camera.position.z = this.zoom;

      // Morph particle positions & colors smoothly
      const morphAlpha = 1 - Math.exp(-dt * 4.4);
      const colAlpha = 1 - Math.exp(-dt * 3.6);
      const N = this.particleCount;
      const curP = this.curPos;
      const tgtP = this.tgtPos;
      const curC = this.curCol;
      const tgtC = this.tgtCol;

      let posDirty = false;
      let colDirty = false;
      for (let i = 0; i < N * 3; i++) {
        const dp = tgtP[i] - curP[i];
        if (Math.abs(dp) > 0.0015) {
          curP[i] += dp * morphAlpha;
          posDirty = true;
        }
        const dc = tgtC[i] - curC[i];
        if (Math.abs(dc) > 0.0015) {
          curC[i] += dc * colAlpha;
          colDirty = true;
        }
      }
      if (posDirty) this.mainPoints.geometry.attributes.position.needsUpdate = true;
      if (colDirty) this.mainPoints.geometry.attributes.aColor.needsUpdate = true;

      // Topper visibility & cinema spiral choreography
      const showTopper = (this.formation === 'tree');
      this.topperGroup.visible = showTopper;
      if (showTopper) {
        if (this.cinemaActive && this.cinemaProgress < 1.0) {
          const p = smoothstep(this.cinemaProgress);
          const turns = 4.6;
          const ang = p * Math.PI * 2 * turns;
          const r = Math.pow(1.0 - p, 0.88) * (TREE_BASE_R + 0.55);
          const y = lerp(TREE_BOTTOM_Y, TOPPER_APEX_Y, p);
          this.topperGroup.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          const s = lerp(0.75, 1.08, p);
          this.topperGroup.scale.set(s, s, s);
          // Keep topper gently facing forward rather than turning edge-on into a thin bar
          this.topperGroup.rotation.y = -this.rotY + Math.sin(elapsed * 2.4) * 0.35;
          this._emitCometSpark(this.topperGroup.position);
        } else {
          this.topperGroup.position.lerp(new T.Vector3(0, TOPPER_APEX_Y, 0), 0.14);
          const pulse = 1.0 + Math.sin(elapsed * 2.8) * 0.06;
          this.topperGroup.scale.set(pulse, pulse, pulse);
          this.topperGroup.rotation.y = -this.rotY + Math.sin(elapsed * 1.4) * 0.28;
          this.topperHalo.scale.set(2.85 + Math.sin(elapsed * 3.1) * 0.28, 2.85 + Math.sin(elapsed * 3.1) * 0.28, 1);
          if (this.topperFlare) {
            const fs = 3.2 + Math.sin(elapsed * 2.6) * 0.45;
            this.topperFlare.scale.set(fs, fs, 1);
          }
        }
      }

      // Update comet tail decay
      let cometDirty = false;
      for (let i = 0; i < this.cometCount; i++) {
        if (this.cometLife[i] > 0) {
          this.cometLife[i] = Math.max(0, this.cometLife[i] - dt * 1.15);
          this.cometPos[i * 3 + 1] -= dt * 0.25;
          cometDirty = true;
        }
      }
      if (cometDirty) {
        this.cometPoints.geometry.attributes.position.needsUpdate = true;
        this.cometPoints.geometry.attributes.aLife.needsUpdate = true;
      }

      // Ground stardust rings (visible in tree & newyear modes)
      const ringOpacityTarget = (this.formation === 'tree') ? 1.0 : (this.formation === 'newyear' ? 0.45 : 0.0);
      this.ringGroup.visible = ringOpacityTarget > 0.02;
      this.rings.forEach(function (r) {
        r.rotation.y += dt * r.userData.speed;
      });

      // Photo globes smooth morph & hover halo
      const globeVisibleProgress = this.cinemaActive ? smoothstep((this.cinemaProgress - 0.65) / 0.35) : 1.0;
      const self = this;
      this.globes.forEach(function (g, i) {
        const target = g.targets[self.formation] || g.targets.tree;
        g.holder.position.lerp(target, 1 - Math.exp(-dt * 4.2));
        g.holder.position.y += Math.sin(elapsed * 1.6 + g.floatSeed) * 0.0028;

        const isHovered = (self.hoveredGlobeIndex === i);
        const modeScale = self.formation === 'galaxy' ? 1.38 : (self.formation === 'newyear' ? 0.96 : 1.0);
        const desiredScale = modeScale * (isHovered ? 1.32 : 1.0) * Math.max(0.001, globeVisibleProgress);
        const curScale = g.orb.scale.x;
        const nextScale = lerp(curScale, desiredScale * 1.12, 0.16);
        g.orb.scale.set(nextScale, nextScale, 1);
        g.aura.scale.set(nextScale * (isHovered ? 1.72 : 1.42), nextScale * (isHovered ? 1.72 : 1.42), 1);
        g.auraMat.opacity = isHovered ? 0.88 : (0.36 + 0.12 * Math.sin(elapsed * 2.2 + g.floatSeed));
        g.holder.visible = globeVisibleProgress > 0.03;
      });

      // Snow / NewYear rising embers
      const isNewYearSkin = (this.themeKey === 'newyear');
      const sp = this.snowPos;
      const sv = this.snowVel;
      for (let i = 0; i < this.snowCount; i++) {
        sp[i * 3] += (sv[i * 3] + Math.sin(elapsed * 0.7 + i) * 0.08) * dt;
        sp[i * 3 + 1] += (isNewYearSkin ? -sv[i * 3 + 1] * 0.55 : sv[i * 3 + 1]) * dt;
        sp[i * 3 + 2] += sv[i * 3 + 2] * dt;
        if (!isNewYearSkin && sp[i * 3 + 1] < -9) sp[i * 3 + 1] = 9;
        if (isNewYearSkin && sp[i * 3 + 1] > 9) sp[i * 3 + 1] = -9;
        if (sp[i * 3] > 14) sp[i * 3] = -14;
        if (sp[i * 3] < -14) sp[i * 3] = 14;
      }
      this.snowPoints.geometry.attributes.position.needsUpdate = true;

      // Fireworks physics & periodic celebration in 2027 mode
      if (this.formation === 'newyear' || this.themeKey === 'newyear') {
        this._fireworkCooldown -= dt;
        const interval = this.formation === 'newyear' ? 1.85 : 3.6;
        if (this._fireworkCooldown <= 0) {
          this.launchFirework();
          this._fireworkCooldown = interval + Math.random() * 1.1;
        }
      }

      let fwDirty = false;
      for (let i = 0; i < this.fwMax; i++) {
        if (this.fwLife[i] > 0) {
          this.fwLife[i] = Math.max(0, this.fwLife[i] - dt * 0.52);
          this.fwVel[i * 3] *= (1 - dt * 1.35);
          this.fwVel[i * 3 + 1] = this.fwVel[i * 3 + 1] * (1 - dt * 1.30) - dt * 1.85;
          this.fwVel[i * 3 + 2] *= (1 - dt * 1.35);
          this.fwPos[i * 3] += this.fwVel[i * 3] * dt;
          this.fwPos[i * 3 + 1] += this.fwVel[i * 3 + 1] * dt;
          this.fwPos[i * 3 + 2] += this.fwVel[i * 3 + 2] * dt;
          fwDirty = true;
        }
      }
      if (fwDirty) {
        this.fwPoints.geometry.attributes.position.needsUpdate = true;
        this.fwPoints.geometry.attributes.aLife.needsUpdate = true;
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  window.StarWishStage3D = StarWishStage3D;
})();
