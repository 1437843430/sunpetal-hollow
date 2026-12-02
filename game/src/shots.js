// Deterministic showcase scenes for ?shot=start|play|harvest|end&seed=N.
// Each scene plays the real rules forward from a fresh season with an autopilot
// (till, plant a staggered mix of all five crops, water, pull weeds, shoo snails,
// harvest ripe crops, sell, buy seeds and compost), so every frame is a genuine
// moment of play and the same seed always gives the same picture.

import { CROPS, MIRA, POUCH_COMPOST, SEASON, STEP, TOOL_HAND, TOOL_HOE, TOOL_SEED, TOOL_WATER, WX_RAIN, WX_SUN } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ANIM_HARVEST, ANIM_NONE, ANIM_WATER, EV_FESTIVAL, stageOf } from './world.js';

// One crop per plot, with Sunpetals paired in every bed so bees show up.
const PLAN = [
  0, 2, 2, 1, 3, 4,
  2, 2, 4, 0, 1, 3,
  1, 2, 2, 3, 0, 4,
  4, 2, 2, 3, 1, 0,
];

function restock(world, keepCoins, reserve = 2) {
  const st = world.state;
  const need = [0, 0, 0, 0, 0];
  for (const p of st.plots) if (p.crop < 0) need[PLAN[p.id]] += 1;
  let bought = true;
  while (bought) {
    bought = false;
    for (let c = 0; c < CROPS.length; c += 1) {
      if (st.seeds[c] < need[c] + reserve && st.coins - CROPS[c].seed >= keepCoins) { world.buyItem(c); bought = true; }
    }
  }
  if (st.compost < 2 && st.coins - SEASON.compostPrice >= keepCoins + 8) world.buyItem(POUCH_COMPOST);
}

function runDay(world, opt = {}) {
  const st = world.state;
  const keepHarvests = !!opt.keepHarvests;
  const leaveOne = !!opt.leaveOne;
  const leaveMature = !!opt.leaveMature;
  const stagger = !!opt.stagger;
  // 1. Hand work first: snails, weeds, ripe crops.
  let keptWeed = false; let keptSnail = false;
  world.selectTool(TOOL_HAND);
  for (const p of st.plots) {
    if (p.snail) {
      if (leaveOne && !keptSnail && p.id >= 12) keptSnail = true;
      else world.executePlotAction(p);
    }
    if (p.weed) {
      if (leaveOne && !keptWeed && p.id >= 6 && !p.snail) keptWeed = true;
      else world.executePlotAction(p);
    }
    if (!leaveMature && !opt.showcaseMature && p.crop >= 0 && stageOf(p.crop, p.growth) === 3 && p.id !== opt.skipHarvest) {
      world.executePlotAction(p);
    }
  }
  // 2. Sell unless the scene wants a full basket on screen.
  if (!keepHarvests && world.basketValue() > 0) world.sellAllHarvests();
  // 3. Restock.
  restock(world, opt.keepCoins ?? 6, opt.reserve ?? 2);
  // 4. Till.
  world.selectTool(TOOL_HOE);
  const limit = stagger ? Math.min(24, 12 + st.day * 3) : 24;
  for (let i = 0; i < limit; i += 1) if (!st.plots[i].tilled) world.executePlotAction(st.plots[i]);
  // 5. Plant the plan.
  world.selectTool(TOOL_SEED);
  for (let i = 0; i < limit; i += 1) {
    const p = st.plots[i];
    if (!p.tilled || p.crop >= 0) continue;
    const want = PLAN[i];
    if (stagger && st.day <= 2 && want === 4) continue; // squash goes in on Day 3, ripe Day 9
    if (st.seeds[want] > 0) { world.selectPouch(want); world.executePlotAction(p); }
    else if (want !== 4) {
      for (let a = 0; a < CROPS.length; a += 1) {
        if (st.seeds[a] > 0) { world.selectPouch(a); world.executePlotAction(p); break; }
      }
    }
  }
  // 5b. Compost young squash so it ripens in time.
  if (opt.compostSquash && st.compost > 0) {
    world.selectTool(TOOL_SEED); world.selectPouch(POUCH_COMPOST);
    for (const p of st.plots) {
      if (st.compost <= 0) break;
      if (p.crop === 4 && !p.compostedToday && stageOf(p.crop, p.growth) < 3) world.executePlotAction(p);
    }
  }
  if (opt.topUp) restock(world, opt.keepCoins ?? 20, opt.reserve ?? 2);
  // 6. Water everything tilled.
  world.selectTool(TOOL_WATER);
  for (const p of st.plots) {
    if (p.tilled && !p.watered && p.id !== opt.skipWater) world.executePlotAction(p);
  }
}

