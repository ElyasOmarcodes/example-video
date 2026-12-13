#!/usr/bin/env bash
# Owner's narration → studio voice (audio/voice.wav, 48 kHz, 24-bit, mono→stereo).
# 1) the false take «د هندوکش‌غږ تحلیلي انفوګرافیک» (9.74–13.18 s, silences around it) is cut at 9.0 / 15.3 s
#    inside the pauses with a 30 ms crossfade, leaving a 0.74 s pause before «د هندوکش‌غږ تحلیلي ګرافیک»;
# 2) chain fitted to this voice (measured: +11 dB at 100–180 Hz, −19 dB presence): high-pass, light denoise,
#    de-boom, de-mud, presence and air, de-esser, gentle 3:1 compression, peak limiter, −16 LUFS stem.
set -euo pipefail
cd "$(dirname "$0")/.."
IN=audio/voice_orig.mp3; CUT_A=9.0; CUT_B=15.3
ffmpeg -v error -y -i "$IN" -filter_complex "\
[0:a]aresample=48000,pan=mono|c0=0.5*c0+0.5*c1,asplit=2[a][b];\
[a]atrim=0:${CUT_A},asetpts=N/SR/TB[a1];[b]atrim=${CUT_B},asetpts=N/SR/TB[b1];\
[a1][b1]acrossfade=d=0.03:c1=tri:c2=tri,\
highpass=f=78:poles=2,highpass=f=60:poles=2,\
afftdn=nr=8:nf=-62:tn=1,\
equalizer=f=150:t=q:w=1.0:g=-3.5,\
equalizer=f=320:t=q:w=1.2:g=-2,\
equalizer=f=3300:t=q:w=0.9:g=3.5,\
highshelf=f=7500:g=2.5:t=q:w=0.7,\
deesser=i=0.35:m=0.5:f=0.5:s=o,\
acompressor=threshold=-22dB:ratio=3:attack=8:release=120:knee=4:makeup=2,\
alimiter=limit=0.84:attack=3:release=60:level=disabled[v]" -map "[v]" -c:a pcm_s24le audio/voice_pre.wav
# loudness: measured fixed gain to a −16 LUFS stem, then a true-peak-safe limiter (−1.5 dBTP)
I=$(ffmpeg -hide_banner -i audio/voice_pre.wav -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
G=$(python3 -c "print(round(-19-($I),2))")  # mono −19 → dual-mono stereo −16 LUFS
ffmpeg -v error -y -i audio/voice_pre.wav -af "volume=${G}dB,alimiter=limit=0.83:attack=2:release=50:level=disabled,aresample=48000,pan=stereo|c0=c0|c1=c0" -c:a pcm_s24le audio/voice.wav
echo "pre I=$I LUFS gain=${G} dB"
rm -f audio/voice_pre.wav
ffmpeg -v error -y -i audio/voice.wav -ac 1 -ar 16000 audio/voice16.wav
echo "voice.wav $(ffprobe -v error -show_entries format=duration -of csv=p=0 audio/voice.wav) s"
