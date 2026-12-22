// Checks model.js against the Python results in full.txt.  Run: node compare-grid.mjs [runs]
import { readFileSync } from "node:fs";
import { simulate } from "./model.js";

const runs = Number(process.argv[2] ?? 100);
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
let worstZ = 0, worstMedian = 0, sumZ2 = 0, n = 0;
for (const line of readFileSync(new URL("full.txt", import.meta.url), "utf8").trim().split("\n").slice(1)) {
  const [growth, salt, ratio, w4, w10, f100, d100, f1000, d1000] = line.replace("%", "").match(/[\d.]+/g).map(Number);
  const out = Array.from({ length: runs }, (_, i) => simulate(i, { farmRatio: ratio, saltMax: salt, birth: growth === 2 ? 0.04 : 0.03, necessity: 4 }));
  const wins = [400, 1000].map((y) => out.filter((r) => r.desert[y] > r.forest[y]).length / runs);
  const zs = [w4, w10].map((w, i) => {
    const p = (w + wins[i] * runs + 1) / (100 + runs + 2);
    return (wins[i] - w / 100) / Math.sqrt(p * (1 - p) * (1 / 100 + 1 / runs));
  });
  const meds = [["forest", 100, f100], ["desert", 100, d100], ["forest", 1000, f1000], ["desert", 1000, d1000]]
    .map(([t, y, py]) => { const js = median(out.map((r) => r[t][y])); return [js, js / py - 1]; });
  for (const z of zs) { worstZ = Math.max(worstZ, Math.abs(z)); sumZ2 += z * z; n++; }
  for (const [, e] of meds) worstMedian = Math.max(worstMedian, Math.abs(e));
  console.log(line, "| js", wins.map((w) => (100 * w).toFixed(0).padStart(3)).join(" "), "|", meds.map(([m]) => String(m).padStart(4)).join(" "));
}
console.log(`worst win-share z ${worstZ.toFixed(2)}, rms z ${Math.sqrt(sumZ2 / n).toFixed(2)}, worst median difference ${(100 * worstMedian).toFixed(1)}%`);
process.exitCode = worstZ > 4 || worstMedian > 0.15 ? 1 : 0;
