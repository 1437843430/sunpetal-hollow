// Sunpetal Hollow — the garden simulation. No canvas here, only rules and state.
// Mira tends 24 plots in 4 beds across a 14-day Spring. Crops grow overnight only
// if their plot was watered that day; dry plots wilt a stage back after two dry days,
// snails nibble a stage, weeds halve growth, neighbouring Sunpetals invite bees for
// a bonus stage, and compost adds one stage at once. Nothing here can soft-lock:
// a wilted or nibbled crop never dies, and the shop never lets coins go below zero.

import {
  BEDS, CROPS, MIRA, PAL, PLOT, POUCH_COMPOST, SEASON, SPOTS,
  TOOL_HAND, TOOL_HOE, TOOL_SEED, TOOL_WATER, W, WX, WX_RAIN, WX_SUN, sellPrice,
} from './config.js';

export const EV_DIG = 1 << 0;
export const EV_PLANT = 1 << 1;
export const EV_WATER = 1 << 2;
export const EV_HARVEST = 1 << 3;
export const EV_COIN = 1 << 4;
export const EV_WEED = 1 << 5;
export const EV_SNAIL = 1 << 6;
export const EV_BEE = 1 << 7;
export const EV_HINT = 1 << 8;
export const EV_DAY_END = 1 << 9;
export const EV_FESTIVAL = 1 << 10;

export const ANIM_NONE = 0;
export const ANIM_DIG = 1;
export const ANIM_PLANT = 2;
export const ANIM_WATER = 3;
export const ANIM_HARVEST = 4;
export const ANIM_COMPOST = 5;

// Growth stage: 0 sprout, 1 growing, 2 budding, 3 mature.
export function stageOf(cropIndex, growth) {
  if (cropIndex < 0) return -1;
  const c = CROPS[cropIndex];
  if (growth >= c.days) return 3;
  if (growth >= Math.max(1, c.days - 1)) return 2;
  if (growth >= 1) return 1;
  return 0;
}

const clampN = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

// Rectangles Mira cannot walk through: the four beds plus pond, stall, compost, scarecrow.
const BLOCKS = [
  ...BEDS.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
  { x: SPOTS.pond.x + 8, y: SPOTS.pond.y + 8, w: SPOTS.pond.w - 16, h: SPOTS.pond.h - 16 },
  { x: SPOTS.stall.x + 4, y: SPOTS.stall.y + 4, w: SPOTS.stall.w - 8, h: SPOTS.stall.h - 12 },
  { x: SPOTS.compost.x + 8, y: SPOTS.compost.y + 8, w: SPOTS.compost.w - 16, h: SPOTS.compost.h - 16 },
  { x: SPOTS.scarecrow.x + 26, y: SPOTS.scarecrow.y + 32, w: 48, h: 50 },
];

function buildPlots() {
  const plots = [];
  let id = 0;
  for (let b = 0; b < BEDS.length; b += 1) {
    const bed = BEDS[b];
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const x = bed.x + PLOT.pad + col * (PLOT.w + PLOT.gap);
        const y = bed.y + PLOT.pad + row * (PLOT.h + PLOT.gap);
        plots.push({
          id, bedId: b, col, row, x, y, w: PLOT.w, h: PLOT.h,
          cx: x + PLOT.w / 2, cy: y + PLOT.h / 2,
          tilled: false, watered: false, composted: false, compostedToday: false,
          dry: 0, crop: -1, growth: 0, weed: false, snail: false, bee: false, flash: 0,
        });
        id += 1;
      }
    }
  }
  return plots;
}

