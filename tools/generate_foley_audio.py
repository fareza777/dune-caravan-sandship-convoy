"""
Dune Caravan: Sandship Convoy — Non-Musical Tactile Foley & Desert Ambient Generator
Strict Prinsip Salaf: ZERO musical instruments, ZERO melodies, ZERO pitched chimes/bells.
100% physical desert wind, sand friction, steam pressure hisses, mechanical tread clatter,
pneumatic thumps, and metallic clasp/coupling transients.
Outputs compact OGG/MP3-compatible WAV/OGG files to public/audio/.
"""

import math
import os
import subprocess
import wave
import numpy as np

SR = 44100
OUT_DIR = r"e:\Dune Caravan\public\audio"
os.makedirs(OUT_DIR, exist_ok=True)
RNG = np.random.default_rng(42077)


def normalize(sig: np.ndarray, peak: float = 0.85) -> np.ndarray:
    m = float(np.max(np.abs(sig))) if sig.size else 1.0
    if m < 1e-6:
        return sig
    return (sig / m) * peak


def soft_clip(sig: np.ndarray, drive: float = 1.4) -> np.ndarray:
    return np.tanh(sig * drive) / math.tanh(drive)


def one_pole_lp(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    rc = 1.0 / (2.0 * math.pi * max(10.0, cutoff_hz))
    dt = 1.0 / SR
    a = dt / (rc + dt)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def one_pole_hp(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    return x - one_pole_lp(x, cutoff_hz)


def bandpass(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    return one_pole_lp(one_pole_hp(x, lo), hi)


def make_loopable(x: np.ndarray, fade_sec: float = 0.35) -> np.ndarray:
    n = int(fade_sec * SR)
    if n * 2 >= len(x):
        return x
    fade = np.linspace(0.0, 1.0, n)
    out = x.copy()
    head = out[:n].copy()
    tail = out[-n:].copy()
    out[:n] = head * fade + tail * (1.0 - fade)
    return out[:-n]


def save_ogg(name: str, sig: np.ndarray, bitrate: str = "64k"):
    sig = np.clip(sig, -1.0, 1.0)
    pcm = (sig * 32767.0).astype(np.int16)
    wav_path = os.path.join(OUT_DIR, f"{name}.wav")
    ogg_path = os.path.join(OUT_DIR, f"{name}.ogg")
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    # Convert to compact OGG Vorbis (supported by Chromium & Android WebView) + keep MP3/OGG clean
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", wav_path, "-c:a", "libvorbis", "-b:a", bitrate, ogg_path],
        check=True,
    )
    os.remove(wav_path)
    print(f"Generated {ogg_path} ({os.path.getsize(ogg_path)} bytes)", flush=True)


def gen_ambient_desert_wind():
    dur = 8.4
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    white = RNG.standard_normal(n)
    # Deep sweeping desert wind gust
    gust = 0.55 + 0.45 * np.sin(2 * math.pi * 0.18 * t) * np.cos(2 * math.pi * 0.07 * t + 0.8)
    wind_lo = bandpass(white, 90, 420) * gust * 1.4
    # Fine sand hiss sweeping against hammered copper hulls
    sand_mod = 0.4 + 0.6 * np.maximum(0.0, np.sin(2 * math.pi * 0.31 * t + 1.2))
    sand_hi = bandpass(RNG.standard_normal(n), 2400, 6200) * sand_mod * 0.22
    # Subtle warm dry-heat crackle
    crackle_imp = (RNG.random(n) > 0.9992).astype(np.float64) * RNG.uniform(-0.3, 0.3, n)
    crackle = bandpass(crackle_imp, 1200, 4800) * 0.35
    sig = make_loopable(wind_lo + sand_hi + crackle, 0.4)
    save_ogg("ambient_desert_wind", normalize(sig, 0.42), "64k")


def gen_ambient_convoy_treads():
    dur = 4.2
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    white = RNG.standard_normal(n)
    # Continuous gritty sand friction under caterpillar tracks
    sand_drag = bandpass(white, 450, 2600) * 0.25
    # Rhythmic mechanical tread cleat clatter (~9.5 cleats/sec)
    clatter = np.zeros(n)
    step = int(SR / 9.5)
    for pos in range(0, n - 400, step):
        jit = int(RNG.integers(-120, 120))
        p = max(0, min(n - 500, pos + jit))
        seg_n = 440
        env = np.exp(-np.linspace(0, 7.5, seg_n))
        grain = bandpass(RNG.standard_normal(seg_n), 140, 1100) * env * RNG.uniform(0.65, 1.0)
        clatter[p : p + seg_n] += grain
    # Low mechanical diesel/boiler chug rumble (non-musical filtered rumble)
    chug = bandpass(RNG.standard_normal(n), 55, 160) * (0.65 + 0.35 * np.sin(2 * math.pi * 4.75 * t)) * 0.8
    sig = make_loopable(sand_drag + clatter * 0.65 + chug, 0.2)
    save_ogg("ambient_convoy_treads", normalize(sig, 0.48), "64k")


def gen_sfx_valve_hiss():
    dur = 0.52
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Sharp brass latch click at 0ms
    click = bandpass(RNG.standard_normal(n), 1400, 4500) * np.exp(-t * 120.0) * 1.4
    # Pressurized steam jet
    env = (1.0 - np.exp(-t * 95.0)) * np.exp(-t * 7.2)
    hiss = bandpass(RNG.standard_normal(n), 1800, 7200) * env
    body = bandpass(RNG.standard_normal(n), 400, 1500) * env * 0.45
    save_ogg("sfx_valve_hiss", normalize(click + hiss + body, 0.80))


def gen_sfx_mortar_thump():
    dur = 0.62
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Pneumatic air compression drop (non-musical rapid downward pressure impulse 125Hz -> 36Hz)
    freq = 36.0 + 95.0 * np.exp(-t * 24.0)
    phase = 2.0 * math.pi * np.cumsum(freq) / SR
    thump = np.sin(phase) * np.exp(-t * 9.5) * 1.3
    # Chamber air blast & dust kick
    blast = bandpass(RNG.standard_normal(n), 120, 950) * np.exp(-t * 14.0) * 0.9
    recoil = bandpass(RNG.standard_normal(n), 900, 2800) * np.exp(-np.abs(t - 0.09) * 55.0) * 0.35
    save_ogg("sfx_mortar_thump", normalize(soft_clip(thump + blast + recoil), 0.88))


def gen_sfx_ballista_snap():
    dur = 0.34
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Taut dry wood/rope snap + air zip
    snap = bandpass(RNG.standard_normal(n), 500, 3200) * np.exp(-t * 68.0) * 1.6
    wood = bandpass(RNG.standard_normal(n), 180, 620) * np.exp(-t * 36.0) * 1.0
    zip_air = bandpass(RNG.standard_normal(n), 2200, 6800) * np.exp(-((t - 0.06) ** 2) / 0.0022) * 0.65
    save_ogg("sfx_ballista_snap", normalize(snap + wood + zip_air, 0.84))


def gen_sfx_sand_blaster():
    dur = 0.36
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    env = (1.0 - np.exp(-t * 130.0)) * np.exp(-t * 10.5)
    grit = bandpass(RNG.standard_normal(n), 1200, 6800) * env
    air = bandpass(RNG.standard_normal(n), 260, 1000) * env * 0.5
    save_ogg("sfx_sand_blaster", normalize(grit + air, 0.80))


def gen_sfx_coupling_clang():
    dur = 0.28
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Short mechanical heavy iron lock clank (strictly non-tonal metallic broadband transient)
    clank1 = bandpass(RNG.standard_normal(n), 320, 2600) * np.exp(-t * 48.0)
    clank2 = bandpass(RNG.standard_normal(n), 900, 4400) * np.exp(-np.abs(t - 0.045) * 75.0) * 0.8
    thud = one_pole_lp(RNG.standard_normal(n), 240) * np.exp(-t * 34.0) * 1.2
    save_ogg("sfx_coupling_clang", normalize(soft_clip(clank1 + clank2 + thud), 0.85))


def gen_sfx_tablet_press():
    dur = 0.14
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Crisp bronze plate mechanical clasp detent
    detent = bandpass(RNG.standard_normal(n), 1400, 5200) * np.exp(-t * 140.0) * 1.2
    leather = one_pole_lp(RNG.standard_normal(n), 380) * np.exp(-t * 65.0) * 0.9
    save_ogg("sfx_tablet_press", normalize(detent + leather, 0.72))


def gen_sfx_parchment_map():
    dur = 0.32
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    env = np.sin(math.pi * np.clip(t / dur, 0, 1)) ** 0.7
    rustle = bandpass(RNG.standard_normal(n), 1500, 5800) * env * (0.6 + 0.4 * np.sin(2 * math.pi * 22 * t))
    pin = bandpass(RNG.standard_normal(n), 800, 2800) * np.exp(-np.abs(t - 0.24) * 130.0) * 1.1
    save_ogg("sfx_parchment_map", normalize(rustle * 0.65 + pin, 0.75))


def gen_sfx_water_condense():
    dur = 0.44
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Cool steam condensing hiss + natural pressurized sight-tube droplet turbulence (non-musical)
    hiss = bandpass(RNG.standard_normal(n), 2200, 6200) * np.exp(-t * 9.0) * 0.5
    turb = np.zeros(n)
    for drop_t in (0.04, 0.11, 0.19, 0.28):
        dt = t - drop_t
        mask = (dt >= 0) & (dt < 0.055)
        f = 340.0 + 480.0 * (dt[mask] / 0.055)
        ph = 2 * math.pi * np.cumsum(f) / SR
        turb[mask] += np.sin(ph) * np.exp(-dt[mask] * 55.0) * 0.55
    save_ogg("sfx_water_condense", normalize(hiss + turb, 0.76))


def gen_sfx_ram_impact():
    dur = 0.72
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Colossal bronze prow smash + metallic crunch + spraying sand
    f = 28.0 + 130.0 * np.exp(-t * 32.0)
    sub = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t * 7.0) * 1.5
    crunch = bandpass(RNG.standard_normal(n), 320, 3200) * np.exp(-t * 11.5) * 1.3
    sand = bandpass(RNG.standard_normal(n), 1800, 6400) * (1.0 - np.exp(-t * 45.0)) * np.exp(-t * 5.2) * 0.7
    save_ogg("sfx_ram_impact", normalize(soft_clip(sub + crunch + sand, 1.8), 0.92))


def gen_sfx_hull_hit():
    dur = 0.26
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    thud = one_pole_lp(RNG.standard_normal(n), 340) * np.exp(-t * 28.0) * 1.4
    scrape = bandpass(RNG.standard_normal(n), 900, 3600) * np.exp(-t * 36.0) * 0.9
    save_ogg("sfx_hull_hit", normalize(soft_clip(thud + scrape), 0.84))


def gen_sfx_explosion_sand():
    dur = 0.85
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    f = 24.0 + 85.0 * np.exp(-t * 18.0)
    boom = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t * 5.5) * 1.3
    debris = bandpass(RNG.standard_normal(n), 160, 2200) * np.exp(-t * 6.5) * 1.2
    sand_fall = bandpass(RNG.standard_normal(n), 2200, 6800) * np.exp(-((t - 0.24) ** 2) / 0.045) * 0.55
    save_ogg("sfx_explosion_sand", normalize(soft_clip(boom + debris + sand_fall, 1.6), 0.90))


