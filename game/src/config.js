// Toba Stones — Highland Curling: shared constants and a seeded RNG.
// The sheet is drawn in a fixed 1280x800 logical space and scaled to fit
// whatever canvas the page (or the screenshot tool) hands us, so every
// module below can reason in the same coordinates.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The ice sheet, seen from above. The hack (delivery point) is on the left,
// the house on the right; stones travel left to right.
export const SHEET = {
  left: 56,
  right: 1224,
  top: 168,
  bottom: 636,
};
SHEET.cy = (SHEET.top + SHEET.bottom) / 2; // centre line of the sheet

export const HACK = { x: 150, y: SHEET.cy };
export const HOUSE = { x: 1012, y: SHEET.cy, r: 148 };
export const HOG_X = 786; // a delivered stone must cross this line
export const BACK_X = 1196; // stones past the back line are removed
export const STONE_R = 23;

// Match shape: four ends, eight stones per team per end.
export const ENDS = 4;
export const STONES_PER_END = 8;
export const PLAYER = 'red';
export const AI_TEAM = 'yellow';

export const TEAMS = {
  red: {
    id: 'red',
    name: 'MERAH',
    english: 'Red',
    main: '#d7263d',
    dark: '#8f1428',
    light: '#ff7a8a',
    ink: '#ffffff',
  },
  yellow: {
    id: 'yellow',
    name: 'KUNING',
    english: 'Yellow',
    main: '#f2b705',
    dark: '#a97a00',
    light: '#ffd94d',
    ink: '#3a2a00',
  },
};

export const otherTeam = (team) => (team === 'red' ? 'yellow' : 'red');

// Ice physics, in pixels and seconds. A draw to the button needs roughly
// weight 315; a firm takeout lives near the top of the range.
export const PHYSICS = {
  friction: 56, // px/s^2 of deceleration on unswept ice
  sweptFrictionScale: 0.72, // sweeping melts a film of water: far less drag
  curlRate: 0.068, // peak heading rotation (rad/s) from the stone's spin
  sweepSteerRate: 0.045, // heading rotation a hard one-sided sweep can add
  restitution: 0.93, // stone-on-stone bounciness
  stopSpeed: 7, // below this a stone is considered at rest
  weightMin: 190,
  weightMax: 540,
  weightDraw: 318,
};

// Palette for the highland rink: deep lake teal, lapo wood, ulos cloth reds
// and golds, lantern amber, and pale pebbled ice.
export const PALETTE = {
  night: '#10242e',
  nightDeep: '#08161e',
  wood: '#5a3a22',
  woodDark: '#3c2513',
  woodLight: '#7d5433',
  ice: '#dceef5',
  iceShade: '#b9d9e8',
  iceLine: '#7fb2c9',
  houseBlue: '#1d5fa8',
  houseRed: '#c1272d',
  cream: '#fdf6e3',
  gold: '#e9b44c',
  ulosRed: '#a31621',
  ulosBlack: '#1c1410',
  lantern: '#ffb84d',
  panel: 'rgba(8, 24, 33, 0.88)',
  panelEdge: '#e9b44c',
  text: '#fdf6e3',
  textDim: '#b8cdd6',
};

// A tiny deterministic RNG (mulberry32) so AI error, ice pebble and the
// screenshot scenes are reproducible from a seed.
export function makeRng(seed = 1) {
  let a = seed >>> 0 || 1;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Approximately normal noise in [-1, 1], for AI delivery error.
export function gauss(rng) {
  return (rng() + rng() + rng() - 1.5) / 1.5;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
