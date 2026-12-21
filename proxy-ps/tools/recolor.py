#!/usr/bin/env python3
"""Owner request (2026-12-21): Hindukush amber -> the warm orange of the reference sheet, in every scene,
the caption and the kit. The end card keeps its fixed brand colours (HINDUKUSH.md §8)."""
import glob, os
H = os.path.join(os.path.dirname(__file__), "..")
MAP = [("#EAA500", "#F07D24"), ("#F07800", "#E45F14"), ("rgba(234,165,0,", "rgba(240,125,36,"),
       ("rgba(234,140,0,", "rgba(228,95,20,"), ("rgba(248,160,8,", "rgba(246,150,70,"), ("#F8BD2A", "#F7A156"),
       ("#F7B523", "#F6A04E"), ("#F6B425", "#F6A04E"), ("#F5B21E", "#F6A04E"),
       ("#E58C00", "#E8681A"), ("#E48A00", "#E8681A"), ("#E08A00", "#E8681A"),
       ("#FFF4D6", "#FFE9D6"), ("#FFF6E2", "#FFF3E8")]
files = glob.glob(f"{H}/film/compositions/s*.html") + [f"{H}/film/compositions/{n}.html" for n in ("bg", "frame")] \
    + [f"{H}/film/assets/css/px.css", f"{H}/film/assets/js/kit.js", f"{H}/tools/build.py"]
for f in files:
    s = o = open(f, encoding="utf-8").read()
    for a, b in MAP:
        s = s.replace(a, b)
    if s != o:
        open(f, "w", encoding="utf-8").write(s)
        print("recoloured", os.path.relpath(f, H))
