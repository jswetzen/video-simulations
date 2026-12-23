---
name: simulate-video
description: Turn a narrated "simulation" video into a real, runnable simulation in this repo - extract the claims from the transcript, research feasible values with Consensus, build and sweep a model, and publish an interactive page. Use when given a video link or transcript to simulate, or when adding to or revising a simulation here.
---

# Simulate a video

The question is "what would this actually be like, and what does it depend on?", not "was the
video right?". `simulations/desert-vs-forest/` is the worked example.

## Rules

- **Label every rule and value**: *video*, *research* (with a link), *debated* (links on both
  sides) or *guess*. A guess is fine; an unlabelled guess is not.
- **Never tune the model until the story comes true**, and don't build the video's outcome into
  a rule. If a rule favours one side by construction, say so on the page and give it a control.
- **One run is an anecdote.** Every conclusion comes from at least 100 seeds per setting.
- Keep the video link and the extracted claims, not the transcript.

## Steps

1. **Claims.** Get the transcript (ask for it if it can't be fetched). List the starting
   conditions, the events and every number with its year. Separate what the video *sets up* from
   what it says *happened*: the first is input, the second is only for comparison.
2. **Rules.** Write the few mechanisms that could decide the outcome, before looking up numbers.
   List the values each one needs.
3. **Research with Consensus** (the `search` tool of the Consensus connector).
   - One search per mechanism, phrased as a topic in academic terms. Add no filters.
   - Send searches one at a time; parallel ones hit the rate limit. On a limit, wait 30 seconds.
   - Search the mechanism as well as the number: "does X cause Y" is often disputed, which makes
     it *debated* and a good slider.
   - Look for a range and for the paper that disagrees. Take a value only from text you have
     read; an abstract that merely mentions the topic is not a source for a number.
   - Link the paper's Consensus URL without its `utm_source` part.
   - Without Consensus, use web search and say so. Never cite from memory.
4. **Model.** Python with Mesa, in `simulations/<slug>/`. Seeded, parameters as arguments,
   features that can be switched off one by one.
5. **Sweep.** Vary the guessed and debated values over their plausible range and save the table
   next to the model. Report which values flip the outcome and which don't matter. Check at more
   than one point in time: an early lead can reverse.
6. **Page.** `simulations/<slug>/index.html`, sharing the root `style.css`: sliders for what
   matters, one run with an animated playback (`scene.js`), 100 runs, the video's claims beside the model's, the sweep, and the table of
   sources. The playback only draws what
   the model computes, and says which parts are just for show. Settings live in the URL so a link reproduces them. Plain HTML and JavaScript, no
   build step. Copy the GoatCounter visitor-count script line from the root `index.html`, just before `</body>`.
7. **Check.** If the model is ported to JavaScript, compare it with the Python sweep over many
   runs (`compare-grid.mjs`). Open the page at desktop and phone width, light and dark.
8. **Publish.** Add it to the root `index.html` and `README.md`. Draft a video comment for the
   user to post themselves: friendly, what the model shows, that it rests on assumptions, and the
   link. For example: "I built one way to test this, with the assumptions shown: <link>".
