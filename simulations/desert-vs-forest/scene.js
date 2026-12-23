// Plays back one finished run. Everything shown is read from the result of simulate();
// only the positions of huts, trees and the road are made up.
import { YEARS } from "./model.js";

const PEOPLE_PER_HUT = 10;
const TECHS = { farming: "🌾", records: "📜", calendar: "📅", kiln: "🏺", smelting: "🔥", bronze: "🗡️", iron: "⚒️" };
const $ = (id) => document.getElementById(id);
const huts = (people) => Math.ceil(people / PEOPLE_PER_HUT);
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, Math.max(0, t)))).join()})`;
const noise = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

const WHEAT = [222, 196, 88], GREEN = [122, 174, 82], SALT = [250, 248, 242], PARCHED = [158, 116, 66];

// Turns a run into dated, readable news, adding droughts and salt levels to the model's own events.
function newsFrom(run) {
  const news = run.events.map(({ year, who, what }) => {
    if (what === "contact") return [year, "🤝 The tribes meet and start trading"];
    if (what === "disease") return [year, `🦠 Disease kills a quarter of the ${who} tribe`];
    if (what.startsWith("war (forest")) return [year, `⚔️ The forest attacks and is beaten back${run.damage[year] > 0.45 ? ". 🔥 The forest burns" : ""}. Trade stops`];
    if (what.startsWith("war")) return [year, "⚔️ The forest attacks and the desert loses 40% of its people. Trade stops"];
    return [year, `${TECHS[what]} The ${who} gets ${what === "calendar" || what === "kiln" ? "the " : ""}${what}`];
  });
  for (let y = 1; y <= YEARS; y++) {
    if (run.dry[y] && !run.dry[y - 1]) {
      let end = y;
      while (run.dry[end + 1]) end++;
      const n = end - y + 1;
      news.push([y, `☀️ Drought: ${n} dry year${n > 1 ? "s" : ""}`]);
    }
    const tenth = Math.floor(run.salt[y] * 10 + 1e-9);
    if (tenth > Math.floor(run.salt[y - 1] * 10 + 1e-9)) news.push([y, `🧂 Salt now takes ${tenth * 10}% of the desert's harvest`]);
  }
  return news.sort((a, b) => a[0] - b[0]);
}

