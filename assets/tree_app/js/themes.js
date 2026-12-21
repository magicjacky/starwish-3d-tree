/* StarWishTree · 四套电影级皮肤配置（圣诞 + 2027 跨年双节通用）
 * 1. emerald : 拾光浓绿黑金（经典高定圣诞）
 * 2. aurora  : 极光冰晶蓝（清澈雪国）
 * 3. sakura  : 粉雪星光心（粉色闪烁大爱心树顶）
 * 4. newyear : 2027 鎏金红火（跨年烟花双节王牌）
 */
(function () {
  'use strict';

  const THEMES = {
    emerald: {
      key: 'emerald',
      name: '拾光浓绿黑金',
      shortName: '浓绿黑金',
      festival: 'christmas',
      topper: 'star',
      swatch: 'linear-gradient(135deg, #10b981 0%, #fbbf24 100%)',
      bgCss: 'radial-gradient(ellipse at 50% 44%, #091d19 0%, #040d0c 58%, #020506 100%)',
      fogHex: 0x040d0c,
      accentCss: '#f5d07a',
      accentSoftCss: 'rgba(245, 208, 122, 0.22)',
      borderCss: 'rgba(245, 208, 122, 0.36)',
      // Foliage gradient (deep emerald -> spruce green -> warm tip sparkle)
      foliagePalette: [
        [0.08, 0.42, 0.26],
        [0.12, 0.56, 0.34],
        [0.18, 0.66, 0.40],
        [0.34, 0.72, 0.45],
        [0.88, 0.72, 0.34]
      ],
      ribbonColors: [
        [1.00, 0.85, 0.44],
        [1.00, 0.74, 0.28],
        [1.00, 0.94, 0.76]
      ],
      ornamentColors: [
        [1.00, 0.32, 0.30],
        [1.00, 0.82, 0.34],
        [1.00, 0.95, 0.82],
        [0.98, 0.54, 0.24],
        [0.34, 0.92, 0.72]
      ],
      heartColors: [
        [1.00, 0.42, 0.54],
        [1.00, 0.74, 0.46],
        [1.00, 0.88, 0.72]
      ],
      textColors: [
        [1.00, 0.86, 0.46],
        [1.00, 0.68, 0.32],
        [1.00, 0.96, 0.80]
      ],
      snowColor: [0.95, 0.96, 0.92],
      ringColor: 0xf4c96b,
      topperCore: 0xfff5d6,
      topperGlow: 0xffc65c,
      globeRim: 0xf8d98a,
      fireworkColors: [
        [1.00, 0.84, 0.40],
        [1.00, 0.46, 0.38],
        [0.38, 0.94, 0.74],
        [1.00, 0.94, 0.78]
      ],
      melody: 'christmas'
    },

    aurora: {
      key: 'aurora',
      name: '极光冰晶蓝',
      shortName: '极光冰晶',
      festival: 'christmas',
      topper: 'star',
      swatch: 'linear-gradient(135deg, #38bdf8 0%, #c4b5fd 100%)',
      bgCss: 'radial-gradient(ellipse at 50% 44%, #081a33 0%, #040b1a 58%, #02050c 100%)',
      fogHex: 0x040b1a,
      accentCss: '#93e5ff',
      accentSoftCss: 'rgba(147, 229, 255, 0.20)',
      borderCss: 'rgba(147, 229, 255, 0.38)',
      foliagePalette: [
        [0.14, 0.52, 0.82],
        [0.24, 0.72, 0.94],
        [0.44, 0.86, 0.98],
        [0.62, 0.76, 1.00],
        [0.86, 0.96, 1.00]
      ],
      ribbonColors: [
        [0.66, 0.96, 1.00],
        [0.72, 0.68, 1.00],
        [0.94, 0.99, 1.00]
      ],
      ornamentColors: [
        [0.52, 0.94, 1.00],
        [0.78, 0.66, 1.00],
        [1.00, 0.96, 0.88],
        [0.38, 0.96, 0.86],
        [0.88, 0.96, 1.00]
      ],
      heartColors: [
        [0.56, 0.90, 1.00],
        [0.82, 0.68, 1.00],
        [0.96, 0.98, 1.00]
      ],
      textColors: [
        [0.64, 0.94, 1.00],
        [0.80, 0.72, 1.00],
        [0.96, 0.99, 1.00]
      ],
      snowColor: [0.88, 0.96, 1.00],
      ringColor: 0x7dd8ff,
      topperCore: 0xf4fcff,
      topperGlow: 0x6fd8ff,
      globeRim: 0xa6e8ff,
      fireworkColors: [
        [0.54, 0.92, 1.00],
        [0.76, 0.64, 1.00],
        [0.46, 0.98, 0.88],
        [0.95, 0.98, 1.00]
      ],
      melody: 'christmas'
    },

    sakura: {
      key: 'sakura',
      name: '粉雪星光心',
      shortName: '粉雪星光',
      festival: 'christmas',
      topper: 'heart',
      swatch: 'linear-gradient(135deg, #fb7185 0%, #fbcfe8 100%)',
      bgCss: 'radial-gradient(ellipse at 50% 44%, #230c1f 0%, #100511 58%, #070208 100%)',
      fogHex: 0x100511,
      accentCss: '#ffb3d1',
      accentSoftCss: 'rgba(255, 179, 209, 0.22)',
      borderCss: 'rgba(255, 179, 209, 0.38)',
      foliagePalette: [
        [0.78, 0.34, 0.56],
        [0.92, 0.48, 0.68],
        [0.98, 0.66, 0.80],
        [1.00, 0.82, 0.88],
        [1.00, 0.90, 0.76]
      ],
      ribbonColors: [
        [1.00, 0.84, 0.90],
        [1.00, 0.80, 0.58],
        [1.00, 0.95, 0.97]
      ],
      ornamentColors: [
        [1.00, 0.48, 0.70],
        [1.00, 0.84, 0.60],
        [1.00, 0.94, 0.96],
        [0.92, 0.58, 1.00],
        [1.00, 0.66, 0.76]
      ],
      heartColors: [
        [1.00, 0.40, 0.64],
        [1.00, 0.68, 0.82],
        [1.00, 0.90, 0.84]
      ],
      textColors: [
        [1.00, 0.66, 0.82],
        [1.00, 0.84, 0.64],
        [1.00, 0.95, 0.96]
      ],
      snowColor: [1.00, 0.92, 0.96],
      ringColor: 0xffa8cc,
      topperCore: 0xfff0f6,
      topperGlow: 0xff66a3,
      globeRim: 0xffbfd9,
      fireworkColors: [
        [1.00, 0.50, 0.74],
        [1.00, 0.84, 0.58],
        [0.90, 0.66, 1.00],
        [1.00, 0.94, 0.96]
      ],
      melody: 'christmas'
    },

    newyear: {
      key: 'newyear',
      name: '2027 鎏金红火',
      shortName: '2027 跨年',
      festival: 'newyear',
      topper: 'starburst',
      swatch: 'linear-gradient(135deg, #ef4444 0%, #f59e0b 100%)',
      bgCss: 'radial-gradient(ellipse at 50% 44%, #260a10 0%, #120408 58%, #070204 100%)',
      fogHex: 0x120408,
      accentCss: '#ffd479',
      accentSoftCss: 'rgba(255, 212, 121, 0.24)',
      borderCss: 'rgba(255, 200, 108, 0.42)',
      foliagePalette: [
        [0.72, 0.14, 0.18],
        [0.88, 0.24, 0.20],
        [0.96, 0.46, 0.22],
        [1.00, 0.74, 0.30],
        [1.00, 0.90, 0.56]
      ],
      ribbonColors: [
        [1.00, 0.86, 0.44],
        [1.00, 0.64, 0.22],
        [1.00, 0.96, 0.80]
      ],
      ornamentColors: [
        [1.00, 0.84, 0.34],
        [1.00, 0.32, 0.28],
        [1.00, 0.94, 0.74],
        [1.00, 0.56, 0.20],
        [1.00, 0.42, 0.56]
      ],
      heartColors: [
        [1.00, 0.36, 0.36],
        [1.00, 0.76, 0.34],
        [1.00, 0.94, 0.76]
      ],
      textColors: [
        [1.00, 0.86, 0.40],
        [1.00, 0.42, 0.28],
        [1.00, 0.96, 0.78]
      ],
      snowColor: [1.00, 0.92, 0.76],
      ringColor: 0xffc456,
      topperCore: 0xfff8dc,
      topperGlow: 0xff9b38,
      globeRim: 0xffd57c,
      fireworkColors: [
        [1.00, 0.84, 0.36],
        [1.00, 0.32, 0.30],
        [1.00, 0.58, 0.22],
        [1.00, 0.96, 0.80],
        [1.00, 0.48, 0.68]
      ],
      melody: 'newyear'
    }
  };

  const THEME_ORDER = ['emerald', 'aurora', 'sakura', 'newyear'];

  window.StarWishThemes = {
    THEMES: THEMES,
    ORDER: THEME_ORDER,
    get: function (key) {
      return THEMES[key] || THEMES.emerald;
    },
    nextKey: function (currentKey) {
      const idx = THEME_ORDER.indexOf(currentKey);
      return THEME_ORDER[(idx + 1 + THEME_ORDER.length) % THEME_ORDER.length];
    }
  };
})();
