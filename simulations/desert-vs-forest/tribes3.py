"""Forest vs desert, version 2. ALL numbers are assumptions, not data.
Features are added cumulatively; run: python tribes2.py"""
import warnings; warnings.filterwarnings("ignore")
from multiprocessing import Pool
import mesa

STEPS = ["base", "salt", "drought", "disease", "migration", "trade", "recombine"]
# name: (chance per person-year, prerequisites, raw material needed, solves desert's water problem)
SIMPLE = {"farming": (4e-4, [], None, False), "calendar": (5e-5, ["farming"], None, False),
          "bronze": (4e-5, ["farming"], "contact", False), "iron": (1e-5, ["bronze"], "contact", False)}
PARTS = {"farming": (4e-4, [], None, True), "records": (1e-4, ["farming"], None, True),
         "calendar": (1e-4, ["records"], None, True), "kiln": (6e-5, ["farming"], "wood", False),
         "smelting": (6e-5, ["kiln"], "ore", False), "bronze": (1e-4, ["smelting"], "ore", False),
         "iron": (2e-5, ["bronze"], "wood", False)}

class Household(mesa.Agent):
    def __init__(self, model, tribe, size):
        super().__init__(model)
        self.tribe, self.size = tribe, size

    def step(self):
        t, r = self.tribe, self.random
        births = r.binomialvariate(self.size, self.model.birth)
        death = min(0.9, 0.020 + 0.020 * t.pop / t.k)
        self.size += births - r.binomialvariate(self.size, death)
        if self.size > 30:
            Household(self.model, t, self.size // 2)
            self.size -= self.size // 2
        if self.size <= 0:
            self.remove()

class Tribe:
    def __init__(self, name, land, farm, scarcity, materials):
        self.name, self.land, self.farm = name, land, farm
        self.scarcity, self.materials = scarcity, materials
        self.known, self.year = set(), {}
        self.pop, self.k, self.damage, self.salt, self.drought = 20, land, 0.0, 0.0, 0

class World(mesa.Model):
    def __init__(self, seed, level=0, irrigation=1.0, necessity=4.0, farm_ratio=0.6, salt_max=0.65, birth=0.040):
        super().__init__(seed=seed)
        self.salt_max, self.birth = salt_max, birth
        self.on = set(STEPS[1:level + 1])
        self.necessity, self.contact, self.year, self.quarrel = necessity, False, 0, 0
        self.forest = Tribe("forest", 400, 3.0, 0.0, {"wood"})
        self.desert = Tribe("desert", 80, 15.0 * farm_ratio, 1.0, {"ore"})
        for t in (self.forest, self.desert):
            Household(self, t, 20)

    def capacity(self, t):
        k = t.land
        if "farming" in t.known: k *= t.farm
        if "calendar" in t.known: k *= 1.15
        if "bronze" in t.known: k *= 1.4
        if "iron" in t.known: k *= 1.6
        k *= 1 - t.damage
        if "salt" in self.on: k *= 1 - t.salt
        if "trade" in self.on and self.contact and not self.quarrel: k *= 1.12
        if t.drought:
            hit = 0.35 if t is self.forest else 0.20   # rain-fed vs spring-fed
            if "calendar" in t.known: hit /= 2          # storing for bad years
            k *= 1 - hit
        return k

    def count(self):
        for t in (self.forest, self.desert):
            t.pop = 0
        for h in self.agents:
            h.tribe.pop += h.size

    def shrink(self, t, keep):
        for h in self.agents:
            if h.tribe is t: h.size = max(1, int(h.size * keep))

    def invent(self):
        r = self.random
        table = PARTS if "recombine" in self.on else SIMPLE
        f, d = self.forest, self.desert
        for t, other in ((f, d), (d, f)):
            for tech, (p, need, mat, water) in table.items():
                if tech in t.known or any(n not in t.known for n in need):
                    continue
                if mat == "contact" and not self.contact: continue
                if mat in ("wood", "ore") and mat not in t.materials and not self.contact: continue
                if "recombine" in self.on:   # hardship helps only with the problem at hand
                    boost = 1 + self.necessity * t.scarcity * water
                else:
                    boost = 1 + self.necessity * t.scarcity
                chance = p * t.pop * boost
                if self.contact and tech in other.known: chance += 0.02
                if r.random() < chance:
                    t.known.add(tech)
                    t.year[tech] = self.year

    def step(self):
        r, f, d = self.random, self.forest, self.desert
        self.year += 1
        for t in (f, d):
            if "drought" in self.on:
                if t.drought: t.drought -= 1
            t.k = self.capacity(t)
        if "drought" in self.on and r.random() < 0.02:
            f.drought = d.drought = r.randint(3, 10)    # same sky for both
        if "salt" in self.on and "farming" in d.known:
            d.salt += 0.0035 * (self.salt_max - d.salt)  # ~45% lost after 300 y if max is 0.7
        self.agents.shuffle_do("step")
        self.count()
        if "disease" in self.on:
            for t in (f, d):
                if r.random() < t.pop / 300000 * (2 if self.contact else 1):
                    self.shrink(t, 0.75)
        if "migration" in self.on and self.contact:
            cf, cd = f.pop / f.k, d.pop / d.k
            src, dst = (f, d) if cf > cd else (d, f)
            for h in list(self.agents):
                if h.tribe is src and r.random() < 0.02 * abs(cf - cd):
                    h.tribe = dst
        self.contact = self.contact or r.random() < 0.01
        self.quarrel = max(0, self.quarrel - 1)
        self.invent()
        f.damage *= 0.99
        if (self.contact and f.pop > d.pop and "bronze" in d.known
                and "bronze" not in f.known and r.random() < 0.01):
            self.quarrel = 20
            if r.random() < 0.7:
                self.shrink(f, 0.85)
                if r.random() < 0.5: f.damage = 0.5
            else:
                self.shrink(d, 0.6)
        self.count()


def run(kw):
    seed = kw.pop("seed")
    w = World(seed, level=6, **kw)
    snap = {}
    for year in range(1, 1001):
        w.step()
        if year in (100, 400, 1000):
            snap[year] = (w.forest.pop, w.desert.pop)
    return snap

def med(xs):
    xs = sorted(xs)
    return xs[len(xs) // 2]

N = 100
if __name__ == "__main__":
    with Pool() as pool:
        print("growth salt_loss farm_ratio | wins400 wins1000 | median y100 f d | y1000 f d", flush=True)
        for birth, g in ((0.040, "2%"), (0.030, "1%")):
            for salt in (0.0, 0.4, 0.7):
                for ratio in (0.6, 1.0, 1.5, 2.0, 3.0):
                    res = pool.map(run, [dict(seed=i, birth=birth, salt_max=salt, farm_ratio=ratio) for i in range(N)], chunksize=2)
                    w4 = sum(x[400][1] > x[400][0] for x in res)
                    w10 = sum(x[1000][1] > x[1000][0] for x in res)
                    m = [med(x[y][i] for x in res) for y in (100, 1000) for i in (0, 1)]
                    print(f"{g} {salt:.1f} {ratio:.1f} | {w4:3d} {w10:3d} | {m[0]:4d} {m[1]:4d} | {m[2]:5d} {m[3]:5d}", flush=True)
