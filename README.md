# video-simulations

Real, runnable agent-based simulations of the scenarios told in "simulation"
videos. Each one links to its source video, compares the model with the video's
claims, and shows its assumptions and how the results vary with them.

## Simulations

| Folder | Source video |
| --- | --- |
| [`simulations/desert-vs-forest/`](simulations/desert-vs-forest/) | [I Simulated a Civilization in a Desert vs. Forest for 1,000 Years](https://www.youtube.com/watch?v=tg8Yi4vVndw) |

## Run it

The site is static and is served from the repository root:

    uv run --no-project python -m http.server     # then open http://localhost:8000

Desert vs. forest, from its folder:

    uv run --no-project --python 3.13 --with mesa==3.5.5 python tribes3.py   # reproduces full.txt
    node compare-grid.mjs                                                    # checks the browser port against it

Each takes about three minutes.

## Add another

Open the repo in Claude Code and use the `simulate-video` skill with a video
link or transcript. It uses the Consensus connector for research.
