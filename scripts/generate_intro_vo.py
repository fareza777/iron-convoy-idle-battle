import asyncio
import json
import os
import aiohttp
import aiohttp.connector
import aiohttp.resolver

# Force ThreadedResolver on Windows so aiohttp uses OS DNS instead of aiodns
aiohttp.connector.DefaultResolver = aiohttp.resolver.ThreadedResolver

import edge_tts

OUT_DIR = r"d:\Convoy Idle\public\assets\audio"
os.makedirs(OUT_DIR, exist_ok=True)

# 4-Beat Dramatic Tactical Commander Intro Script (100% English, crisp, punchy, zero filler)
SCENES = [
    {
        "id": 0,
        "file": "vo_scene_1.mp3",
        "title": "SECTOR ZERO — SUNLIT CANYON",
        "subtitle": "The desert highways have fallen to rogue war machines.",
        "text": "The desert highways have fallen to rogue war machines."
    },
    {
        "id": 1,
        "file": "vo_scene_2.mp3",
        "title": "THE IRON FLAGSHIP",
        "subtitle": "One armored battle train stands between the frontier and collapse.",
        "text": "One armored battle train stands between the frontier and collapse."
    },
    {
        "id": 2,
        "file": "vo_scene_3.mp3",
        "title": "COUPLE. OVERDRIVE. DOMINATE.",
        "subtitle": "Couple your war cars. Ignite Nitro Overdrive. Shatter the Colossal Bosses.",
        "text": "Couple your war cars. Ignite Nitro Overdrive. Shatter the Colossal Bosses."
    },
    {
        "id": 3,
        "file": "vo_scene_4.mp3",
        "title": "IRON CONVOY: IDLE BATTLE",
        "subtitle": "Commander — engines hot. Roll out!",
        "text": "Commander. Engines hot. Roll out!"
    }
]

VOICE = "en-US-ChristopherNeural"  # Deep, authoritative cinematic English male narrator


async def main():
    manifest = []
    for sc in SCENES:
        out_path = os.path.join(OUT_DIR, sc["file"])
        comm = edge_tts.Communicate(sc["text"], VOICE, rate="-6%", pitch="-4Hz")
        # Collect boundary timings to compute exact audio duration
        max_end_ms = 0
        with open(out_path, "wb") as f:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] in ("WordBoundary", "SentenceBoundary"):
                    end_ms = (chunk["offset"] + chunk["duration"]) / 10000.0
                    if end_ms > max_end_ms:
                        max_end_ms = end_ms
        dur_ms = max(2400, int(max_end_ms + 650))
        manifest.append({
            "id": sc["id"],
            "file": f"./assets/audio/{sc['file']}",
            "title": sc["title"],
            "subtitle": sc["subtitle"],
            "durationMs": dur_ms
        })
        print(f"GENERATED VO: {sc['file']} ({dur_ms}ms)")

    with open(os.path.join(OUT_DIR, "intro_vo_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("WROTE intro_vo_manifest.json")


if __name__ == "__main__":
    asyncio.run(main())