export function createWorld(random) {
  const plots = buildPlots();
  const state = {
    time: 0, day: 1, dayClock: 0, weather: WX_SUN, rainJustPassed: false,
    weatherHistory: new Array(SEASON.days).fill(-1),
    coins: SEASON.startCoins, coinsEarned: 0, totalHarvests: 0,
    dayHarvests: 0, dayCoins: 0,
    selectedTool: TOOL_HOE, selectedPouch: 0, shopOpen: false,
    seeds: CROPS.map((c) => c.start), harvests: CROPS.map(() => 0), compost: 1,
    hoverPlot: -1,
    hint: 'Till with Hoe [1], plant Seeds [2], water with Can [3], harvest with Basket [4].',
    hintTimer: 6, wonFestival: false, finalScore: 0,
    mira: {
      x: MIRA.x, y: MIRA.y, facingX: 0, facingY: 1, walkPhase: 0, moving: false,
      targetX: MIRA.x, targetY: MIRA.y, hasTarget: false, pendingPlot: -1,
      stuck: 0, action: ANIM_NONE, actionTimer: 0, actionX: MIRA.x, actionY: MIRA.y,
    },
    plots,
    particles: [], popups: [], bees: [], butterflies: [], rain: [], fleeing: [],
    night: {
      day: 1, harvested: 0, coins: 0, grown: 0, matured: 0, bees: 0,
      wilted: 0, weedsSlowed: 0, snailHits: 0, newWeeds: 0, newSnails: 0, nextWx: WX_SUN,
    },
  };
  // Ambient butterflies start out drifting.
  for (let i = 0; i < 6; i += 1) {
    state.butterflies.push({
      x: 170 + (i * 197) % 960, y: 170 + (i * 113) % 380,
      vx: 22, vy: 10, phase: i * 1.3, color: i % 4, timer: 1 + (i % 3),
    });
  }
  for (let i = 0; i < 90; i += 1) {
    state.rain.push({ x: (i * 53) % W, y: 90 + ((i * 37) % 520), speed: 440 + (i % 5) * 45, len: 12 + (i % 4) * 3 });
  }

  function setHint(text, dur = 3.2) { state.hint = text; state.hintTimer = dur; }
  function burst(x, y, n, color, speed, kind = 0) {
    for (let i = 0; i < n; i += 1) {
      const a = (Math.PI * 2 * i) / n + (random() - 0.5) * 0.5;
      const m = speed * (0.45 + random() * 0.75);
      state.particles.push({
        x: x + (random() - 0.5) * 10, y: y + (random() - 0.5) * 10,
        vx: Math.cos(a) * m, vy: Math.sin(a) * m - 24,
        size: 2.6 + random() * 2.8, life: 0.38 + random() * 0.34, max: 0.72, color, kind,
      });
    }
    if (state.particles.length > 140) state.particles.splice(0, state.particles.length - 140);
  }
  function popup(x, y, text, color = '#ffe699') {
    state.popups.push({ x, y, vy: -34, life: 1.15, max: 1.15, text, color });
    if (state.popups.length > 24) state.popups.shift();
  }
  function rollWeather() {
    const r = random();
    let acc = 0;
    for (const w of WX) { acc += w.chance; if (r <= acc) return w.id; }
    return WX_SUN;
  }

  // Neighbouring Sunpetals (same bed, adjacent plot) get bees and a bonus growth stage.
  function refreshBees() {
    for (const p of plots) p.bee = false;
    const homes = [];
    for (let i = 0; i < plots.length; i += 1) {
      const a = plots[i];
      if (a.crop < 0 || !CROPS[a.crop].bee) continue;
      for (let j = i + 1; j < plots.length; j += 1) {
        const b = plots[j];
        if (b.bedId !== a.bedId || b.crop < 0 || !CROPS[b.crop].bee) continue;
        if (Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1) {
          a.bee = true; b.bee = true;
          homes.push({ x: (a.cx + b.cx) / 2, y: (a.cy + b.cy) / 2 - 12 });
        }
      }
    }
    const anchors = [{ x: 175, y: 345 }, { x: 1110, y: 365 }, { x: 640, y: 130 }];
    while (homes.length < 3) homes.push(anchors[homes.length % anchors.length]);
    state.bees = homes.slice(0, 10).map((h, i) => ({
      x: h.x, y: h.y, homeX: h.x, homeY: h.y, phase: i * 1.1, speed: 2.6 + (i % 3) * 0.5,
    }));
  }

  // Push Mira out of every blocking rectangle, two passes, like a circle-vs-rect test.
  function clampMira(x, y) {
    let nx = clampN(x, 48 + MIRA.radius, 1232 - MIRA.radius);
    let ny = clampN(y, 108 + MIRA.radius, 604 - MIRA.radius);
    for (let pass = 0; pass < 2; pass += 1) {
      for (const r of BLOCKS) {
        const cx = clampN(nx, r.x, r.x + r.w);
        const cy = clampN(ny, r.y, r.y + r.h);
        const dx = nx - cx; const dy = ny - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < MIRA.radius * MIRA.radius) {
          if (d2 > 0.0001) {
            const d = Math.sqrt(d2); const push = MIRA.radius - d;
            nx += (dx / d) * push; ny += (dy / d) * push;
          } else {
            const left = nx - r.x; const right = r.x + r.w - nx;
            const top = ny - r.y; const bot = r.y + r.h - ny;
            const m = Math.min(left, right, top, bot);
            if (m === left) nx = r.x - MIRA.radius;
            else if (m === right) nx = r.x + r.w + MIRA.radius;
            else if (m === top) ny = r.y - MIRA.radius;
            else ny = r.y + r.h + MIRA.radius;
          }
        }
      }
      nx = clampN(nx, 48 + MIRA.radius, 1232 - MIRA.radius);
      ny = clampN(ny, 108 + MIRA.radius, 604 - MIRA.radius);
    }
    state.mira.x = nx; state.mira.y = ny;
  }

  function standSpot(plot) {
    const bed = BEDS[plot.bedId];
    const pad = MIRA.radius + 7;
    const cands = plot.row === 0
      ? [{ x: plot.cx, y: bed.y - pad }, { x: bed.x - pad, y: plot.cy }, { x: bed.x + bed.w + pad, y: plot.cy }, { x: plot.cx, y: bed.y + bed.h + pad }]
      : [{ x: plot.cx, y: bed.y + bed.h + pad }, { x: bed.x - pad, y: plot.cy }, { x: bed.x + bed.w + pad, y: plot.cy }, { x: plot.cx, y: bed.y - pad }];
    let best = cands[0]; let bestD = Infinity;
    for (const c of cands) {
      const d = Math.hypot(c.x - state.mira.x, c.y - state.mira.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  function startAction(type, tx, ty) {
    const m = state.mira;
    const dx = tx - m.x; const dy = ty - m.y;
    const len = Math.hypot(dx, dy) || 1;
    m.facingX = dx / len; m.facingY = dy / len;
    m.action = type; m.actionTimer = MIRA.actTime; m.actionX = tx; m.actionY = ty;
  }

  function useTool(plot) {
    const tool = state.selectedTool;
    if (tool === TOOL_HOE) {
      if (plot.tilled) { setHint('Already tilled — switch to Seeds [2] to plant.'); return EV_HINT; }
      plot.tilled = true; plot.watered = state.weather === WX_RAIN; plot.dry = 0; plot.flash = 0.28;
      startAction(ANIM_DIG, plot.cx, plot.cy);
      burst(plot.cx, plot.cy, 10, PAL.soil, 85, 0);
      setHint('Tilled fresh soil!');
      return EV_DIG;
    }
    if (tool === TOOL_SEED) {
      if (state.selectedPouch === POUCH_COMPOST) {
        if (state.compost <= 0) { setHint('No compost left — buy Compost (5c) at the Market Stall [B].'); return EV_HINT; }
        if (!plot.tilled) { setHint('Till this plot first.'); return EV_HINT; }
        if (plot.crop < 0) { setHint('Plant a seed here before adding compost.'); return EV_HINT; }
        const crop = CROPS[plot.crop];
        if (plot.growth >= crop.days) { setHint(`${crop.name} is already ripe! Harvest with Basket [4].`); return EV_HINT; }
        if (plot.compostedToday) { setHint('Compost works once per plot each day.'); return EV_HINT; }
        state.compost -= 1; plot.composted = true; plot.compostedToday = true;
        plot.growth = Math.min(crop.days, plot.growth + 1); plot.flash = 0.4;
        startAction(ANIM_COMPOST, plot.cx, plot.cy);
        burst(plot.cx, plot.cy, 12, PAL.gold, 75, 2);
        popup(plot.cx, plot.cy - 18, '+1 Stage!');
        setHint(`Compost boosted ${crop.name} +1 growth stage!`);
        return EV_BEE;
      }
      const ci = state.selectedPouch;
      const crop = CROPS[ci];
      if (!plot.tilled) { setHint('Till this plot first.'); return EV_HINT; }
      if (plot.crop >= 0) { setHint('A crop is already planted here.'); return EV_HINT; }
      if (state.seeds[ci] <= 0) { setHint(`No ${crop.name} seeds — press B or click the Stall to buy.`); return EV_HINT; }
      state.seeds[ci] -= 1; plot.crop = ci; plot.growth = 0; plot.dry = 0; plot.compostedToday = false; plot.flash = 0.28;
      refreshBees();
      startAction(ANIM_PLANT, plot.cx, plot.cy);
      burst(plot.cx, plot.cy, 8, crop.leaf, 65, 0);
      popup(plot.cx, plot.cy - 16, crop.short, '#e7ffd9');
      setHint(plot.bee ? `Planted ${crop.name} — bees love neighbouring Sunpetals (+1 stage overnight)!` : `Planted ${crop.name} (${crop.days}d). Water it with Can [3]!`);
      return EV_PLANT;
    }
    if (tool === TOOL_WATER) {
      if (!plot.tilled) { setHint('Till this plot first.'); return EV_HINT; }
      if (plot.watered) { setHint(state.weather === WX_RAIN ? 'Rain already watered every plot today!' : 'Already watered today.'); return EV_HINT; }
      plot.watered = true; plot.dry = 0; plot.flash = 0.3;
      startAction(ANIM_WATER, plot.cx, plot.cy);
      burst(plot.cx, plot.cy, 12, PAL.canLight, 90, 1);
      setHint(plot.crop >= 0 ? 'Watered! It will grow overnight.' : 'Watered moist soil.');
      return EV_WATER;
    }
    // Basket / hand: snail first, then weed, then a ripe crop.
    if (plot.snail) {
      plot.snail = false;
      const dirX = plot.cx >= state.mira.x ? 1 : -1;
      state.fleeing.push({ x: plot.cx, y: plot.cy, vx: dirX * 130, vy: -95, life: 0.8, max: 0.8 });
      startAction(ANIM_HARVEST, plot.cx, plot.cy);
      popup(plot.cx, plot.cy - 16, 'Boing!', '#ffe6b3');
      setHint('Shooed the snail away! Crops are safe tonight.');
      return EV_SNAIL;
    }
    if (plot.weed) {
      plot.weed = false;
      startAction(ANIM_HARVEST, plot.cx, plot.cy);
      burst(plot.cx, plot.cy, 9, '#6cb852', 75, 0);
      popup(plot.cx, plot.cy - 16, 'Weed pulled', '#d4ffbe');
      setHint('Pulled the weed! Plot grows at full speed again.');
      return EV_WEED;
    }
    if (plot.crop >= 0) {
      const crop = CROPS[plot.crop];
      if (plot.growth < crop.days) {
        const left = Math.ceil(crop.days - plot.growth);
        setHint(!plot.watered ? `Not ripe yet (${left}d left) — water it first!` : `Not ripe yet (${left}d left).`);
        return EV_HINT;
      }
      const idx = plot.crop;
      state.harvests[idx] += 1; state.totalHarvests += 1; state.dayHarvests += 1;
      plot.crop = -1; plot.growth = 0; plot.composted = false; plot.compostedToday = false; plot.dry = 0; plot.flash = 0.35;
      refreshBees();
      startAction(ANIM_HARVEST, plot.cx, plot.cy);
      burst(plot.cx, plot.cy, 12, crop.ripe, 92, 2);
      popup(plot.cx, plot.cy - 18, `+1 ${crop.short}`, crop.accent);
      setHint(`Harvested ${crop.name} (sells for ${sellPrice(idx)}c at Stall)!`);
      return EV_HARVEST;
    }
    setHint('Nothing to harvest, weed, or shoo here.');
    return EV_HINT;
  }

  function basketValue() {
    let total = 0;
    for (let i = 0; i < CROPS.length; i += 1) total += state.harvests[i] * sellPrice(i);
    return total;
  }
  function sellAll() {
    let earned = 0; let count = 0;
    for (let i = 0; i < CROPS.length; i += 1) {
      if (state.harvests[i] > 0) { earned += state.harvests[i] * sellPrice(i); count += state.harvests[i]; state.harvests[i] = 0; }
    }
    if (earned <= 0) { setHint('Your harvest basket is empty — harvest ripe crops with Basket [4].'); return EV_HINT; }
    state.coins += earned; state.coinsEarned += earned; state.dayCoins += earned;
    burst(SPOTS.stall.cx, SPOTS.stall.cy + 20, 14, PAL.gold, 95, 2);
    popup(SPOTS.stall.cx, SPOTS.stall.cy - 10, `+${earned}c`);
    setHint(`Sold ${count} ${count === 1 ? 'crop' : 'crops'} at the Market Stall for ${earned} coins!`);
    return EV_COIN;
  }
  function buyItem(item) {
    if (item === POUCH_COMPOST) {
      if (state.coins < SEASON.compostPrice) { setHint(`Not enough coins for Compost (need ${SEASON.compostPrice}c).`); return EV_HINT; }
      state.coins -= SEASON.compostPrice; state.compost += 1;
      state.selectedTool = TOOL_SEED; state.selectedPouch = POUCH_COMPOST;
      popup(SPOTS.stall.cx, SPOTS.stall.cy, '+1 Compost', '#d9ffd4');
      setHint(`Bought Compost (-${SEASON.compostPrice}c). Click a planted plot with Seeds [2] to boost +1 stage!`);
      return EV_COIN;
    }
    const crop = CROPS[item];
    if (!crop) return 0;
    if (state.coins < crop.seed) { setHint(`Not enough coins for ${crop.name} seeds (need ${crop.seed}c).`); return EV_HINT; }
    state.coins -= crop.seed; state.seeds[item] += 1; state.selectedPouch = item;
    popup(SPOTS.stall.cx, SPOTS.stall.cy, `+1 ${crop.short} seed`, '#fff3c4');
    setHint(`Bought ${crop.name} seed (-${crop.seed}c).`);
    return EV_COIN;
  }

  function plotAt(x, y) {
    for (let i = 0; i < plots.length; i += 1) if (inRect(x, y, plots[i])) return i;
    return -1;
  }
  function clickPlot(id) {
    const plot = plots[id];
    if (!plot) return 0;
    const d = Math.hypot(plot.cx - state.mira.x, plot.cy - state.mira.y);
    if (d <= MIRA.reach + 32) {
      state.mira.hasTarget = false; state.mira.pendingPlot = -1;
      return useTool(plot);
    }
    const spot = standSpot(plot);
    state.mira.targetX = spot.x; state.mira.targetY = spot.y;
    state.mira.hasTarget = true; state.mira.pendingPlot = id; state.mira.stuck = 0;
    return 0;
  }
  function clickGarden(x, y) {
    const pid = plotAt(x, y);
    if (pid >= 0) return clickPlot(pid);
    if (inRect(x, y, SPOTS.stall)) {
      let ev = 0;
      if (basketValue() > 0) ev |= sellAll();
      state.shopOpen = true;
      return ev;
    }
    if (inRect(x, y, SPOTS.pond)) {
      burst(x, y, 10, PAL.pondLight, 70, 1);
      setHint('Fresh pond water! Watering can is topped up.');
      return EV_WATER;
    }
    if (inRect(x, y, SPOTS.compost)) { setHint('Rich compost heap — buy Compost pouches (5c) at the Market Stall [B] for +1 stage.'); return EV_HINT; }
    if (inRect(x, y, SPOTS.scarecrow)) { setHint('Pip the Scarecrow watches over Sunpetal Hollow.'); return EV_HINT; }
    if (x >= 48 && x <= 1232 && y >= 108 && y <= 604) {
      state.mira.targetX = x; state.mira.targetY = y; state.mira.hasTarget = true; state.mira.pendingPlot = -1; state.mira.stuck = 0;
    }
    return 0;
  }

  function endDay() {
    state.shopOpen = false;
    state.mira.hasTarget = false; state.mira.pendingPlot = -1; state.mira.stuck = 0;
    if (state.day >= SEASON.days) {
      if (basketValue() > 0) sellAll();
      state.wonFestival = state.coins >= SEASON.target;
      state.finalScore = state.coinsEarned + state.totalHarvests + (state.wonFestival ? SEASON.ribbon : 0);
      return EV_FESTIVAL;
    }
    refreshBees();
    const rep = state.night;
    rep.day = state.day; rep.harvested = state.dayHarvests; rep.coins = state.dayCoins;
    rep.grown = 0; rep.matured = 0; rep.bees = 0; rep.wilted = 0; rep.weedsSlowed = 0; rep.snailHits = 0;
    for (const p of plots) {
      if (p.crop >= 0) {
        const crop = CROPS[p.crop];
        const wasMature = p.growth >= crop.days;
        if (p.watered) {
          p.dry = 0;
          if (!wasMature) {
            let gain = p.weed ? 0.5 : 1;
            if (p.weed) rep.weedsSlowed += 1;
            if (p.bee) { gain += 1; rep.bees += 1; }
            p.growth = Math.min(crop.days, p.growth + gain);
            rep.grown += 1;
            if (p.growth >= crop.days) rep.matured += 1;
          }
        } else {
          p.dry += 1;
          if (p.dry >= 2 && p.growth > 0) { p.growth = Math.max(0, p.growth - 1); rep.wilted += 1; }
        }
        if (p.snail && p.growth > 0) { p.growth = Math.max(0, p.growth - 1); rep.snailHits += 1; }
      }
      p.compostedToday = false;
    }
    rep.nextWx = rollWeather();
    return EV_DAY_END;
  }

  function beginNextDay() {
    const prevWx = state.weather;
    state.day += 1; state.dayClock = 0; state.dayHarvests = 0; state.dayCoins = 0;
    state.weather = state.night.nextWx;
    state.rainJustPassed = prevWx === WX_RAIN && state.weather !== WX_RAIN;
    state.weatherHistory[state.day - 1] = state.weather;
    const rained = state.weather === WX_RAIN;
    for (const p of plots) { p.watered = rained && p.tilled; if (p.watered) p.dry = 0; }
    let weeds = 0;
    const weedGoal = 1 + Math.floor(random() * 3);
    for (let t = 0; t < 24 && weeds < weedGoal; t += 1) {
      const p = plots[Math.floor(random() * plots.length)];
      if (!p.weed && (p.tilled || t > 10)) { p.weed = true; weeds += 1; }
    }
    state.night.newWeeds = weeds;
    let snails = 0;
    if (state.day >= 4) {
      const goal = 1 + Math.floor(random() * 2);
      for (let t = 0; t < 30 && snails < goal; t += 1) {
        const p = plots[Math.floor(random() * plots.length)];
        if (p.crop >= 0 && !p.snail) { p.snail = true; snails += 1; }
      }
    }
    state.night.newSnails = snails;
    refreshBees();
    if (rained) setHint(`Spring Day ${state.day} — Rainy morning! All tilled plots are watered free.`, 4.2);
    else if (snails > 0) setHint(`Spring Day ${state.day} — Pull weeds & shoo snails with Basket [4]!`, 4.2);
    else setHint(`Spring Day ${state.day} — Water your beds and plan for Day 14's Harvest Festival!`, 3.6);
  }

  function reset() {
    state.time = 0; state.day = 1; state.dayClock = 0; state.weather = WX_SUN; state.rainJustPassed = false;
    state.weatherHistory.fill(-1); state.weatherHistory[0] = WX_SUN;
    state.coins = SEASON.startCoins; state.coinsEarned = 0; state.totalHarvests = 0;
    state.dayHarvests = 0; state.dayCoins = 0;
    state.selectedTool = TOOL_HOE; state.selectedPouch = 0; state.shopOpen = false; state.compost = 1;
    state.hoverPlot = -1; state.wonFestival = false; state.finalScore = 0;
    state.seeds = CROPS.map((c) => c.start); state.harvests = CROPS.map(() => 0);
    const m = state.mira;
    m.x = MIRA.x; m.y = MIRA.y; m.facingX = 0; m.facingY = 1; m.walkPhase = 0; m.moving = false;
    m.hasTarget = false; m.pendingPlot = -1; m.stuck = 0; m.action = ANIM_NONE; m.actionTimer = 0;
    for (const p of plots) {
      p.tilled = false; p.watered = false; p.composted = false; p.compostedToday = false;
      p.dry = 0; p.crop = -1; p.growth = 0; p.weed = false; p.snail = false; p.bee = false; p.flash = 0;
    }
    state.particles = []; state.popups = []; state.fleeing = [];
    refreshBees();
    setHint('Welcome to Sunpetal Hollow! Till with [1], plant [2], water [3], harvest [4].', 5);
  }

  function ambient(dt) {
    for (const b of state.bees) {
      b.phase += dt * b.speed;
      b.x = b.homeX + Math.sin(b.phase) * 20;
      b.y = b.homeY + Math.sin(b.phase * 2) * 9;
    }
    const showBf = state.weather !== 3 && state.weather !== WX_RAIN;
    for (const f of state.butterflies) {
      if (!showBf) continue;
      f.phase += dt * 7.5; f.timer -= dt;
      if (f.timer <= 0) {
        f.timer = 1.6 + random() * 2.4;
        const a = random() * Math.PI * 2; const s = 18 + random() * 24;
        f.vx = Math.cos(a) * s; f.vy = Math.sin(a) * s;
      }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < 72 || f.x > 1208) f.vx = -f.vx;
      if (f.y < 132 || f.y > 580) f.vy = -f.vy;
    }
    if (state.weather === WX_RAIN) {
      for (const r of state.rain) {
        r.x -= r.speed * 0.24 * dt; r.y += r.speed * dt;
        if (r.y > 634) { r.y = 90 + random() * 24; r.x = random() * 1420; }
        if (r.x < -20) r.x += 1320;
      }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 2 ? -18 : 165) * dt;
    }
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const p = state.popups[i];
      p.life -= dt;
      if (p.life <= 0) { state.popups.splice(i, 1); continue; }
      p.y += p.vy * dt;
    }
    for (let i = state.fleeing.length - 1; i >= 0; i -= 1) {
      const s = state.fleeing[i];
      s.life -= dt;
      if (s.life <= 0) { state.fleeing.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt;
    }
    for (const p of plots) if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
  }

  function step(dt, mx, my, ambientOnly = false) {
    state.time += dt;
    ambient(dt);
    if (ambientOnly) return 0;
    let events = 0;
    if (state.hintTimer > 0) state.hintTimer = Math.max(0, state.hintTimer - dt);
    const m = state.mira;
    if (m.actionTimer > 0) {
      m.actionTimer = Math.max(0, m.actionTimer - dt);
      if (m.actionTimer === 0) m.action = ANIM_NONE;
    }
    if (!state.shopOpen) {
      state.dayClock += dt;
      if (state.dayClock >= SEASON.daySeconds) {
        state.dayClock = SEASON.daySeconds;
        return events | endDay();
      }
    }
    if (state.shopOpen) { m.moving = false; return events; }
    const manual = Math.abs(mx) > 0.01 || Math.abs(my) > 0.01;
    if (manual) {
      m.hasTarget = false; m.pendingPlot = -1; m.stuck = 0;
      m.facingX = mx; m.facingY = my; m.moving = true; m.walkPhase += dt * 10;
      clampMira(m.x + mx * MIRA.speed * dt, m.y + my * MIRA.speed * dt);
    } else if (m.hasTarget) {
      const dx = m.targetX - m.x; const dy = m.targetY - m.y;
      const dist = Math.hypot(dx, dy);
      const stepDist = MIRA.speed * 1.15 * dt;
      if (dist <= stepDist + 4) {
        clampMira(m.targetX, m.targetY);
        m.hasTarget = false; m.moving = false;
        if (m.pendingPlot >= 0) {
          const pid = m.pendingPlot; m.pendingPlot = -1;
          events |= useTool(plots[pid]);
        }
      } else {
        const px = m.x; const py = m.y;
        m.facingX = dx / dist; m.facingY = dy / dist; m.moving = true; m.walkPhase += dt * 11;
        clampMira(m.x + (dx / dist) * stepDist, m.y + (dy / dist) * stepDist);
        const moved = Math.hypot(m.x - px, m.y - py);
        if (moved < stepDist * 0.25) {
          m.stuck += dt;
          if (m.stuck > 0.4) {
            m.hasTarget = false; m.moving = false; m.stuck = 0;
            if (m.pendingPlot >= 0) {
              const pid = m.pendingPlot; m.pendingPlot = -1;
              if (Math.hypot(plots[pid].cx - m.x, plots[pid].cy - m.y) <= MIRA.reach + 50) events |= useTool(plots[pid]);
            }
          }
        } else m.stuck = 0;
      }
    } else m.moving = false;
    return events;
  }

  function setHover(x, y) { state.hoverPlot = state.shopOpen ? -1 : plotAt(x, y); }
  function selectTool(t) { state.selectedTool = clampN(t, TOOL_HOE, TOOL_HAND); }
  function selectPouch(i) {
    const total = CROPS.length + 1;
    state.selectedPouch = ((i % total) + total) % total;
    state.selectedTool = TOOL_SEED;
  }
  function cyclePouch(d) { selectPouch(state.selectedPouch + d); }

  reset();
  return {
    state, reset, step, clickGarden, clickPlot, executePlotAction: useTool,
    sellAllHarvests: sellAll, buyItem, basketValue, endDay, beginNextDay,
    setHover, selectTool, selectPouch, cyclePouch, refreshBeeLinks: refreshBees,
    setHint, clampMiraPosition: clampMira, startMiraAction: startAction, spawnBurst: burst,
  };
}
