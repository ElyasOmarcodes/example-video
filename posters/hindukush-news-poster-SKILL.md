---
name: hindukush-news-poster
description: Design a Hindukush Ghag (Voice of Hindukush) news-report poster (square 1440×1440) in Pashto, Persian (Dari) and English from a report text plus the owner's photos — an advanced Photoshop-style editorial composite, with a title-less copy. Use whenever the owner sends a report and images and asks for a design/poster/thumbnail.
---

# Hindukush Ghag news poster — skill

> Usable in any assistant (ChatGPT, Meta AI, Claude). Paste this whole file as the
> instructions, then send the report text(s) and the images.
> Reply to the owner in **Pashto**.

## 0. Inputs you get
- The report text (Pashto first; Persian and English usually follow).
- Photos: some are marked **for the background**, the rest are **subjects**
  (people, buildings, emblems, screenshots).
- The Hindukush Ghag logo (light version, for dark backgrounds).

## 1. Hard rules (never break)
1. **Only facts from the text.** No figure, date, count, name, place or quote on the image
   that is not in the report. Labels are short phrases taken from the text.
2. **Never fabricate a photoreal scene with real people** (e.g. a fake photo of a meeting).
   Real people appear only as their real photos — clean cut-outs or framed cards —
   clearly placed as an editorial collage. AI generation is only for **empty scenes
   without people** (a room, a street, a city, a building).
3. **Hindukush Ghag logo** is always present, top-right, about 250 px wide, with a soft dark shadow.
4. **Title at the bottom, centred**, two lines (English may take two or three).
   - Persian/Pashto titles are **kashida-justified** (tatweel ـ stretching inside words,
     never wider gaps between words) when the lines are close in length.
   - The key words of the title go in orange.
5. **Always deliver a title-less copy** of every design, so other-language titles can be added later.
6. **Each poster has a different layout** from the previous ones. Never reuse the last
   design's images, cards or composition.
7. **Source designs are style references only.** Never copy one; make the result more
   beautiful and more advanced.
8. Blur account parts (profile picture, name, handle) in any screenshot.
9. Don't waste generation credits: one or two background generations, then pick the best.

## 2. Visual system
| Token | Value |
|---|---|
| Canvas | 1440 × 1440 px (square) |
| Navy (base) | `#040b1c` / `#051449` |
| Hindukush blue (lines, glows) | `#3ea2ff`, light ring `rgba(150,195,255,.6)` |
| Accent orange / yellow | `#FFA412` (highlights, name tags, pins), `#EAA500` |
| Alert red | `#d62828` / `#ff2a2a` (danger, "refused", crosshair) |
| White | text |

**Fonts**
- Pashto and Persian: **FModam** — Black (900) for the title and pins, Bold (700) for labels.
  Use another font only if the owner sends one.
- English: **Inter Display** Black/Bold.

**Layer stack (bottom → top)**
1. **Background scene**, full-bleed, topic-matched:
   - Generate it empty of people, merging the owner's background photos (e.g. hotel room + city skyline).
   - Cool it to navy: saturation about 0.7, brightness about 0.6, contrast 1.05.
2. **Tint**: a navy gradient, darker towards the text side.
3. **Grid**: a soft blue 1 px grid, 48–52 px cells, about 8% opacity.
   - Radial mask so the grid edges are invisible.
   - **No plain floating circles.**
4. **Texture (optional)**: faint brand material (party logos, collage), inverted and
   screen-blended at 15–45% opacity, with masked edges.
5. **Bottom shade**: navy fade from about 62% height to solid at about 88%, for the title.
6. **Subjects**, chosen to fit the story:
   - **Hero person**: a large cut-out on one side, with a blue halo glow and a thin light rim.
     Optionally a faint, large "double-exposure ghost" of the same cut-out behind
     (about 13% opacity, screen blend).
   - **Secondary people**: rounded cards (radius 20–22) on a blue gradient with a grid,
     a cut-out inside, a 2 px light-blue ring, a deep shadow, slight rotation (±2–3°),
     and a name caption on a dark gradient at the bottom.
   - **Institution/building**: a torn-paper card (an off-white border with an irregular
     clip edge), a piece of yellow tape, a slight tilt and a drop shadow.
   - **Evidence photo**: a "surveillance" frame with scanlines, a vignette, red corner brackets
     and a deep shadow.