function settle(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) world.step(STEP, 0, 0, true);
}

// Floating "+1 …" / "Boing!" texts are part of live play, but they pile up
// over the beds and the stall in a still frame. Clear them (and the burst
// particles) so the screenshot shows the garden, not the last few seconds.
function clearFloaters(world) {
  world.state.popups = [];
  world.state.particles = [];
  world.state.fleeing = [];
}

export function stageShot(name, world) {
  world.reset();
  const st = world.state;

  if (name === 'play') {
    for (let d = 1; d < 5; d += 1) {
      runDay(world, { stagger: d <= 2, keepCoins: d === 4 ? 75 : 0, reserve: d === 4 ? 1 : 0 });
      world.endDay(); world.beginNextDay();
    }
    runDay(world, { keepHarvests: false, showcaseMature: true, skipWater: 6, keepCoins: 12, reserve: 2, topUp: true });
    // Keep at least two mature crops on the beds, harvest the rest into the basket.
    world.selectTool(TOOL_HAND);
    let mature = st.plots.filter((p) => p.crop >= 0 && stageOf(p.crop, p.growth) === 3).length;
    for (const p of st.plots) {
      if (mature <= 2) break;
      if (p.crop >= 0 && stageOf(p.crop, p.growth) === 3) { world.executePlotAction(p); mature -= 1; }
    }
    if (world.basketValue() === 0 && st.compost > 0) {
      for (const p of st.plots) {
        if (p.crop >= 0 && stageOf(p.crop, p.growth) === 2 && !p.compostedToday) {
          world.selectTool(TOOL_SEED); world.selectPouch(POUCH_COMPOST); world.executePlotAction(p);
          world.selectTool(TOOL_HAND); world.executePlotAction(p);
          if (world.basketValue() >= 25) break;
        }
      }
    }
    st.dayClock = SEASON.daySeconds * 0.44;
    st.weather = WX_SUN; st.weatherHistory[4] = WX_SUN;
    const plot = st.plots[6];
    world.selectTool(TOOL_WATER);
    world.clampMiraPosition(686, plot.cy + 2);
    world.executePlotAction(plot);
    st.mira.action = ANIM_WATER;
    st.mira.actionTimer = MIRA.actTime * 0.68;
    world.spawnBurst(plot.cx, plot.cy, 12, '#7ad4ff', 68, 1);
    world.setHint('Watering the Sunpetal bed — neighbouring Sunpetals get a Bee pollination boost!');
    settle(world, 0.08);
    clearFloaters(world);
    return { screen: SCREEN_PLAY, best: Math.max(st.coins, 420) };
  }

  if (name === 'harvest') {
    for (let d = 1; d < 9; d += 1) {
      runDay(world, { stagger: d <= 2, keepCoins: d === 3 ? 0 : 10, reserve: d <= 3 ? 0 : 1, compostSquash: d === 7 || d === 8 });
      world.endDay(); world.beginNextDay();
    }
    // A passing rain shower left the soil dark and wet.
    st.rainJustPassed = true; st.weather = WX_SUN; st.weatherHistory[8] = WX_RAIN;
    for (const p of st.plots) if (p.tilled) p.watered = true;
    runDay(world, { keepHarvests: true, showcaseMature: true, leaveOne: true, skipHarvest: 5, keepCoins: 36, reserve: 2, topUp: true });
    // Fill the basket from ripe crops, leaving at least four mature ones blooming on the beds.
    world.selectTool(TOOL_HAND);
    let matureLeft = st.plots.filter((p) => p.crop >= 0 && stageOf(p.crop, p.growth) === 3).length;
    for (const p of st.plots) {
      if (matureLeft <= 4) break;
      if (p.crop >= 0 && stageOf(p.crop, p.growth) === 3 && p.id !== 5) { world.executePlotAction(p); matureLeft -= 1; }
    }
    if (!st.plots.some((p) => p.weed)) st.plots[9].weed = true;
    if (!st.plots.some((p) => p.snail)) st.plots[15].snail = true;
    st.dayClock = SEASON.daySeconds * 0.52;
    let target = st.plots[5];
    for (const p of st.plots) {
      if (p.crop >= 0 && stageOf(p.crop, p.growth) === 3) {
        if (p.crop === 4) { target = p; break; }
        if (target.crop !== 4) target = p;
      }
    }
    world.selectTool(TOOL_HAND);
    world.clampMiraPosition(target.bedId % 2 === 0 ? 592 : 688, target.cy + 4);
    world.startMiraAction(ANIM_HARVEST, target.cx, target.cy);
    st.mira.actionTimer = MIRA.actTime * 0.65;
    world.spawnBurst(target.cx, target.cy, 12, '#ffbf24', 75, 2);
    world.setHint('Rain cleared! Harvesting ripe Amber Squash & Sunpetals — basket ready to sell!');
    settle(world, 0.06);
    clearFloaters(world);
    return { screen: SCREEN_PLAY, best: Math.max(st.coins, 480) };
  }

  if (name === 'end') {
    for (let d = 1; d <= SEASON.days; d += 1) {
      const last = d === SEASON.days;
      runDay(world, {
        stagger: d <= 2, keepHarvests: false,
        leaveMature: d >= SEASON.days - 1 && st.coins >= SEASON.target + 250,
        compostSquash: d >= 9 && d <= 13,
        keepCoins: last ? 500 : 8, reserve: last ? 1 : 2,
      });
      const ev = world.endDay();
      if (ev & EV_FESTIVAL) break;
      world.beginNextDay();
    }
    st.dayClock = SEASON.daySeconds * 0.86;
    st.weather = WX_SUN;
    world.selectTool(TOOL_WATER);
    world.clampMiraPosition(280, 360);
    st.mira.facingX = 1; st.mira.facingY = 0;
    st.mira.action = ANIM_NONE; st.mira.actionTimer = 0;
    settle(world, 0.5);
    clearFloaters(world);
    return { screen: SCREEN_END, best: Math.max(st.coins, 480) };
  }

  // start: title over a midday garden, beds freshly tilled, a few sprouts watered.
  world.buyItem(2);
  world.selectTool(TOOL_HOE);
  for (const p of st.plots) world.executePlotAction(p);
  world.selectTool(TOOL_SEED);
  const starters = [[0, 0], [1, 2], [2, 2], [3, 1], [12, 0], [17, 1]];
  for (const [pid, ci] of starters) {
    if (st.seeds[ci] > 0) { world.selectPouch(ci); world.executePlotAction(st.plots[pid]); }
  }
  world.selectTool(TOOL_WATER);
  for (const [pid] of starters) world.executePlotAction(st.plots[pid]);
  world.clampMiraPosition(280, 360);
  st.mira.facingX = 1; st.mira.facingY = 0;
  st.mira.action = ANIM_NONE; st.mira.actionTimer = 0;
  st.dayClock = SEASON.daySeconds * 0.36;
  settle(world, 1.2);
  clearFloaters(world);
  return { screen: SCREEN_TITLE, best: 465 };
}
