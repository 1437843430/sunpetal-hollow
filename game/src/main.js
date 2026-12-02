// Boot and fixed-step loop for Sunpetal Hollow.
// Wires input, world, audio and renderer together, plus the ?shot= staging
// used for the four screenshots. Best season coins persist in localStorage.

import { BEST_KEY, CROPS, POUCH_COMPOST, SEASON, STEP, TOOL_HAND, TOOL_HOE, TOOL_SEED, TOOL_WATER, UI } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  ACT_CONFIRM, ACT_END, ACT_ESCAPE, ACT_MUTE, ACT_PAUSE, ACT_SEED_NEXT, ACT_SEED_PREV,
  ACT_SHOP, ACT_TOOL_1, ACT_TOOL_2, ACT_TOOL_3, ACT_TOOL_4, createInput,
} from './input.js';
import {
  EV_BEE, EV_COIN, EV_DAY_END, EV_DIG, EV_FESTIVAL, EV_HARVEST, EV_HINT, EV_PLANT, EV_SNAIL, EV_WATER, EV_WEED, createWorld,
} from './world.js';
import { SCREEN_END, SCREEN_NIGHT, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { window.localStorage.setItem(BEST_KEY, String(v)); } catch { /* best is session-only then */ }
}
function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let acc = 0;
  let last = performance.now();
  const say = (m) => { if (statusEl) statusEl.textContent = m; };

  function playEvents(ev) {
    if (!ev) return;
    if (ev & EV_DIG) audio.playDig();
    if (ev & EV_PLANT) audio.playPlant();
    if (ev & EV_WATER) audio.playWater();
    if (ev & EV_HARVEST) audio.playHarvest();
    if (ev & EV_COIN) audio.playCoin();
    if (ev & EV_WEED) audio.playWeedPull();
    if (ev & EV_SNAIL) audio.playSnailBoing();
    if (ev & EV_BEE) audio.playBeeHum();
    if (ev & EV_HINT) audio.playHint();
    if (ev & EV_DAY_END) { screen = SCREEN_NIGHT; say(`Evening of Day ${world.state.day}. Space or click for the next morning.`); }
    if (ev & EV_FESTIVAL) {
      screen = SCREEN_END;
      if (world.state.coins > best) { best = world.state.coins; saveBest(best); }
      audio.playFestival();
      say(world.state.wonFestival
        ? `Harvest Festival won! ${world.state.coins} coins and the Golden Trowel!`
        : `Harvest Festival complete with ${world.state.coins} coins.`);
    }
  }

  function startSeason() {
    audio.unlock(); world.reset(); acc = 0; screen = SCREEN_PLAY; audio.playDawn();
    say(`Spring Day 1 of ${SEASON.days}. Starting coins ${world.state.coins}.`);
  }
  function nextMorning() {
    audio.unlock(); world.beginNextDay(); acc = 0; screen = SCREEN_PLAY; audio.playDawn();
    say(`Spring Day ${world.state.day} of ${SEASON.days}.`);
  }

  function shopClick(x, y) {
    if (inRect(x, y, UI.shopClose) || !inRect(x, y, UI.shop)) { world.state.shopOpen = false; return; }
    if (inRect(x, y, UI.shopSell)) { playEvents(world.sellAllHarvests()); return; }
    for (let i = 0; i <= CROPS.length; i += 1) {
      const ry = UI.shopRowY + i * UI.shopRowH;
      if (x >= UI.shopBuyX && x <= UI.shopBuyX + UI.shopBuyW && y >= ry + 4 && y <= ry + 38) {
        playEvents(world.buyItem(i === CROPS.length ? POUCH_COMPOST : i));
        return;
      }
    }
  }

  function hudClick(x, y) {
    if (inRect(x, y, UI.shopBtn)) { world.state.shopOpen = !world.state.shopOpen; return true; }
    if (inRect(x, y, UI.endBtn)) { playEvents(world.endDay()); return true; }
    if (inRect(x, y, UI.muteBtn)) { const m = audio.toggleMute(); say(m ? 'Sound muted.' : 'Sound on.'); return true; }
    if (inRect(x, y, UI.pauseBtn)) { screen = SCREEN_PAUSED; say('Garden paused.'); return true; }
    for (let i = 0; i < 4; i += 1) {
      const r = { x: UI.toolX + i * UI.toolStep, y: UI.toolY, w: UI.toolW, h: UI.toolH };
      if (inRect(x, y, r)) { world.selectTool(i); return true; }
    }
    for (let i = 0; i <= CROPS.length; i += 1) {
      const r = { x: UI.seedX + i * UI.seedStep, y: UI.seedY, w: UI.seedW, h: UI.seedH };
      if (inRect(x, y, r)) { world.selectPouch(i); return true; }
    }
    if (inRect(x, y, UI.sellBtn)) { playEvents(world.sellAllHarvests()); return true; }
    if (y < 78 || y >= 634) return true;
    return false;
  }

  function handleInputs() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions || click) audio.unlock();
    if (actions & ACT_MUTE) { const m = audio.toggleMute(); say(m ? 'Sound muted.' : 'Sound on.'); }
    if (screen === SCREEN_TITLE) { if ((actions & ACT_CONFIRM) || click) startSeason(); return; }
    if (screen === SCREEN_PAUSED) { if ((actions & (ACT_PAUSE | ACT_CONFIRM | ACT_ESCAPE)) || click) { screen = SCREEN_PLAY; say('Resumed.'); } return; }
    if (screen === SCREEN_NIGHT) { if ((actions & ACT_CONFIRM) || click) nextMorning(); return; }
    if (screen === SCREEN_END) { if ((actions & ACT_CONFIRM) || (click && inRect(click.x, click.y, UI.bigBtn))) startSeason(); return; }
    if (actions & ACT_ESCAPE) {
      if (world.state.shopOpen) world.state.shopOpen = false;
      else { screen = SCREEN_PAUSED; say('Garden paused.'); return; }
    }
    if (actions & ACT_PAUSE) { world.state.shopOpen = false; screen = SCREEN_PAUSED; say('Garden paused.'); return; }
    if (actions & ACT_SHOP) world.state.shopOpen = !world.state.shopOpen;
    if (actions & ACT_END) { playEvents(world.endDay()); return; }
    if (actions & ACT_TOOL_1) world.selectTool(TOOL_HOE);
    if (actions & ACT_TOOL_2) world.selectTool(TOOL_SEED);
    if (actions & ACT_TOOL_3) world.selectTool(TOOL_WATER);
    if (actions & ACT_TOOL_4) world.selectTool(TOOL_HAND);
    if (actions & ACT_SEED_PREV) world.cyclePouch(-1);
    if (actions & ACT_SEED_NEXT) world.cyclePouch(1);
    world.setHover(input.pointerX(), input.pointerY());
    if (click) {
      if (world.state.shopOpen) shopClick(click.x, click.y);
      else if (!hudClick(click.x, click.y)) playEvents(world.clickGarden(click.x, click.y));
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min((now - last) / 1000, 0.25);
    last = now;
    handleInputs();
    if (screen === SCREEN_TITLE) {
      while (acc >= STEP) { world.step(STEP, 0, 0, true); acc -= STEP; }
    } else if (screen === SCREEN_PLAY) {
      const move = input.movement();
      while (acc >= STEP && screen === SCREEN_PLAY) {
        playEvents(world.step(STEP, move.x, move.y, false));
        acc -= STEP;
      }
    } else acc = 0;
    renderer.draw(world.state, screen, best, audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; say('Garden paused.'); }
  });
  say('Sunpetal Hollow. Space or click to start Spring.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
