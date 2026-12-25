"""
Generates 12 short English Tactical Radio Dispatch Voice-Over callouts for Dune Caravan v3.0.
Strict Prinsip Salaf Compliance: Spoken human English voice ONLY (en-US-ChristopherNeural),
processed through a warm brass mechanical intercom bandpass filter — ZERO music, ZERO instruments.
"""
import asyncio
import os
import subprocess
import tempfile
import aiohttp
import edge_tts

# Fix Windows aiodns timeout by patching TCPConnector.__init__ with ThreadedResolver
_orig_init = aiohttp.TCPConnector.__init__
def _patched_init(self, *args, **kwargs):
    kwargs["resolver"] = aiohttp.ThreadedResolver()
    _orig_init(self, *args, **kwargs)
aiohttp.TCPConnector.__init__ = _patched_init

OUT_DIR = r"e:\Dune Caravan\public\audio"
VOICE = "en-US-ChristopherNeural"

LINES = {
    "vo_radio_combat_start": "Convoy engaged. All turrets free.",
    "vo_radio_boss_incoming": "Warning! Mega-Crawler chassis ahead.",
    "vo_radio_loop_locked": "Cooling-steam loop locked.",
    "vo_radio_ult_ready": "Ultimate throttle pressurized.",
    "vo_radio_overheat_vent": "Boiler venting! Clear the flanks!",
    "vo_radio_dodged": "Clean swerve. Mortar evaded.",
    "vo_radio_pod_destroyed": "Boss subsystem shattered! Salvage dropped.",
    "vo_radio_hull_low": "Hull integrity critical! Patch boilers!",
    "vo_radio_victory": "Sector cleared. Salvage ready.",
    "vo_radio_boulder_ram": "Ram-break confirmed! Collecting scrap.",
    "vo_radio_slipstream": "Caught the thermal tailwind!",
    "vo_radio_stance": "Formation couplings adjusted.",
}

async def synth_one(key: str, text: str, tmpdir: str) -> None:
    mp3_path = os.path.join(tmpdir, f"{key}.mp3")
    ogg_path = os.path.join(OUT_DIR, f"{key}.ogg")
    comm = edge_tts.Communicate(text, VOICE, rate="+6%", pitch="-4Hz")
    await comm.save(mp3_path)

    # Warm mechanical brass-tube intercom filter (pure voice EQ/compression, zero music)
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", mp3_path,
        "-af", "highpass=f=300,lowpass=f=3500,acompressor=threshold=-18dB:ratio=3.5,volume=1.18",
        "-ar", "44100", "-ac", "1", "-c:a", "libvorbis", "-q:a", "4",
        ogg_path,
    ]
    subprocess.run(cmd, check=True)
    size_kb = os.path.getsize(ogg_path) / 1024
    print(f"Generated {key}.ogg ({size_kb:.1f} KB)", flush=True)

async def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmpdir:
        for k, txt in LINES.items():
            await synth_one(k, txt, tmpdir)
    print("ALL 12 RADIO VO CALLOUTS COMPLETE", flush=True)

if __name__ == "__main__":
    asyncio.run(main())
