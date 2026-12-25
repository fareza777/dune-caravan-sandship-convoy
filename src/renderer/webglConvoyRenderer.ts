import { BIOMES, CARRIAGE_BY_ID, LOCOMOTIVE_BY_ID, TURRET_BY_ID } from '../data/catalog';
import type { ActiveRunState, ThemeMode } from '../data/types';
import { LANE_XS, WORLD_H, WORLD_W, type CombatSnapshot } from '../engine/combatEngine';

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

// v2.0 High-Speed Organic Sculpted Saharan Dunes (5 noise lookups/px + hardware dFdx/dFdy slope normals -> locked 60 FPS!)
const TERRAIN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform float uTime;
uniform float uScroll;
uniform float uDarkMode;
uniform float uWindAngle;
uniform float uBiomeIdx;
uniform vec3 uSandLight;
uniform vec3 uSandShadow;
uniform vec2 uConvoyCenter;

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

float fbm2(vec2 p) {
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  float v = 0.64 * noise(p);
  v += 0.36 * noise(rot * p * 2.08 + vec2(1.7, 3.1));
  return v;
}

void main() {
  // Subtle sunlit mirage heat-haze near upper horizon
  float hazeMask = smoothstep(0.62, 0.99, vUv.y) * (1.0 - uDarkMode * 0.78);
  vec2 uv = vUv;
  uv.x += sin(vUv.y * 36.0 - uTime * 3.4) * 0.0022 * hazeMask;

  // World-scrolling organic Saharan barchan crescent dunes (5 noise lookups total!)
  vec2 wp = vec2(uv.x * 2.5, uv.y * 4.4 + uScroll * 0.0068);
  float w1 = noise(wp * 0.78);
  vec2 warp = vec2(w1, noise(wp * 0.78 + vec2(4.6, 1.9)));
  float ridgeA = 1.0 - abs(fbm2(wp + warp * 0.92) * 2.0 - 1.0);
  float ridgeB = noise(wp * 2.35 - warp * 0.55);
  float h = clamp(ridgeA * 0.68 + ridgeB * 0.32, 0.0, 1.0);

  // Zero-cost hardware derivative slope normal (crisp directional desert sun shading, ZERO zebra stripes!)
  vec3 duneN = normalize(vec3(-dFdx(h) * 240.0, -dFdy(h) * 240.0, 1.0));
  vec3 sunDir = normalize(mix(vec3(-0.56, 0.44, 0.70), vec3(0.45, 0.40, 0.80), uDarkMode));
  float ndl = clamp(dot(duneN, sunDir) * 0.5 + 0.5, 0.0, 1.0);

  // Subtle wind-swept fine sand ripples modulated organically by warp field
  float fineRipple = sin(wp.y * 52.0 + wp.x * 16.0 * cos(uWindAngle) + warp.x * 8.5) * 0.5 + 0.5;
  float silicaGrain = (hash(floor(wp * 64.0)) - 0.5) * 0.036;

  // Rich warm golden-sandstone / moonlit-indigo base
  vec3 col = mix(uSandShadow, uSandLight, smoothstep(0.18, 0.86, ndl * 0.70 + h * 0.30));
  col += (fineRipple - 0.5) * (uDarkMode > 0.5 ? 0.024 : 0.042);
  col += silicaGrain;

  // Crisp sunlit crest silica glint
  float crest = pow(smoothstep(0.68, 0.97, ndl * h), 2.4);
  vec3 glintTint = mix(vec3(1.0, 0.92, 0.72), vec3(0.42, 0.58, 0.86), uDarkMode);
  col += glintTint * crest * (uDarkMode > 0.5 ? 0.16 : 0.22);

  // Distinct Biome Flank Borders (Citadel Oasis turquoise canals / Red Canyon rock ledges)
  float edgeDist = min(uv.x, 1.0 - uv.x);
  float edgeMask = smoothstep(0.095, 0.02, edgeDist + (warp.x - 0.5) * 0.03);
  if (uBiomeIdx > 2.5) {
    vec3 oasisWater = mix(vec3(0.12, 0.62, 0.64), vec3(0.07, 0.30, 0.38), uDarkMode);
    float shimmer = 0.88 + 0.12 * sin(wp.y * 24.0 - uTime * 3.0);
    col = mix(col, oasisWater * shimmer, edgeMask * 0.85);
  } else if (uBiomeIdx > 0.5) {
    vec3 ledge = mix(uSandShadow * 0.62, uSandShadow * 0.5, uDarkMode);
    col = mix(col, ledge, edgeMask * 0.72);
  }

  // Twin caterpillar tread ruts trailing behind current convoy lane!
  float trackDx = abs(uv.x - uConvoyCenter.x);
  float behindConvoy = smoothstep(uConvoyCenter.y + 0.02, uConvoyCenter.y - 0.07, uv.y);
  float rut = exp(-pow((trackDx - 0.056) / 0.015, 2.0)) * behindConvoy;
  float cleats = 0.72 + 0.28 * sin(wp.y * 74.0);
  col = mix(col, uSandShadow * 0.66, rut * cleats * 0.54);

  // Subtle carved guide tracks for the 3 steering lanes
  for (int i = -1; i <= 1; i++) {
    float lx = 0.5 + float(i) * (93.0 / 450.0);
    float laneLine = exp(-pow((uv.x - lx) / 0.004, 2.0));
    col = mix(col, mix(uSandShadow, vec3(0.45, 0.56, 0.78), uDarkMode), laneLine * 0.06);
  }

  // Warm golden oil-lantern spill across moonlit dunes in Dark Mode!
  if (uDarkMode > 0.5) {
    float dConvoy = length((uv - vec2(uConvoyCenter.x, uConvoyCenter.y - 0.08)) * vec2(1.0, 0.55));
    float lanternGlow = exp(-dConvoy * dConvoy * 12.5);
    col += vec3(0.48, 0.28, 0.08) * lanternGlow;
  } else {
    float horizon = smoothstep(0.78, 1.0, vUv.y);
    col = mix(col, vec3(0.98, 0.90, 0.74), horizon * 0.26);
  }

  // Rich painterly vignette for crisp center-arena readability
  float vig = smoothstep(0.96, 0.32, length((vUv - 0.5) * vec2(1.12, 0.88)));
  col *= mix(0.84, 1.0, vig);

  outColor = vec4(col, 1.0);
}
`;

const SPRITE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;

uniform vec2 uViewport;
uniform vec2 uPos;
uniform vec2 uSize;
uniform float uAngle;
uniform vec4 uUvRect;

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
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);

  vec2 t = aCorner + 0.5;
  vUv = vec2(mix(uUvRect.x, uUvRect.z, t.x), mix(uUvRect.y, uUvRect.w, t.y));
}
`;

