import { simulate, DEFAULTS, YEARS } from "./model.js";
import { createPlayer } from "./scene.js";

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const FORMAT = {
  farmRatio: (v) => `${v.toFixed(1)}×`, saltMax: (v) => `${Math.round(v * 100)}%`,
  birth: (v) => `${+((v - 0.02) * 100).toFixed(2)}%`, necessity: (v) => (v ? `${v + 1}×` : "none"),
};
const KEYS = Object.keys(DEFAULTS);
const state = { ...DEFAULTS, seed: 1 };
const heat = { year: 1000, growth: 2, rows: [] };
let current, batch = null, job = 0;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
function svg(tag, attrs, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}
function fill(table, head, rows, numeric = false) {
  const cls = (i) => (numeric && i ? "n" : "");
  table.replaceChildren(
    el("tr", {}, ...head.map((h, i) => el("th", { textContent: h, className: cls(i) }))),
    ...rows.map((r) => el("tr", {}, ...r.map((c, i) => el("td", { textContent: c, className: cls(i) })))));
}

// Line chart over years 0..1000 with a crosshair. series: [{name, color, values}]
function lineChart(host, { series, max, ticks, label, dots = [], reference, tip, onPick }) {
  const W = Math.max(280, host.clientWidth), H = 320, L = 44, R = series.length > 1 ? 64 : 16, T = 20, B = 28;
  const x = (year) => L + (year / YEARS) * (W - L - R), y = (v) => H - B - (v / max) * (H - T - B);
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, height: H, role: "img", tabindex: 0, "aria-label": label });
  for (const t of ticks) {
    root.append(svg("line", { class: t ? "gridline" : "axis", x1: L, x2: W - R, y1: y(t), y2: y(t) }),
      svg("text", { x: L - 8, y: y(t) + 4, "text-anchor": "end" }, fmt(t)));
  }
  for (const t of W < 480 ? [0, 500, 1000] : [0, 200, 400, 600, 800, 1000])
    root.append(svg("text", { x: x(t), y: H - 8, "text-anchor": "middle" }, t ? t : "Year 0"));
  if (reference) root.append(svg("line", { class: "ref", x1: L, x2: W - R, y1: y(reference.value), y2: y(reference.value) }),
    svg("text", { x: W - R, y: y(reference.value) - 6, "text-anchor": "end" }, reference.label));
  for (const s of series)
    root.append(svg("path", { class: "line", style: `stroke:${s.color}`, d: s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("") }));
  for (const p of dots) root.append(svg("circle", { class: "dot", style: `fill:${p.color}`, r: 5, cx: x(p.year), cy: y(p.value) }));
  // End labels only when the lines finish far enough apart to tell them apart.
  if (series.length > 1 && Math.abs(y(series[0].values[YEARS]) - y(series[1].values[YEARS])) > 16)
    for (const s of series) root.append(svg("text", { class: "end", x: W - R + 8, y: y(s.values[YEARS]) + 4 }, s.name));

  const cross = svg("line", { class: "cross", y1: T, y2: H - B, visibility: "hidden" });
  const playhead = svg("line", { class: "playhead", y1: T, y2: H - B, visibility: "hidden" });
  root.append(playhead, cross);
  const box = el("div", { className: "tip", hidden: true });
  let year = YEARS / 2;
  const show = (next) => {
    year = Math.min(YEARS, Math.max(0, next));
    cross.setAttribute("x1", x(year)); cross.setAttribute("x2", x(year)); cross.setAttribute("visibility", "visible");
    box.replaceChildren(el("b", { textContent: `Year ${year}` }), ...tip(year));
    box.hidden = false;
    const left = x(year) > W / 2 ? x(year) - box.offsetWidth - 12 : x(year) + 12;
    box.style.left = `${Math.min(W - box.offsetWidth, Math.max(0, left))}px`;
  };
  const hide = () => { box.hidden = true; cross.setAttribute("visibility", "hidden"); };
  const onPointer = (e) => show(Math.round(((e.clientX - root.getBoundingClientRect().left - L) / (W - L - R)) * YEARS));
  if (onPick) root.addEventListener("click", (e) => { onPointer(e); onPick(year); });
  root.addEventListener("pointermove", onPointer);
  root.addEventListener("pointerdown", onPointer);
  root.addEventListener("pointerleave", hide);
  root.addEventListener("focus", () => show(year));
  root.addEventListener("blur", hide);
  root.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -10, ArrowRight: 10 }[e.key];
    if (step) { e.preventDefault(); show(year + step); }
    if (e.key === "Enter" && onPick) onPick(year);
  });
  host.replaceChildren(root, box);
  return (at) => { playhead.setAttribute("x1", x(at)); playhead.setAttribute("x2", x(at)); playhead.setAttribute("visibility", "visible"); };
}
const row = (key, value, text) => el("div", {}, ...(key ? [el("i", { className: `key ${key}` })] : []), el("b", { textContent: value }), ` ${text}`);