export function createPlayer(onYear) {
  const canvas = $("scene"), ctx = canvas.getContext("2d");
  let run, news = [], contactYear = Infinity, wars = [], time = 0, playing = false, last = 0;
  let W = 0, H = 0, cell = 20, slots = { forest: [], desert: [] };

  // Building plots for each side, nearest the village centre first.
  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = W * ratio; canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const most = Math.max(huts(Math.max(...run.forest)), huts(Math.max(...run.desert)));
    const half = W / 2;
    cell = Math.min(30, Math.sqrt((half * H) / (most * 1.25 + 12)));
    const cols = Math.max(1, Math.floor(half / cell)), rows = Math.ceil(H / cell), cw = half / cols, ch = H / rows;
    for (const side of ["forest", "desert"]) {
      const list = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, dx = (c + 0.5) * cw - half / 2, dy = (r + 0.5) * ch - H / 2;
        list.push({ i, x: (side === "desert" ? half : 0) + c * cw, y: r * ch, w: cw, h: ch, far: Math.hypot(dx, dy) + noise(i, 1) * cell * 2.5, centre: Math.hypot(dx, dy) });
      }
      // The desert's plots leave room for the spring in the middle.
      slots[side] = list.filter((s) => side === "forest" || s.centre > cell * 1.5).sort((a, b) => a.far - b.far);
    }
  }

  const shape = (color, points) => {
    ctx.fillStyle = color; ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  };
  function hut(s) {
    const u = cell * 0.3, x = s.x + s.w / 2, y = s.y + s.h * 0.62;
    ctx.fillStyle = "#f3e6ca"; ctx.fillRect(x - u * 0.8, y - u * 0.5, u * 1.6, u * 1.2);
    shape("#7a3b1d", [[x - u * 1.15, y - u * 0.4], [x, y - u * 1.6], [x + u * 1.15, y - u * 0.4]]);
  }
  function tree(s, burnt) {
    const u = cell * (0.34 + noise(s.i, 2) * 0.14), x = s.x + s.w * (0.3 + noise(s.i, 3) * 0.4), y = s.y + s.h * 0.85;
    if (burnt) { ctx.fillStyle = "#2b2320"; ctx.fillRect(x - u * 0.12, y - u * 1.5, u * 0.24, u * 1.5); return; }
    ctx.fillStyle = "#5b4028"; ctx.fillRect(x - u * 0.12, y - u * 0.5, u * 0.24, u * 0.5);
    shape(noise(s.i, 4) > 0.5 ? "#2c6a40" : "#377a4b", [[x - u * 0.8, y - u * 0.4], [x, y - u * 2.2], [x + u * 0.8, y - u * 0.4]]);
  }
  function wild(s) { // open desert: mostly sand, some ripples and a few cacti
    const n = noise(s.i, 5), x = s.x + s.w / 2, y = s.y + s.h / 2, u = cell * 0.3;
    if (n > 0.93) {
      ctx.fillStyle = "#5c8a4c";
      ctx.fillRect(x - u * 0.25, y - u * 1.2, u * 0.5, u * 2.4);
      ctx.fillRect(x - u, y, u * 2, u * 0.35);
      ctx.fillRect(x - u, y - u * 0.7, u * 0.35, u); ctx.fillRect(x + u * 0.65, y - u * 0.9, u * 0.35, u * 1.2);
    } else if (n > 0.6) {
      ctx.strokeStyle = "#cfb27a"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y + u, u * 1.2, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    }
  }

  function draw() {
    const year = Math.floor(time), half = W / 2, dry = run.dry[year], salt = run.salt[year], damage = run.damage[year];
    ctx.fillStyle = dry ? "#a3a163" : "#86ab6c"; ctx.fillRect(0, 0, half, H);
    ctx.fillStyle = dry ? "#e8c37e" : "#e7d09c"; ctx.fillRect(half, 0, half, H);
    const field = {
      forest: dry ? mix(WHEAT, PARCHED, 0.6) : mix(WHEAT, PARCHED, 0),
      desert: dry ? mix(GREEN, PARCHED, 0.6) : mix(GREEN, SALT, salt / 0.45),
    };
    const trading = year >= contactYear, atWar = wars.some((w) => year >= w && year < w + 20);

    for (const side of ["forest", "desert"]) {
      const lived = huts(run[side][year]), farms = run.known[side].farming <= year;
      slots[side].forEach((s, n) => {
        if (n >= lived) return void (side === "desert" ? wild(s) : tree(s, noise(s.i, 6) < damage));
        if (farms) { ctx.fillStyle = field[side]; ctx.fillRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2); }
        hut(s);
      });
    }
    // The spring.
    ctx.fillStyle = "#6f9a55"; ctx.beginPath(); ctx.ellipse(W * 0.75, H / 2, cell * 1.35, cell, 0, 0, 7); ctx.fill();
    ctx.fillStyle = dry ? "#7fa9b0" : "#4a9cc4"; ctx.beginPath(); ctx.ellipse(W * 0.75, H / 2, cell * (dry ? 0.7 : 1), cell * (dry ? 0.45 : 0.7), 0, 0, 7); ctx.fill();

    if (trading) {
      const a = W * 0.25, b = W * 0.75 - cell * 1.3, y = H / 2;
      ctx.strokeStyle = "#8b6b43"; ctx.lineWidth = Math.max(3, cell * 0.3); ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.stroke();
      if (atWar) {
        ctx.font = `${Math.max(20, cell * 1.6)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("⚔️", half, y);
      } else for (let i = 0; i < 6; i++) { // salt and ore one way, wood the other
        const p = (time * 0.04 + i / 6) % 1, east = i % 2;
        ctx.fillStyle = east ? "#5b4028" : "#ffffff"; ctx.strokeStyle = "#3a2a18"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(a + (b - a) * (east ? p : 1 - p), y, Math.max(3, cell * 0.2), 0, 7); ctx.fill(); ctx.stroke();
      }
    }
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(half - 1, 0, 2, H);
    if (dry) {
      ctx.font = "24px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = "#000"; ctx.fillText("☀️", half, 8);
    }
  }

  let shown = -1;
  function show() {
    draw();
    const year = Math.floor(time);
    if (year === shown) return;
    shown = year;
    $("year").value = year; $("o-year").textContent = `Year ${year}`;
    for (const side of ["forest", "desert"]) {
      $(`pop-${side}`).textContent = run[side][year].toLocaleString("en-US");
      for (const li of $(`techs-${side}`).children) li.classList.toggle("known", run.known[side][li.dataset.tech] <= year);
    }
    const past = news.filter(([y]) => y <= year).slice(-3).reverse();
    $("news").replaceChildren(...(past.length ? past : [[0, "🏕️ 20 people settle on each side"]]).map(([y, text]) =>
      Object.assign(document.createElement("li"), { textContent: `Year ${y}: ${text}` })));
    onYear(year);
  }
  function setPlaying(on) {
    playing = on;
    $("play").textContent = on ? "⏸ Pause" : time >= YEARS ? "↻ Replay" : "▶ Play";
    if (on) { last = performance.now(); requestAnimationFrame(tick); }
  }
  function tick(now) {
    if (!playing) return;
    // Cap the step so a tab that was in the background doesn't jump ahead.
    time = Math.min(YEARS, time + (Math.min(100, Math.max(0, now - last)) / 1000) * Number($("speed").value));
    last = now;
    show();
    if (time >= YEARS) setPlaying(false); else requestAnimationFrame(tick);
  }
  const seek = (year) => { time = year; if (run) show(); if (!playing) setPlaying(false); };

  for (const side of ["forest", "desert"]) $(`techs-${side}`).append(...Object.entries(TECHS).map(([tech, icon]) => {
    const li = Object.assign(document.createElement("li"), { textContent: `${icon} ${tech}` });
    li.dataset.tech = tech;
    return li;
  }));
  $("play").onclick = () => { if (!playing && time >= YEARS) time = 0; setPlaying(!playing); };
  $("year").addEventListener("input", (e) => seek(Number(e.target.value)));
  new ResizeObserver(() => { if (run && canvas.clientWidth !== W) { layout(); draw(); } }).observe(canvas);

  return {
    seek,
    year: () => Math.floor(time),
    load(next) {
      run = next; news = newsFrom(run); shown = -1;
      contactYear = run.events.find((e) => e.what === "contact")?.year ?? Infinity;
      wars = run.events.filter((e) => e.what.startsWith("war")).map((e) => e.year);
      layout(); show();
    },
  };
}
