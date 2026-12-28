/**
 * Big Bass Vegas 1000 — Interactive Game Controller, Reel Animations, Modifiers & UI
 */
window.BBV = window.BBV || {};

(function () {
  const C = window.BBV.CONFIG;
  const SVG = window.BBV.SYMBOLS_SVG;
  const MATH = window.BBV.MATH;
  const AUDIO = window.BBV.AUDIO;
  const BG = window.BBV.BACKDROP;

  // --- Game State ---
  const state = {
    balance: C.DEFAULT_BALANCE,
    betIndex: C.DEFAULT_BET_INDEX,
    anteBet: false,
    quickSpin: false,
    turboSpin: false,
    spaceHeld: false,

    spinning: false,
    skipRequested: false,
    grid: null,

    // Autoplay
    autoRemaining: 0,
    autoStopOnBonus: true,

    // Free Spins State
    inFreeSpins: false,
    isSuperFS: false,
    fsRemaining: 0,
    fsTotalSpinsPlayed: 0,
    fsTotalWin: 0,
    blueCount: 0,
    redCount: 0,
    blueLevel: 0, // 0->1x, 1->2x, 2->3x, 3->10x
    redLevel: 0,

    // Pending Buy
    pendingBuyType: null, // 'standard' | 'super'
    splashResolve: null
  };

  // --- DOM Cache ---
  const el = {};
  function cacheDom() {
    const ids = [
      'app', 'bg-canvas', 'fx-canvas', 'logo-marquee', 'fs-hud',
      'trail-blue', 'trail-red', 'blue-steps', 'red-steps',
      'blue-mult-label', 'red-mult-label', 'fs-center-pill', 'fs-mode-tag',
      'fs-spins-left', 'fs-total-win', 'side-panel',
      'btn-buy-fs', 'btn-buy-super', 'btn-ante',
      'buy-fs-price', 'buy-super-price', 'ante-bet-cost', 'ante-pill',
      'cabinet-frame', 'reels-viewport', 'payline-svg', 'vfx-layer', 'feature-banner',
      'btn-settings', 'btn-sound', 'icon-sound-on', 'icon-sound-off', 'btn-info', 'btn-fullscreen',
      'credit-val', 'bet-val', 'ante-chip', 'btn-topup',
      'ticker-sub', 'ticker-win', 'btn-bet-down', 'btn-bet-up', 'btn-spin',
      'btn-autoplay', 'autoplay-label',
      'splash-overlay', 'splash-kicker', 'splash-title', 'splash-body', 'splash-amount', 'splash-cta',
      'modal-info', 'pt-current-bet', 'paytable-grid', 'paylines-visual',
      'modal-buy', 'buy-modal-title', 'buy-modal-desc', 'buy-modal-price', 'buy-modal-warn', 'btn-confirm-buy',
      'modal-autoplay', 'auto-counts', 'auto-quick', 'auto-turbo', 'auto-stop-bonus', 'btn-start-auto',
      'modal-settings', 'set-sfx', 'set-music', 'set-quick', 'set-lowpower', 'btn-reset-balance'
    ];
    for (const id of ids) el[id] = document.getElementById(id);
    el.reelCols = Array.from(document.querySelectorAll('.reel-col'));
    el.reelStrips = el.reelCols.map(c => c.querySelector('.reel-strip'));
  }

  // --- Helpers ---
  function getBaseBet() {
    return C.BET_STEPS[state.betIndex];
  }
  function getEffectiveBet() {
    const base = getBaseBet();
    return state.anteBet ? +(base * C.ANTE_BET_MULTIPLIER).toFixed(2) : base;
  }
  function fmtEuro(n) {
    return '€' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function wait(ms) {
    return new Promise(resolve => {
      if (ms <= 0) return resolve();
      const start = performance.now();
      function check() {
        if (state.skipRequested && ms > 120) return resolve();
        if (performance.now() - start >= ms) return resolve();
        requestAnimationFrame(check);
      }
      requestAnimationFrame(check);
    });
  }
  function speedFactor() {
    if (state.turboSpin || state.spaceHeld) return 0.36;
    if (state.quickSpin) return 0.62;
    return 1.0;
  }

  // --- Render Helpers ---
  function assignScatterVariants(grid) {
    let scNum = 0;
    for (let r = 0; r < C.REELS; r++) {
      for (let row = 0; row < C.ROWS; row++) {
        if (grid[r][row].id === 'SCATTER') {
          scNum = Math.min(5, scNum + 1);
          grid[r][row].scatterVariant = scNum;
        }
      }
    }
  }

  function popScatterCallout(reel, row, countSoFar) {
    const labels = {
      3: '⚡ OU JEEE!',
      4: '⚡ OMG!',
      5: '⚡ WHAT THE FUCK!'
    };
    const txt = labels[countSoFar];
    if (!txt) return;
    const pos = cellCenterPct(reel, row);
    const elPop = document.createElement('div');
    elPop.className = 'vfx-callout';
    elPop.style.left = Math.min(82, Math.max(18, pos.x)) + '%';
    elPop.style.top = Math.max(20, pos.y - 6) + '%';
    elPop.textContent = txt;
    el['vfx-layer'].appendChild(elPop);
    setTimeout(() => elPop.remove(), 1300);
  }

  function renderCellHTML(cell, betAmount) {
    return `<div class="cell"><div class="cell-inner">${SVG.renderSymbol(cell.id, {
      fishMult: cell.fishMult,
      scatterVariant: cell.scatterVariant,
      betAmount
    })}</div></div>`;
  }

  function renderGridStatic(grid) {
    const bet = getBaseBet();
    for (let r = 0; r < C.REELS; r++) {
      const strip = el.reelStrips[r];
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0px)';
      strip.innerHTML = grid[r].map(cell => renderCellHTML(cell, bet)).join('');
    }
  }

  function getCellElement(reel, row) {
    return el.reelStrips[reel].children[row];
  }

  function clearHighlights() {
    el['payline-svg'].innerHTML = '';
    el['vfx-layer'].innerHTML = '';
    el.reelCols.forEach(c => c.classList.remove('anticipating'));
    document.querySelectorAll('.cell').forEach(cell => {
      cell.classList.remove('win-highlight', 'dimmed', 'scatter-land');
    });
  }

  function updateHUD() {
    const baseBet = getBaseBet();
    const effBet = getEffectiveBet();

    el['credit-val'].textContent = fmtEuro(state.balance);
    el['bet-val'].textContent = fmtEuro(effBet);
    el['ante-chip'].classList.toggle('hidden', !state.anteBet);
    el['btn-topup'].classList.toggle('hidden', state.balance >= effBet || state.inFreeSpins);

    // Feature Cards
    el['buy-fs-price'].textContent = fmtEuro(baseBet * C.BUY_FREE_SPINS_MULT);
    el['buy-super-price'].textContent = fmtEuro(baseBet * C.BUY_SUPER_FREE_SPINS_MULT);
    el['ante-bet-cost'].textContent = 'BET ' + fmtEuro(baseBet * C.ANTE_BET_MULTIPLIER);
    el['ante-pill'].textContent = state.anteBet ? 'ON' : 'OFF';
    el['btn-ante'].classList.toggle('active', state.anteBet);
    el['btn-ante'].setAttribute('aria-pressed', String(state.anteBet));

    const busy = state.spinning || state.inFreeSpins;
    el['btn-buy-fs'].disabled = busy || state.anteBet;
    el['btn-buy-super'].disabled = busy || state.anteBet;
    el['btn-ante'].disabled = busy;
    el['btn-bet-down'].disabled = busy || state.betIndex === 0;
    el['btn-bet-up'].disabled = busy || state.betIndex === C.BET_STEPS.length - 1;
    el['side-panel'].classList.toggle('bonus-locked', state.inFreeSpins);

    // Spin button visuals
    el['btn-spin'].classList.toggle('spinning', state.spinning);
    el['btn-spin'].classList.toggle('bonus-spin', state.inFreeSpins);
    el['btn-spin'].querySelector('.spin-arrows').classList.toggle('hidden', state.spinning);
    el['btn-spin'].querySelector('.spin-stop-icon').classList.toggle('hidden', !state.spinning);

    // Autoplay button
    if (state.autoRemaining > 0) {
      el['btn-autoplay'].classList.add('running');
      el['autoplay-label'].textContent = `STOP (${state.autoRemaining})`;
    } else {
      el['btn-autoplay'].classList.remove('running');
      el['autoplay-label'].textContent = 'AUTOPLAY';
    }

    // Free Spins HUD
    el['app'].classList.toggle('fs-active', state.inFreeSpins);
    if (state.inFreeSpins) {
      el['fs-hud'].classList.remove('hidden');
      el['logo-marquee'].classList.add('hidden');
      el['cabinet-frame'].classList.add('bonus-active');
      el['fs-center-pill'].classList.toggle('super-mode', state.isSuperFS);
      el['fs-mode-tag'].textContent = state.isSuperFS ? 'SUPER FREE SPINS (3 WILDS)' : 'FREE SPINS';
      el['fs-spins-left'].textContent = String(state.fsRemaining);
      el['fs-total-win'].textContent = fmtEuro(state.fsTotalWin);
      renderTrail('blue', state.blueCount, state.blueLevel);
      renderTrail('red', state.redCount, state.redLevel);
    } else {
      el['fs-hud'].classList.add('hidden');
      el['logo-marquee'].classList.remove('hidden');
      el['cabinet-frame'].classList.remove('bonus-active');
    }
  }

  function renderTrail(color, count, level) {
    const perLevel = state.isSuperFS ? C.WILDS_PER_LEVEL_SUPER : C.WILDS_PER_LEVEL_STANDARD;
    const totalSlots = perLevel * 3;
    const container = el[color + '-steps'];
    const multLabel = el[color + '-mult-label'];
    const trailEl = el['trail-' + color];

    multLabel.textContent = C.LEVEL_MULTIPLIERS[level] + '×';

    let html = '';
    for (let i = 1; i <= totalSlots; i++) {
      const filled = i <= count ? 'filled' : '';
      const milestone = i % perLevel === 0 ? 'milestone' : '';
      html += `<div class="trail-slot ${filled} ${milestone}"></div>`;
    }
    container.innerHTML = html;

    trailEl.querySelectorAll('.trail-levels span').forEach(span => {
      const lvl = Number(span.dataset.lvl);
      span.classList.toggle('reached', level >= lvl);
    });
  }

  function setTicker(subText, winAmount = null) {
    if (winAmount !== null && winAmount > 0) {
      el['ticker-sub'].textContent = subText || 'WIN';
      el['ticker-win'].textContent = fmtEuro(winAmount);
      el['ticker-win'].classList.remove('hidden');
    } else {
      el['ticker-sub'].textContent = subText || 'HOLD SPACE FOR TURBO SPIN';
      el['ticker-win'].classList.add('hidden');
    }
  }

  async function showBanner(text, duration = 1250) {
    el['feature-banner'].textContent = text;
    el['feature-banner'].classList.remove('hidden');
    await wait(duration);
    el['feature-banner'].classList.add('hidden');
  }

  function shakeCabinet() {
    el['cabinet-frame'].classList.remove('shake');
    void el['cabinet-frame'].offsetWidth;
    el['cabinet-frame'].classList.add('shake');
  }

  // --- Reel Strip Spin Animation ---
  async function animateReelsTo(targetGrid, opts = {}) {
    const { onlyReels = null } = opts;
    assignScatterVariants(targetGrid);
    const bet = getBaseBet();
    const cellH = el.reelCols[0].clientHeight / C.ROWS;
    const sf = speedFactor();
    const baseWeights = state.inFreeSpins ? C.FS_WEIGHTS : C.BASE_WEIGHTS;

    // Detect if 2+ scatters land on earlier reels to trigger Vegas Anticipation Tease
    // and space out 3rd/4th/5th scatter voice callouts cleanly!
    let scattersSeen = 0;
    const reelHasScatter = [];
    for (let r = 0; r < C.REELS; r++) {
      reelHasScatter.push(targetGrid[r].some(c => c.id === 'SCATTER'));
    }

    const reelPromises = [];
    let cumulativeDelay = 0;

    for (let r = 0; r < C.REELS; r++) {
      if (onlyReels && !onlyReels.includes(r)) {
        if (reelHasScatter[r]) scattersSeen++;
        continue;
      }

      const isAnticipating = !state.inFreeSpins && scattersSeen >= 2 && sf > 0.5;
      const extraBlurCells = isAnticipating ? 18 : (8 + r * 3);
      const duration = Math.round(((isAnticipating ? 1150 : 480 + r * 115) * sf));
      const startDelay = cumulativeDelay;
      if (isAnticipating) cumulativeDelay += Math.round(780 * sf);
      else cumulativeDelay += Math.round(reelHasScatter[r] ? 240 * sf : 75 * sf);

      const strip = el.reelStrips[r];
      const currentCells = state.grid ? state.grid[r] : targetGrid[r];

      // Build vertical strip: [target 3 rows] + [random filler cells] + [current 3 rows at bottom]
      const filler = [];
      for (let i = 0; i < extraBlurCells; i++) {
        const symId = MATH.pickSymbol(baseWeights, ['SCATTER']);
        filler.push(MATH.makeCell(symId, state.isSuperFS));
      }
      const stripCells = [...targetGrid[r], ...filler, ...currentCells];
      const totalShift = (targetGrid[r].length + filler.length) * cellH;

      strip.style.transition = 'none';
      strip.innerHTML = stripCells.map(c => renderCellHTML(c, bet)).join('');
      strip.style.transform = `translateY(-${totalShift}px)`;
      void strip.offsetHeight; // Force layout

      const scatterOrderAfterThis = scattersSeen + (reelHasScatter[r] ? 1 : 0);
      if (reelHasScatter[r]) scattersSeen++;

      const p = (async () => {
        if (startDelay > 0) await wait(startDelay);
        el.reelCols[r].classList.add('spinning');
        if (isAnticipating) {
          el.reelCols[r].classList.add('anticipating');
          AUDIO.playAnticipationTick();
        }

        const effectiveDur = state.skipRequested ? Math.min(130, duration) : duration;
        strip.style.transition = `transform ${effectiveDur}ms cubic-bezier(0.16, 1.04, 0.34, 1)`;
        strip.style.transform = 'translateY(0px)';

        await wait(effectiveDur + 20);

        el.reelCols[r].classList.remove('spinning', 'anticipating');
        // Trim strip down to exact 3 visible cells so DOM stays tiny and clean
        strip.style.transition = 'none';
        strip.innerHTML = targetGrid[r].map(c => renderCellHTML(c, bet)).join('');
        strip.style.transform = 'translateY(0px)';

        AUDIO.playReelStop(r);

        // Scatter / Wild landing accents
        for (let row = 0; row < C.ROWS; row++) {
          const cid = targetGrid[r][row].id;
          if (cid === 'SCATTER') {
            getCellElement(r, row).classList.add('scatter-land');
            AUDIO.playScatterLand(scatterOrderAfterThis);
            popScatterCallout(r, row, scatterOrderAfterThis);
            if (scatterOrderAfterThis >= 3) shakeCabinet();
          } else if (cid === 'WILD_BLUE' || cid === 'WILD_RED') {
            getCellElement(r, row).classList.add('scatter-land');
            AUDIO.playWildLand(cid === 'WILD_RED' ? 'red' : 'blue');
          }
        }
      })();

      reelPromises.push(p);
    }

    await Promise.all(reelPromises);
    state.grid = targetGrid;
  }

  // --- Payline SVG Drawing ---
  function drawPaylines(lineWins) {
    const svg = el['payline-svg'];
    svg.innerHTML = '';

    // Coordinates in 1000x600 viewBox
    const colX = [100, 300, 500, 700, 900];
    const rowY = [100, 300, 500];

    // Dim non-winning cells first
    const winSet = new Set();
    for (const lw of lineWins) {
      for (const pos of lw.positions) {
        winSet.add(`${pos.reel}-${pos.row}`);
      }
    }

    for (let r = 0; r < C.REELS; r++) {
      for (let row = 0; row < C.ROWS; row++) {
        const cellEl = getCellElement(r, row);
        if (winSet.has(`${r}-${row}`)) {
          cellEl.classList.add('win-highlight');
          cellEl.classList.remove('dimmed');
        } else {
          cellEl.classList.add('dimmed');
        }
      }
    }

    lineWins.forEach(lw => {
      const pattern = C.PAYLINES[lw.lineIndex];
      const pts = pattern.map((row, reel) => `${colX[reel]},${rowY[row]}`).join(' ');
      const color = C.PAYLINE_COLORS[lw.lineIndex % C.PAYLINE_COLORS.length];
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('points', pts);
      poly.setAttribute('class', 'payline-path');
      poly.setAttribute('stroke', color);
      svg.appendChild(poly);
    });
  }

  // --- VFX Animations (Hook, Dynamite, Bazooka, Fish Cash Collection) ---
  async function playHookVFX(reel) {
    AUDIO.playHook();
    const hook = document.createElement('div');
    hook.className = 'vfx-hook';
    hook.style.left = `${(reel + 0.5) * 20}%`;
    hook.innerHTML = `
      <svg viewBox="0 0 60 400" width="52" height="100%" preserveAspectRatio="none">
        <line x1="30" y1="0" x2="30" y2="330" stroke="#fff7b2" stroke-width="3"/>
        <path d="M30 330 L30 364 C30 385 10 385 10 364 C10 354 16 350 20 356"
              fill="none" stroke="#ffd700" stroke-width="6" stroke-linecap="round"/>
      </svg>`;
    el['vfx-layer'].appendChild(hook);
    await wait(550);
  }

  async function playExplosionVFX(label) {
    AUDIO.playDynamite();
    shakeCabinet();
    const flash = document.createElement('div');
    flash.className = 'vfx-flash';
    el['vfx-layer'].appendChild(flash);
    const rect = el['reels-viewport'].getBoundingClientRect();
    BG.burstExplosion(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, '#ff7b00');
    await showBanner(label, 950);
    flash.remove();
  }

  function cellCenterPct(reel, row) {
    return {
      x: (reel + 0.5) * 20,
      y: (row + 0.5) * 33.333
    };
  }

  async function animateFishCollection(collectionData) {
    const bet = getBaseBet();
    const { fishes, collections } = collectionData;
    if (collections.length === 0 || fishes.length === 0) return;

    for (let cIdx = 0; cIdx < collections.length; cIdx++) {
      const col = collections[cIdx];
      const wPos = cellCenterPct(col.wildPos.reel, col.wildPos.row);
      const wildCell = getCellElement(col.wildPos.reel, col.wildPos.row);
      wildCell.classList.add('win-highlight');

      // Launch glowing cash orbs from every Fish to this Fisherman Wild
      const orbs = [];
      fishes.forEach((f, fIdx) => {
        const fPos = cellCenterPct(f.reel, f.row);
        getCellElement(f.reel, f.row).classList.add('win-highlight');
        const orb = document.createElement('div');
        orb.className = 'vfx-orb';
        orb.textContent = fmtEuro(f.cell.fishMult * bet);
        orb.style.left = fPos.x + '%';
        orb.style.top = fPos.y + '%';
        el['vfx-layer'].appendChild(orb);
        orbs.push(orb);

        setTimeout(() => {
          AUDIO.playFishCollect(fIdx);
          orb.style.left = wPos.x + '%';
          orb.style.top = wPos.y + '%';
          orb.style.transform = 'translate(-50%, -50%) scale(0.55)';
          orb.style.opacity = '0.2';
        }, 60 + fIdx * 70);
      });

      await wait(Math.round((560 + fishes.length * 70) * speedFactor()));
      orbs.forEach(o => o.remove());

      // Pop total collected win above Fisherman
      const winCash = col.totalMult * bet;
      const pop = document.createElement('div');
      pop.className = 'vfx-float-win';
      pop.style.left = wPos.x + '%';
      pop.style.top = Math.max(18, wPos.y - 8) + '%';
      pop.textContent = (col.mult > 1 ? `${col.mult}× ` : '') + '+' + fmtEuro(winCash);
      el['vfx-layer'].appendChild(pop);

      AUDIO.playSmallWin();
      await wait(Math.round(520 * speedFactor()));
      pop.remove();
    }
  }

  // --- Splash Overlays (Bonus Intro, Big Win Count-Up, Bonus Outro) ---
  function showSplash({ kicker, title, body, amount = null, countUpTo = null, coins = false, cta = 'PRESS ANYWHERE TO CONTINUE' }) {
    return new Promise(resolve => {
      el['splash-kicker'].textContent = kicker;
      el['splash-title'].textContent = title;
      el['splash-body'].textContent = body;
      el['splash-cta'].textContent = cta;

      if (amount !== null || countUpTo !== null) {
        el['splash-amount'].classList.remove('hidden');
        el['splash-amount'].textContent = fmtEuro(countUpTo !== null ? 0 : amount);
      } else {
        el['splash-amount'].classList.add('hidden');
      }

      el['splash-overlay'].classList.remove('hidden');
      if (coins) BG.burstCoins(85);

      let done = false;
      let animId = null;

      function finish() {
        if (done) return;
        done = true;
        if (animId) cancelAnimationFrame(animId);
        el['splash-overlay'].classList.add('hidden');
        state.splashResolve = null;
        resolve();
      }
      state.splashResolve = finish;

      if (countUpTo !== null && countUpTo > 0) {
        const dur = Math.min(2600, 1100 + Math.log10(countUpTo + 1) * 450);
        const start = performance.now();
        let lastTick = 0;

        function tick(now) {
          if (done) return;
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          el['splash-amount'].textContent = fmtEuro(countUpTo * eased);
          if (now - lastTick > 75 && p < 1) {
            AUDIO.playCoinTick();
            lastTick = now;
          }
          if (p < 1) {
            animId = requestAnimationFrame(tick);
          } else {
            el['splash-amount'].textContent = fmtEuro(countUpTo);
          }
        }
        animId = requestAnimationFrame(tick);
      }
    });
  }

  async function celebrateIfBigWin(winAmount, isMaxWin = false) {
    const baseBet = getBaseBet();
    const ratio = winAmount / baseBet;

    if (isMaxWin) {
      AUDIO.playBigWin();
      await showSplash({
        kicker: 'PUTALO SNIURAS',
        title: 'MAX WIN 15,000×!',
        body: 'You hit the maximum win cap of 15,000× total bet!',
        countUpTo: winAmount,
        coins: true,
        cta: 'COLLECT MAX WIN'
      });
      return;
    }

    const tier = C.WIN_TIERS.find(t => ratio >= t.min);
    if (!tier) return;

    AUDIO.playBigWin();
    await showSplash({
      kicker: `${ratio.toFixed(1)}× BET`,
      title: tier.label,
      body: 'Vegas neon jackpot splash!',
      countUpTo: winAmount,
      coins: true,
      cta: 'CONTINUE'
    });
  }

  // --- Core Spin Flow ---
  async function executeSpin(opts = {}) {
    const { buyType = null } = opts;
    if (state.spinning) return;

    AUDIO.unlock();

    const baseBet = getBaseBet();
    const effBet = getEffectiveBet();

    // Deduct stake for base game or bonus buy
    if (!state.inFreeSpins) {
      let cost = effBet;
      if (buyType === 'standard') cost = +(baseBet * C.BUY_FREE_SPINS_MULT).toFixed(2);
      if (buyType === 'super')    cost = +(baseBet * C.BUY_SUPER_FREE_SPINS_MULT).toFixed(2);

      if (state.balance < cost) {
        state.autoRemaining = 0;
        setTicker('INSUFFICIENT CREDIT — CLICK +€1,000 TO REFILL');
        updateHUD();
        return;
      }
      state.balance = +(state.balance - cost).toFixed(2);
    } else {
      state.fsRemaining--;
      state.fsTotalSpinsPlayed++;
    }

    state.spinning = true;
    state.skipRequested = false;
    clearHighlights();
    setTicker(state.inFreeSpins ? `FREE SPIN ${state.fsTotalSpinsPlayed}` : 'GOOD LUCK!');
    updateHUD();
    AUDIO.playSpinStart();

    // Generate outcome grid
    const forceScatters = buyType ? MATH.rollBuyScatterCount() : 0;
    let grid = MATH.generateGrid({
      isFreeSpins: state.inFreeSpins,
      isSuper: state.isSuperFS,
      anteBet: state.anteBet,
      forceScatters
    });

    await animateReelsTo(grid);

    // === BASE GAME PATH ===
    if (!state.inFreeSpins) {
      // Check 2-scatter near-miss rescue (Nudge Respin or Hook!)
      if (!buyType) {
        const rescue = MATH.checkBaseScatterRescue(grid, state.anteBet);
        if (rescue) {
          if (rescue.type === 'NUDGE') {
            await showBanner('SCATTER RESPIN!', 900);
            grid = rescue.newGrid;
            assignScatterVariants(grid);
            const bet = getBaseBet();
            for (const nr of rescue.nudgeReels) {
              const strip = el.reelStrips[nr];
              strip.style.transition = 'none';
              strip.style.transform = 'translateY(0px)';
              strip.innerHTML = grid[nr].map(cell => renderCellHTML(cell, bet)).join('');
            }
            await animateReelsTo(grid, { onlyReels: rescue.respinReels });
          } else if (rescue.type === 'HOOK') {
            await showBanner('HOOK FEATURE!', 750);
            await playHookVFX(rescue.hookReel);
            grid = rescue.newGrid;
            assignScatterVariants(grid);
            renderGridStatic(grid);
            getCellElement(rescue.hookReel, rescue.hookRow).classList.add('scatter-land');
            AUDIO.playScatterLand(3);
            popScatterCallout(rescue.hookReel, rescue.hookRow, 3);
            shakeCabinet();
            await wait(650);
          }
        }
      }

      // Evaluate 10 Paylines
      const { lineWins, totalLineMult } = MATH.evaluatePaylines(grid);
      const lineWinCash = +(totalLineMult * baseBet).toFixed(2);

      if (lineWinCash > 0) {
        state.balance = +(state.balance + lineWinCash).toFixed(2);
        drawPaylines(lineWins);
        setTicker('WIN', lineWinCash);
        AUDIO.playSmallWin();
        updateHUD();
        await celebrateIfBigWin(lineWinCash);
      }

      // Check Free Spins Trigger (3, 4, or 5 Scatters)
      const scatters = MATH.findPositions(grid, c => c.id === 'SCATTER');
      if (scatters.length >= 3) {
        scatters.forEach(s => getCellElement(s.reel, s.row).classList.add('win-highlight'));
        if (state.autoStopOnBonus) state.autoRemaining = 0;
        const awardedSpins = C.SCATTER_SPINS[Math.min(5, scatters.length)] || 15;
        const isSuper = buyType === 'super';
        await wait(650);
        state.spinning = false;
        await startFreeSpins(awardedSpins, isSuper);
        return;
      }

      state.spinning = false;
      updateHUD();
      scheduleNextAutoSpin();
      return;
    }

    // === FREE SPINS PATH ===
    // 1) Check Random Modifiers (Dynamite / Bazooka / Hook)
    const mod = MATH.checkFreeSpinModifier(grid, state.isSuperFS);
    if (mod) {
      if (mod.type === 'DYNAMITE') {
        await playExplosionVFX('🧨 DYNAMITE FEATURE!');
        grid = mod.newGrid;
        renderGridStatic(grid);
        mod.targets.forEach(t => getCellElement(t.reel, t.row).classList.add('scatter-land'));
        await wait(450);
      } else if (mod.type === 'BAZOOKA') {
        await playExplosionVFX('🚀 VEGAS BAZOOKA!');
        grid = mod.newGrid;
        renderGridStatic(grid);
        mod.targets.forEach(t => getCellElement(t.reel, t.row).classList.add('scatter-land'));
        await wait(450);
      } else if (mod.type === 'HOOK') {
        await showBanner('🪝 HOOK FEATURE!', 700);
        await playHookVFX(mod.hookReel);
        grid = mod.newGrid;
        renderGridStatic(grid);
        getCellElement(mod.hookReel, mod.hookRow).classList.add('scatter-land');
        AUDIO.playWildLand(mod.wildType === 'WILD_RED' ? 'red' : 'blue');
        await wait(450);
      }
    }

    // 2) Evaluate Payline Wins
    const { lineWins, totalLineMult } = MATH.evaluatePaylines(grid);
    const lineWinCash = +(totalLineMult * baseBet).toFixed(2);

    if (lineWinCash > 0) {
      drawPaylines(lineWins);
      AUDIO.playSmallWin();
    }

    // 3) Evaluate Dual Fisherman Fish Collection (using active multipliers for this spin)
    const activeBlueMult = C.LEVEL_MULTIPLIERS[state.blueLevel];
    const activeRedMult = C.LEVEL_MULTIPLIERS[state.redLevel];
    const colData = MATH.evaluateFishCollection(grid, activeBlueMult, activeRedMult);
    const collectWinCash = +(colData.totalCollectMult * baseBet).toFixed(2);

    if (colData.collections.length > 0) {
      await animateFishCollection(colData);
    }

    // 4) Advance Blue & Red Fisherman Progressive Trails (even if 0 fish landed, wilds still count!)
    const perLevel = state.isSuperFS ? C.WILDS_PER_LEVEL_SUPER : C.WILDS_PER_LEVEL_STANDARD;
    const maxTrack = perLevel * 3;
    const retriggers = [];

    if (colData.blueWilds.length > 0 && state.blueCount < maxTrack) {
      state.blueCount = Math.min(maxTrack, state.blueCount + colData.blueWilds.length);
      const newBlueLevel = Math.min(3, Math.floor(state.blueCount / perLevel));
      while (state.blueLevel < newBlueLevel) {
        state.blueLevel++;
        state.fsRemaining += C.RETRIGGER_SPINS;
        retriggers.push({ color: 'BLUE', mult: C.LEVEL_MULTIPLIERS[state.blueLevel] });
      }
    }

    if (colData.redWilds.length > 0 && state.redCount < maxTrack) {
      state.redCount = Math.min(maxTrack, state.redCount + colData.redWilds.length);
      const newRedLevel = Math.min(3, Math.floor(state.redCount / perLevel));
      while (state.redLevel < newRedLevel) {
        state.redLevel++;
        state.fsRemaining += C.RETRIGGER_SPINS;
        retriggers.push({ color: 'RED', mult: C.LEVEL_MULTIPLIERS[state.redLevel] });
      }
    }

    // Apply total spin win with 15,000x Max Win Cap check
    const maxWinCapCash = +(baseBet * C.MAX_WIN_MULT).toFixed(2);
    let spinWin = +(lineWinCash + collectWinCash).toFixed(2);
    let hitMaxWin = false;

    if (state.fsTotalWin + spinWin >= maxWinCapCash) {
      spinWin = +(maxWinCapCash - state.fsTotalWin).toFixed(2);
      state.fsTotalWin = maxWinCapCash;
      state.fsRemaining = 0;
      hitMaxWin = true;
    } else {
      state.fsTotalWin = +(state.fsTotalWin + spinWin).toFixed(2);
    }

    if (spinWin > 0) {
      setTicker('WIN', spinWin);
    }
    updateHUD();

    // Celebrate Retriggers!
    for (const rt of retriggers) {
      AUDIO.playLevelUp();
      BG.burstCoins(35);
      await showBanner(`${rt.color} TRAIL LEVEL UP! +10 SPINS • ${rt.mult}× MULTIPLIER`, 1350);
    }

    if (spinWin > 0) {
      await celebrateIfBigWin(spinWin, hitMaxWin);
    } else {
      await wait(Math.round(320 * speedFactor()));
    }

    state.spinning = false;
    updateHUD();

    // Continue Free Spins or End Bonus Round
    if (state.fsRemaining > 0 && !hitMaxWin) {
      await wait(Math.round(420 * speedFactor()));
      executeSpin();
    } else {
      await endFreeSpins();
    }
  }

  async function startFreeSpins(spins, isSuper) {
    state.inFreeSpins = true;
    state.isSuperFS = isSuper;
    state.fsRemaining = spins;
    state.fsTotalSpinsPlayed = 0;
    state.fsTotalWin = 0;
    state.blueCount = 0;
    state.redCount = 0;
    state.blueLevel = 0;
    state.redLevel = 0;

    BG.setMode(isSuper ? 'super' : 'bonus');
    AUDIO.setMusicMode('bonus');
    AUDIO.playBonusTrigger();
    updateHUD();

    await showSplash({
      kicker: isSuper ? 'VIP SUPER BONUS TRIGGERED!' : 'CONGRATULATIONS!',
      title: `${spins} ${isSuper ? 'SUPER ' : ''}FREE SPINS`,
      body: isSuper
        ? 'SUPER MODE: Only 3 Blue or Red Fishermen needed per level to retrigger +10 Spins & 2× → 3× → 10× multipliers!'
        : 'Collect 4 Blue or Red Fishermen on their independent trails for +10 Free Spins and 2× → 3× → 10× multipliers!',
      coins: true,
      cta: 'START FREE SPINS'
    });

    executeSpin();
  }

  async function endFreeSpins() {
    const totalWon = state.fsTotalWin;
    state.balance = +(state.balance + totalWon).toFixed(2);
    updateHUD();

    AUDIO.playBigWin();
    await showSplash({
      kicker: 'FREE SPINS COMPLETE',
      title: 'TOTAL BONUS WIN',
      body: `Won across ${state.fsTotalSpinsPlayed} ${state.isSuperFS ? 'Super ' : ''}Free Spins!`,
      countUpTo: totalWon,
      coins: totalWon > 0,
      cta: 'RETURN TO BASE GAME'
    });

    state.inFreeSpins = false;
    state.isSuperFS = false;
    BG.setMode('base');
    AUDIO.setMusicMode('base');
    clearHighlights();
    setTicker('HOLD SPACE FOR TURBO SPIN');
    updateHUD();
    scheduleNextAutoSpin();
  }

  function scheduleNextAutoSpin() {
    if (state.autoRemaining > 0 && !state.inFreeSpins && !state.spinning) {
      state.autoRemaining--;
      updateHUD();
      setTimeout(() => {
        if (!state.spinning && !state.inFreeSpins) executeSpin();
      }, Math.round(520 * speedFactor()));
    }
  }

  // --- Paytable & Payline Modal Builders ---
  function renderPaytableModal() {
    const bet = getBaseBet();
    el['pt-current-bet'].textContent = fmtEuro(bet);

    const order = ['BOAT', 'FLAMINGO', 'ROD', 'TACKLE', 'FISH', 'A', 'K', 'Q', 'J', '10', 'SCATTER', 'WILD_BLUE', 'WILD_RED'];
    el['paytable-grid'].innerHTML = order.map(id => {
      const sym = C.SYMBOLS[id];
      let rowsHtml = '';
      if (sym.pays && Object.keys(sym.pays).length > 0) {
        const counts = Object.keys(sym.pays).map(Number).sort((a, b) => b - a);
        rowsHtml = counts.map(k =>
          `<div class="pt-row"><span>${k}×</span><strong>${fmtEuro(sym.pays[k] * bet)}</strong></div>`
        ).join('');
      } else if (id === 'SCATTER') {
        rowsHtml = `
          <div class="pt-row"><span>3×</span><strong>15 FS</strong></div>
          <div class="pt-row"><span>4×</span><strong>20 FS</strong></div>
          <div class="pt-row"><span>5×</span><strong>25 FS</strong></div>`;
      } else {
        rowsHtml = `<div class="pt-row"><span>FS ONLY</span><strong>COLLECTS FISH</strong></div>`;
      }

      return `
        <div class="pt-card">
          <div class="pt-icon">${SVG.renderSymbol(id, { fishMult: 1000, scatterVariant: 1, betAmount: bet })}</div>
          <div class="pt-name">${sym.name}</div>
          <div class="pt-rows">${rowsHtml}</div>
        </div>`;
    }).join('');
  }

  function renderPaylinesVisual() {
    el['paylines-visual'].innerHTML = C.PAYLINES.map((pattern, idx) => {
      let dots = '';
      for (let row = 0; row < 3; row++) {
        for (let reel = 0; reel < 5; reel++) {
          const on = pattern[reel] === row ? 'on' : '';
          dots += `<div class="pl-dot ${on}"></div>`;
        }
      }
      return `
        <div class="pl-card">
          <div class="pl-num">LINE ${idx + 1}</div>
          <div class="pl-mini-grid">${dots}</div>
        </div>`;
    }).join('');
  }

  // --- Dialog Light Dismiss & Wiring ---
  function wireDialogs() {
    document.querySelectorAll('dialog.modal-dialog').forEach(dlg => {
      // Light dismiss on backdrop click
      dlg.addEventListener('click', e => {
        if (e.target === dlg) dlg.close();
      });
      dlg.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => {
          AUDIO.playClick();
          dlg.close();
        });
      });
    });

    // Tabs inside Paytable
    el['modal-info'].querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        AUDIO.playClick();
        const targetId = btn.dataset.tab;
        el['modal-info'].querySelectorAll('.tab-btn').forEach(b => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        el['modal-info'].querySelectorAll('.tab-pane').forEach(p => {
          p.classList.toggle('active', p.id === targetId);
        });
      });
    });
  }

  function openBuyModal(type) {
    if (state.spinning || state.inFreeSpins || state.anteBet) return;
    AUDIO.playClick();
    state.pendingBuyType = type;
    const baseBet = getBaseBet();
    const isSuper = type === 'super';
    const price = +(baseBet * (isSuper ? C.BUY_SUPER_FREE_SPINS_MULT : C.BUY_FREE_SPINS_MULT)).toFixed(2);

    el['buy-modal-title'].textContent = isSuper ? 'BUY SUPER FREE SPINS' : 'BUY FREE SPINS';
    el['buy-modal-desc'].textContent = isSuper
      ? 'Instantly trigger Super Free Spins (3, 4, or 5 Scatters)! Only 3 Wilds per color needed to retrigger +10 Spins & up to 10× multipliers.'
      : 'Instantly trigger Standard Free Spins (3, 4, or 5 Scatters) with Dual Blue & Red Fishermen trails and Money Fish up to 1,000×!';
    el['buy-modal-price'].textContent = fmtEuro(price);

    const canAfford = state.balance >= price;
    el['buy-modal-warn'].classList.toggle('hidden', canAfford);
    el['btn-confirm-buy'].disabled = !canAfford;

    el['modal-buy'].showModal();
  }

  // --- Event Listeners ---
  function wireControls() {
    el['btn-spin'].addEventListener('click', () => {
      AUDIO.unlock();
      if (state.spinning) {
        state.skipRequested = true;
      } else if (!state.inFreeSpins) {
        executeSpin();
      }
    });

    el['btn-bet-down'].addEventListener('click', () => {
      if (state.betIndex > 0 && !state.spinning && !state.inFreeSpins) {
        AUDIO.playClick();
        state.betIndex--;
        updateHUD();
        if (state.grid) renderGridStatic(state.grid);
      }
    });

    el['btn-bet-up'].addEventListener('click', () => {
      if (state.betIndex < C.BET_STEPS.length - 1 && !state.spinning && !state.inFreeSpins) {
        AUDIO.playClick();
        state.betIndex++;
        updateHUD();
        if (state.grid) renderGridStatic(state.grid);
      }
    });

    el['btn-ante'].addEventListener('click', () => {
      if (state.spinning || state.inFreeSpins) return;
      AUDIO.playClick();
      state.anteBet = !state.anteBet;
      updateHUD();
    });

    el['btn-buy-fs'].addEventListener('click', () => openBuyModal('standard'));
    el['btn-buy-super'].addEventListener('click', () => openBuyModal('super'));

    el['btn-confirm-buy'].addEventListener('click', () => {
      AUDIO.playClick();
      const t = state.pendingBuyType;
      el['modal-buy'].close();
      if (t) executeSpin({ buyType: t });
    });

    el['btn-topup'].addEventListener('click', () => {
      AUDIO.playClick();
      state.balance = +(state.balance + 1000).toFixed(2);
      setTicker('DEMO CREDIT REFILLED!');
      updateHUD();
    });

    el['btn-info'].addEventListener('click', () => {
      AUDIO.playClick();
      renderPaytableModal();
      el['modal-info'].showModal();
    });

    // Fullscreen toggle (mobile & desktop)
    const fsSupported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    if (!fsSupported && el['btn-fullscreen']) {
      el['btn-fullscreen'].classList.add('hidden');
    } else if (el['btn-fullscreen']) {
      el['btn-fullscreen'].addEventListener('click', () => {
        AUDIO.playClick();
        const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        if (!isFs) {
          const req = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
          if (req) req.call(document.documentElement).catch(() => {});
        } else {
          const ex = document.exitFullscreen || document.webkitExitFullscreen;
          if (ex) ex.call(document).catch(() => {});
        }
      });
    }

    // Keep reels cleanly aligned on phone rotation / resize
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        if (state.grid && !state.spinning) renderGridStatic(state.grid);
      }, 180);
    });

    el['btn-settings'].addEventListener('click', () => {
      AUDIO.playClick();
      el['set-sfx'].checked = AUDIO.isSfxEnabled();
      el['set-music'].checked = AUDIO.isMusicEnabled();
      el['set-quick'].checked = state.quickSpin;
      el['modal-settings'].showModal();
    });

    el['btn-sound'].addEventListener('click', () => {
      AUDIO.unlock();
      const next = !(AUDIO.isSfxEnabled() || AUDIO.isMusicEnabled());
      AUDIO.setSfxEnabled(next);
      AUDIO.setMusicEnabled(next);
      el['icon-sound-on'].classList.toggle('hidden', !next);
      el['icon-sound-off'].classList.toggle('hidden', next);
      if (next) AUDIO.playClick();
    });

    // Settings inputs
    el['set-sfx'].addEventListener('change', e => AUDIO.setSfxEnabled(e.target.checked));
    el['set-music'].addEventListener('change', e => AUDIO.setMusicEnabled(e.target.checked));
    el['set-quick'].addEventListener('change', e => { state.quickSpin = e.target.checked; });
    el['set-lowpower'].addEventListener('change', e => BG.setLowPower(e.target.checked));
    el['btn-reset-balance'].addEventListener('click', () => {
      AUDIO.playClick();
      state.balance = C.DEFAULT_BALANCE;
      updateHUD();
      el['modal-settings'].close();
    });

    // Autoplay modal
    let chosenAutoSpins = 25;
    el['auto-counts'].querySelectorAll('.pill-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        AUDIO.playClick();
        chosenAutoSpins = Number(btn.dataset.spins);
        el['auto-counts'].querySelectorAll('.pill-choice').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    el['btn-autoplay'].addEventListener('click', () => {
      AUDIO.playClick();
      if (state.autoRemaining > 0) {
        state.autoRemaining = 0;
        updateHUD();
        return;
      }
      el['auto-quick'].checked = state.quickSpin;
      el['auto-turbo'].checked = state.turboSpin;
      el['auto-stop-bonus'].checked = state.autoStopOnBonus;
      el['modal-autoplay'].showModal();
    });

    el['btn-start-auto'].addEventListener('click', () => {
      AUDIO.playClick();
      state.quickSpin = el['auto-quick'].checked;
      state.turboSpin = el['auto-turbo'].checked;
      state.autoStopOnBonus = el['auto-stop-bonus'].checked;
      state.autoRemaining = chosenAutoSpins - 1;
      el['modal-autoplay'].close();
      updateHUD();
      if (!state.spinning && !state.inFreeSpins) executeSpin();
    });

    // Splash dismiss
    el['splash-overlay'].addEventListener('click', () => {
      if (state.splashResolve) state.splashResolve();
    });

    // Keyboard Shortcuts (Space / Enter to Spin or Hold Space for Turbo!)
    window.addEventListener('keydown', e => {
      if (document.querySelector('dialog[open]')) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (state.splashResolve) {
          state.splashResolve();
          return;
        }
        if (e.code === 'Space') state.spaceHeld = true;
        if (state.spinning) {
          state.skipRequested = true;
        } else if (!state.inFreeSpins) {
          executeSpin();
        }
      }
    });

    window.addEventListener('keyup', e => {
      if (e.code === 'Space') state.spaceHeld = false;
    });
  }

  // --- Bootstrap ---
  function init() {
    cacheDom();
    SVG.preloadAll();
    BG.init(el['bg-canvas'], el['fx-canvas']);
    renderPaylinesVisual();
    wireDialogs();
    wireControls();

    // Seed an eye-catching initial showcase grid with custom priedai luxury, a1-a5 cards, 1000x, & lightning scatters!
    state.grid = [
      [{ id: 'FLAMINGO' }, { id: 'BOAT' },    { id: 'FISH', fishMult: 10 }],
      [{ id: 'A' },        { id: 'SCATTER', scatterVariant: 1 }, { id: 'ROD' }],
      [{ id: 'FISH', fishMult: 1000 }, { id: 'BOAT' }, { id: 'TACKLE' }],
      [{ id: 'K' },        { id: 'SCATTER', scatterVariant: 2 }, { id: 'FLAMINGO' }],
      [{ id: 'FISH', fishMult: 50 },   { id: 'J' },   { id: '10' }]
    ];
    renderGridStatic(state.grid);
    updateHUD();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