const COLOR = { forest: "var(--forest)", desert: "var(--desert)" };
const NAME = { forest: "Forest", desert: "Desert", both: "Both" };
let movePlayhead = () => {};
const player = createPlayer((year) => movePlayhead(year));
const isInvention = (e) => e.who !== "both" && e.what !== "disease";

function drawHistory() {
  const top = Math.max(...current.forest, ...current.desert);
  const step = [100, 200, 500, 1000, 2000, 5000].find((s) => top / s <= 5) ?? 10000;
  const max = Math.ceil(top / step) * step;
  movePlayhead = lineChart($("history"), {
    onPick: player.seek,
    series: ["forest", "desert"].map((t) => ({ name: NAME[t], color: COLOR[t], values: current[t] })),
    max, ticks: Array.from({ length: max / step + 1 }, (_, i) => i * step),
    label: `Population over 1,000 years. At year 1000: forest ${fmt(current.forest[YEARS])}, desert ${fmt(current.desert[YEARS])}.`,
    dots: current.events.filter(isInvention).map((e) => ({ year: e.year, value: current[e.who][e.year], color: COLOR[e.who] })),
    tip: (year) => [
      row("forest", fmt(current.forest[year]), "forest"), row("desert", fmt(current.desert[year]), "desert"),
      ...current.events.filter((e) => Math.abs(e.year - year) <= 6).slice(0, 5)
        .map((e) => el("div", { textContent: `${e.year}: ${NAME[e.who].toLowerCase()}, ${e.what}` })),
    ],
  });
  movePlayhead(player.year());
  fill($("events"), ["Year", "Tribe", "Event"], current.events.map((e) => [e.year, NAME[e.who], e.what]));
  fill($("population"), ["Year", "Forest", "Desert"],
    Array.from({ length: 11 }, (_, i) => [i * 100, fmt(current.forest[i * 100]), fmt(current.desert[i * 100])]), true);
}

function drawClaims() {
  const pair = (y) => `${fmt(current.forest[y])} / ${fmt(current.desert[y])}`;
  const mid = (y) => (batch ? `${fmt(batch.median.forest[y])} / ${fmt(batch.median.desert[y])}` : "–");
  const tech = (name) => (current.known.desert[name] ? `year ${current.known.desert[name]}` : "never");
  const techMid = (name) => {
    if (!batch) return "–";
    const years = batch.tech[name];
    // The median counts runs where it never happens as later than all others.
    return years.length > 50 ? `year ${years.sort((a, b) => a - b)[50]}` : `never in ${100 - years.length} of 100`;
  };
  fill($("claims"), ["", "Video", "This run", "Middle of 100 runs"], [
    ["People, year 30", "60 / 15", pair(30), mid(30)],
    ["People, year 100", "310 / 90", pair(100), mid(100)],
    ["People, year 1000", "2,600 / 2,900", pair(1000), mid(1000)],
    ["Desert invents the calendar", "year 100", tech("calendar"), techMid("calendar")],
    ["Desert gets bronze", "year 260", tech("bronze"), techMid("bronze")],
    ["Desert gets iron", "year 700", tech("iron"), techMid("iron")],
  ]);
}

function drawBatch() {
  $("many-out").hidden = !batch;
  if (!batch) return;
  const stat = (value, label) => el("div", {}, el("b", { textContent: value }), el("span", { textContent: label }));
  $("stats").replaceChildren(
    stat(`${batch.wins[400]} of 100`, "desert bigger at year 400"),
    stat(`${batch.wins[1000]} of 100`, "desert bigger at year 1000"),
    stat(`${fmt(batch.median.forest[1000])} / ${fmt(batch.median.desert[1000])}`, "middle forest / desert population at year 1000"));
  lineChart($("share"), {
    series: [{ name: "Desert", color: COLOR.desert, values: batch.wins }], max: 100, ticks: [0, 25, 50, 75, 100],
    reference: { value: 50, label: "Even odds: 50" },
    label: `Runs out of 100 where the desert is bigger: ${batch.wins[400]} at year 400, ${batch.wins[1000]} at year 1000.`,
    tip: (year) => [row("desert", `${batch.wins[year]} of 100`, "desert bigger")],
  });
}

