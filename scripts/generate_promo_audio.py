"""
Iron Convoy: Idle Battle — Promo Trailer Audio Pipeline (30.0s Master)
STRICT PRINSIP SALAF COMPLIANCE:
- ZERO musical instruments, melodies, chords, or instrumental BGM.
- ONLY broadcast English Neural Voiceover (en-US-ChristopherNeural)
  + synthesized non-musical mechanical & combat SFX (diesel engine hum,
  highway wind rush, heavy autocannon fire, magnetic steel lock clanks,
  missile ignition whoosh, EMP static discharge, nitro turbine surge,
  boss klaxon horn, cinematic sub-impact explosions).
"""
import asyncio
import json
import math
import os
import random
import struct
import subprocess
import wave

import aiohttp
import edge_tts

# Fix Windows aiodns DNS timeout in aiohttp
aiohttp.connector.DefaultResolver = aiohttp.resolver.ThreadedResolver

OUT_DIR = r"d:\Convoy Idle\store-studio\public\audio"
os.makedirs(OUT_DIR, exist_ok=True)

VOICE = "en-US-ChristopherNeural"
SR = 44100
DURATION_SEC = 30.0

# Exact beat-locked 30-second full-hook script (6 scenes)
VO_LINES = [
    ("vo_1_hook", 0.25, "One armored rig. An endless steel horde!"),
    ("vo_2_fleet", 3.85, "Couple twelve modular war cars. Stack unstoppable synergies."),
    ("vo_3_nitro", 8.95, "Trigger six ultimates, and ignite Nitro Overdrive!"),
    ("vo_4_boss", 13.95, "Crush six colossal chase bosses across eight biomes."),
    ("vo_5_idle", 18.95, "Upgrade offline. Pure strategy. Zero gacha."),
    ("vo_6_cta", 24.00, "Iron Convoy: Idle Battle. Play free on Google Play!"),
]


