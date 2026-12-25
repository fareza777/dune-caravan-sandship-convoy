import { BIOMES, CARRIAGE_BY_ID, LOCOMOTIVE_BY_ID, TURRET_BY_ID } from '../data/catalog';
import type { ActiveRunState, ThemeMode } from '../data/types';
import { WORLD_H, WORLD_W, type CombatSnapshot } from '../engine/combatEngine';

interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  orthoScale: number;
}

interface AtlasMeta {
  width: number;
  height: number;
  sprites: Record<string, SpriteRect>;
}

const TERRAIN_VS = `#version 300 es
precision highp float;
const vec2 POS[6] = vec2[](
  vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0),
  vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const TERRAIN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform float uTime;
uniform float uScroll;
uniform float uDarkMode;
uniform float uWindAngle;
uniform vec3 uSandLight;
uniform vec3 uSandShadow;
uniform vec2 uConvoyCenter; // normalized 0..1

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  // Subtle desert mirage / heat-haze distortion near upper horizon in sunlit mode
  float hazeMask = smoothstep(0.55, 0.98, vUv.y) * (1.0 - uDarkMode * 0.72);
  vec2 uv = vUv;
  uv.x += sin(vUv.y * 42.0 - uTime * 3.8) * 0.0026 * hazeMask;

  // World-scrolling dune coordinate
  vec2 p = vec2(uv.x * 4.2, uv.y * 7.4 + uScroll * 0.0115);

  // Rolling wind-sculpted desert dunes
  float dune1 = sin(p.y * 1.9 + sin(p.x * 1.4) * 1.35 + noise(p * 0.65) * 1.8);
  float dune2 = sin(p.y * 4.3 - p.x * 1.1 + noise(p * 1.4) * 1.2) * 0.35;
  float slope = clamp((dune1 + dune2) * 0.5 + 0.5, 0.0, 1.0);

  // Anisotropic fine wind-blown sand ripples
  float rippleFreq = p.y * 36.0 + p.x * 11.0 * cos(uWindAngle) + noise(p * 4.2) * 2.4;
  float ripple = sin(rippleFreq) * 0.5 + 0.5;
  float grain = noise(p * 34.0) * 0.08 - 0.04;

  vec3 col = mix(uSandShadow, uSandLight, smoothstep(0.14, 0.88, slope));
  col += (ripple - 0.5) * (uDarkMode > 0.5 ? 0.032 : 0.062);
  col += grain;

  // Subtle sunlit specular sparkle on dune crests (or cool moonlight rim in dark mode)
  float crestGlint = pow(smoothstep(0.76, 1.0, slope), 3.0) * ripple;
  vec3 glintCol = mix(vec3(1.0, 0.95, 0.80), vec3(0.45, 0.58, 0.82), uDarkMode);
  col += glintCol * crestGlint * (uDarkMode > 0.5 ? 0.14 : 0.22);

  // Twin caterpillar tread track ruts trailing cleanly behind the vertical sandship convoy!
  float trackDx = abs(uv.x - uConvoyCenter.x);
  float behindConvoy = smoothstep(uConvoyCenter.y + 0.02, uConvoyCenter.y - 0.06, uv.y);
  float rut = exp(-pow((trackDx - 0.048) / 0.015, 2.0)) * behindConvoy;
  float cleatMark = 0.72 + 0.28 * sin(p.y * 52.0);
  col = mix(col, uSandShadow * 0.72, rut * cleatMark * 0.52);

  // Warm oil-lantern ground glow around convoy in Dark Mode!
  if (uDarkMode > 0.5) {
    float distConvoy = length((uv - vec2(uConvoyCenter.x, uConvoyCenter.y - 0.06)) * vec2(1.0, 0.62));
    float lanternGlow = exp(-distConvoy * distConvoy * 14.0);
    col += vec3(0.42, 0.24, 0.07) * lanternGlow;
  } else {
    // Atmospheric horizon warmth at very top of battlefield
    float horizon = smoothstep(0.74, 1.0, vUv.y);
    col = mix(col, vec3(0.98, 0.92, 0.78), horizon * 0.34);
  }

  // Subtle geometric vignette to keep center convoy readability razor-sharp
  float vig = smoothstep(0.92, 0.28, length((vUv - 0.5) * vec2(1.15, 0.9)));
  col *= mix(0.86, 1.0, vig);

  outColor = vec4(col, 1.0);
}
`;

