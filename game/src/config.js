// Sunpetal Hollow — tuning, layout and palette, all in one place.
// The garden is a fixed 1280x720 field. HUD bars sit at the top and bottom;
// the beds, pond, stall and paths fill the middle.

export const W = 1280;
export const H = 720;
export const TOP_H = 78;
export const BOT_Y = 634;
export const STEP = 1 / 60;

export const SEASON = {
  name: 'Spring',
  days: 14,
  daySeconds: 75,
  target: 350,
  ribbon: 100,
  startCoins: 25,
  compostPrice: 5,
};

export const MIRA = { x: 640, y: 368, speed: 245, radius: 14, reach: 62, actTime: 0.32 };

export const TOOL_HOE = 0;
export const TOOL_SEED = 1;
export const TOOL_WATER = 2;
export const TOOL_HAND = 3;
export const TOOL_NAMES = ['Hoe', 'Seeds', 'Can', 'Basket'];
export const TOOL_VERBS = ['Till', 'Plant', 'Water', 'Harvest'];

// Five original crops. days = watered nights to ripen. Sunpetal pays +50% in Spring.
export const CROPS = [
  { id: 'radish', name: 'Ember Radish', short: 'Radish', days: 2, seed: 2, sell: 6, bonus: false, thirsty: false, bee: false, start: 4, leaf: '#3f8f3e', ripe: '#e23b2e', accent: '#ff8a73' },
  { id: 'pea', name: 'Mist Pea', short: 'Pea', days: 3, seed: 4, sell: 12, bonus: false, thirsty: false, bee: false, start: 3, leaf: '#4d9a5e', ripe: '#8fd89a', accent: '#e9e6fb' },
  { id: 'sunpetal', name: 'Sunpetal', short: 'Sunpetal', days: 4, seed: 7, sell: 22, bonus: true, thirsty: false, bee: true, start: 2, leaf: '#4c9438', ripe: '#ffbf24', accent: '#fff199' },
  { id: 'melon', name: 'Moonmelon', short: 'Melon', days: 5, seed: 10, sell: 35, bonus: false, thirsty: true, bee: false, start: 1, leaf: '#2f7f67', ripe: '#59b58a', accent: '#c8f5df' },
  { id: 'squash', name: 'Amber Squash', short: 'Squash', days: 6, seed: 14, sell: 55, bonus: false, thirsty: false, bee: false, start: 1, leaf: '#3b7d34', ripe: '#e67e22', accent: '#ffd085' },
];
export const POUCH_COMPOST = CROPS.length;
export function sellPrice(i) {
  const c = CROPS[i];
  return c && c.bonus ? Math.round(c.sell * 1.5) : (c ? c.sell : 0);
}

export const WX_SUN = 0;
export const WX_CLOUD = 1;
export const WX_RAIN = 2;
export const WX_WIND = 3;
export const WX = [
  { id: WX_SUN, name: 'Sunny', icon: '☀', chance: 0.6 },
  { id: WX_CLOUD, name: 'Cloudy', icon: '☁', chance: 0.2 },
  { id: WX_RAIN, name: 'Rain', icon: '☂', chance: 0.15 },
  { id: WX_WIND, name: 'Windy', icon: '≋', chance: 0.05 },
];

// Four beds, six plots each. Plots are 3 across, 2 down inside each bed.
export const BEDS = [
  { id: 0, x: 292, y: 142, w: 288, h: 176 },
  { id: 1, x: 700, y: 142, w: 288, h: 176 },
  { id: 2, x: 292, y: 400, w: 288, h: 176 },
  { id: 3, x: 700, y: 400, w: 288, h: 176 },
];
export const PLOT = { w: 84, h: 76, gap: 8, pad: 12 };

// Landmarks the gardener walks around, not through.
export const SPOTS = {
  scarecrow: { x: 104, y: 152, w: 100, h: 116, cx: 154, cy: 210 },
  pond: { x: 58, y: 404, w: 196, h: 166, cx: 156, cy: 487 },
  stall: { x: 1024, y: 128, w: 188, h: 160, cx: 1118, cy: 208 },
  compost: { x: 1042, y: 430, w: 158, h: 136, cx: 1121, cy: 498 },
};

// Clickable HUD rectangles, in field coordinates.
export const UI = {
  shopBtn: { x: 912, y: 8, w: 90, h: 30 },
  endBtn: { x: 1008, y: 8, w: 104, h: 30 },
  muteBtn: { x: 1118, y: 8, w: 66, h: 30 },
  pauseBtn: { x: 1190, y: 8, w: 72, h: 30 },
  toolX: 16, toolY: 646, toolW: 56, toolH: 64, toolStep: 60,
  seedX: 276, seedY: 654, seedW: 80, seedH: 58, seedStep: 84,
  harvX: 800, harvY: 654, harvW: 74, harvH: 58, harvStep: 78,
  sellBtn: { x: 1176, y: 654, w: 90, h: 58 },
  shop: { x: 360, y: 112, w: 560, h: 480 },
  shopClose: { x: 878, y: 122, w: 32, h: 28 },
  shopRowY: 184, shopRowH: 50, shopBuyX: 786, shopBuyW: 112,
  shopSell: { x: 384, y: 530, w: 512, h: 46 },
  bigBtn: { x: 520, y: 452, w: 240, h: 48 },
};

export const PAL = {
  grass: '#79b45e', grass2: '#8cc86e', grass3: '#66a04e',
  path: '#d8c9a8', path2: '#c8b693',
  timber: '#8a562e', timberTop: '#ab6f40', timberDark: '#57351a',
  soilDry: '#b3b476', soil: '#8a5a36', soilWet: '#4e2e1a', soilRich: '#3a2113',
  pond: '#3f8fae', pondDeep: '#2f6f8c', pondLight: '#7cc2d8',
  stallRoof: '#d95f4b', stallWood: '#9d683c',
  can: '#2f82d8', canLight: '#68b4ff',
  ink: '#2f2217', paper: '#fbf3df', paper2: '#efe0be',
  hud: '#2b221a', hudCard: '#3c3024', hudLine: '#6e5842',
  gold: '#f4c542', cream: '#faf3e0', muted: '#c5b69d', green: '#68b85a', red: '#df5c4b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunpetal-hollow.best';
