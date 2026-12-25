"""
Generates genuine English Voice-Over (VO) tracks for the 3-scene Cinematic Intro.
Prefers Microsoft Neural TTS via edge-tts (with ThreadedResolver); falls back to
Windows OneCore/SAPI English speech with clean FFmpeg cinematic vocal mastering.
Strictly spoken English narration ONLY (ZERO music / ZERO instruments) per Prinsip Salaf.
"""

import asyncio
import os
import subprocess
import aiohttp
import edge_tts

OUT_DIR = r"e:\Dune Caravan\public\audio"
os.makedirs(OUT_DIR, exist_ok=True)

VOICE = "en-US-ChristopherNeural"
SCENES = [
    (
        "vo_intro_1",
        "Beyond the salt flats, four relentless desert expanses divide the foundry cities from Citadel Oasis.",
    ),
    (
        "vo_intro_2",
        "Only an armored Sandship Convoy can cross. Linked carriage by carriage, driven by live steam, condensed water, and geometric sails.",
    ),
    (
        "vo_intro_3",
        "Couple your boilers. Aim the broadside. Command the dunes, Chief Navigator.",
    ),
]


def master_to_ogg(src_path: str, ogg_path: str):
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            src_path,
            "-af",
            "highpass=f=80,bass=g=2.5:f=160,treble=g=2.0:f=3400,acompressor=threshold=-16dB:ratio=2.4:attack=15:release=120",
            "-ar",
            "44100",
            "-ac",
            "1",
            "-c:a",
            "libvorbis",
            "-q:a",
            "5",
            ogg_path,
        ],
        check=True,
    )


async def synth_edge_tts():
    # Use system ThreadedResolver so Windows DNS resolves cleanly
    orig_init = aiohttp.TCPConnector.__init__

    def patched_init(self, *args, **kwargs):
        kwargs["resolver"] = aiohttp.ThreadedResolver()
        orig_init(self, *args, **kwargs)

    aiohttp.TCPConnector.__init__ = patched_init

    for name, text in SCENES:
        mp3_path = os.path.join(OUT_DIR, f"{name}.mp3")
        ogg_path = os.path.join(OUT_DIR, f"{name}.ogg")
        comm = edge_tts.Communicate(text, VOICE, rate="-6%", pitch="-3Hz")
        await comm.save(mp3_path)
        master_to_ogg(mp3_path, ogg_path)
        os.remove(mp3_path)
        print(f"Generated Neural English VO: {ogg_path} ({os.path.getsize(ogg_path)} bytes)", flush=True)


def synth_sapi_fallback():
    for name, text in SCENES:
        wav_path = os.path.join(OUT_DIR, f"{name}.wav")
        ogg_path = os.path.join(OUT_DIR, f"{name}.ogg")
        safe_text = text.replace("'", "''")
        ps = (
            "Add-Type -AssemblyName System.Speech; "
            "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
            "$s.Rate = -1; "
            f"$s.SetOutputToWaveFile('{wav_path}'); "
            f"$s.Speak('{safe_text}'); "
            "$s.Dispose();"
        )
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True)
        master_to_ogg(wav_path, ogg_path)
        os.remove(wav_path)
        print(f"Generated SAPI English VO: {ogg_path} ({os.path.getsize(ogg_path)} bytes)", flush=True)


if __name__ == "__main__":
    try:
        asyncio.run(synth_edge_tts())
    except Exception as exc:
        print(f"edge-tts failed ({exc}), using mastered Windows Speech fallback...", flush=True)
        synth_sapi_fallback()
    print("ALL 3 ENGLISH CINEMATIC VO TRACKS READY!", flush=True)