const SPRITE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; // -0.5..0.5

uniform vec2 uViewport;
uniform vec2 uPos;
uniform vec2 uSize;
uniform float uAngle;
uniform vec4 uUvRect; // u0, v0, u1, v1

out vec2 vUv;
out vec2 vWorldPos;

void main() {
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 scaled = aCorner * uSize;
  vec2 rotated = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  vec2 worldPos = uPos + rotated;
  vWorldPos = worldPos;

  vec2 ndc = (worldPos / uViewport) * 2.0 - 1.0;
  ndc.y = -ndc.y; // Top-left origin matching logical battlefield coordinates!
  gl_Position = vec4(ndc, 0.0, 1.0);

  vec2 t = aCorner + 0.5;
  vUv = vec2(mix(uUvRect.x, uUvRect.z, t.x), mix(uUvRect.y, uUvRect.w, t.y));
}
`;

const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vWorldPos;
out vec4 outColor;

uniform sampler2D uAlbedo;
uniform sampler2D uNormal;
uniform sampler2D uAO;
uniform sampler2D uMask; // R=Roughness, G=Metallic, B=Emissive Lantern Glow

uniform float uAngle;
uniform float uDarkMode;
uniform float uHitFlash;
uniform float uBoostGlow;
uniform float uIsShadow;
uniform float uTime;

void main() {
  vec4 albedoSample = texture(uAlbedo, vUv);
  if (albedoSample.a < 0.04) discard;

  if (uIsShadow > 0.5) {
    float sAlpha = albedoSample.a * (uDarkMode > 0.5 ? 0.42 : 0.28);
    outColor = vec4(0.16, 0.10, 0.05, sAlpha);
    return;
  }

  vec3 base = albedoSample.rgb;
  vec3 nRaw = texture(uNormal, vUv).rgb * 2.0 - 1.0;
  float ao = mix(0.45, 1.0, texture(uAO, vUv).r);
  vec3 mask = texture(uMask, vUv).rgb;
  float roughness = clamp(mask.r, 0.10, 0.95);
  float metallic = mask.g;
  float emissive = mask.b;

  // Rotate normal XY into screen space matching sprite orientation
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec3 N = normalize(vec3(
    nRaw.x * c - nRaw.y * s,
    -(nRaw.x * s + nRaw.y * c),
    max(0.18, nRaw.z)
  ));

  vec3 V = vec3(0.0, 0.0, 1.0);

  // Directional Sun (Light Mode) vs Cool Moon + Warm Oil Lanterns (Dark Mode)
  vec3 sunDir = normalize(mix(
    vec3(-0.48, -0.44, 0.76),
    vec3(0.36, -0.42, 0.83),
    uDarkMode
  ));
  vec3 keyColor = mix(vec3(1.16, 1.08, 0.94), vec3(0.50, 0.60, 0.84), uDarkMode);
  vec3 ambColor = mix(vec3(0.56, 0.52, 0.45), vec3(0.24, 0.27, 0.38), uDarkMode);

  float ndl = max(dot(N, sunDir), 0.0);
  vec3 H = normalize(sunDir + V);
  float shininess = mix(96.0, 12.0, roughness);
  float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.28, 1.35, metallic);

  // Subtle sunlit copper glint sweep across moving armor plates
  float glintWave = 0.85 + 0.15 * sin(uTime * 2.4 + vWorldPos.y * 0.04);
  vec3 specColor = mix(vec3(1.0, 0.96, 0.88), base * 1.45, metallic) * keyColor;

  vec3 lit = base * (ambColor + keyColor * ndl * 0.85) * ao;
  lit += specColor * spec * glintWave * (uDarkMode > 0.5 ? 0.55 : 0.85);

  // Turquoise sky/oasis rim highlight on metallic edges
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
  lit += mix(vec3(0.14, 0.46, 0.48), vec3(0.20, 0.30, 0.52), uDarkMode) * rim * (0.28 + 0.35 * metallic);

  // Oil-Lantern & Furnace Emissive Glow (extra warm in Dark Mode!)
  vec3 lanternCol = vec3(1.0, 0.72, 0.25);
  lit += lanternCol * emissive * mix(0.55, 1.85, uDarkMode);
  if (uDarkMode > 0.5) {
    // Warm local deck oil-lamp bounce across metallic copper decks
    lit += vec3(0.24, 0.14, 0.04) * (0.4 + metallic * 0.6) * ao;
  }

  // Pressure-Booster / Overdrive amber edge pulse
  if (uBoostGlow > 0.01) {
    float pulse = 0.5 + 0.5 * sin(uTime * 8.0);
    lit += vec3(0.95, 0.58, 0.12) * uBoostGlow * (0.16 + 0.18 * pulse);
  }

  // Crisp impact hit flash
  lit = mix(lit, vec3(1.0, 0.94, 0.82), clamp(uHitFlash, 0.0, 1.0) * 0.78);

  outColor = vec4(lit, albedoSample.a);
}
`;