def gen_sfx_repair_rivet():
    dur = 0.45
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    sig = np.zeros(n)
    for hit_t in (0.02, 0.14, 0.26):
        dt = np.maximum(0.0, t - hit_t)
        m = (t >= hit_t).astype(np.float64)
        sig += m * bandpass(RNG.standard_normal(n), 600, 3800) * np.exp(-dt * 75.0)
    sig += bandpass(RNG.standard_normal(n), 1800, 5600) * np.exp(-np.abs(t - 0.36) * 38.0) * 0.5
    save_ogg("sfx_repair_rivet", normalize(sig, 0.80))


def gen_sfx_victory_purge():
    dur = 0.88
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Twin sequential pneumatic steam valve purges + satisfying mechanical lock clack (ZERO melody!)
    p1 = bandpass(RNG.standard_normal(n), 1400, 6200) * np.exp(-((t - 0.14) ** 2) / 0.012) * 0.9
    p2 = bandpass(RNG.standard_normal(n), 1800, 7200) * np.exp(-((t - 0.44) ** 2) / 0.024) * 1.0
    lock = bandpass(RNG.standard_normal(n), 320, 2200) * np.exp(-np.abs(t - 0.04) * 90.0) * 1.2
    save_ogg("sfx_victory_purge", normalize(p1 + p2 + lock, 0.82))


