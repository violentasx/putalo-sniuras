/**
 * Big Bass Vegas 1000 — Math Engine, RNG, Payline Evaluator & Bonus Mechanics
 */
window.BBV = window.BBV || {};

window.BBV.MATH = (function () {
  const C = window.BBV.CONFIG;

  function pickWeighted(entries) {
    let total = 0;
    for (let i = 0; i < entries.length; i++) total += entries[i].weight;
    let r = Math.random() * total;
    for (let i = 0; i < entries.length; i++) {
      r -= entries[i].weight;
      if (r <= 0) return entries[i];
    }
    return entries[entries.length - 1];
  }

  function pickSymbol(weightsObj, excludeIds = []) {
    const list = [];
    for (const [id, weight] of Object.entries(weightsObj)) {
      if (excludeIds.includes(id)) continue;
      list.push({ id, weight });
    }
    return pickWeighted(list).id;
  }

  function pickFishMult(isSuper = false) {
    // Super Free Spins slightly boosts higher-tier money fish
    const entries = C.FISH_VALUES.map(v => ({
      ...v,
      weight: isSuper && v.mult >= 25 ? v.weight * 1.45 : v.weight
    }));
    return pickWeighted(entries).mult;
  }

  function makeCell(id, isSuper = false) {
    if (id === 'FISH') {
      return { id: 'FISH', fishMult: pickFishMult(isSuper) };
    }
    return { id };
  }

  /**
   * Generate a 5x3 grid: grid[reel][row]
   * opts: { isFreeSpins, isSuper, anteBet, forceScatters }
   */
  function generateGrid(opts = {}) {
    const { isFreeSpins = false, isSuper = false, anteBet = false, forceScatters = 0 } = opts;
    const baseWeights = isFreeSpins ? { ...C.FS_WEIGHTS } : { ...C.BASE_WEIGHTS };

    if (!isFreeSpins && anteBet) {
      baseWeights.SCATTER = baseWeights.SCATTER * 1.75; // Double chance feel
    }

    if (isFreeSpins && isSuper) {
      baseWeights.WILD_BLUE *= 1.22;
      baseWeights.WILD_RED *= 1.22;
      baseWeights.FISH *= 1.15;
    }

    const grid = [];
    for (let reel = 0; reel < C.REELS; reel++) {
      const col = [];
      let hasScatterOnReel = false;
      for (let row = 0; row < C.ROWS; row++) {
        const exclude = [];
        if (hasScatterOnReel || forceScatters > 0) exclude.push('SCATTER');
        let symId = pickSymbol(baseWeights, exclude);
        // Subtle reel-strip alignment on reels 1-2 in base game for authentic ~23% medium-vol hit rate
        if (!isFreeSpins && (reel === 1 || reel === 2) && symId !== 'SCATTER' && Math.random() < 0.11) {
          const prevCell = grid[reel - 1][row];
          if (prevCell && prevCell.id !== 'SCATTER') symId = prevCell.id;
        }
        if (symId === 'SCATTER') hasScatterOnReel = true;
        col.push(makeCell(symId, isSuper));
      }
      grid.push(col);
    }

    // If bonus buy requested specific scatter count, place them cleanly on distinct reels
    if (forceScatters > 0) {
      const reels = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5).slice(0, forceScatters);
      for (const r of reels) {
        const row = Math.floor(Math.random() * C.ROWS);
        grid[r][row] = { id: 'SCATTER' };
      }
    }

    return grid;
  }

  function isWild(id) {
    return id === 'WILD_BLUE' || id === 'WILD_RED';
  }

  /**
   * Evaluate all 10 paylines left-to-right.
   * Returns { lineWins: [...], totalLineMult }
   */
  function evaluatePaylines(grid) {
    const lineWins = [];
    let totalLineMult = 0;

    for (let lineIdx = 0; lineIdx < C.PAYLINES.length; lineIdx++) {
      const pattern = C.PAYLINES[lineIdx];
      const cells = pattern.map((row, reel) => ({ reel, row, cell: grid[reel][row] }));

      // Candidate 1: Leading wilds paying as BOAT
      let wildCount = 0;
      for (let i = 0; i < 5; i++) {
        if (isWild(cells[i].cell.id)) wildCount++;
        else break;
      }

      // Candidate 2: First non-wild regular symbol substituted by wilds
      let targetSym = null;
      for (let i = 0; i < 5; i++) {
        const id = cells[i].cell.id;
        if (id === 'SCATTER') break;
        if (!isWild(id)) {
          targetSym = id;
          break;
        }
      }

      let bestMult = 0;
      let bestCount = 0;
      let bestSym = null;

      if (wildCount >= 2 && C.SYMBOLS.BOAT.pays[wildCount]) {
        bestMult = C.SYMBOLS.BOAT.pays[wildCount];
        bestCount = wildCount;
        bestSym = 'BOAT';
      }

      if (targetSym && C.SYMBOLS[targetSym]) {
        let matchCount = 0;
        for (let i = 0; i < 5; i++) {
          const id = cells[i].cell.id;
          if (id === targetSym || isWild(id)) {
            matchCount++;
          } else {
            break;
          }
        }
        const mult = C.SYMBOLS[targetSym].pays[matchCount] || 0;
        if (mult > bestMult) {
          bestMult = mult;
          bestCount = matchCount;
          bestSym = targetSym;
        }
      }

      if (bestMult > 0) {
        totalLineMult += bestMult;
        lineWins.push({
          lineIndex: lineIdx,
          symbol: bestSym,
          count: bestCount,
          mult: bestMult,
          positions: cells.slice(0, bestCount).map(c => ({ reel: c.reel, row: c.row }))
        });
      }
    }

    return { lineWins, totalLineMult };
  }

  function findPositions(grid, predicate) {
    const out = [];
    for (let r = 0; r < C.REELS; r++) {
      for (let row = 0; row < C.ROWS; row++) {
        if (predicate(grid[r][row], r, row)) {
          out.push({ reel: r, row, cell: grid[r][row] });
        }
      }
    }
    return out;
  }

  /**
   * Check 2-scatter near-miss rescue feature in Base Game.
   * Returns null, or { type: 'NUDGE' | 'HOOK', newGrid, hookReel, hookRow, nudgeReels }
   */
  function checkBaseScatterRescue(grid, anteBet) {
    const scatters = findPositions(grid, c => c.id === 'SCATTER');
    if (scatters.length !== 2) return null;

    const canNudge = scatters.every(s => s.row < 2);
    const rescueRoll = Math.random();
    const boost = anteBet ? 1.25 : 1.0;

    // 1) Nudge Respin: Both scatters step down 1 row, non-scatter reels respin
    if (canNudge && rescueRoll < 0.24 * boost) {
      const newGrid = grid.map(col => col.map(c => ({ ...c })));
      const scatterReels = new Set(scatters.map(s => s.reel));

      // Shift scatter reels down by 1
      for (const s of scatters) {
        newGrid[s.reel][2] = newGrid[s.reel][1];
        newGrid[s.reel][1] = newGrid[s.reel][0];
        newGrid[s.reel][0] = makeCell(pickSymbol(C.BASE_WEIGHTS, ['SCATTER']));
      }

      // Respin other 3 reels (high chance to catch 3rd scatter!)
      const otherReels = [0, 1, 2, 3, 4].filter(r => !scatterReels.has(r));
      const willHitThird = Math.random() < 0.58;
      const luckyReel = willHitThird ? otherReels[Math.floor(Math.random() * otherReels.length)] : -1;

      for (const r of otherReels) {
        for (let row = 0; row < C.ROWS; row++) {
          newGrid[r][row] = makeCell(pickSymbol(C.BASE_WEIGHTS, ['SCATTER']));
        }
        if (r === luckyReel) {
          newGrid[r][Math.floor(Math.random() * C.ROWS)] = { id: 'SCATTER' };
        }
      }

      return {
        type: 'NUDGE',
        newGrid,
        nudgeReels: Array.from(scatterReels),
        respinReels: otherReels
      };
    }

    // 2) Hook Rescue: Pulls up a non-scatter reel to reveal a 3rd scatter
    if (rescueRoll >= 0.24 * boost && rescueRoll < 0.38 * boost) {
      const scatterReels = new Set(scatters.map(s => s.reel));
      const otherReels = [0, 1, 2, 3, 4].filter(r => !scatterReels.has(r));
      const hookReel = otherReels[Math.floor(Math.random() * otherReels.length)];
      const hookRow = Math.floor(Math.random() * C.ROWS);
      const newGrid = grid.map(col => col.map(c => ({ ...c })));
      newGrid[hookReel][hookRow] = { id: 'SCATTER' };

      return {
        type: 'HOOK',
        newGrid,
        hookReel,
        hookRow
      };
    }

    return null;
  }

  /**
   * Check Free Spins Random Modifiers (Dynamite, Bazooka, Hook).
   * Returns null or { type: 'DYNAMITE' | 'BAZOOKA' | 'HOOK', newGrid, targets: [...] }
   */
  function checkFreeSpinModifier(grid, isSuper = false) {
    const wilds = findPositions(grid, c => isWild(c.id));
    const fishes = findPositions(grid, c => c.id === 'FISH');

    // Fisherman(s) landed with NO Fish -> Dynamite or Bazooka!
    if (wilds.length > 0 && fishes.length === 0) {
      if (Math.random() < (isSuper ? 0.45 : 0.35)) {
        const newGrid = grid.map(col => col.map(c => ({ ...c })));
        const nonWilds = findPositions(newGrid, c => !isWild(c.id));

        if (Math.random() < 0.55) {
          // DYNAMITE: Transform 3 to 6 random non-wilds into Money Fish
          const count = 3 + Math.floor(Math.random() * 4);
          const chosen = nonWilds.sort(() => Math.random() - 0.5).slice(0, count);
          const targets = [];
          for (const pos of chosen) {
            const cell = makeCell('FISH', isSuper);
            newGrid[pos.reel][pos.row] = cell;
            targets.push({ reel: pos.reel, row: pos.row, cell });
          }
          return { type: 'DYNAMITE', newGrid, targets };
        } else {
          // BAZOOKA: Blast all non-wilds into fresh symbols with 4-7 guaranteed Money Fish
          const fishCount = 4 + Math.floor(Math.random() * 4);
          const shuffled = nonWilds.sort(() => Math.random() - 0.5);
          const targets = [];
          for (let i = 0; i < shuffled.length; i++) {
            const pos = shuffled[i];
            const cell = i < fishCount
              ? makeCell('FISH', isSuper)
              : makeCell(pickSymbol(C.FS_WEIGHTS, ['WILD_BLUE', 'WILD_RED', 'FISH']), isSuper);
            newGrid[pos.reel][pos.row] = cell;
            if (i < fishCount) targets.push({ reel: pos.reel, row: pos.row, cell });
          }
          return { type: 'BAZOOKA', newGrid, targets };
        }
      }
    }

    // Fish landed (2+) with NO Fisherman -> Hook pulls up a Fisherman!
    if (fishes.length >= 2 && wilds.length === 0) {
      if (Math.random() < (isSuper ? 0.065 : 0.045)) {
        const newGrid = grid.map(col => col.map(c => ({ ...c })));
        const nonFish = findPositions(newGrid, c => c.id !== 'FISH');
        if (nonFish.length > 0) {
          const target = nonFish[Math.floor(Math.random() * nonFish.length)];
          const wildType = Math.random() < 0.5 ? 'WILD_BLUE' : 'WILD_RED';
          newGrid[target.reel][target.row] = { id: wildType };
          return {
            type: 'HOOK',
            newGrid,
            hookReel: target.reel,
            hookRow: target.row,
            wildType
          };
        }
      }
    }

    return null;
  }

  /**
   * Evaluate Dual Fisherman Fish Money collection during Free Spins.
   */
  function evaluateFishCollection(grid, blueMult, redMult) {
    const fishes = findPositions(grid, c => c.id === 'FISH');
    const blueWilds = findPositions(grid, c => c.id === 'WILD_BLUE');
    const redWilds = findPositions(grid, c => c.id === 'WILD_RED');

    const totalFishMult = fishes.reduce((acc, f) => acc + (f.cell.fishMult || 0), 0);
    const collections = [];
    let totalCollectMult = 0;

    if (fishes.length > 0) {
      for (const bw of blueWilds) {
        const gain = totalFishMult * blueMult;
        totalCollectMult += gain;
        collections.push({
          color: 'blue',
          wildPos: { reel: bw.reel, row: bw.row },
          mult: blueMult,
          fishSumMult: totalFishMult,
          totalMult: gain
        });
      }
      for (const rw of redWilds) {
        const gain = totalFishMult * redMult;
        totalCollectMult += gain;
        collections.push({
          color: 'red',
          wildPos: { reel: rw.reel, row: rw.row },
          mult: redMult,
          fishSumMult: totalFishMult,
          totalMult: gain
        });
      }
    }

    return {
      fishes,
      blueWilds,
      redWilds,
      totalFishMult,
      collections,
      totalCollectMult
    };
  }

  function rollBuyScatterCount() {
    const r = Math.random();
    if (r < 0.78) return 3;
    if (r < 0.95) return 4;
    return 5;
  }

  return {
    generateGrid,
    evaluatePaylines,
    findPositions,
    checkBaseScatterRescue,
    checkFreeSpinModifier,
    evaluateFishCollection,
    rollBuyScatterCount,
    makeCell,
    pickSymbol,
    isWild
  };
})();