export class WebGLConvoyRenderer {
  private glCanvas: HTMLCanvasElement;
  private fxCanvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private fxCtx: CanvasRenderingContext2D | null = null;

  private terrainProg: WebGLProgram | null = null;
  private spriteProg: WebGLProgram | null = null;
  private quadVao: WebGLVertexArrayObject | null = null;

  private texAlbedo: WebGLTexture | null = null;
  private texNormal: WebGLTexture | null = null;
  private texAO: WebGLTexture | null = null;
  private texMask: WebGLTexture | null = null;
  private fallbackAlbedoImg: HTMLImageElement | null = null;
  private vfxFlipbookImg: HTMLImageElement | null = null;

  private atlas: AtlasMeta | null = null;
  private ready = false;
  private dpr = 1;

  // Cached uniform locations
  private tLoc: Record<string, WebGLUniformLocation | null> = {};
  private sLoc: Record<string, WebGLUniformLocation | null> = {};

  // Visual drag highlight
  dragFromIndex: number | null = null;
  dragHoverIndex: number | null = null;
  selectedOrderCarriageTarget: boolean = false;

  constructor(glCanvas: HTMLCanvasElement, fxCanvas: HTMLCanvasElement) {
    this.glCanvas = glCanvas;
    this.fxCanvas = fxCanvas;
    this.fxCtx = fxCanvas.getContext('2d');
    this.initWebGL();
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`Shader compile error: ${log}`);
    }
    return sh;
  }

  private linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
    const vs = this.compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`Program link error: ${gl.getProgramInfoLog(prog)}`);
    }
    return prog;
  }

  private initWebGL(): void {
    const gl = this.glCanvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: false,
    });
    if (!gl) return;
    this.gl = gl;

    try {
      this.terrainProg = this.linkProgram(gl, TERRAIN_VS, TERRAIN_FS);
      this.spriteProg = this.linkProgram(gl, SPRITE_VS, SPRITE_FS);

      for (const name of ['uTime', 'uScroll', 'uDarkMode', 'uWindAngle', 'uSandLight', 'uSandShadow', 'uConvoyCenter']) {
        this.tLoc[name] = gl.getUniformLocation(this.terrainProg, name);
      }
      for (const name of [
        'uViewport', 'uPos', 'uSize', 'uAngle', 'uUvRect',
        'uAlbedo', 'uNormal', 'uAO', 'uMask',
        'uDarkMode', 'uHitFlash', 'uBoostGlow', 'uIsShadow', 'uTime',
      ]) {
        this.sLoc[name] = gl.getUniformLocation(this.spriteProg, name);
      }

      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([
          -0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
          -0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
        ]),
        gl.STATIC_DRAW,
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      this.quadVao = vao;

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    } catch (err) {
      console.warn('WebGL2 init fallback to 2D Canvas:', err);
      this.gl = null;
    }
  }

  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  private createTexture(gl: WebGL2RenderingContext, img: HTMLImageElement): WebGLTexture {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  async loadAssets(): Promise<void> {
    if (this.ready) return;
    const [atlasResp, albedoImg, normalImg, aoImg, maskImg, vfxImg] = await Promise.all([
      fetch('./sprites/convoy_atlas.json').then((r) => r.json() as Promise<AtlasMeta>),
      this.loadImage('./sprites/convoy_albedo.png'),
      this.loadImage('./sprites/convoy_normal.png'),
      this.loadImage('./sprites/convoy_ao.png'),
      this.loadImage('./sprites/convoy_mask.png'),
      this.loadImage('./art/vfx_flipbook.webp'),
    ]);

    this.atlas = atlasResp;
    this.fallbackAlbedoImg = albedoImg;
    this.vfxFlipbookImg = vfxImg;

    if (this.gl) {
      this.texAlbedo = this.createTexture(this.gl, albedoImg);
      this.texNormal = this.createTexture(this.gl, normalImg);
      this.texAO = this.createTexture(this.gl, aoImg);
      this.texMask = this.createTexture(this.gl, maskImg);
    }
    this.ready = true;
  }

  resize(cssWidth: number, cssHeight: number): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(cssWidth * this.dpr));
    const ph = Math.max(1, Math.round(cssHeight * this.dpr));
    if (this.glCanvas.width !== pw || this.glCanvas.height !== ph) {
      this.glCanvas.width = pw;
      this.glCanvas.height = ph;
    }
    if (this.fxCanvas.width !== pw || this.fxCanvas.height !== ph) {
      this.fxCanvas.width = pw;
      this.fxCanvas.height = ph;
    }
  }

  /** Converts pointer CSS coordinates on the canvas into logical WORLD_W x WORLD_H space. */
  screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.fxCanvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    return { x: nx * WORLD_W, y: ny * WORLD_H };
  }

  render(snap: CombatSnapshot, run: ActiveRunState, theme: ThemeMode): void {
    if (!this.ready || !this.atlas) return;
    const isDark = theme === 'dark';
    const biome = BIOMES[run.biomeIndex % BIOMES.length];
    const loco = LOCOMOTIVE_BY_ID[run.locomotiveId];

    // Subtle micro screen shake on ram impacts & boss blasts
    let shakeX = 0;
    let shakeY = 0;
    if (snap.shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * 2 * snap.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * snap.shakeIntensity;
    }

    if (this.gl && this.terrainProg && this.spriteProg && this.quadVao) {
      this.renderWebGL(snap, run, biome, loco?.sprite ?? 'loco_rammer', isDark, shakeX, shakeY);
    } else {
      this.renderFallback2D(snap, run, biome, loco?.sprite ?? 'loco_rammer', isDark, shakeX, shakeY);
    }

    // Crisp 2D Tactical & VFX Overlay (Hoses, Pulses, Reticle, Projectiles, Flipbook VFX, HP Bars)
    this.renderOverlay(snap, run, isDark, shakeX, shakeY);
  }

  private drawGlSprite(
    spriteId: string,
    x: number,
    y: number,
    size: number,
    angle: number,
    hitFlash: number,
    boostGlow: number,
    isShadow: boolean,
  ): void {
    const gl = this.gl!;
    const rect = this.atlas!.sprites[spriteId];
    if (!rect) return;
    gl.uniform2f(this.sLoc.uPos, x, y);
    gl.uniform2f(this.sLoc.uSize, size, size);
    gl.uniform1f(this.sLoc.uAngle, angle);
    gl.uniform4f(this.sLoc.uUvRect, rect.u0, rect.v0, rect.u1, rect.v1);
    gl.uniform1f(this.sLoc.uHitFlash, hitFlash);
    gl.uniform1f(this.sLoc.uBoostGlow, boostGlow);
    gl.uniform1f(this.sLoc.uIsShadow, isShadow ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  private renderWebGL(
    snap: CombatSnapshot,
    run: ActiveRunState,
    biome: (typeof BIOMES)[number],
    locoSprite: string,
    isDark: boolean,
    shakeX: number,
    shakeY: number,
  ): void {
    const gl = this.gl!;
    gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);

    // --- PASS 1: Animated Desert Dunes + Sand Ripples + Mirage Heat-Haze ---
    gl.useProgram(this.terrainProg!);
    gl.uniform1f(this.tLoc.uTime, snap.timeElapsed);
    gl.uniform1f(this.tLoc.uScroll, snap.duneScroll);
    gl.uniform1f(this.tLoc.uDarkMode, isDark ? 1.0 : 0.0);
    gl.uniform1f(this.tLoc.uWindAngle, snap.windAngle);
    const sandLight = isDark ? biome.sandColorDark : biome.sandColorLight;
    const sandShadow = isDark ? biome.duneShadowDark : biome.duneShadowLight;
    gl.uniform3f(this.tLoc.uSandLight, sandLight[0], sandLight[1], sandLight[2]);
    gl.uniform3f(this.tLoc.uSandShadow, sandShadow[0], sandShadow[1], sandShadow[2]);
    gl.uniform2f(
      this.tLoc.uConvoyCenter,
      snap.locoX / WORLD_W,
      1.0 - snap.locoY / WORLD_H,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // --- PASS 2 & 3: Grounded Shadows + Full 4-Map PBR Normal-Mapped 2.5D Sprites ---
    gl.useProgram(this.spriteProg!);
    gl.bindVertexArray(this.quadVao!);
    gl.uniform2f(this.sLoc.uViewport, WORLD_W, WORLD_H);
    gl.uniform1f(this.sLoc.uDarkMode, isDark ? 1.0 : 0.0);
    gl.uniform1f(this.sLoc.uTime, snap.timeElapsed);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texAlbedo);
    gl.uniform1i(this.sLoc.uAlbedo, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texNormal);
    gl.uniform1i(this.sLoc.uNormal, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.texAO);
    gl.uniform1i(this.sLoc.uAO, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.texMask);
    gl.uniform1i(this.sLoc.uMask, 3);

    const shOffX = isDark ? -6 : 9;
    const shOffY = isDark ? 7 : 10;

    // 1. Desert Mesas & Ruins (Shadows then PBR Meshes)
    for (const prop of snap.props) {
      const sz = 92 * prop.scale;
      this.drawGlSprite(prop.sprite, prop.x + shakeX + shOffX, prop.y + shakeY + shOffY, sz, prop.rot, 0, 0, true);
      this.drawGlSprite(prop.sprite, prop.x + shakeX, prop.y + shakeY, sz, prop.rot, 0, 0, false);
    }

    // 2. Enemy Raiders & Mega-Crawler Bosses (with smooth spawnScale entrance pop tween!)
    for (const e of snap.enemies) {
      const baseSz = e.isBoss ? 152 : e.isElite ? 84 : e.sprite === 'enemy_skiff' ? 64 : 76;
      const sz = baseSz * (0.4 + 0.6 * Math.min(1, e.spawnScale));
      this.drawGlSprite(e.sprite, e.x + shakeX + shOffX, e.y + shakeY + shOffY, sz, e.angle, 0, 0, true);
      this.drawGlSprite(e.sprite, e.x + shakeX, e.y + shakeY, sz, e.angle, e.hitFlash, e.isElite ? 0.35 : 0, false);
    }

    // 3. Player Linked Convoy Carriages (Rear -> Front for crisp 2.5D overlap)
    for (let i = run.carriages.length - 1; i >= 0; i--) {
      const car = run.carriages[i];
      const def = CARRIAGE_BY_ID[car.defId];
      const coord = snap.carriageCoords[i];
      if (!def || !coord) continue;
      const stats = snap.synergy.carriages[i];
      const sway = Math.sin(snap.timeElapsed * 4.2 + i * 0.9) * 1.4;
      const cx = coord.x + sway + shakeX;
      const cy = coord.y + shakeY;
      const boost =
        car.overdriveTimer > 0
          ? 1.0
          : stats?.isPressureBoosted
            ? 0.55
            : stats?.inCoolingLoop
              ? 0.35
              : 0.0;

      this.drawGlSprite(def.sprite, cx + shOffX, cy + shOffY, 74, 0, 0, 0, true);
      this.drawGlSprite(def.sprite, cx, cy, 74, 0, 0, boost, false);

      // Independent Rotating 3D Baked Roof Turret!
      if (car.turretId) {
        const tDef = TURRET_BY_ID[car.turretId];
        if (tDef) {
          const rx = -Math.sin(car.turretAngle) * car.recoil * 4;
          const ry = Math.cos(car.turretAngle) * car.recoil * 4;
          this.drawGlSprite(tDef.sprite, cx + rx, cy + ry - 2, 54, car.turretAngle, 0, boost * 0.6, false);
        }
      }
    }

    // 4. Lead Locomotive (with forward Ramming Lunge!)
    const lx = snap.locoX + shakeX;
    const ly = snap.locoY + snap.locoLungeY + shakeY;
    const ramGlow = snap.activeBuffs.ramSurgeTimer > 0 ? 1.0 : 0.0;
    this.drawGlSprite(locoSprite, lx + shOffX, ly + shOffY, 88, 0, 0, 0, true);
    this.drawGlSprite(locoSprite, lx, ly, 88, 0, 0, ramGlow, false);

    gl.bindVertexArray(null);
  }

  private renderFallback2D(
    snap: CombatSnapshot,
    run: ActiveRunState,
    biome: (typeof BIOMES)[number],
    locoSprite: string,
    isDark: boolean,
    shakeX: number,
    shakeY: number,
  ): void {
    const ctx = this.glCanvas.getContext('2d');
    if (!ctx || !this.fallbackAlbedoImg || !this.atlas) return;
    const scaleX = this.glCanvas.width / WORLD_W;
    const scaleY = this.glCanvas.height / WORLD_H;
    ctx.save();
    ctx.scale(scaleX, scaleY);
    const c = isDark ? biome.sandColorDark : biome.sandColorLight;
    ctx.fillStyle = `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const draw2D = (id: string, x: number, y: number, sz: number, ang: number) => {
      const r = this.atlas!.sprites[id];
      if (!r) return;
      ctx.save();
      ctx.translate(x + shakeX, y + shakeY);
      ctx.rotate(ang);
      ctx.drawImage(this.fallbackAlbedoImg!, r.x, r.y, r.w, r.h, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    };

    for (const e of snap.enemies) {
      draw2D(e.sprite, e.x, e.y, e.isBoss ? 140 : 68, e.angle);
    }
    for (let i = run.carriages.length - 1; i >= 0; i--) {
      const def = CARRIAGE_BY_ID[run.carriages[i].defId];
      const cc = snap.carriageCoords[i];
      if (def && cc) draw2D(def.sprite, cc.x, cc.y, 74, 0);
    }
    draw2D(locoSprite, snap.locoX, snap.locoY + snap.locoLungeY, 88, 0);
    ctx.restore();
  }

  private renderOverlay(
    snap: CombatSnapshot,
    run: ActiveRunState,
    isDark: boolean,
    shakeX: number,
    shakeY: number,
  ): void {
    const ctx = this.fxCtx;
    if (!ctx) return;
    const pw = this.fxCanvas.width;
    const ph = this.fxCanvas.height;
    ctx.clearRect(0, 0, pw, ph);

    ctx.save();
    ctx.scale(pw / WORLD_W, ph / WORLD_H);
    ctx.translate(shakeX, shakeY);

    // 1. Live Positional Brass Coupling Hoses & Flowing Steam/Water Packets!
    for (const link of snap.synergy.links) {
      const fromPt =
        link.fromIndex === -1
          ? { x: snap.locoX, y: snap.locoY + 26 + snap.locoLungeY }
          : {
              x: snap.carriageCoords[link.fromIndex]?.x ?? snap.locoX,
              y: (snap.carriageCoords[link.fromIndex]?.y ?? snap.locoY) + 22,
            };
      const toPt = {
        x: snap.carriageCoords[link.toIndex]?.x ?? snap.locoX,
        y: (snap.carriageCoords[link.toIndex]?.y ?? snap.locoY) - 22,
      };

      // Twin braided copper coupling hoses
      for (const side of [-10, 10]) {
        ctx.strokeStyle = '#5A3317';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(fromPt.x + side, fromPt.y);
        ctx.lineTo(toPt.x + side, toPt.y);
        ctx.stroke();

        ctx.strokeStyle =
          link.visualKind === 'loop'
            ? '#3CE0D5'
            : link.visualKind === 'overdrive'
              ? '#FFAE34'
              : link.visualKind === 'water'
                ? '#2DA5A5'
                : '#D9933B';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(fromPt.x + side, fromPt.y);
        ctx.lineTo(toPt.x + side, toPt.y);
        ctx.stroke();

        // Flowing pressurized pulse bead down the hose
        const phase = (snap.timeElapsed * (link.isBoosted ? 3.4 : 2.1) + (side > 0 ? 0.5 : 0)) % 1;
        const bx = fromPt.x + side + (toPt.x - fromPt.x) * phase;
        const by = fromPt.y + (toPt.y - fromPt.y) * phase;
        ctx.fillStyle = link.visualKind === 'loop' ? '#A4FFF7' : '#FFE799';
        ctx.beginPath();
        ctx.arc(bx, by, link.isBoosted ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Active Infinite Cooling-Steam Loop Glowing Geometric Ring!
      if (link.isCoolingLoop) {
        const mx = (fromPt.x + toPt.x) * 0.5;
        const my = (fromPt.y + toPt.y) * 0.5;
        const pulse = 1 + Math.sin(snap.timeElapsed * 5.2) * 0.14;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(snap.timeElapsed * 1.4);
        ctx.strokeStyle = 'rgba(61, 219, 210, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const rx = Math.cos(a) * 14 * pulse;
          const ry = Math.sin(a) * 14 * pulse;
          if (k === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Carriage Drag-Reorder / Order-Target Highlights
    for (let i = 0; i < snap.carriageCoords.length; i++) {
      const cc = snap.carriageCoords[i];
      const stats = snap.synergy.carriages[i];
      if (this.dragFromIndex === i || this.dragHoverIndex === i || this.selectedOrderCarriageTarget) {
        ctx.strokeStyle =
          this.dragHoverIndex === i
            ? '#3CE0D5'
            : this.selectedOrderCarriageTarget
              ? '#FFB84D'
              : '#F7D275';
        ctx.lineWidth = this.dragHoverIndex === i ? 2.8 : 1.8;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.roundRect(cc.x - 32, cc.y - 25, 64, 50, 8);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Small crisp 2x badge on Pressure-Boosted artillery cars
      if (stats?.isPressureBoosted) {
        ctx.fillStyle = 'rgba(42, 22, 8, 0.82)';
        ctx.beginPath();
        ctx.roundRect(cc.x + 22, cc.y - 22, 28, 15, 4);
        ctx.fill();
        ctx.strokeStyle = '#F2B84B';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#FFE48A';
        ctx.font = '700 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${stats.fireRateMult.toFixed(1)}x`, cc.x + 36, cc.y - 11.5);
      }
    }

    // 3. Telegraphed Enemy Mortar / Boss Barrage Target Rings
    for (const e of snap.enemies) {
      if (e.telegraphTimer > 0) {
        const p = 1 - Math.min(1, e.telegraphTimer / 1.05);
        ctx.strokeStyle = 'rgba(225, 76, 36, 0.88)';
        ctx.fillStyle = 'rgba(225, 76, 36, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.telegraphX, e.telegraphY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(e.telegraphX, e.telegraphY, 34 * (1 - p), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4. Engraved Brass Convoy Focus-Fire Reticle
    if (snap.focusActive) {
      const fx = snap.focusX;
      const fy = snap.focusY;
      const spin = snap.timeElapsed * 1.1;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.strokeStyle = snap.activeBuffs.focusSalvoTimer > 0 ? '#FFE066' : '#C97A2B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(spin);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Projectiles & Copper Heat Trails
    for (const p of snap.projectiles) {
      ctx.save();
      if (p.fromPlayer) {
        if (p.kind === 'mirror') {
          ctx.strokeStyle = '#FFF5C2';
          ctx.shadowColor = '#FFB833';
          ctx.shadowBlur = 10;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        } else if (p.kind === 'mortar') {
          const arc = Math.sin(Math.min(1, p.life / p.maxLife) * Math.PI) * 18;
          ctx.fillStyle = '#FF9C33';
          ctx.shadowColor = '#D85A17';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y - arc, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF2C2';
          ctx.beginPath();
          ctx.arc(p.x, p.y - arc, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = p.kind === 'blaster' ? '#E3B25C' : '#F8DF9C';
          ctx.lineWidth = p.kind === 'blaster' ? 3.5 : 2.4;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 0.024, p.y - p.vy * 0.024);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#EE4C2B';
        ctx.shadowColor = '#FF7B33';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.kind === 'enemy_mortar' ? 5.2 : 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Pooled VFX Particles (Nano Banana 3 4x4 Flipbook + Copper Heat Sparks!)
    const fb = this.vfxFlipbookImg;
    for (let i = 0; i < snap.particles.length; i++) {
      const pt = snap.particles[i];
      if (!pt.active) continue;
      const t = pt.age / pt.life;
      const sz = pt.size + (pt.endSize - pt.size) * t;
      const alpha = pt.alpha * (1 - t);
      if (alpha <= 0.02) continue;

      if (pt.flipbookRow >= 0 && fb && fb.complete) {
        const frame = Math.min(3, Math.floor(t * 4));
        const cell = fb.width / 4;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.drawImage(
          fb,
          frame * cell,
          pt.flipbookRow * cell,
          cell,
          cell,
          -sz * 0.5,
          -sz * 0.5,
          sz,
          sz,
        );
        ctx.restore();
      } else {
        ctx.fillStyle =
          pt.kind === 'heat_trail'
            ? `rgba(255, 148, 52, ${alpha})`
            : `rgba(255, 214, 118, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, sz * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6b. Expanding Hammered-Bronze Shockwave Rings & Radial Muzzle Flashes!
    for (const sw of snap.shockwaves) {
      const t = Math.min(1, sw.age / sw.life);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.2, (1 - t) * 5.2);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const mf of snap.muzzleFlashes) {
      const t = Math.min(1, mf.age / mf.life);
      const r = mf.size * (1 - t * 0.5);
      const grad = ctx.createRadialGradient(mf.x, mf.y, 1, mf.x, mf.y, r);
      grad.addColorStop(0, '#FFFBEB');
      grad.addColorStop(0.45, mf.color);
      grad.addColorStop(1, 'rgba(255, 140, 32, 0)');
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mf.x, mf.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6c. Sweeping Atmospheric Desert Wind Sand Streaks (dynamic wind-driven parallax)
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(182, 198, 228, 0.14)' : 'rgba(255, 238, 196, 0.34)';
    ctx.lineWidth = 1.4;
    const windDx = Math.cos(snap.windAngle) * 52;
    const windDy = 26 + Math.sin(snap.windAngle) * 14;
    for (let s = 0; s < 10; s++) {
      const sx = ((s * 97 + snap.timeElapsed * (125 + s * 11)) % (WORLD_W + 90)) - 45;
      const sy = ((s * 131 + snap.duneScroll * 0.72) % (WORLD_H + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + windDx, sy + windDy);
      ctx.stroke();
    }
    ctx.restore();

    // 7. Dust Screen Atmospheric Overlay
    if (snap.activeBuffs.dustScreenTimer > 0) {
      const dAlpha = Math.min(0.28, snap.activeBuffs.dustScreenTimer * 0.09);
      ctx.fillStyle = isDark
        ? `rgba(145, 122, 82, ${dAlpha})`
        : `rgba(232, 188, 110, ${dAlpha})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 8. Enemy Engraved Bronze HP Bars (higher contrast + larger crisp boss title)
    for (const e of snap.enemies) {
      const bw = e.isBoss ? 148 : 48;
      const bh = e.isBoss ? 10 : 6;
      const bx = e.x - bw * 0.5;
      const by = e.y - e.radius - (e.isBoss ? 22 : 12);
      const ratio = Math.max(0, e.hp / e.maxHp);

      ctx.fillStyle = 'rgba(22, 12, 6, 0.88)';
      ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      ctx.fillStyle = e.isBoss ? '#E24524' : '#CF5928';
      ctx.fillRect(bx, by, bw * ratio, bh);
      ctx.strokeStyle = '#DFAA4E';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);

      if (e.isBoss) {
        ctx.fillStyle = '#FFF5D8';
        ctx.font = '800 11.5px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(24, 12, 4, 0.92)';
        ctx.lineWidth = 3.2;
        const bossTitle = `${e.name.toUpperCase()} · P${e.bossPhase}`;
        ctx.strokeText(bossTitle, e.x, by - 6);
        ctx.fillText(bossTitle, e.x, by - 6);
      }
    }

    // 9. Floating Tactical Impact Callouts (with snappy ease-out pop-bounce tween!)
    for (const c of snap.callouts) {
      const t = Math.min(1, c.age / c.life);
      const pop = t < 0.16 ? 0.65 + (t / 0.16) * 0.55 : 1.2 - Math.min(0.2, (t - 0.16) * 0.4);
      const alpha = Math.max(0, 1 - Math.pow(t, 2));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.scale(pop * c.scale, pop * c.scale);
      ctx.font = '800 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(24, 12, 4, 0.95)';
      ctx.lineWidth = 3.6;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}
