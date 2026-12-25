"""
Generates the 30-second Cinematic English Voiceover + Non-Musical Tactile Foley SFX
master audio track for the Dune Caravan: Sandship Convoy Remotion Trailers
(Portrait 9:16 & Landscape 16:9).

STRICT PRINSIP SALAF:
- ZERO music, ZERO melodies, ZERO musical instruments.
- 100% authoritative English Voiceover + natural desert wind, mechanical treads,
  steam valve hisses, ramming impacts, pneumatic mortar thumps & sand explosions!
"""
import asyncio
import os
import subprocess
import aiohttp
import edge_tts

ROOT = r"e:\Dune Caravan"
AUDIO_SRC = os.path.join(ROOT, "public", "audio")
TMP_DIR = os.path.join(ROOT, "marketing", "remotion", "public", "audio_tmp")
OUT_AUDIO = os.path.join(ROOT, "marketing", "remotion", "public", "trailer_audio_master.mp3")
os.makedirs(TMP_DIR, exist_ok=True)

VOICE = "en-US-ChristopherNeural"

# 6 Crisp, Zero-Overlap Full-Hook English Voiceover Lines timed strictly inside each Remotion scene!
VO_LINES = [
    ("vo_1", 0.25, "The desert shows no mercy. Forge the sandship."),
    ("vo_2", 3.85, "Link armored cars. Chain live steam and water loops mid-battle."),
    ("vo_3", 8.85, "Slow time, and unleash hammered bronze command orders."),
    ("vo_4", 13.85, "Shatter colossal Dreadnoughts. Break their armor, piece by piece."),
    ("vo_5", 18.85, "Master two hundred twenty modules, across sunlit dunes and starlit nights."),
    ("vo_6", 23.95, "Dune Caravan: Sandship Convoy. Zero gacha. Play now on Google Play."),
]

# Non-musical foley hits synchronized to the exact 30fps Remotion scene transitions!
FOLEY_CUES = [
    ("sfx_ram_impact.ogg", 0.15, 0.95),
    ("sfx_explosion_sand.ogg", 2.20, 0.72),
    ("sfx_coupling_clang.ogg", 3.60, 0.85),
    ("sfx_valve_hiss.ogg", 5.80, 0.78),
    ("sfx_water_condense.ogg", 7.10, 0.75),
    ("sfx_tablet_press.ogg", 8.60, 0.90),
    ("sfx_mortar_thump.ogg", 10.40, 0.88),
    ("sfx_explosion_sand.ogg", 11.40, 0.82),
    ("sfx_boss_steam_roar.ogg", 13.65, 0.95),
    ("sfx_ram_impact.ogg", 16.00, 0.85),
    ("sfx_explosion_sand.ogg", 17.20, 0.85),
    ("sfx_parchment_map.ogg", 18.65, 0.85),
    ("sfx_repair_rivet.ogg", 20.60, 0.80),
    ("sfx_screen_whoosh.ogg", 22.00, 0.82),
    ("sfx_victory_purge.ogg", 23.75, 0.88),
    ("sfx_coupling_clang.ogg", 26.80, 0.72),
]


async def synth_vo():
    # Use system ThreadedResolver so Windows DNS resolves cleanly (avoids aiodns error!)
    orig_init = aiohttp.TCPConnector.__init__

    def patched_init(self, *args, **kwargs):
        kwargs["resolver"] = aiohttp.ThreadedResolver()
        orig_init(self, *args, **kwargs)

    aiohttp.TCPConnector.__init__ = patched_init

    for name, _, text in VO_LINES:
        out_mp3 = os.path.join(TMP_DIR, f"{name}.mp3")
        comm = edge_tts.Communicate(text, VOICE, rate="+16%", pitch="-2Hz")
        await comm.save(out_mp3)
        print(f"Synthesized VO: {name} -> {out_mp3}", flush=True)


def mix_master_audio():
    inputs = [
        "-stream_loop", "-1", "-t", "30.0", "-i", os.path.join(AUDIO_SRC, "ambient_desert_wind.ogg"),
        "-stream_loop", "-1", "-t", "30.0", "-i", os.path.join(AUDIO_SRC, "ambient_convoy_treads.ogg"),
    ]
    filter_parts = [
        "[0:a]volume=0.32,afade=t=in:st=0:d=0.6,afade=t=out:st=28.6:d=1.4[wind]",
        "[1:a]volume=0.22,afade=t=in:st=0.2:d=0.6,afade=t=out:st=28.4:d=1.6[treads]",
    ]
    mix_labels = ["[wind]", "[treads]"]
    idx = 2

    # Add VO lines (crisp, clear, foreground presence!)
    for name, start_s, _ in VO_LINES:
        inputs += ["-i", os.path.join(TMP_DIR, f"{name}.mp3")]
        ms = int(round(start_s * 1000))
        lbl = f"[v{idx}]"
        filter_parts.append(
            f"[{idx}:a]highpass=f=85,acompressor=threshold=-16dB:ratio=3:attack=5:release=60,volume=1.35,adelay={ms}|{ms}{lbl}"
        )
        mix_labels.append(lbl)
        idx += 1

    # Add synchronized non-musical foley hits
    for fname, start_s, vol in FOLEY_CUES:
        inputs += ["-i", os.path.join(AUDIO_SRC, fname)]
        ms = int(round(start_s * 1000))
        lbl = f"[f{idx}]"
        filter_parts.append(f"[{idx}:a]volume={vol * 0.65:.2f},adelay={ms}|{ms}{lbl}")
        mix_labels.append(lbl)
        idx += 1

    n_mix = len(mix_labels)
    filter_parts.append(
        f"{''.join(mix_labels)}amix=inputs={n_mix}:duration=first:dropout_transition=0:normalize=0,"
        f"alimiter=limit=0.95:level=disabled,atrim=0:30.0[out]"
    )

    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", ";".join(filter_parts),
        "-map", "[out]",
        "-ar", "48000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "192k",
        OUT_AUDIO,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"Mixed 30.0s Non-Musical Trailer Master Audio: {OUT_AUDIO} ({os.path.getsize(OUT_AUDIO)//1024} KB)", flush=True)


if __name__ == "__main__":
    asyncio.run(synth_vo())
    mix_master_audio()