async def gen_vo():
    manifest = []
    for slug, start_sec, text in VO_LINES:
        out_mp3 = os.path.join(OUT_DIR, f"{slug}.mp3")
        comm = edge_tts.Communicate(text, VOICE, rate="+14%", pitch="-2Hz")
        await comm.save(out_mp3)
        manifest.append({"slug": slug, "start": start_sec, "text": text, "file": out_mp3})
    with open(os.path.join(OUT_DIR, "promo_vo_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"Generated {len(manifest)} English Neural VO clips.")


def clamp(x: float) -> float:
    return max(-1.0, min(1.0, x))


def synth_sfx_track(out_wav: str):
    """Pure mechanical & environmental non-musical cinema SFX bed (30s, 44.1kHz mono->stereo)."""
    n_samples = int(SR * DURATION_SEC)
    buf = [0.0] * n_samples
    rng = random.Random(777)

    # 1. Continuous Highway Wind + Heavy Armored Diesel Engine Bed (non-musical low noise/rumble)
    lp1 = 0.0
    lp2 = 0.0
    for i in range(n_samples):
        t = i / SR
        w = rng.uniform(-1.0, 1.0)
        lp1 = lp1 * 0.965 + w * 0.035  # deep diesel rumble
        lp2 = lp2 * 0.90 + w * 0.10    # road wind rush
        # Diesel cylinder pulse (non-musical mechanical chug ~18Hz -> 28Hz during nitro)
        chug_hz = 26.0 if (9.0 <= t <= 13.8) else 17.5
        chug = 0.5 + 0.5 * math.sin(2.0 * math.pi * chug_hz * t)
        # Duck smoothly during final studio logo (27.5-30s)
        env = 1.0
        if t < 0.2:
            env = t / 0.2
        elif t > 27.6:
            env = max(0.0, 1.0 - (t - 27.6) / 1.8)
        nitro_boost = 1.65 if (9.2 <= t <= 13.5) else 1.0
        buf[i] += (lp1 * 0.28 * (0.65 + 0.35 * chug) + lp2 * 0.08) * env * nitro_boost

    def add_impact(t_start: float, strength: float = 0.75, dur: float = 0.55, low_hz: float = 48.0):
        idx0 = int(t_start * SR)
        count = int(dur * SR)
        lp = 0.0
        for k in range(count):
            idx = idx0 + k
            if idx >= n_samples:
                break
            lt = k / SR
            decay = math.exp(-lt * (5.5 / max(0.15, dur)))
            # Pitch-dropping sub thump (pure explosion impact, not tonal music)
            hz = low_hz * math.exp(-lt * 4.2) + 22.0
            thump = math.sin(2.0 * math.pi * hz * lt) * math.exp(-lt * 9.0)
            crack = rng.uniform(-1.0, 1.0)
            lp = lp * 0.82 + crack * 0.18
            buf[idx] += (thump * 0.62 + lp * 0.55) * decay * strength

    def add_gunshot(t_start: float, strength: float = 0.32):
        idx0 = int(t_start * SR)
        count = int(0.075 * SR)
        lp = 0.0
        for k in range(count):
            idx = idx0 + k
            if idx >= n_samples:
                break
            lt = k / SR
            env = math.exp(-lt * 52.0)
            raw = rng.uniform(-1.0, 1.0)
            lp = lp * 0.58 + raw * 0.42
            punch = math.sin(2.0 * math.pi * (140.0 * math.exp(-lt * 22.0)) * lt) * math.exp(-lt * 40.0)
            buf[idx] += (lp * 0.7 + punch * 0.45) * env * strength

    def add_metal_clank(t_start: float, strength: float = 0.48):
        idx0 = int(t_start * SR)
        count = int(0.16 * SR)
        for k in range(count):
            idx = idx0 + k
            if idx >= n_samples:
                break
            lt = k / SR
            env = math.exp(-lt * 28.0)
            # Inharmonic metallic latch clank (mechanical coupling)
            sig = (
                rng.uniform(-0.7, 0.7) * math.exp(-lt * 65.0)
                + 0.35 * math.sin(2.0 * math.pi * 612.0 * lt)
                + 0.25 * math.sin(2.0 * math.pi * 1187.0 * lt)
                + 0.20 * math.sin(2.0 * math.pi * 1943.0 * lt)
            )
            buf[idx] += sig * env * strength

    def add_whoosh(t_start: float, dur: float = 0.45, strength: float = 0.38):
        idx0 = int(t_start * SR)
        count = int(dur * SR)
        lp = 0.0
        prev = 0.0
        for k in range(count):
            idx = idx0 + k
            if idx >= n_samples:
                break
            p = k / max(1, count)
            env = math.sin(math.pi * p) ** 1.4
            alpha = 0.06 + 0.34 * env
            raw = rng.uniform(-1.0, 1.0)
            lp = lp * (1.0 - alpha) + raw * alpha
            hp = lp - prev * 0.75
            prev = lp
            buf[idx] += hp * env * strength

    def add_klaxon(t_start: float, dur: float = 0.42, strength: float = 0.26):
        """Industrial air-raid / boss warning horn pulse (non-musical hazard buzz)."""
        idx0 = int(t_start * SR)
        count = int(dur * SR)
        for k in range(count):
            idx = idx0 + k
            if idx >= n_samples:
                break
            lt = k / SR
            env = min(1.0, lt / 0.03) * min(1.0, (dur - lt) / 0.05)
            # Harsh mechanical foghorn saw-like buzz
            f = 135.0
            ph = (f * lt) % 1.0
            buzz = (2.0 * ph - 1.0) * 0.55 + math.sin(2.0 * math.pi * 92.0 * lt) * 0.45
            buf[idx] += buzz * env * strength

    # --- Choreographed Mechanical SFX Timeline matching all 6 Remotion scenes ---
    # Scene 1 (0.0-3.5s): Slam impact + heavy autocannon bursts + explosion
    add_impact(0.05, 0.85, 0.65, 58.0)
    for g in [0.45, 0.60, 0.75, 0.90, 1.55, 1.68, 1.81, 1.94, 2.55, 2.70]:
        add_gunshot(g, 0.28)
    add_impact(2.95, 0.82, 0.70, 52.0)

    # Scene 2 (3.5-8.5s): Whoosh transition + 6 magnetic war car coupling clanks + gatling spray
    add_whoosh(3.40, 0.42, 0.42)
    for cl in [4.10, 4.75, 5.40, 6.05, 6.70, 7.35]:
        add_metal_clank(cl, 0.46)
    for g in [7.70, 7.80, 7.90, 8.00, 8.10, 8.20]:
        add_gunshot(g, 0.24)

    # Scene 3 (8.5-13.5s): Nitro turbine ignition + missile whoosh + orbital strike + explosions
    add_whoosh(8.45, 0.55, 0.52)
    add_impact(8.95, 0.88, 0.80, 64.0)
    add_whoosh(10.35, 0.50, 0.46)
    add_impact(10.85, 0.78, 0.60, 55.0)
    add_whoosh(12.00, 0.48, 0.45)
    add_impact(12.45, 0.85, 0.75, 48.0)

    # Scene 4 (13.5-19.0s): Boss warning klaxon pulses + colossal footsteps/impacts + barrage
    add_whoosh(13.45, 0.42, 0.45)
    add_klaxon(13.70, 0.36, 0.24)
    add_klaxon(14.30, 0.36, 0.22)
    add_impact(14.80, 0.90, 0.85, 44.0)
    for g in [15.80, 15.95, 16.10, 16.25, 17.20, 17.35, 17.50]:
        add_gunshot(g, 0.25)
    add_impact(17.85, 0.84, 0.72, 46.0)

    # Scene 5 (19.0-24.0s): Clean tactile UI clicks & light/dark transition whooshes
    add_whoosh(18.95, 0.38, 0.36)
    add_metal_clank(20.60, 0.32)
    add_whoosh(21.60, 0.36, 0.34)
    add_metal_clank(22.90, 0.32)

    # Scene 6 (24.0-30.0s): Title slam + CTA lock + F7 Studio crisp mechanical lock
    add_whoosh(23.90, 0.45, 0.48)
    add_impact(24.30, 0.90, 0.85, 50.0)
    add_metal_clank(26.20, 0.38)
    add_whoosh(27.40, 0.40, 0.35)
    add_impact(27.78, 0.72, 0.65, 46.0)

    # Write 16-bit stereo WAV
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        frames = bytearray()
        for s in buf:
            v = int(clamp(s * 0.88) * 32767)
            frames += struct.pack("<hh", v, v)
        wf.writeframes(frames)
    print(f"Synthesized non-musical mechanical SFX bed: {out_wav}")


def mix_master():
    sfx_wav = os.path.join(OUT_DIR, "sfx_bed_30s.wav")
    synth_sfx_track(sfx_wav)

    master_mp3 = os.path.join(OUT_DIR, "promo_master_30s.mp3")
    cmd = ["ffmpeg", "-y", "-i", sfx_wav]
    filter_parts = ["[0:a]volume=0.82[bed]"]
    mix_inputs = ["[bed]"]

    for idx, (slug, start_sec, _text) in enumerate(VO_LINES, start=1):
        vo_path = os.path.join(OUT_DIR, f"{slug}.mp3")
        cmd += ["-i", vo_path]
        ms = int(start_sec * 1000)
        filter_parts.append(
            f"[{idx}:a]adelay={ms}|{ms},volume=1.35,highpass=f=85,acompressor=threshold=-16dB:ratio=3:attack=5:release=60[v{idx}]"
        )
        mix_inputs.append(f"[v{idx}]")

    n_mix = len(mix_inputs)
    filter_str = (
        ";".join(filter_parts)
        + f";{''.join(mix_inputs)}amix=inputs={n_mix}:duration=first:normalize=0,alimiter=limit=0.95[out]"
    )
    cmd += [
        "-filter_complex",
        filter_str,
        "-map",
        "[out]",
        "-t",
        f"{DURATION_SEC:.2f}",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "192k",
        master_mp3,
    ]
    subprocess.run(cmd, check=True)
    print(f"Mixed 30s master audio: {master_mp3}")


if __name__ == "__main__":
    asyncio.run(gen_vo())
    mix_master()