function drawHeat() {
  for (const b of $("heat-controls").children)
    b.setAttribute("aria-pressed", b.dataset.year ? +b.dataset.year === heat.year : +b.dataset.growth === heat.growth);
  const rows = heat.rows.filter((r) => r.growth === heat.growth);
  const ratios = [...new Set(rows.map((r) => r.ratio))], salts = [...new Set(rows.map((r) => r.salt))];
  $("heat").replaceChildren(
    el("tr", {}, el("th", { textContent: "Farm potential" }), ...ratios.map((r) => el("th", { scope: "col", textContent: `${r.toFixed(1)}×` }))),
    ...salts.map((salt) => el("tr", {}, el("th", { scope: "row", textContent: salt ? `Salt takes up to ${salt * 100}%` : "No salt" }), ...ratios.map((ratio) => {
      const wins = rows.find((r) => r.salt === salt && r.ratio === ratio)[heat.year];
      const birth = heat.growth === 2 ? 0.04 : 0.03;
      const b = el("button", { textContent: wins, title: `Desert bigger in ${wins} of 100 runs` });
      b.setAttribute("aria-label", `Farm potential ${ratio}, salt ${salt * 100}%: desert bigger in ${wins} of 100 runs. Load these settings.`);
      b.style.setProperty("--pole", wins > 50 ? "var(--desert)" : "var(--forest)");
      b.style.setProperty("--amt", Math.abs(wins - 50) / 50);
      b.classList.toggle("current", state.farmRatio === ratio && state.saltMax === salt && state.birth === birth && state.necessity === 4);
      b.onclick = () => { Object.assign(state, { farmRatio: ratio, saltMax: salt, birth, necessity: 4 }); settingsChanged(); };
      return el("td", {}, b);
    }))));
}

function update() {
  for (const k of KEYS) { $(k).value = state[k]; $(`o-${k}`).textContent = FORMAT[k](state[k]); }
  $("seed").textContent = `Run number ${state.seed}`;
  history.replaceState(null, "", `#${new URLSearchParams(state)}`);
  current = simulate(state.seed, state);
  player.load(current);
  drawHistory(); drawClaims();
}
function settingsChanged() {
  job++; batch = null; $("many").disabled = false; $("many").textContent = "Run 100 times";
  update(); drawBatch(); if (heat.rows.length) drawHeat();
}

function runMany() {
  const mine = ++job, runs = [], settings = { ...state };
  $("many").disabled = true;
  const chunk = () => {
    if (mine !== job) return;
    const until = performance.now() + 40;
    while (runs.length < 100 && performance.now() < until) runs.push(simulate(runs.length + 1, settings));
    $("many").textContent = `Running… ${runs.length} of 100`;
    if (runs.length < 100) return void setTimeout(chunk);
    const median = (t) => Object.fromEntries([30, 100, 1000].map((y) => [y, runs.map((r) => r[t][y]).sort((a, b) => a - b)[50]]));
    batch = {
      wins: Array.from({ length: YEARS + 1 }, (_, y) => runs.filter((r) => r.desert[y] > r.forest[y]).length),
      median: { forest: median("forest"), desert: median("desert") },
      tech: Object.fromEntries(["calendar", "bronze", "iron"].map((t) => [t, runs.map((r) => r.known.desert[t]).filter(Boolean)])),
    };
    $("many").disabled = false; $("many").textContent = "Run 100 times";
    drawBatch(); drawClaims();
  };
  chunk();
}

for (const [k, v] of new URLSearchParams(location.hash.slice(1))) {
  const n = Number(v), input = $(k);
  if (k === "seed" && Number.isInteger(n) && n > 0) state.seed = n;
  else if (KEYS.includes(k) && n >= +input.min && n <= +input.max) state[k] = n;
}
for (const k of KEYS) $(k).addEventListener("input", (e) => { state[k] = Number(e.target.value); settingsChanged(); });
$("again").onclick = () => { state.seed++; player.seek(0); update(); };
$("many").onclick = runMany;
$("heat-controls").onclick = (e) => {
  const { year, growth } = e.target.dataset;
  if (year) heat.year = +year;
  if (growth) heat.growth = +growth;
  if (heat.rows.length) drawHeat();
};
let width = 0;
new ResizeObserver(() => {
  if ($("history").clientWidth === width) return;
  width = $("history").clientWidth;
  drawHistory(); drawBatch();
}).observe($("history"));
update();

const text = await (await fetch("full.txt")).text();
heat.rows = text.trim().split("\n").slice(1).map((line) => {
  const [growth, salt, ratio, w400, w1000] = line.replace("%", "").match(/[\d.]+/g).map(Number);
  return { growth, salt, ratio, 400: w400, 1000: w1000 };
});
drawHeat();
