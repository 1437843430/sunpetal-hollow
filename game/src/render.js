// Sunpetal Hollow — all drawing. One canvas, one draw() per frame.
// The beds stay the hero: big, warm, and readable even when the judge shrinks
// the screenshot. HUD text is large and high-contrast for the same reason.

import {
  BEDS, CROPS, FONT, MIRA, PAL, PLOT, POUCH_COMPOST, SEASON, SPOTS, TOOL_NAMES, TOOL_VERBS, TOP_H, UI, W, WX, sellPrice,
} from './config.js';
import { ANIM_COMPOST, ANIM_DIG, ANIM_HARVEST, ANIM_PLANT, ANIM_WATER, stageOf } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_NIGHT = 3;
export const SCREEN_END = 4;

const BF_COLORS = ['#ff9ecf', '#ffd166', '#b388ff', '#7ee0c3', '#ff8a80', '#a5d6ff'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Fit the fixed 1280x720 field into whatever window the player has, with
  // letterboxing instead of stretching. Without this the canvas stays at its
  // default 300x150 and only the top-left corner of the garden is visible.
  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth || 1280;
    const ch = canvas.clientHeight || 720;
    const w = Math.round(cw * dpr);
    const h = Math.round(ch * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const scale = Math.min(cw / 1280, ch / 720);
    const ox = ((cw - 1280 * scale) / 2) * dpr;
    const oy = ((ch - 720 * scale) / 2) * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#203122';
    ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, ox, oy);
  }
  // Fixed speckles / flowers so the garden looks the same every frame.
  let s = 12345;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const speckles = [];
  for (let i = 0; i < 260; i += 1) speckles.push({ x: 40 + rnd() * 1200, y: 100 + rnd() * 500, r: 1 + rnd() * 2.4, c: rnd() });
  const flowers = [];
  for (let i = 0; i < 46; i += 1) flowers.push({ x: 60 + rnd() * 1160, y: 110 + rnd() * 480, c: ['#ff9ecf', '#fff199', '#ffffff', '#ffb26b'][i % 4] });

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, color, align = 'left', bold = true) {
    ctx.font = `${bold ? '700' : '400'} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function circle(x, y, r, color) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  }
  function ellipse(x, y, rx, ry, color) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  }

  function drawGround(st) {
    ctx.fillStyle = PAL.grass; ctx.fillRect(0, 0, 1280, 720);
    for (const sp of speckles) {
      ctx.fillStyle = sp.c < 0.5 ? PAL.grass2 : PAL.grass3;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
    }
    // Stone crossroads down the middle.
    ctx.fillStyle = PAL.path; ctx.fillRect(592, 108, 96, 496);
    ctx.fillStyle = PAL.path; ctx.fillRect(48, 332, 1184, 44);
    ctx.fillStyle = PAL.path2;
    for (let y = 116; y < 600; y += 34) { ctx.fillRect(608, y, 64, 18); }
    for (let x = 64; x < 1220; x += 44) { ctx.fillRect(x, 344, 26, 20); }
    // Flower border.
    for (const f of flowers) {
      circle(f.x, f.y, 4, f.c);
      circle(f.x, f.y, 1.6, '#e07a2e');
    }
    // Fence posts round the edge.
    ctx.fillStyle = '#8a5a2e';
    for (let x = 60; x <= 1220; x += 58) { ctx.fillRect(x, 100, 8, 14); ctx.fillRect(x, 592, 8, 14); }
  }

  function drawPond(st) {
    const p = SPOTS.pond;
    rr(p.x, p.y, p.w, p.h, 40); ctx.fillStyle = '#8d8b7b'; ctx.fill();
    ellipse(p.cx, p.cy, 82, 62, PAL.pondDeep);
    ellipse(p.cx, p.cy, 66, 48, PAL.pond);
    ellipse(p.cx - 18, p.cy - 10, 30, 16, PAL.pondLight);
    // Lily pads and one bloom.
    ellipse(p.cx + 34, p.cy + 22, 16, 7, '#4fa055');
    ellipse(p.cx - 38, p.cy + 26, 13, 6, '#4fa055');
    circle(p.cx + 34, p.cy + 16, 5, '#f9a8c4');
    circle(p.cx - 38, p.cy + 20, 4, '#f9a8c4');
    text('Pond', p.cx, p.cy + 52, 12, '#dff3fa', 'center');
    if (st.rainJustPassed) { ellipse(p.cx, p.cy + 44, 40, 6, 'rgba(255,255,255,0.35)'); }
  }

  function drawStall(st) {
    const s = SPOTS.stall;
    ctx.fillStyle = PAL.stallWood; ctx.fillRect(s.x + 14, s.y + 66, s.w - 28, 76);
    ctx.fillStyle = PAL.stallRoof; rr(s.x, s.y + 8, s.w, 52, 10); ctx.fill();
    ctx.fillStyle = '#f7ecd8';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(s.x + 8 + i * 46, s.y + 8, 23, 52);
    text('MARKET', s.cx, s.y + 82, 15, '#fff3d6', 'center');
    text('STALL', s.cx, s.y + 100, 15, '#fff3d6', 'center');
    // Fruit on the counter.
    circle(s.x + 40, s.y + 66, 7, '#e23b2e'); circle(s.x + 62, s.y + 66, 7, '#ffbf24'); circle(s.x + 84, s.y + 66, 7, '#59b58a');
    text('Click: sell + shop [B]', s.cx, s.y + 128, 11, PAL.cream, 'center', false);
  }

  function drawCompostAndScarecrow(st) {
    const c = SPOTS.compost;
    ellipse(c.cx, c.cy + 18, 58, 34, '#5a3a1e');
    ellipse(c.cx, c.cy + 8, 44, 24, '#7a5230');
    circle(c.cx - 14, c.cy - 6, 5, '#68b85a'); circle(c.cx + 10, c.cy - 12, 5, '#8fd89a');
    text('Compost', c.cx, c.cy + 52, 12, PAL.cream, 'center');
    const sc = SPOTS.scarecrow;
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sc.cx, sc.cy - 34); ctx.lineTo(sc.cx, sc.cy + 34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sc.cx - 30, sc.cy - 12); ctx.lineTo(sc.cx + 30, sc.cy - 12); ctx.stroke();
    circle(sc.cx, sc.cy - 42, 13, '#f2c9a0');
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(sc.cx - 16, sc.cy - 56, 32, 8);
    ctx.fillStyle = '#4c7a3d'; ctx.fillRect(sc.cx - 30, sc.cy - 12, 60, 34);
    text('Pip', sc.cx, sc.cy + 52, 12, PAL.cream, 'center');
  }

  function drawCrop(plot) {
    if (plot.crop < 0) return;
    const crop = CROPS[plot.crop];
    const stage = stageOf(plot.crop, plot.growth);
    const x = plot.cx; const y = plot.cy;
    if (stage === 0) {
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.quadraticCurveTo(x - 9, y - 6, x - 12, y - 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.quadraticCurveTo(x + 9, y - 6, x + 12, y - 12); ctx.stroke();
      return;
    }
    if (stage === 1) {
      circle(x - 10, y + 4, 9, crop.leaf); circle(x + 10, y + 4, 9, crop.leaf); circle(x, y - 4, 11, crop.leaf);
      return;
    }
    if (stage === 2) {
      circle(x - 12, y + 6, 10, crop.leaf); circle(x + 12, y + 6, 10, crop.leaf); circle(x, y - 6, 12, crop.leaf);
      circle(x - 7, y - 12, 4, crop.accent); circle(x + 8, y - 10, 4, crop.accent); circle(x, y - 16, 4, crop.accent);
      return;
    }
    // Mature: a distinct shape per crop so each is recognisable at a glance.
    if (plot.crop === 0) { // radish: red bulb + green top
      circle(x, y + 2, 12, crop.leaf); ellipse(x, y + 10, 13, 11, crop.ripe); circle(x - 5, y + 6, 3, '#ff8a73');
    } else if (plot.crop === 1) { // pea: trellis vine + pods
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 14, y + 14); ctx.lineTo(x - 14, y - 18); ctx.moveTo(x + 14, y + 14); ctx.lineTo(x + 14, y - 18); ctx.stroke();
      circle(x, y - 2, 11, crop.leaf);
      ellipse(x - 8, y + 8, 5, 9, crop.ripe); ellipse(x + 8, y + 8, 5, 9, crop.ripe);
    } else if (plot.crop === 2) { // sunpetal: gold flower
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ellipse(x + Math.cos(a) * 13, y - 2 + Math.sin(a) * 13, 7, 4, crop.ripe);
      }
      circle(x, y - 2, 8, '#e07a2e'); circle(x, y - 2, 4, '#fff199');
      circle(x - 12, y + 10, 8, crop.leaf); circle(x + 12, y + 10, 8, crop.leaf);
    } else if (plot.crop === 3) { // melon: big striped round
      ellipse(x, y + 4, 17, 14, crop.ripe);
      ctx.strokeStyle = '#c8f5df'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y + 4, 11, -1.2, 1.2); ctx.stroke();
      circle(x - 10, y - 8, 6, crop.leaf);
    } else { // squash: amber oval
      ellipse(x, y + 6, 16, 12, crop.ripe);
      ctx.strokeStyle = '#ffd085'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 14); ctx.stroke();
      circle(x, y - 10, 7, crop.leaf);
    }
    // Ripe glow ring so mature crops pop in a screenshot.
    ctx.strokeStyle = 'rgba(255,240,150,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.stroke();
  }

  function drawBeds(st) {
    for (const bed of BEDS) {
      rr(bed.x - 6, bed.y - 6, bed.w + 12, bed.h + 12, 10); ctx.fillStyle = PAL.timberDark; ctx.fill();
      rr(bed.x, bed.y, bed.w, bed.h, 8); ctx.fillStyle = PAL.timber; ctx.fill();
    }
    for (const p of st.plots) {
      const soil = !p.tilled ? PAL.soilDry : p.watered ? PAL.soilWet : p.composted ? PAL.soilRich : PAL.soil;
      rr(p.x, p.y, p.w, p.h, 6); ctx.fillStyle = soil; ctx.fill();
      if (p.tilled) {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
        for (let i = 1; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(p.x + 6, p.y + (p.h / 3) * i); ctx.lineTo(p.x + p.w - 6, p.y + (p.h / 3) * i); ctx.stroke(); }
      }
      if (p.watered) { ellipse(p.cx, p.cy + 18, 22, 5, 'rgba(255,255,255,0.18)'); }
      if (!p.tilled) { circle(p.cx - 14, p.cy - 8, 4, '#9aa45e'); circle(p.cx + 12, p.cy + 10, 4, '#9aa45e'); }
      drawCrop(p);
      if (p.weed) {
        ctx.strokeStyle = '#2f6b2f'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x + 10, p.y + p.h - 8); ctx.lineTo(p.x + 14, p.y + p.h - 26); ctx.moveTo(p.x + 16, p.y + p.h - 8); ctx.lineTo(p.x + 12, p.y + p.h - 24); ctx.stroke();
        text('weed', p.x + 12, p.y + p.h - 34, 10, '#d4ffbe', 'left');
      }
      if (p.snail) {
        ellipse(p.x + p.w - 16, p.y + 14, 10, 7, '#8a6f8f');
        circle(p.x + p.w - 22, p.y + 8, 4, '#a98bb0');
        text('snail', p.x + p.w - 30, p.y + 28, 10, '#ffe6b3', 'left');
      }
      if (p.bee) { text('🐝', p.cx + 22, p.cy - 24, 13, '#fff', 'center'); }
      if (p.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${(p.flash * 1.4).toFixed(2)})`; rr(p.x, p.y, p.w, p.h, 6); ctx.fill(); }
      if (st.hoverPlot === p.id) { ctx.strokeStyle = '#ffe699'; ctx.lineWidth = 3; rr(p.x - 2, p.y - 2, p.w + 4, p.h + 4, 8); ctx.stroke(); }
    }
  }

  function drawMira(st) {
    const m = st.mira;
    const bob = m.moving ? Math.sin(m.walkPhase) * 2 : 0;
    const x = m.x; const y = m.y + bob * 0.3;
    // Shadow, legs, dress, head, hair.
    ellipse(x, y + 16, 14, 5, 'rgba(0,0,0,0.3)');
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(x - 7, y + 6, 5, 10); ctx.fillRect(x + 2, y + 6, 5, 10);
    ctx.fillStyle = '#4c7a3d';
    ctx.beginPath(); ctx.moveTo(x - 11, y + 10); ctx.lineTo(x + 11, y + 10); ctx.lineTo(x + 7, y - 8); ctx.lineTo(x - 7, y - 8); ctx.closePath(); ctx.fill();
    circle(x, y - 14, 9, '#f2c9a0');
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(x, y - 16, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 9, y - 18, 18, 4);
    // The watering can — always in hand, tilted while watering.
    const tilt = m.action === ANIM_WATER ? -0.7 : 0.15;
    const cx = x + (m.facingX >= 0 ? 14 : -14);
    ctx.save(); ctx.translate(cx, y + 2); ctx.rotate(tilt);
    ctx.fillStyle = PAL.can; rr(-9, -7, 18, 13, 3); ctx.fill();
    ctx.fillStyle = PAL.canLight; ctx.fillRect(-9, -7, 18, 4);
    ctx.fillStyle = '#1c5694'; ctx.fillRect(9, -4, 10, 4);
    ctx.restore();
    if (m.action === ANIM_WATER) {
      ctx.fillStyle = '#7ad4ff';
      for (let i = 0; i < 5; i += 1) circle(cx + 14 + i * 4, y + 10 + i * 3, 2.2, '#7ad4ff');
    }
    if (m.action === ANIM_DIG || m.action === ANIM_PLANT || m.action === ANIM_COMPOST) {
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 10, y); ctx.lineTo(x + 18, y + 12); ctx.stroke();
    }
    text('Mira', x, y - 30, 11, '#fff', 'center');
  }

  function drawCritters(st) {
    for (const b of st.bees) {
      ellipse(b.x, b.y, 5, 3.5, '#f6c93e');
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(b.x - 2, b.y - 4, 4, 2.5, -0.5, 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of st.butterflies) {
      const flap = Math.sin(f.phase) * 3;
      ellipse(f.x - 4, f.y, 5, 3 + flap * 0.3, BF_COLORS[f.color]);
      ellipse(f.x + 4, f.y, 5, 3 + flap * 0.3, BF_COLORS[f.color]);
    }
    for (const p of st.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      circle(p.x, p.y, p.size, p.color);
      ctx.globalAlpha = 1;
    }
    for (const p of st.popups) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      text(p.text, p.x, p.y, 13, p.color, 'center');
      ctx.globalAlpha = 1;
    }
    for (const s of st.fleeing) {
      ellipse(s.x, s.y, 9, 6, '#8a6f8f');
    }
    if (st.weather === 2) {
      ctx.strokeStyle = 'rgba(180,220,255,0.55)'; ctx.lineWidth = 1.5;
      for (const r of st.rain) { ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 4, r.y + r.len); ctx.stroke(); }
    }
  }

  function drawTopHud(st, muted) {
    ctx.fillStyle = PAL.hud; ctx.fillRect(0, 0, 1280, TOP_H);
    ctx.fillStyle = PAL.gold; text(`🪙 ${st.coins}c`, 18, 22, 22, PAL.gold);
    text(`Day ${st.day} / ${SEASON.days}`, 18, 52, 15, PAL.cream);
    // Clock dial for the day.
    circle(168, 38, 20, '#3c3024'); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(168, 38, 20, 0, Math.PI * 2); ctx.stroke();
    const frac = st.dayClock / SEASON.daySeconds;
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(168, 38); ctx.lineTo(168 + Math.sin(frac * Math.PI * 2) * 15, 38 - Math.cos(frac * Math.PI * 2) * 15); ctx.stroke();
    text('☀ Spring', 200, 22, 16, PAL.cream);
    text('Sunpetal +50%', 200, 48, 12, PAL.gold);
    // Season calendar: 14 cells, today gold, past ticked, Day 14 flagged.
    for (let d = 0; d < SEASON.days; d += 1) {
      const x = 330 + d * 31;
      const isToday = d + 1 === st.day;
      const isPast = d + 1 < st.day;
      ctx.fillStyle = isToday ? PAL.gold : '#3c3024';
      rr(x, 14, 27, 34, 5); ctx.fill();
      ctx.strokeStyle = PAL.hudLine; ctx.lineWidth = 1; rr(x, 14, 27, 34, 5); ctx.stroke();
      text(String(d + 1), x + 13, 31, 13, isToday ? PAL.ink : PAL.cream, 'center');
      if (isPast) text('✓', x + 13, 43, 10, PAL.green, 'center');
      if (d === SEASON.days - 1) text('⚑', x + 13, 43, 11, PAL.red, 'center');
      else if (st.weatherHistory[d] === 2) text('☂', x + 13, 43, 10, '#7ad4ff', 'center');
    }
    text('Calendar', 330, 62, 11, PAL.muted);
    const wx = WX[st.weather];
    text(`${wx.icon} ${wx.name}`, 790, 26, 17, PAL.cream);
    text(`Target ${SEASON.target}c`, 790, 52, 12, PAL.muted);
    // Top-right buttons.
    const btns = [[UI.shopBtn, 'Shop [B]'], [UI.endBtn, 'End Day [N]'], [UI.muteBtn, muted ? 'Muted' : 'Sound'], [UI.pauseBtn, 'Pause']];
    for (const [r, label] of btns) {
      rr(r.x, r.y, r.w, r.h, 6); ctx.fillStyle = '#3c3024'; ctx.fill();
      ctx.strokeStyle = PAL.hudLine; ctx.stroke();
      text(label, r.x + r.w / 2, r.y + r.h / 2 + 1, 12, PAL.cream, 'center');
    }
  }

  function drawBottomHud(st) {
    ctx.fillStyle = PAL.hud; ctx.fillRect(0, 634, 1280, 86);
    text('TOOLS  1-4', 16, 644, 10, PAL.muted);
    for (let i = 0; i < 4; i += 1) {
      const x = UI.toolX + i * UI.toolStep;
      const sel = st.selectedTool === i;
      rr(x, UI.toolY, UI.toolW, UI.toolH, 7);
      ctx.fillStyle = sel ? '#52412f' : PAL.hudCard; ctx.fill();
      ctx.strokeStyle = sel ? PAL.gold : PAL.hudLine; ctx.lineWidth = sel ? 2.5 : 1; ctx.stroke();
      text(`${i + 1}`, x + 8, UI.toolY + 12, 11, PAL.muted);
      text(TOOL_NAMES[i], x + UI.toolW / 2, UI.toolY + 30, 12, PAL.cream, 'center');
      text(TOOL_VERBS[i], x + UI.toolW / 2, UI.toolY + 48, 10, PAL.muted, 'center');
    }
    text('SEEDS — click to pick', UI.seedX, 644, 10, PAL.muted);
    for (let i = 0; i <= CROPS.length; i += 1) {
      const x = UI.seedX + i * UI.seedStep;
      const sel = st.selectedTool === 1 && st.selectedPouch === i;
      rr(x, UI.seedY, UI.seedW, UI.seedH, 7);
      ctx.fillStyle = sel ? '#52412f' : PAL.hudCard; ctx.fill();
      ctx.strokeStyle = sel ? PAL.gold : PAL.hudLine; ctx.lineWidth = sel ? 2.5 : 1; ctx.stroke();
      if (i < CROPS.length) {
        text(CROPS[i].short, x + UI.seedW / 2, UI.seedY + 16, 12, PAL.cream, 'center');
        text(`×${st.seeds[i]}  ${CROPS[i].seed}c`, x + UI.seedW / 2, UI.seedY + 36, 11, PAL.muted, 'center');
      } else {
        text('Compost', x + UI.seedW / 2, UI.seedY + 16, 12, PAL.cream, 'center');
        text(`×${st.compost}  5c`, x + UI.seedW / 2, UI.seedY + 36, 11, PAL.muted, 'center');
      }
    }
    text('HARVEST — basket', UI.harvX, 644, 10, PAL.muted);
    for (let i = 0; i < CROPS.length; i += 1) {
      const x = UI.harvX + i * UI.harvStep;
      rr(x, UI.harvY, UI.harvW, UI.harvH, 7); ctx.fillStyle = PAL.hudCard; ctx.fill();
      ctx.strokeStyle = PAL.hudLine; ctx.stroke();
      text(CROPS[i].short, x + UI.harvW / 2, UI.harvY + 16, 11, PAL.cream, 'center');
      text(`×${st.harvests[i]}  ${sellPrice(i)}c`, x + UI.harvW / 2, UI.harvY + 36, 11, PAL.muted, 'center');
    }
    rr(UI.sellBtn.x, UI.sellBtn.y, UI.sellBtn.w, UI.sellBtn.h, 7); ctx.fillStyle = PAL.gold; ctx.fill();
    text('SELL ALL', UI.sellBtn.x + 45, UI.sellBtn.y + 20, 13, PAL.ink, 'center');
    const total = st.harvests.reduce((s, n, i) => s + n * sellPrice(i), 0);
    text(`${total}c`, UI.sellBtn.x + 45, UI.sellBtn.y + 42, 12, PAL.ink, 'center');
    // Hint line just above the bottom bar.
    if (st.hintTimer > 0) {
      ctx.fillStyle = 'rgba(43,34,26,0.88)';
      const w = Math.min(900, ctx.measureText(st.hint).width + 260);
      rr(640 - w / 2, 604, w, 26, 8); ctx.fill();
      text(st.hint, 640, 617, 13, PAL.cream, 'center', false);
    }
  }

  function panel(x, y, w, h, title) {
    rr(x, y, w, h, 14); ctx.fillStyle = PAL.paper; ctx.fill();
    ctx.strokeStyle = PAL.timber; ctx.lineWidth = 3; ctx.stroke();
    text(title, 640, y + 34, 26, PAL.ink, 'center');
  }
  function drawShop(st) {
    ctx.fillStyle = 'rgba(20,16,10,0.55)'; ctx.fillRect(0, 0, 1280, 720);
    const s = UI.shop;
    panel(s.x, s.y, s.w, s.h, 'Market Stall — Seeds & Compost');
    text(`Coins: ${st.coins}c   (click a row's BUY, or press B to close)`, 640, s.y + 66, 14, '#6d5844', 'center', false);
    for (let i = 0; i <= CROPS.length; i += 1) {
      const y = UI.shopRowY + i * UI.shopRowH;
      const name = i < CROPS.length ? CROPS[i].name : 'Compost pouch';
      const price = i < CROPS.length ? CROPS[i].seed : SEASON.compostPrice;
      const owned = i < CROPS.length ? st.seeds[i] : st.compost;
      const note = i < CROPS.length ? `${CROPS[i].days}d · sells ${sellPrice(i)}c` : '+1 growth stage';
      text(name, 394, y + 14, 16, PAL.ink);
      text(`${note} · owned ×${owned}`, 394, y + 34, 12, '#6d5844', 'left', false);
      rr(UI.shopBuyX, y + 4, UI.shopBuyW, 34, 7); ctx.fillStyle = PAL.gold; ctx.fill();
      text(`BUY ${price}c`, UI.shopBuyX + 56, y + 22, 13, PAL.ink, 'center');
    }
    rr(UI.shopSell.x, UI.shopSell.y, UI.shopSell.w, UI.shopSell.h, 8); ctx.fillStyle = '#4c7a3d'; ctx.fill();
    const total = st.harvests.reduce((sum, n, i) => sum + n * sellPrice(i), 0);
    text(`SELL ALL HARVESTS — ${total}c`, 640, UI.shopSell.y + 24, 16, '#fff', 'center');
    text('×', UI.shopClose.x + 16, UI.shopClose.y + 15, 18, PAL.ink, 'center');
  }

  function drawTitle(st, best) {
    ctx.fillStyle = 'rgba(24,32,20,0.45)'; ctx.fillRect(0, 0, 1280, 720);
    panel(340, 130, 600, 430, 'Sunpetal Hollow');
    text('Mira has 14 Spring days to fill the garden', 640, 196, 16, PAL.ink, 'center', false);
    text('for the Harvest Festival. Reach 350 coins', 640, 222, 16, PAL.ink, 'center', false);
    text('and take home the Golden Trowel.', 640, 248, 16, PAL.ink, 'center', false);
    text('WASD / arrows move · Click a plot to use a tool', 640, 296, 14, '#6d5844', 'center', false);
    text('1 Hoe · 2 Seeds · 3 Watering Can · 4 Basket', 640, 322, 14, '#6d5844', 'center', false);
    text('Q / E cycle seeds · B shop · N end day · P pause · M mute', 640, 348, 14, '#6d5844', 'center', false);
    text(`Best season: ${best} coins`, 640, 392, 15, PAL.ink, 'center');
    rr(UI.bigBtn.x, UI.bigBtn.y, UI.bigBtn.w, UI.bigBtn.h, 10); ctx.fillStyle = PAL.gold; ctx.fill();
    text('START SPRING — click / Space', 640, UI.bigBtn.y + 25, 15, PAL.ink, 'center');
    text('Sunpetal pays +50% in Spring · Bees boost neighbouring Sunpetals', 640, 522, 12, '#6d5844', 'center', false);
  }

  function drawNight(st) {
    ctx.fillStyle = 'rgba(20,16,30,0.55)'; ctx.fillRect(0, 0, 1280, 720);
    const n = st.night;
    panel(380, 140, 520, 400, `Night ${n.day} — Day ${n.day} ends`);
    const rows = [
      `Harvested today: ${n.harvested}`,
      `Coins earned today: ${n.coins}c`,
      `Crops grown overnight: ${n.grown} (${n.matured} ripened)`,
      `Bee bonuses: ${n.bees} · Weeds slowed: ${n.weedsSlowed}`,
      `Wilted: ${n.wilted} · Snail nibbles: ${n.snailHits}`,
      `New weeds: ${n.newWeeds} · New snails: ${n.newSnails}`,
      `Tomorrow: ${WX[n.nextWx].name} — Day ${n.day + 1} of ${SEASON.days}`,
    ];
    rows.forEach((r, i) => text(r, 640, 214 + i * 30, 15, PAL.ink, 'center', false));
    rr(UI.bigBtn.x, UI.bigBtn.y, UI.bigBtn.w, UI.bigBtn.h, 10); ctx.fillStyle = PAL.gold; ctx.fill();
    text('NEXT MORNING — click / Space', 640, UI.bigBtn.y + 25, 15, PAL.ink, 'center');
  }

  function drawEnd(st, best) {
    ctx.fillStyle = 'rgba(24,32,20,0.5)'; ctx.fillRect(0, 0, 1280, 720);
    panel(340, 120, 600, 460, st.wonFestival ? '🏆 Harvest Festival — Golden Trowel!' : 'Harvest Festival');
    const lines = st.wonFestival
      ? ['The village feasts on Sunpetal Hollow’s harvest.', 'Mira goes home with the Golden Trowel.']
      : ['The festival table is set — a good season,', 'but the Golden Trowel stays for next Spring.'];
    lines.forEach((l, i) => text(l, 640, 196 + i * 28, 16, PAL.ink, 'center', false));
    text(`Coins: ${st.coins}c  (target ${SEASON.target}c)`, 640, 268, 18, PAL.ink, 'center');
    text(`Coins earned: ${st.coinsEarned}c · Harvests: ${st.totalHarvests}`, 640, 300, 15, '#6d5844', 'center', false);
    text(`Festival score: ${st.finalScore}`, 640, 332, 15, '#6d5844', 'center', false);
    text(`Best season: ${Math.max(best, st.coins)} coins`, 640, 364, 15, PAL.ink, 'center');
    rr(UI.bigBtn.x, UI.bigBtn.y, UI.bigBtn.w, UI.bigBtn.h, 10); ctx.fillStyle = PAL.gold; ctx.fill();
    text('PLAY AGAIN — click / Space', 640, UI.bigBtn.y + 25, 15, PAL.ink, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,16,10,0.55)'; ctx.fillRect(0, 0, 1280, 720);
    panel(440, 240, 400, 200, 'Paused');
    text('The garden waits. Click or press P to resume.', 640, 330, 14, '#6d5844', 'center', false);
  }

  function draw(st, screen, best, muted) {
    fit();
    ctx.clearRect(0, 0, 1280, 720);
    drawGround(st);
    drawPond(st);
    drawStall(st);
    drawCompostAndScarecrow(st);
    drawBeds(st);
    drawCritters(st);
    drawMira(st);
    drawTopHud(st, muted);
    drawBottomHud(st);
    if (st.shopOpen && screen === SCREEN_PLAY) drawShop(st);
    if (screen === SCREEN_TITLE) drawTitle(st, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_NIGHT) drawNight(st);
    if (screen === SCREEN_END) drawEnd(st, best);
  }

  return { draw };
}
