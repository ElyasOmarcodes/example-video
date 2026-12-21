#!/usr/bin/env python3
"""Owner request (2026-12-21): the dark edition's blacks move to the #1A1F25 slate family.
Applied to film/ sources, build.py, and the left-hand (source) patterns of whiten.py so it still matches."""
import glob, os
H = os.path.join(os.path.dirname(__file__), "..")
MAP = [("#14161C 0%, #08090C 75%", "#1D232A 0%, #12161B 75%"),
       ("#0F1116", "#1A1F25"), ("rgba(15,17,22,", "rgba(26,31,37,"), ("rgba(15, 17, 22,", "rgba(26, 31, 37,"),
       ("#1C2029", "#262D35"), ("#181B23", "#20262D"), ("#14161C", "#1A1F25"), ("#15171D", "#1A1F25"),
       ("#222632, #171A22", "#283039, #1E242B"), ("rgba(24,27,35,", "rgba(32,38,45,"), ("#0A0B0E", "#13171C"),
       ("#232733, #191C24", "#2A313A, #20262D"), ("#232733", "#2A313A"), ("#3A3F4D", "#3D4651"),
       ("#4A5060", "#4E5864"), ("#2C3140, #1E222C", "#303842, #222930"), ("#22252E", "#252C34"),
       ("#050608", "#101317"), ("rgba(10,11,14,", "rgba(19,23,28,"), ("#1C1F27", "#232A32"),
       ("rgba(20,22,28,", "rgba(26,31,37,")]
files = glob.glob(f"{H}/film/compositions/s*.html") + [f"{H}/film/compositions/{n}.html" for n in ("bg", "frame")] \
    + [f"{H}/film/assets/css/px.css", f"{H}/film/assets/js/kit.js", f"{H}/tools/build.py", f"{H}/tools/whiten.py"]
for f in files:
    s = o = open(f, encoding="utf-8").read()
    for a, b in MAP:
        s = s.replace(a, b)
    if s != o:
        open(f, "w", encoding="utf-8").write(s); print("recoloured", os.path.relpath(f, H))
