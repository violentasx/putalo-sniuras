/**
 * Big Bass Vegas 1000 — Custom Image Symbol Renderer (`pic/priedai`)
 * - a1..a5 replace cards (10, J, Q, K, A)
 * - 1..5 are 5 distinct Scatter bonus images inside animated electric lightning frames
 * - Remaining 7 images are luxury/premium, Money (up to 1000x), and Dual Wild symbols
 */
window.BBV = window.BBV || {};

window.BBV.SYMBOLS_SVG = (function () {
  const BASE = 'pic/priedai/';

  const IMG_MAP = {
    // Card replacements (a1 - a5)
    '10': encodeURI(BASE + 'a1.jpeg'),
    J:    encodeURI(BASE + 'a2.jpg'),
    Q:    encodeURI(BASE + 'a3.jpg'),
    K:    encodeURI(BASE + 'a4.jpg'),
    A:    encodeURI(BASE + 'a5.jpeg'),

    // Luxury / Premium symbols (remaining images)
    BOAT:     encodeURI(BASE + 'some-memories-just-got-bigger-v0-dxlllpcn0oxh1.jpeg'),
    FLAMINGO: encodeURI(BASE + 'Imagen3CogolloSativa.webp'),
    ROD:      encodeURI(BASE + 'Shop-The-Best-Pre-Rolls-in-New-England-2.jpg'),
    TACKLE:   encodeURI(BASE + 'cannabis-cookies-cannabis-leaves-put-white-napkin.jpg'),

    // Money Symbol (2x - 1000x)
    FISH:     encodeURI(BASE + 'rBVaE2LdHnKAE9h0AANSm1WUxLg641.jpg'),

    // Dual Collector Wilds (Free Spins)
    WILD_BLUE: encodeURI(BASE + 'gettyimages-2206442784-612x612.jpg'),
    WILD_RED:  encodeURI(BASE + 'images (6).jpeg')
  };

  const SCATTER_IMGS = [
    encodeURI(BASE + '1.jpg'),
    encodeURI(BASE + '2.jpg'),
    encodeURI(BASE + '3.jpg'),
    encodeURI(BASE + '4.jpg'),
    encodeURI(BASE + '5.jpg')
  ];

  const CARD_COLORS = {
    '10': { border: '#b537ff', tagBg: 'linear-gradient(180deg,#d291ff,#6d28d9)' },
    J:    { border: '#39ff14', tagBg: 'linear-gradient(180deg,#72ff82,#15803d)' },
    Q:    { border: '#00f0ff', tagBg: 'linear-gradient(180deg,#67f3ff,#0284c7)' },
    K:    { border: '#ffd700', tagBg: 'linear-gradient(180deg,#ffe047,#d97706)' },
    A:    { border: '#ff2e97', tagBg: 'linear-gradient(180deg,#ff6ec7,#c7007d)' }
  };

  const LUXURY_STYLES = {
    BOAT:     { cls: 'lux-tier-1', badge: '200× VIP' },
    FLAMINGO: { cls: 'lux-tier-2', badge: '100×' },
    ROD:      { cls: 'lux-tier-3', badge: '50×' },
    TACKLE:   { cls: 'lux-tier-4', badge: '50×' }
  };

  function fmtMoney(amount) {
    if (amount >= 1000) return '€' + amount.toLocaleString('en-US', { maximumFractionDigits: 0 });
    if (Number.isInteger(amount)) return '€' + amount;
    return '€' + amount.toFixed(2);
  }

  function renderCard(rank) {
    const src = IMG_MAP[rank];
    const sty = CARD_COLORS[rank] || CARD_COLORS['10'];
    return `
      <div class="sym-img-card card-tier" style="--frame-col:${sty.border};">
        <img class="sym-photo" src="${src}" alt="${rank}" loading="eager" draggable="false" />
        <span class="card-rank-chip" style="background:${sty.tagBg};">${rank}</span>
      </div>`;
  }

  function renderLuxury(id) {
    const src = IMG_MAP[id];
    const lux = LUXURY_STYLES[id] || { cls: 'lux-tier-3', badge: '' };
    return `
      <div class="sym-img-card luxury-tier ${lux.cls}">
        <img class="sym-photo" src="${src}" alt="${id}" loading="eager" draggable="false" />
        <span class="lux-corner-spark" aria-hidden="true">✦</span>
      </div>`;
  }

  function renderFish(fishMult, betAmount) {
    const mult = fishMult || 10;
    const cashVal = betAmount ? mult * betAmount : null;
    const label = cashVal ? fmtMoney(cashVal) : (mult + 'x');
    const isVegas1000 = mult >= 1000;
    const isBig = mult >= 50;

    const badgeBg = isVegas1000
      ? 'linear-gradient(180deg,#ff2e97,#8a004f)'
      : isBig
      ? 'linear-gradient(180deg,#ff9e00,#b34700)'
      : 'linear-gradient(180deg,#0f204b,#071029)';
    const badgeBorder = isVegas1000 ? '#fff7a8' : isBig ? '#ffd700' : '#00f0ff';

    return `
      <div class="sym-img-card money-tier ${isVegas1000 ? 'fish-vegas-1000' : isBig ? 'fish-big' : ''}">
        <img class="sym-photo" src="${IMG_MAP.FISH}" alt="Money ${label}" loading="eager" draggable="false" />
        ${isVegas1000 ? '<div class="fish-1000-pill">★ 1000X ★</div>' : ''}
        <div class="fish-cash-badge" style="background:${badgeBg};border-color:${badgeBorder};">
          ${label}
        </div>
      </div>`;
  }

  // 5 Distinct Bonus Scatter Images (1.jpg - 5.jpg) in Animated Crackling Lightning Frames!
  function renderScatter(variant) {
    const idx = Math.max(1, Math.min(5, variant || 1));
    const src = SCATTER_IMGS[idx - 1];
    return `
      <div class="sym-scatter-wrap scatter-electric scatter-v${idx}">
        <div class="electric-frame">
          <img class="sym-photo" src="${src}" alt="Bonus Scatter ${idx}" loading="eager" draggable="false" />
          <svg class="lightning-svg" viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">
            <!-- Outer electric border -->
            <rect x="3" y="3" width="114" height="114" rx="14" class="bolt-border"/>
            <!-- Top lightning arc -->
            <polyline points="8,6 28,2 44,9 66,2 88,8 112,4" class="bolt-arc bolt-a"/>
            <!-- Bottom lightning arc -->
            <polyline points="8,115 32,118 52,111 76,118 96,112 114,116" class="bolt-arc bolt-b"/>
            <!-- Left lightning arc -->
            <polyline points="5,10 2,34 9,56 2,82 7,110" class="bolt-arc bolt-b"/>
            <!-- Right lightning arc -->
            <polyline points="115,10 118,38 111,60 118,86 113,110" class="bolt-arc bolt-a"/>
            <!-- Corner electric sparks -->
            <polygon points="10,4 18,16 12,16 16,28 5,14 11,14" class="bolt-spark"/>
            <polygon points="110,4 102,16 108,16 104,28 115,14 109,14" class="bolt-spark"/>
          </svg>
        </div>
        <div class="sym-badge sym-badge-scatter">⚡ BONUS #${idx}</div>
      </div>`;
  }

  function renderWild(color) {
    const isRed = color === 'red';
    const src = isRed ? IMG_MAP.WILD_RED : IMG_MAP.WILD_BLUE;
    const badgeCls = isRed ? 'sym-badge-wild-red' : 'sym-badge-wild-blue';
    return `
      <div class="sym-img-card wild-tier wild-${color}">
        <img class="sym-photo" src="${src}" alt="${isRed ? 'Red' : 'Blue'} Collector Wild" loading="eager" draggable="false" />
        <div class="sym-badge ${badgeCls}">${isRed ? 'RED WILD' : 'BLUE WILD'}</div>
      </div>`;
  }

  function renderSymbol(symbolId, opts = {}) {
    switch (symbolId) {
      case 'BOAT':
      case 'FLAMINGO':
      case 'ROD':
      case 'TACKLE':
        return renderLuxury(symbolId);
      case 'FISH':
        return renderFish(opts.fishMult, opts.betAmount);
      case 'A':
      case 'K':
      case 'Q':
      case 'J':
      case '10':
        return renderCard(symbolId);
      case 'SCATTER':
        return renderScatter(opts.scatterVariant || 1);
      case 'WILD_BLUE':
        return renderWild('blue');
      case 'WILD_RED':
        return renderWild('red');
      default:
        return '';
    }
  }

  // Preload all 17 custom images so reel spins never flicker
  function preloadAll() {
    const urls = [...Object.values(IMG_MAP), ...SCATTER_IMGS];
    urls.forEach(u => {
      const im = new Image();
      im.src = u;
    });
  }

  return { renderSymbol, fmtMoney, preloadAll, SCATTER_IMGS };
})();
