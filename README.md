# 🌍 I ACTUALLY Simulated It 🧪

**20 people in a forest 🌲. 20 people in a desert 🏜️. 1,000 years. Who ends up on top?**

You've seen the videos. They tell a great story. But what happens when you *really* run it, with
births, deaths, droughts, salt and luck, and then run it **3,000 times**? 👀

## ▶️ [RUN IT YOURSELF, right in your browser](https://jswetzen.github.io/video-simulations/)

No install. Move a slider, rewrite history. 🎚️

---

## 🏜️🆚🌲 Episode 1: Desert vs. Forest

🎮 **[Play the simulation](https://jswetzen.github.io/video-simulations/simulations/desert-vs-forest/)**
📺 Inspired by [I Simulated a Civilization in a Desert vs. Forest for 1,000 Years](https://www.youtube.com/watch?v=tg8Yi4vVndw)

**What's inside:**

- 🎬 Playback: watch huts spread, fields turn white and forests burn, year by year
- 👨‍👩‍👧 Households that grow, split, migrate and die out
- 💡 Inventions that build on each other: farming ➜ kiln ➜ smelting ➜ bronze ➜ iron
- 🌵 Droughts, 🦠 disease, 🤝 trade and ⚔️ war, none of them scripted
- 🧂 And one slow, silent killer: **salt**

### 🤯 The twist (spoilers!)

Irrigation lets the desert surge ahead. Then the salt builds up. In one scenario the desert was
bigger in **57 of 100** runs at year 400, and in only **2 of 100** by year 1000. 📉

So who wins? **It depends**, mostly on how much land the desert can irrigate and how much harvest
the salt takes. With plenty of land and no salt, the desert won **100 out of 100**. 🏆

---

## 🔬 Why this one is a real simulation

- 🎲 **Nobody writes the ending.** We set the rules; the outcome comes from running them.
- 🔁 **One run is an anecdote.** The results cover 30 scenarios with 100 runs each.
- 🏷️ **Assumptions on the table.** Each one is labelled as coming from the video, from research, debated, or a guess.
- 📚 **Real papers** on ancient growth rates, salty soils and invention, linked on the page.
- ♻️ **Reproducible.** Same code, same seeds, same numbers. Check us!

⚠️ **The fine print, because science:** many of the numbers are educated guesses, and this is a
simplified model, not a history of any real people. It shows what follows *if* the assumptions
hold. Don't like one? Change it and see what happens. That's the fun part. 😎

---

## 🛠️ Run it at home

🌐 The website, from the repository root:

```sh
uv run --no-project python -m http.server     # then open http://localhost:8000
```

🐍 The full experiment, from `simulations/desert-vs-forest/` (about three minutes each):

```sh
uv run --no-project --python 3.13 --with mesa==3.5.5 python tribes3.py   # reproduces full.txt
node compare-grid.mjs   # checks the browser version against the Python results
```

## 🎬 Make the next episode

Seen a "simulation" video that deserves a real one? Open this repo in Claude Code and give the
[`simulate-video`](.claude/skills/simulate-video/SKILL.md) skill a link or transcript. It pulls out
the claims, digs up the research, builds the model and lets the results fall where they may. 🎲

⭐ **Star the repo** if you like your simulations simulated!

## 📄 License

[MIT](LICENSE). Use it, change it, build on it.