// v2.0 High-Contrast Sculpted PBR Shader (rich hammered-copper saturation + crisp silhouette pop!)
const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vWorldPos;
out vec4 outColor;

uniform sampler2D uAlbedo;
uniform sampler2D uNormal;
uniform sampler2D uAO;
uniform sampler2D uMask;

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
    float sAlpha = albedoSample.a * (uDarkMode > 0.5 ? 0.50 : 0.34);
    outColor = vec4(0.14, 0.08, 0.03, sAlpha);
    return;
  }

  // Deepen washed-out specular whites into rich physical copper, alabaster & cedar tones!
  vec3 raw = albedoSample.rgb;
  float luma = dot(raw, vec3(0.299, 0.587, 0.114));
  vec3 base = mix(vec3(luma), raw, 1.24) * 0.91;

  vec3 nRaw = texture(uNormal, vUv).rgb * 2.0 - 1.0;
  float ao = mix(0.32, 1.0, pow(texture(uAO, vUv).r, 1.25));
  vec3 mask = texture(uMask, vUv).rgb;
  float roughness = clamp(mask.r, 0.10, 0.95);
  float metallic = mask.g;
  float emissive = mask.b;

  float c = cos(uAngle);
  float s = sin(uAngle);
  vec3 N = normalize(vec3(
    nRaw.x * c - nRaw.y * s,
    -(nRaw.x * s + nRaw.y * c),
    max(0.16, nRaw.z)
  ));
  vec3 V = vec3(0.0, 0.0, 1.0);

  vec3 sunDir = normalize(mix(vec3(-0.50, -0.44, 0.74), vec3(0.38, -0.42, 0.82), uDarkMode));
  vec3 keyColor = mix(vec3(1.18, 1.04, 0.86), vec3(0.52, 0.64, 0.90), uDarkMode);
  vec3 ambColor = mix(vec3(0.46, 0.40, 0.34), vec3(0.22, 0.26, 0.40), uDarkMode);

  float ndl = max(dot(N, sunDir), 0.0);
  vec3 H = normalize(sunDir + V);
  float shininess = mix(92.0, 14.0, roughness);
  float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.22, 1.38, metallic);

  float glintWave = 0.86 + 0.14 * sin(uTime * 2.5 + vWorldPos.y * 0.04);
  vec3 specColor = mix(vec3(1.0, 0.94, 0.82), base * 1.55, metallic) * keyColor;

  vec3 lit = base * (ambColor + keyColor * ndl * 0.92) * ao;
  lit += specColor * spec * glintWave * (uDarkMode > 0.5 ? 0.58 : 0.82);

  // Subtle warm bronze silhouette edge darkening on grazing angles so vehicles POP over bright dunes!
  float edgeDark = smoothstep(0.0, 0.45, max(dot(N, V), 0.0));
  lit *= mix(0.68, 1.0, edgeDark);

  // Turquoise oasis sky rim highlight on metal
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.8);
  lit += mix(vec3(0.10, 0.46, 0.48), vec3(0.22, 0.34, 0.62), uDarkMode) * rim * (0.22 + 0.38 * metallic);

  // Emissive Oil-Lantern & Furnace Glow
  lit += vec3(1.0, 0.70, 0.22) * emissive * mix(0.65, 2.05, uDarkMode);
  if (uDarkMode > 0.5) {
    lit += vec3(0.28, 0.16, 0.04) * (0.4 + metallic * 0.65) * ao;
  }

  if (uBoostGlow > 0.01) {
    float pulse = 0.5 + 0.5 * sin(uTime * 8.5);
    lit += vec3(0.98, 0.60, 0.14) * uBoostGlow * (0.18 + 0.20 * pulse);
  }

  lit = mix(lit, vec3(1.0, 0.95, 0.82), clamp(uHitFlash, 0.0, 1.0) * 0.82);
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

  private tLoc: Record<string, WebGLUniformLocation | null> = {};
  private sLoc: Record<string, WebGLUniformLocation | null> = {};

  dragFromIndex: number | null = null;
  dragHoverIndex: number | null = null;
  selectedOrderCarriageTarget = false;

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

      for (const name of [
        'uTime', 'uScroll', 'uDarkMode', 'uWindAngle', 'uBiomeIdx',
        'uSandLight', 'uSandShadow', 'uConvoyCenter',
      ]) {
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

    // PASS 1: Organic Multi-Octave FBM Sculpted Dunes + Biome Flanks + Mirage Heat-Haze
    gl.useProgram(this.terrainProg!);
    gl.uniform1f(this.tLoc.uTime, snap.timeElapsed);
    gl.uniform1f(this.tLoc.uScroll, snap.duneScroll);
    gl.uniform1f(this.tLoc.uDarkMode, isDark ? 1.0 : 0.0);
    gl.uniform1f(this.tLoc.uWindAngle, snap.windAngle);
    gl.uniform1f(this.tLoc.uBiomeIdx, run.biomeIndex % 4);
    const sandLight = isDark ? biome.sandColorDark : biome.sandColorLight;
    const sandShadow = isDark ? biome.duneShadowDark : biome.duneShadowLight;
    gl.uniform3f(this.tLoc.uSandLight, sandLight[0], sandLight[1], sandLight[2]);
    gl.uniform3f(this.tLoc.uSandShadow, sandShadow[0], sandShadow[1], sandShadow[2]);
    gl.uniform2f(this.tLoc.uConvoyCenter, snap.locoX / WORLD_W, 1.0 - snap.locoY / WORLD_H);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // PASS 2 & 3: Grounded Drop Shadows + Sculpted 4-Map PBR 2.5D Sprites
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

    const shOffX = isDark ? -7 : 10;
    const shOffY = isDark ? 8 : 11;

    // 1. Desert Mesas & Ruins
    for (const prop of snap.props) {
      const sz = 96 * prop.scale;
      this.drawGlSprite(prop.sprite, prop.x + shakeX + shOffX, prop.y + shakeY + shOffY, sz, prop.rot, 0, 0, true);
      this.drawGlSprite(prop.sprite, prop.x + shakeX, prop.y + shakeY, sz, prop.rot, 0, 0, false);
    }

    // 2. Enemy Raiders & Mega-Crawler Bosses (~18% bolder diorama scale!)
    for (const e of snap.enemies) {
      const baseSz = e.isBoss ? 168 : e.isElite ? 96 : e.sprite === 'enemy_skiff' ? 74 : 88;
      const sz = baseSz * (0.4 + 0.6 * Math.min(1, e.spawnScale));
      this.drawGlSprite(e.sprite, e.x + shakeX + shOffX, e.y + shakeY + shOffY, sz, e.angle, 0, 0, true);
      this.drawGlSprite(e.sprite, e.x + shakeX, e.y + shakeY, sz, e.angle, e.hitFlash, e.isElite ? 0.35 : 0, false);
    }

    // 3. Articulated Snake-Following Convoy Carriages
    for (let i = run.carriages.length - 1; i >= 0; i--) {
      const car = run.carriages[i];
      const def = CARRIAGE_BY_ID[car.defId];
      const coord = snap.carriageCoords[i];
      if (!def || !coord) continue;
      const stats = snap.synergy.carriages[i];
      const sway = Math.sin(snap.timeElapsed * 4.2 + i * 0.9) * 1.2;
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

      this.drawGlSprite(def.sprite, cx + shOffX, cy + shOffY, 86, coord.tilt, 0, 0, true);
      this.drawGlSprite(def.sprite, cx, cy, 86, coord.tilt, 0, boost, false);

      if (car.turretId) {
        const tDef = TURRET_BY_ID[car.turretId];
        if (tDef) {
          const rx = -Math.sin(car.turretAngle) * car.recoil * 4.5;
          const ry = Math.cos(car.turretAngle) * car.recoil * 4.5;
          this.drawGlSprite(tDef.sprite, cx + rx, cy + ry - 2, 62, car.turretAngle, 0, boost * 0.6, false);
        }
      }
    }

    // 4. Articulated Lead Locomotive
    const lx = snap.locoX + shakeX;
    const ly = snap.locoY + snap.locoLungeY + shakeY;
    const ramGlow = snap.activeBuffs.ramSurgeTimer > 0 ? 1.0 : 0.0;
    this.drawGlSprite(locoSprite, lx + shOffX, ly + shOffY, 102, snap.locoTilt, 0, 0, true);
    this.drawGlSprite(locoSprite, lx, ly, 102, snap.locoTilt, 0, ramGlow, false);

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
    ctx.save();
    ctx.scale(this.glCanvas.width / WORLD_W, this.glCanvas.height / WORLD_H);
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
    for (const e of snap.enemies) draw2D(e.sprite, e.x, e.y, e.isBoss ? 156 : 82, e.angle);
    for (let i = run.carriages.length - 1; i >= 0; i--) {
      const def = CARRIAGE_BY_ID[run.carriages[i].defId];
      const cc = snap.carriageCoords[i];
      if (def && cc) draw2D(def.sprite, cc.x, cc.y, 84, cc.tilt);
    }
    draw2D(locoSprite, snap.locoX, snap.locoY + snap.locoLungeY, 98, snap.locoTilt);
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

    // 0. Persistent Scorched Sand Blast Craters scrolling down the dunes
    for (const cr of snap.craters) {
      const grad = ctx.createRadialGradient(cr.x, cr.y, cr.radius * 0.15, cr.x, cr.y, cr.radius);
      grad.addColorStop(0, `rgba(26, 15, 7, ${cr.alpha})`);
      grad.addColorStop(0.65, `rgba(74, 42, 18, ${cr.alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(74, 42, 18, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cr.x, cr.y, cr.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 0b. Subtle Active Lane Target Indicator ahead of Lead Locomotive
    const targetX = LANE_XS[snap.laneIndex];
    if (Math.abs(targetX - snap.locoX) > 6) {
      ctx.strokeStyle = 'rgba(245, 198, 92, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(snap.locoX, snap.locoY - 36);
      ctx.lineTo(targetX, snap.locoY - 82);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 1. Articulated Curved Brass Coupling Hoses & Flowing Steam/Water Pulses!
    for (const link of snap.synergy.links) {
      const fromPt =
        link.fromIndex === -1
          ? { x: snap.locoX, y: snap.locoY + 30 + snap.locoLungeY }
          : {
              x: snap.carriageCoords[link.fromIndex]?.x ?? snap.locoX,
              y: (snap.carriageCoords[link.fromIndex]?.y ?? snap.locoY) + 25,
            };
      const toPt = {
        x: snap.carriageCoords[link.toIndex]?.x ?? snap.locoX,
        y: (snap.carriageCoords[link.toIndex]?.y ?? snap.locoY) - 25,
      };
      const midX = (fromPt.x + toPt.x) * 0.5;
      const midY = (fromPt.y + toPt.y) * 0.5;

      for (const side of [-12, 12]) {
        ctx.strokeStyle = '#4B2810';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(fromPt.x + side, fromPt.y);
        ctx.quadraticCurveTo(midX + side, midY, toPt.x + side, toPt.y);
        ctx.stroke();

        ctx.strokeStyle =
          link.visualKind === 'loop'
            ? '#3CE0D5'
            : link.visualKind === 'overdrive'
              ? '#FFAE34'
              : link.visualKind === 'water'
                ? '#2DA5A5'
                : '#E29E42';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fromPt.x + side, fromPt.y);
        ctx.quadraticCurveTo(midX + side, midY, toPt.x + side, toPt.y);
        ctx.stroke();

        const phase = (snap.timeElapsed * (link.isBoosted ? 3.5 : 2.2) + (side > 0 ? 0.5 : 0)) % 1;
        const bx = fromPt.x + side + (toPt.x - fromPt.x) * phase;
        const by = fromPt.y + (toPt.y - fromPt.y) * phase;
        ctx.fillStyle = link.visualKind === 'loop' ? '#A4FFF7' : '#FFF0AE';
        ctx.beginPath();
        ctx.arc(bx, by, link.isBoosted ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (link.isCoolingLoop) {
        const pulse = 1 + Math.sin(snap.timeElapsed * 5.2) * 0.14;
        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(snap.timeElapsed * 1.5);
        ctx.strokeStyle = 'rgba(66, 232, 224, 0.9)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const rx = Math.cos(a) * 15 * pulse;
          const ry = Math.sin(a) * 15 * pulse;
          if (k === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Carriage Drag-Reorder / Mk Upgrade Chevrons / Booster Badges
    for (let i = 0; i < snap.carriageCoords.length; i++) {
      const cc = snap.carriageCoords[i];
      const car = run.carriages[i];
      const stats = snap.synergy.carriages[i];
      if (this.dragFromIndex === i || this.dragHoverIndex === i || this.selectedOrderCarriageTarget) {
        ctx.strokeStyle =
          this.dragHoverIndex === i
            ? '#3CE0D5'
            : this.selectedOrderCarriageTarget
              ? '#FFB84D'
              : '#F7D275';
        ctx.lineWidth = this.dragHoverIndex === i ? 3.0 : 2.0;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.roundRect(cc.x - 36, cc.y - 28, 72, 56, 9);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (stats?.isPressureBoosted) {
        ctx.fillStyle = 'rgba(34, 17, 6, 0.88)';
        ctx.beginPath();
        ctx.roundRect(cc.x + 28, cc.y - 24, 34, 17, 5);
        ctx.fill();
        ctx.strokeStyle = '#F2B84B';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#FFE999';
        ctx.font = '800 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${stats.fireRateMult.toFixed(1)}x`, cc.x + 45, cc.y - 12);
      }
      if ((car?.upgradeLevel ?? 1) > 1) {
        ctx.fillStyle = 'rgba(14, 62, 66, 0.92)';
        ctx.beginPath();
        ctx.roundRect(cc.x - 56, cc.y - 24, 28, 17, 5);
        ctx.fill();
        ctx.strokeStyle = '#4CE6DE';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#C6FFFB';
        ctx.font = '800 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`Mk${car.upgradeLevel}`, cc.x - 42, cc.y - 12);
      }
    }

    // 3. Telegraphed Enemy Mortar / Boss Barrage Target Rings (Dodge by Swerving Lanes!)
    for (const e of snap.enemies) {
      if (e.telegraphTimer > 0) {
        const p = 1 - Math.min(1, e.telegraphTimer / 1.18);
        ctx.strokeStyle = 'rgba(235, 68, 30, 0.94)';
        ctx.fillStyle = 'rgba(235, 68, 30, 0.18)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(e.telegraphX, e.telegraphY, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(e.telegraphX, e.telegraphY, 38 * (1 - p), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4. Engraved Brass Focus-Fire Reticle
    if (snap.focusActive) {
      ctx.save();
      ctx.translate(snap.focusX, snap.focusY);
      ctx.strokeStyle = snap.activeBuffs.focusSalvoTimer > 0 ? '#FFE678' : '#C97A2B';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(snap.timeElapsed * 1.2);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Projectiles & Copper Heat Trails
    for (const p of snap.projectiles) {
      ctx.save();
      if (p.fromPlayer) {
        if (p.kind === 'mirror') {
          ctx.strokeStyle = '#FFF7CC';
          ctx.shadowColor = '#FFB833';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 0.036, p.y - p.vy * 0.036);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        } else if (p.kind === 'mortar') {
          const arc = Math.sin(Math.min(1, p.life / p.maxLife) * Math.PI) * 22;
          ctx.fillStyle = '#FF9C33';
          ctx.shadowColor = '#D85A17';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y - arc, 6.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF6D0';
          ctx.beginPath();
          ctx.arc(p.x, p.y - arc, 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = p.kind === 'blaster' ? '#E8B860' : '#FFE8A8';
          ctx.lineWidth = p.kind === 'blaster' ? 3.8 : 2.8;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 0.026, p.y - p.vy * 0.026);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#F24D2A';
        ctx.shadowColor = '#FF7B33';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.kind === 'enemy_mortar' ? 5.8 : 4.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Pooled VFX Flipbook + Shockwaves + Muzzle Flashes + Wind Sand Streaks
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
        ctx.drawImage(fb, frame * cell, pt.flipbookRow * cell, cell, cell, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        ctx.fillStyle = pt.kind === 'heat_trail' ? `rgba(255, 148, 52, ${alpha})` : `rgba(255, 220, 126, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, sz * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const sw of snap.shockwaves) {
      const t = Math.min(1, sw.age / sw.life);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.88;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.4, (1 - t) * 5.6);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const mf of snap.muzzleFlashes) {
      const t = Math.min(1, mf.age / mf.life);
      const r = mf.size * (1 - t * 0.45);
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

    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(182, 198, 228, 0.16)' : 'rgba(255, 240, 200, 0.36)';
    ctx.lineWidth = 1.5;
    const windDx = Math.cos(snap.windAngle) * 54;
    const windDy = 26 + Math.sin(snap.windAngle) * 14;
    for (let s = 0; s < 10; s++) {
      const sx = ((s * 97 + snap.timeElapsed * (128 + s * 11)) % (WORLD_W + 90)) - 45;
      const sy = ((s * 131 + snap.duneScroll * 0.72) % (WORLD_H + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + windDx, sy + windDy);
      ctx.stroke();
    }
    ctx.restore();

    // Tactical Slow-Mo Aim Vignette
    if (snap.tacticalSlowMo) {
      ctx.strokeStyle = 'rgba(240, 186, 72, 0.55)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, WORLD_W - 10, WORLD_H - 10);
    }

    if (snap.activeBuffs.dustScreenTimer > 0) {
      const dAlpha = Math.min(0.28, snap.activeBuffs.dustScreenTimer * 0.09);
      ctx.fillStyle = isDark ? `rgba(145, 122, 82, ${dAlpha})` : `rgba(232, 188, 110, ${dAlpha})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 7. Enemy HP Bars
    for (const e of snap.enemies) {
      const bw = e.isBoss ? 156 : 52;
      const bh = e.isBoss ? 10 : 6;
      const bx = e.x - bw * 0.5;
      const by = e.y - e.radius - (e.isBoss ? 24 : 13);
      const ratio = Math.max(0, e.hp / e.maxHp);

      ctx.fillStyle = 'rgba(22, 12, 6, 0.9)';
      ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      ctx.fillStyle = e.isBoss ? '#E84222' : '#D45926';
      ctx.fillRect(bx, by, bw * ratio, bh);
      ctx.strokeStyle = '#E5B254';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);

      if (e.isBoss) {
        ctx.fillStyle = '#FFF5D8';
        ctx.font = '800 12px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(24, 12, 4, 0.94)';
        ctx.lineWidth = 3.4;
        const bossTitle = `${e.name.toUpperCase()} · P${e.bossPhase}`;
        ctx.strokeText(bossTitle, e.x, by - 6);
        ctx.fillText(bossTitle, e.x, by - 6);
      }
    }

    // 8. Floating Combat Popups (ease-out bounce)
    for (const c of snap.callouts) {
      const t = Math.min(1, c.age / c.life);
      const pop = t < 0.16 ? 0.65 + (t / 0.16) * 0.55 : 1.2 - Math.min(0.2, (t - 0.16) * 0.4);
      const alpha = Math.max(0, 1 - Math.pow(t, 2));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.scale(pop * c.scale, pop * c.scale);
      ctx.font = '800 14.5px sans-serif';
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
