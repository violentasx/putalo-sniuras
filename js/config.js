/**
 * Big Bass Vegas 1000 — Core Configuration & Paytable
 * Authentic Pragmatic Play / Reel Kingdom specification
 */
window.BBV = window.BBV || {};

window.BBV.CONFIG = {
  TITLE: 'PUTALO SNIURAS',
  RTP: '96.53%',
  VOLATILITY: 'MEDIUM',
  MAX_WIN_MULT: 15000,
  REELS: 5,
  ROWS: 3,

  // 10 Fixed Reel Kingdom / Big Bass Paylines (row indices 0=top, 1=mid, 2=bot)
  PAYLINES: [
    [1, 1, 1, 1, 1], // Line 1: Middle straight
    [0, 0, 0, 0, 0], // Line 2: Top straight
    [2, 2, 2, 2, 2], // Line 3: Bottom straight
    [0, 1, 2, 1, 0], // Line 4: V shape
    [2, 1, 0, 1, 2], // Line 5: Inverted V
    [1, 0, 0, 0, 1], // Line 6: Top arch
    [1, 2, 2, 2, 1], // Line 7: Bottom arch
    [0, 0, 1, 2, 2], // Line 8: Descending step
    [2, 2, 1, 0, 0], // Line 9: Ascending step
    [1, 2, 1, 0, 1], // Line 10: Wave
  ],

  PAYLINE_COLORS: [
    '#ff2e97', '#00f0ff', '#ffd700', '#39ff14', '#ff6b00',
    '#b537ff', '#ff4d6d', '#00ffa6', '#ffea00', '#4cc9f0'
  ],

  // Bet ladder (€0.10 to €250.00)
  BET_STEPS: [
    0.10, 0.20, 0.40, 0.60, 0.80, 1.00, 1.50, 2.00, 3.00, 5.00,
    8.00, 10.00, 15.00, 20.00, 30.00, 50.00, 75.00, 100.00, 150.00, 200.00, 250.00
  ],
  DEFAULT_BET_INDEX: 7, // €2.00
  DEFAULT_BALANCE: 1000.00,

  ANTE_BET_MULTIPLIER: 1.5,       // +50% cost for Double Chance
  BUY_FREE_SPINS_MULT: 100,       // 100x bet
  BUY_SUPER_FREE_SPINS_MULT: 450, // 450x bet

  // Scatter Free Spins Awards
  SCATTER_SPINS: {
    3: 15,
    4: 20,
    5: 25
  },

  // Dual Fisherman Progression Levels
  LEVEL_MULTIPLIERS: [1, 2, 3, 10], // Base (0), Level 1 (2x), Level 2 (3x), Level 3 (10x)
  RETRIGGER_SPINS: 10,
  WILDS_PER_LEVEL_STANDARD: 4,
  WILDS_PER_LEVEL_SUPER: 3, // Super Free Spins: only 3 wilds to retrigger!

  // Symbols Metadata & Paytable (multipliers of total base bet)
  SYMBOLS: {
    BOAT: {
      id: 'BOAT',
      name: 'Pink Speed Boat',
      type: 'high',
      pays: { 2: 0.5, 3: 5, 4: 20, 5: 200 }
    },
    FLAMINGO: {
      id: 'FLAMINGO',
      name: 'Vegas Flamingo',
      type: 'high',
      pays: { 3: 3, 4: 15, 5: 100 }
    },
    ROD: {
      id: 'ROD',
      name: 'Golden Fishing Rod',
      type: 'high',
      pays: { 3: 2, 4: 10, 5: 50 }
    },
    TACKLE: {
      id: 'TACKLE',
      name: 'Vegas Tackle Box',
      type: 'high',
      pays: { 3: 2, 4: 10, 5: 50 }
    },
    FISH: {
      id: 'FISH',
      name: 'Money Fish',
      type: 'money',
      pays: { 3: 1, 4: 5, 5: 20 }
    },
    A: {
      id: 'A',
      name: 'Ace',
      type: 'low',
      pays: { 3: 0.5, 4: 2.5, 5: 10 }
    },
    K: {
      id: 'K',
      name: 'King',
      type: 'low',
      pays: { 3: 0.5, 4: 2.5, 5: 10 }
    },
    Q: {
      id: 'Q',
      name: 'Queen',
      type: 'low',
      pays: { 3: 0.5, 4: 1.5, 5: 5 }
    },
    J: {
      id: 'J',
      name: 'Jack',
      type: 'low',
      pays: { 3: 0.5, 4: 1.5, 5: 5 }
    },
    '10': {
      id: '10',
      name: 'Ten',
      type: 'low',
      pays: { 3: 0.5, 4: 1.5, 5: 5 }
    },
    SCATTER: {
      id: 'SCATTER',
      name: 'Big Bass Scatter',
      type: 'scatter',
      pays: {}
    },
    WILD_BLUE: {
      id: 'WILD_BLUE',
      name: 'Blue Vegas Fisherman',
      type: 'wild',
      color: 'blue',
      pays: {}
    },
    WILD_RED: {
      id: 'WILD_RED',
      name: 'Red Vegas Fisherman',
      type: 'wild',
      color: 'red',
      pays: {}
    }
  },

  // Money Fish cash multipliers (up to iconic 1000x!)
  FISH_VALUES: [
    { mult: 2,    weight: 420, tier: 'small' },
    { mult: 5,    weight: 310, tier: 'small' },
    { mult: 10,   weight: 160, tier: 'medium' },
    { mult: 15,   weight: 60,  tier: 'medium' },
    { mult: 20,   weight: 30,  tier: 'medium' },
    { mult: 25,   weight: 14,  tier: 'big' },
    { mult: 50,   weight: 6,   tier: 'big' },
    { mult: 100,  weight: 2.2, tier: 'epic' },
    { mult: 200,  weight: 0.9, tier: 'epic' },
    { mult: 500,  weight: 0.35, tier: 'legend' },
    { mult: 1000, weight: 0.2, tier: 'vegas1000' }
  ],

  // Base game symbol weights (calibrated for ~96.5% total RTP, medium volatility)
  BASE_WEIGHTS: {
    BOAT: 14,
    FLAMINGO: 14,
    ROD: 15,
    TACKLE: 15,
    FISH: 16,
    A: 24,
    K: 24,
    Q: 28,
    J: 28,
    '10': 28,
    SCATTER: 4.1 // At most 1 scatter per reel
  },

  // Free Spins symbol weights (dual Blue & Red Fisherman Wilds calibrated to ~96.5% RTP)
  FS_WEIGHTS: {
    BOAT: 10,
    FLAMINGO: 11,
    ROD: 12,
    TACKLE: 12,
    FISH: 20,
    A: 22,
    K: 22,
    Q: 26,
    J: 26,
    '10': 26,
    WILD_BLUE: 1.26,
    WILD_RED: 1.26
  },

  // Win celebration thresholds (multiples of base bet)
  WIN_TIERS: [
    { min: 150, label: 'SENSATIONAL!',  color: '#ffd700', accent: '#ff2e97' },
    { min: 75,  label: 'SUPER MEGA WIN', color: '#ff2e97', accent: '#00f0ff' },
    { min: 35,  label: 'MEGA WIN',       color: '#ff9500', accent: '#ffd700' },
    { min: 15,  label: 'BIG WIN',        color: '#00f0ff', accent: '#ffd700' }
  ]
};
