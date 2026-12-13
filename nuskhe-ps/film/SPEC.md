# SPEC — «له بهرنیو نسخو تر تاریخي ماتې» (Hindukush Ghag analytical graphic)

GOAL:    the viewer leaves with one idea: foreign "prescriptions" built the republic but could not keep it,
         and the same recipe will fail again — said calmly, like a quality news explainer.
OUTPUT:  HyperFrames 0.10.40, 1080 x 1920, 30 fps, one continuous render, Pashto RTL.
TIME:    LEAD 3.2 s (cold open + sting) + narration 257.93 s + end card ≈ 268 s ≈ 8040 frames.
         The voice is the clock: film time = voice time + 3.2.

LOOK — a two-ink print collage (Al Jazeera explainer register), five parts and nothing else:
  paper    #FBFAF7, 2.5% fibre noise, never a gradient. A soft orange grid (#F59A0A at 9%, 72 px cells)
           masked by a radial falloff so its edges are invisible; it drifts 6 px/s (the world is never still).
  ink A    navy #0B1B3F (brand word #001C43): every word that must be read, every structural line, and the
           navy print of photos (gradient map #06132E → #1B3463 → #5C77A3 → white, 45° dot screen 5 px).
  ink B    brand orange #F8A008 → #F07800 (135° gradient): ONE focus per frame — the object or word the
           voice is on (orange print: #5E2A02 → #D9700A → #F6A21C → white). Also the caption panel.
  paper cut every photo object is a cut-out with a 9 px white scissor edge and a contact shadow
           (0 14 px, blur 14, #0A1A3A at 30%); sheets enter with a torn edge (seeded jagged polygon).
  stamp    labels are printed: a tag lands at 1.18 → 1 scale with −3°…+3° tilt in 0.28 s (power4.out).
  Type     Al-Quds only. Display: Black 900/ExtraBlack 950, 92–150 px, line-height 1.25, kashida-justified
           where a block has 2+ lines. Labels: ExtraBold 800 40–56 px. Body/captions: Bold 700 40–44 px.
           Nothing read under 34 px. Navy on paper/orange; white only on navy.
  Light    no glow, no vignette, no bloom. Depth comes only from paper shadows.

FRAME (fixed brand frame):
  stage    y 0–1530: the scenes. Key text inside x 90–990.
  footer   y 1530–1920: a paper strip with a torn top edge laid over the stage, shadow 0 −6 px 18 px 10%.
           caption panel: x 50–1030, y 1566–1690 (h 124, r 34), orange gradient, navy Bold 42 px text,
           each phrase written word by word as it is read (word: opacity .18 → 1 + blur 6 → 0 in 0.16 s),
           voice icon on the right: white disc 88 px with five navy bars driven by the voice envelope.
           logo: full colour logo, width 330 px, centred at y 1800.

OBJECTS (Higgsfield gpt_image_2_6 cut-outs + plates, two-ink treated by tools/prep_img.py):
  building (the republic: domed state building) · dollars (financial aid) · helicopter (military presence) ·
  podium with microphones (political support / meetings) · three suited figures from behind (the opponents) ·
  chess king and pawns (proxy war) · gloved hand (intelligence services) · document stack (statements) ·
  gilded chair (power) · weathervane (shifting priorities) · marionette cross (no independent decision) ·
  crutches (support is not a guarantee) · scaffolding (help to build) · Rx prescription sheet (the "foreign
  prescription", the film's motif) · plates: Kabul, conference hall, crowd from behind, road to a broken bridge.
  Map: Afghanistan, 34 provinces, Natural Earth admin-1, equirectangular @34°.

MOTION:
  enter  expo.out / power4.out, 0.45–0.7 s; paper slides travel 140–260 px with 2–6° rotation settling to 0.
  move   power2.inOut (camera, floods) 0.6–1.2 s; camera drift on every scene's world layer: 1.5–3%
         scale or 20–40 px over the scene (the owner's "never a still frame"); titles stay dead still once landed.
  exit   power3.in, 40–50% of the entrance, with a 6–10 px blur.
  stagger words 70 ms (per word, never per letter), list items 60 ms. Overlap 30–50%.
  Every label lands on the word that names it (±1 frame).

TRANSITIONS (each with a cause): torn-paper rip (chapter sheets) · colour flood orange/navy (chapter cards,
  «پایله») · object becomes the world (Rx sheet → map, doc sheet → crowd) · carry across (building, figures
  move between shots) · whip (vertical smear 0.22 s) · halftone dissolve (the collapse).

SHOTS (voice seconds; film = +3.2):
  S00 cold   film 0–1.2   thumbnail: orange Rx sheet + title, orange «؟» — the hook and the cover.
  S01 sting  film 1.2–3.4 orange flood, the brand mark presses in, word mark slides out, torn rip to paper.
  S02 title  0.0–12.9     Rx sheet; «له بهرنیو نسخو» on it, «تر تاریخي ماتې» stamped, the sheet tears on «ماتې»;
                          question line, copies of the sheet slide in on «د بیا تکرار», «؟» stamps; kicker strap.
  S04 map    13.2–24.2    map prints province by province; foreign arrows press in; building rises on Kabul;
                          shakes on «ړنګېدو».
  S05 props  24.2–50.4    building centre; dollars / helicopter / podium become props with tags; «دوه لسیزې» bar;
                          five cracks with tags (فساد … ولسي باور); collapse into halftone on «دوام له لاسه ورکړ».
  S07 ch1    50.4–55.7    dots become an orange flood; «د ماتې تکرار» + subtitle; «تکرار» echoes in three prints.
  S08 abroad 55.7–67.2    old torn Rx pinned as «درس»; figures; loop arrow on «یو ځل بیا»; conference hall window.
  S09 proxy  67.2–78.9    map with chess pieces; gloved hand; pressure arrows; dashed path to the orange chair.
  S10 noise  78.9–86.0    podium, statements pile up, «ائتلاف» sheets drop in a run.
  S11 people 86.0–98.6    crowd inside the map silhouette; empty tags «ټولنیز ملاتړ» «باور»; orange «؟».
  S12 ch2    98.6–103.9   torn rip; «د مخالفو جریانونو اساسي کمزورتیاوې».
  S13 pieces 103.9–120.8  four jigsaw pieces with the four weaknesses fail to form «منسجم سیاسي بدیل».
  S14 equal  120.8–134.9  figures + front + statement ≠ practical programme + public legitimacy.
  S15 ch3    134.9–139.9  navy flood; «بهرنی ملاتړ د واک تضمین نه دی».
  S16 arch   139.9–150.4  the arch's keystone «کورني مشروعیت»: money / military / diplomatic do not fit.
  S17 vane   150.4–162.5  weathervane turns with conditions; the order of the props reshuffles.
  S18 backs  162.5–173.5  figures turn from the crowd to the foreign props.
  S19 puppet 173.5–187.2  marionette strings; stairs to the chair end; the chair on crutches tips.
  S20 ch4    187.2–192.5  Kabul plate through a torn window; «د افغانستان اوسني واقعیتونه او راتلونکی».
  S21 now    192.5–209.2  then/now; map fills orange province by province; «پوځي نښتې» meter drops to «صفر».
  S22 rx     209.2–218.9  «پخوانۍ سیاسي محاسبې» and «وارداتي نسخې» crossed out; the Rx sheet crumples away.
  S23 base   218.9–230.9  four foundation blocks (واقعیتونه, ملي ګټې, د خلکو غوښتنې, عملي اړتیاوې) carry «سیاسي بدیل».
  S24 result 230.9–232.4  orange flood «پایله».
  S25 scaff  232.4–243.4  scaffolding builds the building, is removed, cracks return on «بقاء تضمین نه».
  S26 road   243.4–259.6  figures walk the same road to the broken bridge; last line holds 2.4 s.
  S27 end    film 262.8–268.3 Hindukush end card: discs #EAA500 / white / #051449, light logo glitch, @hindukush.

SOUND: voice (studio chain, −16 LUFS) · low documentary bed ducked to ~0.12 under speech, opening at the
  sting, a lift on each chapter card · Mixkit effects only on visible actions: paper slide, stamp, rip, page,
  whoosh (2–3 takes rotated), soft impact on the collapse and the end card. Mix −14 LUFS, TP ≤ −1 dBTP.

BANNED: dark navy void with floating bits; glow/neon/particles; purple-blue gradients; glass cards; cream paper +
  serif + italic accents; numbered 01/02 labels; mono caps labels; pill chips; everything centred / fading up;
  text moving while read; corner labels/HUD; three cards in a row; logo docked in a corner (the footer logo is
  the brand frame); any number, date or name that is not in the script (no years, no "20", no country names).

QA: frame 0 reads as a poster; every label lands on its word; captions never overlap; no text under 34 px;
  nothing important below y 1530 except the caption and logo; every scene has a moving subject at every
  sampled frame; seams have no jumps; end card exact.