def gen_sfx_card_deal():
    dur = 0.16
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    slide = bandpass(RNG.standard_normal(n), 1600, 5800) * np.exp(-t * 42.0) * 0.75
    clack = bandpass(RNG.standard_normal(n), 480, 2600) * np.exp(-np.abs(t - 0.06) * 135.0) * 1.15
    save_ogg("sfx_card_deal", normalize(slide + clack, 0.74))


def gen_sfx_screen_whoosh():
    dur = 0.28
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    env = np.sin(math.pi * np.clip(t / dur, 0, 1)) ** 1.2
    whoosh = bandpass(RNG.standard_normal(n), 280, 1600) * env * 0.85
    sand = bandpass(RNG.standard_normal(n), 2400, 6200) * env * 0.30
    save_ogg("sfx_screen_whoosh", normalize(whoosh + sand, 0.62))


def gen_sfx_boss_steam_roar():
    dur = 1.15
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    # Massive low-pressure industrial boiler blowdown roar (strictly non-musical broadband pneumatic exhaust!)
    env = (1.0 - np.exp(-t * 14.0)) * np.exp(-np.maximum(0.0, t - 0.32) * 2.8)
    rumble = bandpass(RNG.standard_normal(n), 55, 220) * env * 1.4
    steam = bandpass(RNG.standard_normal(n), 900, 4800) * env * 0.85
    valve = bandpass(RNG.standard_normal(n), 320, 1800) * np.exp(-t * 45.0) * 1.3
    save_ogg("sfx_boss_steam_roar", normalize(soft_clip(rumble + steam + valve, 1.5), 0.92))


