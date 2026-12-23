// Browser port of tribes3.py with every feature switched on (level=6).
// The random numbers differ from Python's, so compare many runs, not single seeds:
// node compare-grid.mjs checks this file against full.txt.

const TECHS = [ // name, chance per person-year, prerequisite, raw material, solves the desert's water problem
  ["farming", 4e-4, null, null, 1], ["records", 1e-4, "farming", null, 1],
  ["calendar", 1e-4, "records", null, 1], ["kiln", 6e-5, "farming", "wood", 0],
  ["smelting", 6e-5, "kiln", "ore", 0], ["bronze", 1e-4, "smelting", "ore", 0],
  ["iron", 2e-5, "bronze", "wood", 0],
];
export const YEARS = 1000;
export const DEFAULTS = { farmRatio: 1.5, saltMax: 0.4, birth: 0.04, necessity: 4 };

function rng(seed) { // mulberry32
  let a = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulate(seed, { farmRatio, saltMax, birth, necessity } = DEFAULTS) {
  const rand = rng(seed);
  const binomial = (n, p) => { let c = 0; while (n-- > 0) if (rand() < p) c++; return c; };
  const tribe = (name, land, farm, scarcity, material) => ({
    name, land, farm, scarcity, material, homes: [20], known: {}, pop: 20, k: land, damage: 0, salt: 0, history: [20],
  });
  const f = tribe("forest", 400, 3, 0, "wood"), d = tribe("desert", 80, 15 * farmRatio, 1, "ore");
  const events = [], salt = [0], damage = [0], dry = [false];
  let contact = false, quarrel = 0, drought = 0;

  const count = (t) => { t.pop = 0; for (const s of t.homes) t.pop += s; };
  const shrink = (t, keep) => { t.homes = t.homes.map((s) => Math.max(1, Math.floor(s * keep))); };
  const capacity = (t) => {
    let k = t.land;
    if (t.known.farming) k *= t.farm;
    if (t.known.calendar) k *= 1.15;
    if (t.known.bronze) k *= 1.4;
    if (t.known.iron) k *= 1.6;
    k *= (1 - t.damage) * (1 - t.salt);
    if (contact && !quarrel) k *= 1.12;
    if (drought) k *= 1 - (t === f ? 0.35 : 0.2) / (t.known.calendar ? 2 : 1);
    return k;
  };
  const live = (t) => {
    const death = Math.min(0.9, 0.02 + (0.02 * t.pop) / t.k), next = [];
    for (let s of t.homes) {
      s += binomial(s, birth) - binomial(s, death);
      if (s > 30) { const half = Math.floor(s / 2); next.push(half); s -= half; }
      if (s > 0) next.push(s);
    }
    t.homes = next;
  };

  for (let year = 1; year <= YEARS; year++) {
    if (drought) drought--;
    f.k = capacity(f); d.k = capacity(d);
    dry.push(drought > 0);
    if (rand() < 0.02) drought = 3 + Math.floor(rand() * 8);
    if (d.known.farming) d.salt += 0.0035 * (saltMax - d.salt);
    live(f); live(d); count(f); count(d);

    for (const t of [f, d]) if (rand() < (t.pop / 300000) * (contact ? 2 : 1)) {
      shrink(t, 0.75);
      events.push({ year, who: t.name, what: "disease" });
    }
    if (contact) {
      const cf = f.pop / f.k, cd = d.pop / d.k, [src, dst] = cf > cd ? [f, d] : [d, f], stay = [];
      for (const s of src.homes) (rand() < 0.02 * Math.abs(cf - cd) ? dst.homes : stay).push(s);
      src.homes = stay;
    }
    if (!contact && rand() < 0.01) { contact = true; events.push({ year, who: "both", what: "contact" }); }
    quarrel = Math.max(0, quarrel - 1);

    for (const [t, other] of [[f, d], [d, f]]) for (const [tech, p, need, material, water] of TECHS) {
      if (t.known[tech] || (need && !t.known[need])) continue;
      if (material && material !== t.material && !contact) continue;
      const chance = p * t.pop * (1 + necessity * t.scarcity * water) + (contact && other.known[tech] ? 0.02 : 0);
      if (rand() < chance) { t.known[tech] = year; events.push({ year, who: t.name, what: tech }); }
    }

    f.damage *= 0.99;
    if (contact && f.pop > d.pop && d.known.bronze && !f.known.bronze && rand() < 0.01) {
      quarrel = 20;
      const held = rand() < 0.7;
      if (held) { shrink(f, 0.85); if (rand() < 0.5) f.damage = 0.5; } else shrink(d, 0.6);
      events.push({ year, who: "both", what: held ? "war (forest army beaten)" : "war (desert loses)" });
    }
    count(f); count(d);
    f.history.push(f.pop); d.history.push(d.pop);
    salt.push(d.salt); damage.push(f.damage);
  }
  return { forest: f.history, desert: d.history, salt, damage, dry, events, known: { forest: f.known, desert: d.known } };
}
