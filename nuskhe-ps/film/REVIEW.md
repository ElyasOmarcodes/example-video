# Review — Hindukush Ghag: «نسخې» (vertical 1080×1920, 268.4 s)

## How it was checked
- `hyperframes check`: 0 errors. The one overlap error (the s07 «تکرار» echo) is intentional and is marked
  `data-layout-allow-overlap`. Warnings that remain are accepted:
  - safe-zone warnings for headings and the house caption bar, which follows the Hindukush layout;
  - repeated cut-out images across scenes;
  - one dense root track.
- Snapshot contact sheets were taken of every scene (s00–s27) at the key beats. Each one was looked at and fixed where needed:
  - **Empty areas filled:** s13, s16, s17, s18, s21, s22, s25.
  - **Motion fixes:** the s15 chair entry; tears that did not animate (decimal polygons); shakes that reset a pose.
- **Sound:** one pre-mixed track at −14 LUFS integrated, −1.5 dBTP.
  - The music bed (Mixkit "Echoes") sits about 13 dB under the voice and ducks while the narrator speaks.
  - Effects are Mixkit recordings, placed from the motion kit's own cue registry (`tools/cues.mjs` → `data/cues.json`), so each sound lands on its action.

## Known limits
- The thumbnail strap at 0–2.1 s holds a little under the reading floor; it is the cover frame and the line is read again in s02.
