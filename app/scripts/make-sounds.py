# Synthesises the game's sound effects as small mono WAVs. Usage: python3 sfx.py OUT_DIR
import math, random, struct, sys, wave
RATE = 22050
def write(name, samples):
    with wave.open(f"{sys.argv[1]}/{name}.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32000)) for s in samples))
def tone(f0, f1, dur, vol=0.5, decay=8.0, shape=math.sin):
    n = int(RATE * dur); out = []; ph = 0.0
    for i in range(n):
        t = i / n; f = f0 + (f1 - f0) * t; ph += 2 * math.pi * f / RATE
        env = min(1, i / (RATE * 0.004)) * math.exp(-decay * t)
        out.append(vol * env * shape(ph))
    return out
def chord(notes, step, dur, vol=0.35):
    out = [0.0] * int(RATE * (step * len(notes) + dur))
    for k, f in enumerate(notes):
        start = int(RATE * step * k)
        for i, s in enumerate(tone(f, f, dur, vol, 4)):
            out[start + i] += s
    return out
random.seed(7)
write("tap", tone(1400, 900, 0.035, 0.4, 10))
write("place", tone(520, 260, 0.09, 0.55, 6))
write("win", chord([523.25, 659.25, 783.99, 1046.5], 0.09, 0.35))
write("lose", chord([392.0, 293.66], 0.16, 0.4))
write("boom", [0.8 * (random.random() * 2 - 1) * math.exp(-5 * i / (RATE * 0.7)) * (1 if i > 40 else i / 40) for i in range(int(RATE * 0.7))])