def gen_sfx_shield_deflect():
    dur = 0.22
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    ping = bandpass(RNG.standard_normal(n), 1100, 4600) * np.exp(-t * 58.0) * 1.25
    thump = one_pole_lp(RNG.standard_normal(n), 280) * np.exp(-t * 44.0) * 0.9
    save_ogg("sfx_shield_deflect", normalize(ping + thump, 0.78))


def gen_sfx_focus_lock():
    dur = 0.13
    n = int(dur * SR)
    t = np.linspace(0, dur, n)
    click1 = bandpass(RNG.standard_normal(n), 1800, 6200) * np.exp(-t * 170.0) * 1.1
    click2 = bandpass(RNG.standard_normal(n), 1400, 5000) * np.exp(-np.abs(t - 0.045) * 190.0) * 0.9
    save_ogg("sfx_focus_lock", normalize(click1 + click2, 0.72))


if __name__ == "__main__":
    gen_ambient_desert_wind()
    gen_ambient_convoy_treads()
    gen_sfx_valve_hiss()
    gen_sfx_mortar_thump()
    gen_sfx_ballista_snap()
    gen_sfx_sand_blaster()
    gen_sfx_coupling_clang()
    gen_sfx_tablet_press()
    gen_sfx_parchment_map()
    gen_sfx_water_condense()
    gen_sfx_ram_impact()
    gen_sfx_hull_hit()
    gen_sfx_explosion_sand()
    gen_sfx_repair_rivet()
    gen_sfx_victory_purge()
    gen_sfx_card_deal()
    gen_sfx_screen_whoosh()
    gen_sfx_boss_steam_roar()
    gen_sfx_shield_deflect()
    gen_sfx_focus_lock()
    print("ALL 20 NON-MUSICAL FOLEY & AMBIENT AUDIO ASSETS GENERATED!", flush=True)
