# Hindukush — «په مقاومت جبهه کې تازه انشعاب» (Mansour)

Bright motion-graphics explainer (1080×1920, 30 fps) that follows the transitions of the reference studied in
`refs/hk-style2/STYLE.md` (kashida stretch with a camera pan, swoosh + tilt, diamond iris into a dark scene and
back, rubber stamps, dropping pillars, paper drop, frame-in-frame zoom, falling boxes, recap zoom-out), in a
Hindukush blue/navy palette on cool paper with a faint blue grid and a giant faded keyword.

- Narration: `audio/voice_orig.mp3` is the owner's file. Two duplicated reads were removed inside silences
  (30 ms crossfades) → `audio/voice.wav` (local) / `audio/voice.mp3` (320k copy). faster-whisper large-v3-turbo
  (`tools/transcribe.py`) → `tools/align.py` → `data/words.json`; the S2.d sentence that whisper skipped was
  re-timed from a separate pass and the waveform.
- `data/beats.txt` — every on-screen beat (anchor words + headline, words from the script only) →
  `tools/beats.py` → `data/timeline.json`.
- `web/` — one page whose `SIM.render(t)` is a pure function of time:
  `src/film.js` (background, giant keyword, HUD, headlines with a live kashida strip — ZWJ-joined tatweel run —
  and stretch / shrink-to-kicker exits, the caption bar written as it is read, the thumbnail opening frame,
  the logo sting, the Hindukush disc end card), `src/shots.js` (shots and camera moves with directional motion
  blur, the diamond iris), `src/fx.js` (self-drawing lines, pointer, stamp, pillars, boxes, checkbox, fracture,
  burst, balance scale, flip plates, flat icons), `src/scenes.js` (all 24 shots).
- Type: Al-Quds only. Thumbnail = first frame of the film (`thumb/thumbnail.png`) and the mp4 cover.
- Sound: `tools/cues.mjs` dumps the cue registry → `tools/sound.py`: voice + Mixkit "Vastness" bed (low,
  ducked) + Mixkit effects aligned on their peaks → −14 LUFS.
- Scenes are linked: every scene hands one object to the next (`bridge`/`bridgeLine` in `src/shots.js`, the links
  section at the end of `src/scenes.js`), placed from each shot's camera pose at the hand-over instant.
- Render: HyperFrames (`tools/hf_render.sh`): the same engine driven through the `hf-seek` protocol, BeginFrame
  capture in chrome-headless-shell, 4 workers feeding ONE streaming encoder — one continuous pass (~18 min for
  the film). `tools/capture.mjs` is the older single-browser path. Then the mix and the cover (thumbnail as
  attached picture) are muxed once, and a HandBrake H.265 copy is made with `tools/handbrake.sh`.
