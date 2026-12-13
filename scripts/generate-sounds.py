#!/usr/bin/env python3
"""Synthesises every sound of HexaBlock Suite (assets/audio/*.mp3).

All sounds are generated from sine/triangle waves by this script, so they are original work
released with the project (MIT): no third-party audio, nothing to attribute.

Usage: python3 scripts/generate-sounds.py   (needs numpy and ffmpeg with libmp3lame)
"""
import os
import subprocess
import tempfile
import wave

import numpy as np

RATE = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio")
NOTE = {"C4": 261.63, "E4": 329.63, "G4": 392.0, "A4": 440.0, "C5": 523.25, "D5": 587.33, "E5": 659.25,
        "F5": 698.46, "G5": 783.99, "A5": 880.0, "C6": 1046.5, "A3": 220.0, "F3": 174.61, "C3": 130.81, "G3": 196.0}


def t(seconds):
    return np.linspace(0, seconds, int(RATE * seconds), endpoint=False)


def tone(freq, seconds, decay=8.0, wave_type="sine", attack=0.005):
    x = t(seconds)
    if wave_type == "triangle":
        sig = 2 * np.abs(2 * ((x * freq) % 1) - 1) - 1
    else:
        sig = np.sin(2 * np.pi * freq * x)
    env = np.exp(-decay * x) * np.minimum(1, x / attack)
    return sig * env


def seq(notes, step, **kw):
    return np.concatenate([tone(NOTE[n], step, **kw) for n in notes])


def save(name, sig, gain=0.6):
    sig = sig / max(1e-9, np.max(np.abs(sig))) * gain
    pcm = (sig * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(pcm.tobytes())
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name, "-codec:a", "libmp3lame", "-b:a", "96k",
                        os.path.join(OUT, f"{name}.mp3")], check=True)
    os.unlink(tmp.name)


def music(seconds_per_chord=4.0):
    chords = [["A3", "C5", "E5"], ["F3", "A4", "C5"], ["C3", "E4", "G4"], ["G3", "D5", "G4"]]
    parts = []
    for chord in chords:
        x = t(seconds_per_chord)
        pad = sum(np.sin(2 * np.pi * NOTE[n] * x) for n in chord)
        env = np.minimum(1, x / 0.6) * np.minimum(1, (seconds_per_chord - x) / 0.6)  # fade in/out: seamless loop
        arp = np.zeros_like(x)
        for i, n in enumerate(chord * 2):
            start = int(i * len(x) / 6)
            note = tone(NOTE[n] * 2, seconds_per_chord / 6, decay=5, wave_type="triangle")
            arp[start:start + len(note)] += note[: len(x) - start]
        parts.append(pad * env * 0.5 + arp * 0.25)
    return np.concatenate(parts)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    save("tap", tone(1200, 0.05, decay=60), 0.4)
    save("place", tone(NOTE["C5"], 0.12, decay=25, wave_type="triangle"), 0.5)
    save("line", seq(["C5", "E5", "G5", "C6"], 0.07, decay=18), 0.6)
    save("merge", np.concatenate([tone(NOTE["E5"], 0.06, decay=20), tone(NOTE["A5"], 0.1, decay=15)]), 0.55)
    save("stack", tone(NOTE["C4"], 0.08, decay=30) + np.pad(tone(NOTE["G5"], 0.12, decay=20), (0, 0))[: int(RATE * 0.08)], 0.55)
    save("invalid", tone(180, 0.15, decay=12, wave_type="triangle"), 0.35)
    save("victory", seq(["C5", "E5", "G5", "C6"], 0.18, decay=4), 0.65)
    save("defeat", seq(["G4", "E4", "C4"], 0.22, decay=5), 0.55)
    save("music", music(), 0.35)
    print("sounds written to", os.path.abspath(OUT))