7. **Story graphics** (the merge that tells the report at a glance):
   - glowing dashed connector lines between subjects (blue → orange gradient, with end dots);
   - an **orange pill** on the line with the event in 2–3 words (e.g. «پټه لیدنه»);
   - a **location chip**: a navy glass box with an orange map pin and the place name from the text;
   - a **red pill** for a negative act (e.g. «سرغړونه» / "Refused");
   - a **red sniper crosshair** on a person who was killed or targeted: two rings
     (solid + dashed), four ticks and a centre dot, with a red glow.
8. **Logo** top-right; **film grain** overlay about 10%.
9. **Title** at the bottom:
   - Pashto/Persian: about 62–72 px, line height 1.6.
   - English: about 62 px, line height 1.3.
   - Bottom margin about 125 px.
   - A short blue→orange bar under it.

## 3. Workflow
1. Read the report. List the who / what / where and the key event (2–3 words).
   Only those may become labels.
2. Map the images:
   - background photos → one merged empty scene (with Higgsfield or another
     image model, using the photos as references, people removed);
   - subject photos → cut-outs (background removal) or cards.
3. Pick a **new layout** (hero left vs right, diagonal, split, scope frame…).
   Keep the frame full, with no big empty areas.
4. Compose the layers in section 2, then add the story graphics that state the event.
5. Write the title, line-break it into two balanced lines, and highlight the key words.
6. Export six PNGs:
   - `poster-ps`, `poster-fa`, `poster-en`;
   - `scene-ps`, `scene-fa`, `scene-en` (title-less; labels still translated).
7. Show the owner previews. Revise size and position on request (e.g. "title bigger, move up").

## 4. Background-generation prompt template
```
Cinematic wide shot of <PLACE FROM THE REPORT> at <blue hour / dusk>, <key setting
objects from the report: e.g. empty luxury hotel meeting room with floor-to-ceiling
window onto the city skyline / dusty roadside with crime-scene tape>. No people.
Moody navy-blue colour grade with amber lamp accents, high detail, photorealistic,
editorial news photography. Square 1:1.
```
Attach the owner's background photos as references when the model supports it.

## 5. Ready-to-use image-model prompt (for one-shot tools like ChatGPT / Meta AI)
When the tool can only make the whole image in one go, use the real photos as
attachments and say:
```
Create a square 1:1 editorial news poster for "Voice of Hindukush".
Use the attached photos of the people exactly as they are (do not change faces;
do not invent new people or scenes with them) as cut-outs and framed cards.
Background: <scene>, navy-blue grade, subtle blue grid.
Layout: <hero> large on the <right>, <others> in rounded blue cards with name captions,
dashed glowing connector lines, an orange label "<EVENT>", a location chip "<PLACE>".
<If someone was killed: a red sniper crosshair over his head.>
Leave the bottom 30% dark navy and empty for the title (I will add the text myself).
Colours: navy #051449, blue #3ea2ff, orange #FFA412, white. No extra text, no numbers.
```
Add the Pashto/Persian title yourself afterwards in a design app (FModam font),
because image models misspell Pashto/Persian text.

## 6. Delivery checklist
- [ ] Every label and title word comes from the report.
- [ ] Logo top-right; title bottom-centre; orange highlights; kashida where needed.
- [ ] No faked photoreal scene with real people; AI was used only for empty scenes.
- [ ] Layout differs from the last poster; the frame is full, with no big empty areas.
- [ ] 3 languages × (titled + title-less) = 6 files.
- [ ] Owner spoken to in Pashto.
