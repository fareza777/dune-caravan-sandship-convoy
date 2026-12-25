import type { UserSettings } from '../data/types';

export type FoleySfxId =
  | 'valve_hiss'
  | 'mortar_thump'
  | 'ballista_snap'
  | 'sand_blaster'
  | 'coupling_clang'
  | 'tablet_press'
  | 'parchment_map'
  | 'water_condense'
  | 'ram_impact'
  | 'hull_hit'
  | 'explosion_sand'
  | 'repair_rivet'
  | 'victory_purge'
  | 'card_deal'
  | 'screen_whoosh'
  | 'boss_steam_roar'
  | 'shield_deflect'
  | 'focus_lock';

const SFX_FILES: Record<FoleySfxId, string> = {
  valve_hiss: './audio/sfx_valve_hiss.ogg',
  mortar_thump: './audio/sfx_mortar_thump.ogg',
  ballista_snap: './audio/sfx_ballista_snap.ogg',
  sand_blaster: './audio/sfx_sand_blaster.ogg',
  coupling_clang: './audio/sfx_coupling_clang.ogg',
  tablet_press: './audio/sfx_tablet_press.ogg',
  parchment_map: './audio/sfx_parchment_map.ogg',
  water_condense: './audio/sfx_water_condense.ogg',
  ram_impact: './audio/sfx_ram_impact.ogg',
  hull_hit: './audio/sfx_hull_hit.ogg',
  explosion_sand: './audio/sfx_explosion_sand.ogg',
  repair_rivet: './audio/sfx_repair_rivet.ogg',
  victory_purge: './audio/sfx_victory_purge.ogg',
  card_deal: './audio/sfx_card_deal.ogg',
  screen_whoosh: './audio/sfx_screen_whoosh.ogg',
  boss_steam_roar: './audio/sfx_boss_steam_roar.ogg',
  shield_deflect: './audio/sfx_shield_deflect.ogg',
  focus_lock: './audio/sfx_focus_lock.ogg',
};

export type RadioVoId =
  | 'combat_start'
  | 'boss_incoming'
  | 'loop_locked'
  | 'ult_ready'
  | 'overheat_vent'
  | 'dodged'
  | 'pod_destroyed'
  | 'hull_low'
  | 'victory'
  | 'boulder_ram'
  | 'slipstream'
  | 'stance';

const RADIO_VO_FILES: Record<RadioVoId, string> = {
  combat_start: './audio/vo_radio_combat_start.ogg',
  boss_incoming: './audio/vo_radio_boss_incoming.ogg',
  loop_locked: './audio/vo_radio_loop_locked.ogg',
  ult_ready: './audio/vo_radio_ult_ready.ogg',
  overheat_vent: './audio/vo_radio_overheat_vent.ogg',
  dodged: './audio/vo_radio_dodged.ogg',
  pod_destroyed: './audio/vo_radio_pod_destroyed.ogg',
  hull_low: './audio/vo_radio_hull_low.ogg',
  victory: './audio/vo_radio_victory.ogg',
  boulder_ram: './audio/vo_radio_boulder_ram.ogg',
  slipstream: './audio/vo_radio_slipstream.ogg',
  stance: './audio/vo_radio_stance.ogg',
};

const VO_FILES: Record<1 | 2 | 3, string> = {
  1: './audio/vo_intro_1.ogg',
  2: './audio/vo_intro_2.ogg',
  3: './audio/vo_intro_3.ogg',
};

/**
 * Non-Musical Tactile Foley, Desert Ambient & Spoken English VO Manager.
 * Strict Prinsip Salaf: ZERO musical instruments, ZERO melodies.
 * Features stereo spatial panning for flank combat foley and clean ambient ducking during VO.
 */
class FoleyAudioManager {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = false;
  private loaded = false;

  private windSrc: AudioBufferSourceNode | null = null;
  private treadSrc: AudioBufferSourceNode | null = null;
  private treadGain: GainNode | null = null;

  private voAudioEl: HTMLAudioElement | null = null;
  private voDucking = false;
  private lastRadioAt = 0;

  private sfxEnabled = true;
  private sfxVolume = 0.85;
  private ambientEnabled = true;
  private ambientVolume = 0.52;
  private inCombat = false;
  private lastPlayed = new Map<string, number>();

  applySettings(settings: UserSettings): void {
    this.sfxEnabled = settings.sfxEnabled;
    this.sfxVolume = settings.sfxVolume;
    this.ambientEnabled = settings.ambientEnabled;
    this.ambientVolume = settings.ambientVolume;
    if (this.voAudioEl) {
      this.voAudioEl.muted = !settings.sfxEnabled;
    }
    this.syncGains();
  }

  unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxBus = this.ctx.createGain();
      this.ambientBus = this.ctx.createGain();
      this.sfxBus.connect(this.ctx.destination);
      this.ambientBus.connect(this.ctx.destination);
      this.syncGains();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.loaded && !this.loading) {
      void this.preloadAll();
    } else if (this.loaded && !this.windSrc) {
      this.startAmbientLoops();
    }
  }

  setCombatMode(active: boolean): void {
    this.inCombat = active;
    if (this.treadGain && this.ctx) {
      const target = active ? 0.68 : 0.06;
      this.treadGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  pauseAll(): void {
    if (this.voAudioEl && !this.voAudioEl.paused) {
      this.voAudioEl.pause();
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  resumeAll(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  /** Plays a spoken English Cinematic Intro VO track with automatic desert-wind ducking. */
  playVoScene(sceneNumber: 1 | 2 | 3, onEnded?: () => void): void {
    this.stopVo();
    if (!this.sfxEnabled) {
      return;
    }
    const audio = new Audio(VO_FILES[sceneNumber]);
    audio.volume = Math.min(1.0, this.sfxVolume * 1.05);
    audio.preload = 'auto';
    this.voAudioEl = audio;
    this.voDucking = true;
    this.syncGains();

    audio.onended = () => {
      this.voDucking = false;
      this.syncGains();
      onEnded?.();
    };
    audio.onerror = () => {
      this.voDucking = false;
      this.syncGains();
    };
    void audio.play().catch(() => {
      // Autoplay policy before user gesture: stays graceful until first tap
      this.voDucking = false;
      this.syncGains();
    });
  }

  stopVo(): void {
    if (this.voAudioEl) {
      this.voAudioEl.onended = null;
      this.voAudioEl.pause();
      this.voAudioEl.currentTime = 0;
      this.voAudioEl = null;
    }
    this.voDucking = false;
    this.syncGains();
  }

  /** Plays a short English mechanical radio dispatch callout with anti-overlap spacing. */
  playRadio(id: RadioVoId, urgent: boolean = false): void {
    if (!this.sfxEnabled) return;
    const now = performance.now();
    if (!urgent && now - this.lastRadioAt < 3200) return;
    this.lastRadioAt = now;

    // Lazy decode & play through Web Audio bus if available, else HTMLAudioElement
    const cacheKey = `radio_${id}`;
    if (this.ctx && this.sfxBus) {
      const existing = this.buffers.get(cacheKey);
      if (existing) {
        const src = this.ctx.createBufferSource();
        src.buffer = existing;
        const g = this.ctx.createGain();
        g.gain.value = 0.92;
        src.connect(g).connect(this.sfxBus);
        src.start();
        return;
      }
      void fetch(RADIO_VO_FILES[id])
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((arr) => (arr && this.ctx ? this.ctx.decodeAudioData(arr) : null))
        .then((buf) => {
          if (!buf || !this.ctx || !this.sfxBus) return;
          this.buffers.set(cacheKey, buf);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const g = this.ctx.createGain();
          g.gain.value = 0.92;
          src.connect(g).connect(this.sfxBus);
          src.start();
        })
        .catch(() => {});
    }
  }

  private syncGains(): void {
    if (!this.ctx || !this.sfxBus || !this.ambientBus) return;
    const now = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(
      this.sfxEnabled ? this.sfxVolume : 0,
      now,
      0.04,
    );
    const duckMult = this.voDucking ? 0.38 : 1.0;
    this.ambientBus.gain.setTargetAtTime(
      this.ambientEnabled ? this.ambientVolume * duckMult : 0,
      now,
      0.12,
    );
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    this.loading = true;
    const entries: [string, string][] = [
      ['ambient_wind', './audio/ambient_desert_wind.ogg'],
      ['ambient_treads', './audio/ambient_convoy_treads.ogg'],
      ...Object.entries(SFX_FILES),
    ];
    // Load audio gently in batches of 2 so UI textures & WebGL PBR atlases ALWAYS load first with zero contention!
    for (let i = 0; i < entries.length; i += 2) {
      const batch = entries.slice(i, i + 2);
      await Promise.all(
        batch.map(async ([key, url]) => {
          try {
            const resp = await fetch(url);
            if (!resp.ok) return;
            const arr = await resp.arrayBuffer();
            const buf = await this.ctx!.decodeAudioData(arr);
            this.buffers.set(key, buf);
          } catch {
            // Graceful fallback in headless env
          }
        }),
      );
      if (i === 0) this.startAmbientLoops();
      await new Promise((r) => setTimeout(r, 24));
    }
    this.loaded = true;
    this.loading = false;
    this.startAmbientLoops();
  }

  private startAmbientLoops(): void {
    if (!this.ctx || !this.ambientBus) return;
    if (!this.windSrc && this.buffers.has('ambient_wind')) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.buffers.get('ambient_wind')!;
      s.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0.72;
      s.connect(g).connect(this.ambientBus);
      s.start();
      this.windSrc = s;
    }
    if (!this.treadSrc && this.buffers.has('ambient_treads')) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.buffers.get('ambient_treads')!;
      s.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = this.inCombat ? 0.68 : 0.06;
      s.connect(g).connect(this.ambientBus);
      s.start();
      this.treadSrc = s;
      this.treadGain = g;
    }
  }

  /**
   * Plays a crisp tactile non-musical foley sound with optional stereo pan (-1 left .. +1 right).
   */
  play(
    id: FoleySfxId,
    volume: number = 1.0,
    pan: number = 0,
    rateJitter: number = 0.06,
  ): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxBus) return;
    const nowMs = performance.now();
    const prev = this.lastPlayed.get(id) ?? 0;
    const minGap =
      id === 'sand_blaster' || id === 'ballista_snap' ? 60 : 32;
    if (nowMs - prev < minGap) return;
    this.lastPlayed.set(id, nowMs);

    const buf = this.buffers.get(id);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * rateJitter;
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1.25, volume));

    if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      src.connect(gain).connect(panner).connect(this.sfxBus);
    } else {
      src.connect(gain).connect(this.sfxBus);
    }
    src.start();
  }
}

export const foleyAudio = new FoleyAudioManager();
