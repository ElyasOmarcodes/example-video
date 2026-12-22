---
name: bunyan-motion
description: Make motion graphics for the BunyanCode (بنیان کوډ) brand in the cursor-led style - a luminous pointer performs every action over dark, thin-line interfaces and glass 3D art, with Pashto kinetic type and beat-timed sound. Use for any BunyanCode film, reel or ad, or when the owner asks for "د فاست آموزش سټایل" / the cursor-led look again.
---

# BunyanCode motion

Working example and starting point: `bunyan-ps/` (102 s, 1920×1080, 60 fps, HyperFrames 0.10.40). Copy the folder, keep `film/assets/js/kit.js`
and `film/assets/css/bk.css`, change `data/timeline.json` and the scenes in `film/compositions/`.

## Brand
- Colours: mint `#0FE8B3`, green `#00A865` / `#009458`, navy `#013543`, base `#02131A`, pale `#9DF5DC`. Second pointer ("تاسو") `#78E5FF`. Red `#FF4866` only for a threat or a fault that then gets fixed.
- The mark is in `BK.mark()` as vector facets; the wordmark is `assets/img/word.png`. Site: `bunyan.codes`. Tagline: کلک بنسټ، هوښیار کوډ.
- Type: Al-Quds for Pashto (900 titles, 700–800 the rest), Manrope for English, JetBrains Mono for code and small labels.
- The motif is the brick with cut corners (bunyan = foundation): background wall, bullets, name plates.
- Art: the owner's clean glass renders (`assets/img/h_*.jpg`). Never crop a finished poster; ask for, or fetch, the clean version.
- Every word on screen comes from the owner's posters or script. Skeleton bars stand in for anything else; no invented figures.

## Style rules
- The pointer causes everything: arrive → press (scale .83) → ring and flare → the thing happens on the same frame. Its name tag flips near the right edge and must never sit on text.
- One idea per service, 8 s: art plate or interface → 5 actions, each matched to one bullet → a camera whip or push into the next service. No two services share the same interface or the same exit.
- Caption in a bottom corner, alternating sides: English kicker, heavy Pashto title, the current point, and the previous one dimmed below it. Tech chips run along the top centre.
- Camera moves carry velocity blur. `.cam` stays flat: 3D goes on single elements (`transformPerspective`), or panels cut through each other.
- Timing sits on the music: 120 BPM, so a beat is .5 s and scenes start on whole seconds.
- Soft brick wall in the background, no floating circles, never a still frame.

## Pipeline (from the project folder)
1. `python3 tools/build.py <lucide-static/icons>` writes `film/index.html`, `data.js`, `icons.js`.
2. `OUT=<dir> tools/snap.sh <name> <t,t,…>` makes contact sheets; look at every scene, then `npx hyperframes@0.10.40 check --json` in `film/`.
3. `node tools/cues.mjs` logs every action; `python3 tools/sound.py` lays a Mixkit recording on each and masters to −14 LUFS. Rerun both after any timing change.
4. `npx hyperframes@0.10.40 render -q delivery -f 60 -w 4 -o ../out/<name>.mp4` in `film/`, in one pass.
5. `tools/handbrake.sh IN OUT`: H.264 8-bit, RF 18. Then the cover image and a full decode check.
