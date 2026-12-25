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

// v3.1 Mali-G52 / Mobile GPU Precision-Safe Analytical C2 Quintic Dune Shader (ZERO dFdx blockiness, ZERO diagonal creases!)
const TERRAIN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform float uTime;
uniform float uScroll;
uniform float uDarkMode;
uniform float uWindAngle;
uniform float uBiomeIdx;
uniform float uCamZoom;
uniform vec2 uCamShift;
uniform vec3 uSandLight;
uniform vec3 uSandShadow;
uniform vec2 uConvoyCenter;

// 100% precision-safe Dave Hoskins hash (zero sin() precision breakdown on Mali/PowerVR/Adreno!)
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Analytical C2-continuous quintic noise returning vec3(value, d/dx, d/dy) — silky smooth on every mobile GPU!
vec3 noised(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);

  float a = hash21(i + vec2(0.0, 0.0));
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  float k0 = a;
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;

  float val = k0 + k1 * u.x + k2 * u.y + k4 * u.x * u.y;
  vec2 grad = du * vec2(k1 + k4 * u.y, k2 + k4 * u.x);
  return vec3(val, grad);
}

void main() {
  vec2 uv = (vUv - 0.5) / uCamZoom + 0.5 + uCamShift;

  // Subtle sunlit mirage heat-haze near upper horizon
  float hazeBoost = uBiomeIdx < 0.5 ? 1.35 : 0.9;
  float hazeMask = smoothstep(0.60, 0.99, uv.y) * (1.0 - uDarkMode * 0.78);
  uv.x += sin(uv.y * 34.0 - uTime * 3.4) * 0.0020 * hazeMask * hazeBoost;

  // World-scrolling organic Saharan barchan dunes using exact analytical derivatives (ZERO grid artifacts!)
  vec2 wp = vec2(uv.x * 2.25, uv.y * 3.9 + uScroll * 0.0064);

  // Primary sweeping crescent dune swell + soft domain warp (ultra-fast 2 analytical octaves for <2ms Mali-G52!)
  vec3 wA = noised(wp * 0.65);
  vec2 warped = wp + vec2(wA.x - 0.5, wA.y * 0.35) * 1.1;
  vec3 d1 = noised(warped * vec2(0.95, 1.38));

  float h = clamp(d1.x * 0.78 + wA.x * 0.22, 0.0, 1.0);
  vec2 slope = d1.yz * 0.82 + wA.yz * 0.18;

  vec3 duneN = normalize(vec3(-slope.x * 2.45, -slope.y * 2.45, 1.0));
  vec3 sunDir = normalize(mix(vec3(-0.58, 0.42, 0.70), vec3(0.45, 0.40, 0.80), uDarkMode));
  float ndl = clamp(dot(duneN, sunDir) * 0.5 + 0.5, 0.0, 1.0);

  // Crisp asymmetric wind-carved sand-ripple ridges (sharp sunlit crest + shadow trough, ZERO blurry sine!)
  float ripPhase = wp.y * 54.0 + wp.x * 15.0 * cos(uWindAngle) + wA.x * 7.8;
  float ripWave = 1.0 - abs(sin(ripPhase));
  float sharpRipple = ripWave * ripWave;
  float crossRip = sin(wp.y * 112.0 - wp.x * 28.0 + wA.y * 5.0) * 0.5 + 0.5;

  // World-locked fine quartz sand grain + subtle sunlit mica glints on dune crests (crisp, never noisy!)
  vec2 grainCell = floor(vec2(uv.x * 340.0, uv.y * 680.0 + uScroll * 1.09));
  float sandGrit = hash21(grainCell) - 0.5;
  float coarseGrit = hash21(floor(grainCell * 0.35)) - 0.5;
  float quartzSpark = step(0.9975, hash21(grainCell + vec2(17.3, 41.9))) * smoothstep(0.66, 0.95, ndl);

  vec3 col = mix(uSandShadow, uSandLight, smoothstep(0.14, 0.86, ndl * 0.70 + h * 0.30));
  col += (sharpRipple - 0.45) * (uDarkMode > 0.5 ? 0.036 : 0.062);
  col += (crossRip - 0.5) * (uDarkMode > 0.5 ? 0.012 : 0.020);
  col += (sandGrit * 0.036 + coarseGrit * 0.024) * (uDarkMode > 0.5 ? 0.65 : 1.0);

  // Biome-specific crisp ground micro-details
  if (uBiomeIdx < 0.5) {
    // Salt Flats: crisp sun-baked alkali crust fissures + shimmering salt crystal specks
    float crackA = abs(sin(wp.x * 8.5 + wA.x * 4.2));
    float crackB = abs(sin(wp.y * 10.5 - wA.y * 3.6 + wp.x * 3.1));
    float fissure = (1.0 - smoothstep(0.0, 0.055, min(crackA, crackB))) * smoothstep(0.28, 0.72, h);
    col = mix(col, uSandShadow * 0.76, fissure * 0.28);
  } else if (uBiomeIdx < 1.5) {
    // Red Canyon: scattered sharp ironstone gravel pebbles
    float pebble = step(0.986, hash21(floor(vec2(uv.x * 96.0, uv.y * 192.0 + uScroll * 0.31))));
    col = mix(col, uSandShadow * 0.52, pebble * 0.55);
  }

  float crest = smoothstep(0.64, 0.95, ndl * h);
  crest *= crest;
  vec3 glintTint = mix(vec3(1.0, 0.95, 0.80), vec3(0.48, 0.64, 0.92), uDarkMode);
  col += glintTint * (crest * (uDarkMode > 0.5 ? 0.16 : (uBiomeIdx < 0.5 ? 0.26 : 0.22)) + quartzSpark * (uDarkMode > 0.5 ? 0.08 : 0.16));

  float edgeDist = min(uv.x, 1.0 - uv.x);
  float edgeMask = smoothstep(0.095, 0.02, edgeDist + (wA.x - 0.5) * 0.03);

  if (uBiomeIdx > 2.5) {
    vec3 oasisWater = mix(vec3(0.10, 0.66, 0.68), vec3(0.06, 0.32, 0.42), uDarkMode);
    float cw = max(0.0, 1.0 - abs(sin(wp.y * 30.0 - uTime * 3.8 + wp.x * 12.0)));
    float caustic = cw * cw * cw;
    col = mix(col, oasisWater + vec3(0.32, 0.58, 0.56) * caustic * 0.45, edgeMask * 0.90);
  } else if (uBiomeIdx > 1.5) {
    vec3 basalt = mix(uSandShadow * 0.48, uSandShadow * 0.38, uDarkMode);
    col = mix(col, basalt, edgeMask * 0.82);
    float ember = step(0.996, hash21(floor(vec2(uv.x * 64.0 + sin(uTime * 0.4), uv.y * 104.0 + uTime * 1.4))));
    col += vec3(1.0, 0.48, 0.10) * ember * 0.88;
  } else if (uBiomeIdx > 0.5) {
    vec3 canyonWall = mix(uSandShadow * 0.54, uSandShadow * 0.42, uDarkMode);
    col = mix(col, canyonWall, edgeMask * 0.78);
    float shadowBand = smoothstep(0.30, 0.74, sin(uv.x * 2.1 + uv.y * 3.4 - uTime * 0.45 + wA.x * 1.3) * 0.5 + 0.5);
    col *= mix(0.80, 1.05, shadowBand);
  }

  // Crisp embossed serrated caterpillar tread ruts with subtle sunlit sand ridge rims!
  float trackDx = abs(abs(uv.x - uConvoyCenter.x) - 0.056);
  float behindConvoy = smoothstep(uConvoyCenter.y + 0.015, uConvoyCenter.y - 0.055, uv.y);
  float rutCore = smoothstep(0.017, 0.004, trackDx) * behindConvoy;
  float rutRim = smoothstep(0.025, 0.018, trackDx) * smoothstep(0.011, 0.017, trackDx) * behindConvoy;
  float cleats = 0.52 + 0.48 * step(0.45, fract(wp.y * 13.5));
  col = mix(col, uSandShadow * 0.56, rutCore * cleats * 0.58);
  col += uSandLight * rutRim * (uDarkMode > 0.5 ? 0.04 : 0.08);

  // Subtle carved guide tracks for 3 steering lanes (zero exp/pow!)
  float l0 = smoothstep(0.007, 0.0, abs(uv.x - 0.293));
  float l1 = smoothstep(0.007, 0.0, abs(uv.x - 0.500));
  float l2 = smoothstep(0.007, 0.0, abs(uv.x - 0.707));
  float laneLine = max(l0, max(l1, l2));
  col = mix(col, mix(uSandShadow, vec3(0.45, 0.56, 0.78), uDarkMode), laneLine * 0.06);

  if (uDarkMode > 0.5) {
    float dConvoy = length((uv - vec2(uConvoyCenter.x, uConvoyCenter.y - 0.08)) * vec2(1.0, 0.55));
    float lanternGlow = smoothstep(0.55, 0.0, dConvoy);
    lanternGlow *= lanternGlow;
    col += vec3(0.46, 0.27, 0.08) * lanternGlow;
  } else {
    float horizon = smoothstep(0.78, 1.0, uv.y);
    col = mix(col, vec3(0.98, 0.90, 0.74), horizon * 0.24);
  }

  float vig = smoothstep(0.96, 0.32, length((vUv - 0.5) * vec2(1.12, 0.88)));
  col *= mix(0.85, 1.0, vig);

  outColor = vec4(col, 1.0);
}
`;

// v3.0 Animated PBR Sprite Shader (camera micro-zoom + sailcloth wind flutter + diegetic damage!)
const SPRITE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;

uniform vec2 uViewport;
uniform vec2 uPos;
uniform vec2 uSize;
uniform float uAngle;
uniform vec4 uUvRect;
uniform float uTime;
uniform float uSailFlutter;
uniform float uCamZoom;
uniform vec2 uCamOffset;

out vec2 vUv;
out vec2 vWorldPos;

void main() {
  vec2 corner = aCorner;
  // Wind-billowing sailcloth animation on Wind-Sail carriages & Twin-Sail Glider!
  if (uSailFlutter > 0.01) {
    float billow = sin(uTime * 7.2 + corner.y * 5.0 + uPos.y * 0.04) * 0.045 * uSailFlutter;
    corner.x += billow * (0.5 + corner.y);
  }
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 scaled = corner * uSize;
  vec2 rotated = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  vec2 worldPos = uPos + rotated;
  vWorldPos = worldPos;

  vec2 centered = (worldPos - uViewport * 0.5) * uCamZoom + uViewport * 0.5 + uCamOffset;
  vec2 ndc = (centered / uViewport) * 2.0 - 1.0;
  ndc.y = -ndc.y;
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
uniform sampler2D uMask;

uniform float uAngle;
uniform float uDarkMode;
uniform float uHitFlash;
uniform float uBoostGlow;
uniform float uIsShadow;
uniform float uDamageFrac;
uniform float uTime;

void main() {
  // Negative LOD bias (-0.65) prevents rotated mobile sprites from dropping into blurry mipmaps!
  vec4 albedoSample = texture(uAlbedo, vUv, -0.65);
  if (albedoSample.a < 0.05) discard;

  if (uIsShadow > 0.5) {
    float sAlpha = smoothstep(0.08, 0.65, albedoSample.a) * (uDarkMode > 0.5 ? 0.54 : 0.38);
    outColor = vec4(0.12, 0.06, 0.02, sAlpha);
    return;
  }

  // Subtle 4-tap GPU unsharp mask on opaque interior pixels so rivets, seams & planks stay needle-sharp!
  vec3 raw = albedoSample.rgb;
  if (albedoSample.a > 0.88) {
    float px = 0.00048828125; // exact 1 / 2048 texel step
    vec3 blur = (
      texture(uAlbedo, vUv + vec2(px, 0.0), -0.65).rgb +
      texture(uAlbedo, vUv - vec2(px, 0.0), -0.65).rgb +
      texture(uAlbedo, vUv + vec2(0.0, px), -0.65).rgb +
      texture(uAlbedo, vUv - vec2(0.0, px), -0.65).rgb
    ) * 0.25;
    raw = clamp(raw + (raw - blur) * 0.42, 0.0, 1.0);
  }

  float luma = dot(raw, vec3(0.299, 0.587, 0.114));
  vec3 base = mix(vec3(luma), raw, 1.28) * 0.94;

  vec3 nRaw = texture(uNormal, vUv, -0.65).rgb * 2.0 - 1.0;
  float ao = mix(0.26, 1.0, pow(max(0.001, texture(uAO, vUv, -0.65).r), 1.38));
  vec3 mask = texture(uMask, vUv, -0.65).rgb;
  float roughness = clamp(mask.r, 0.08, 0.94);
  float metallic = mask.g;
  float emissive = mask.b;

  float c = cos(uAngle);
  float s = sin(uAngle);
  // Amplify XY normal relief slightly (1.28x) so riveted panels & stone cracks pop crisply under sunlight!
  vec3 N = normalize(vec3(
    (nRaw.x * c - nRaw.y * s) * 1.28,
    -(nRaw.x * s + nRaw.y * c) * 1.28,
    max(0.14, nRaw.z)
  ));
  vec3 V = vec3(0.0, 0.0, 1.0);

  vec3 sunDir = normalize(mix(vec3(-0.52, -0.44, 0.73), vec3(0.38, -0.42, 0.82), uDarkMode));
  vec3 keyColor = mix(vec3(1.26, 1.08, 0.88), vec3(0.54, 0.66, 0.92), uDarkMode);
  vec3 ambColor = mix(vec3(0.42, 0.36, 0.30), vec3(0.20, 0.25, 0.40), uDarkMode);

  float ndl = max(dot(N, sunDir), 0.0);
  vec3 H = normalize(sunDir + V);
  float shininess = mix(124.0, 18.0, roughness);
  float spec = pow(max(dot(N, H), 0.0001), shininess) * mix(0.26, 1.62, metallic);

  float glintWave = 0.88 + 0.12 * sin(uTime * 2.8 + vWorldPos.y * 0.045);
  vec3 specColor = mix(vec3(1.0, 0.96, 0.84), base * 1.62, metallic) * keyColor;

  vec3 lit = base * (ambColor + keyColor * ndl * 0.98) * ao;
  lit += specColor * spec * glintWave * (uDarkMode > 0.5 ? 0.64 : 0.92);

  // Crisp warm dark-bronze silhouette contour so every vehicle & turret pops razor-sharp off bright dunes!
  float edgeDark = smoothstep(0.0, 0.52, max(dot(N, V), 0.0));
  lit *= mix(0.56, 1.0, edgeDark);
  // Crisp alpha-edge dark outline ink (prevents soft halo edges on silhouettes)
  float outlineFactor = smoothstep(0.18, 0.72, albedoSample.a);
  lit *= mix(0.32, 1.0, outlineFactor);

  // Turquoise oasis sky rim highlight on metal
  float rim = pow(max(0.0001, 1.0 - max(dot(N, V), 0.0)), 2.6);
  lit += mix(vec3(0.12, 0.50, 0.52), vec3(0.24, 0.38, 0.68), uDarkMode) * rim * (0.24 + 0.42 * metallic);

  // Emissive Oil-Lantern & Furnace Glow
  lit += vec3(1.0, 0.72, 0.22) * emissive * mix(0.75, 2.15, uDarkMode);
  if (uDarkMode > 0.5) {
    lit += vec3(0.28, 0.16, 0.04) * (0.4 + metallic * 0.65) * ao;
  }

  // Diegetic Hull Scorch & Fracture Ember Glow when severely damaged
  if (uDamageFrac > 0.01) {
    float scorch = smoothstep(0.35, 0.85, sin(vUv.x * 48.0 + vUv.y * 37.0) * 0.5 + 0.5);
    lit = mix(lit, lit * vec3(0.45, 0.34, 0.26), uDamageFrac * scorch * 0.55);
    float crackPulse = 0.5 + 0.5 * sin(uTime * 7.0);
    float s2 = scorch * scorch;
    lit += vec3(1.0, 0.32, 0.06) * uDamageFrac * (s2 * s2) * (0.4 + 0.4 * crackPulse);
  }

  if (uBoostGlow > 0.01) {
    float pulse = 0.5 + 0.5 * sin(uTime * 8.5);
    lit += vec3(0.98, 0.60, 0.14) * uBoostGlow * (0.18 + 0.20 * pulse);
  }

  lit = mix(lit, vec3(1.0, 0.96, 0.86), clamp(uHitFlash, 0.0, 1.0) * 0.85);
  outColor = vec4(lit, smoothstep(0.05, 0.28, albedoSample.a));
}
`;

// v3.0 Unified WebGL2 GPU Instanced VFX Shader (renders 220+ flipbook particles & sparks in 1 draw call!)
const VFX_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aInstPosSizeRot; // x, y, size, rot
layout(location = 2) in vec4 aInstMeta;       // frame, row, alpha, kind (0=flipbook, 1=spark, 2=heat)

uniform vec2 uViewport;
uniform float uCamZoom;
uniform vec2 uCamOffset;

out vec2 vCellUv;
out vec2 vLocal;
out float vAlpha;
out float vKind;

void main() {
  float c = cos(aInstPosSizeRot.w);
  float s = sin(aInstPosSizeRot.w);
  vec2 scaled = aCorner * aInstPosSizeRot.z;
  vec2 rotated = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  vec2 worldPos = aInstPosSizeRot.xy + rotated;

  vec2 centered = (worldPos - uViewport * 0.5) * uCamZoom + uViewport * 0.5 + uCamOffset;
  vec2 ndc = (centered / uViewport) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);

  vec2 t = aCorner + 0.5;
  vLocal = aCorner * 2.0;
  vCellUv = vec2((aInstMeta.x + t.x) * 0.25, (aInstMeta.y + t.y) * 0.25);
  vAlpha = aInstMeta.z;
  vKind = aInstMeta.w;
}
`;

const VFX_FS = `#version 300 es
precision highp float;
in vec2 vCellUv;
in vec2 vLocal;
in float vAlpha;
in float vKind;
out vec4 outColor;

uniform sampler2D uVfxAtlas;

void main() {
  if (vKind < 0.5) {
    // Negative LOD bias (-0.55) + punchy contrast so explosions, sand sprays & steam puffs stay crisp!
    vec4 tex = texture(uVfxAtlas, vCellUv, -0.55);
    float a = smoothstep(0.04, 0.92, tex.a) * vAlpha;
    if (a < 0.025) discard;
    vec3 col = clamp(pow(max(tex.rgb, vec3(0.001)), vec3(0.92)) * 1.12, 0.0, 1.0);
    outColor = vec4(col, a);
  } else if (vKind < 1.5) {
    // Razor-sharp stretched molten spark needle instead of soft fuzzy dot!
    vec2 sp = vec2(vLocal.x * 2.6, vLocal.y * 0.92);
    float r = length(sp);
    if (r > 1.0) discard;
    float core = smoothstep(1.0, 0.15, r);
    vec3 col = mix(vec3(1.0, 0.68, 0.16), vec3(1.0, 0.98, 0.86), core * core);
    outColor = vec4(col, core * vAlpha);
  } else {
    float r = length(vLocal);
    if (r > 1.0) discard;
    float glow = smoothstep(1.0, 0.12, r);
    vec3 col = mix(vec3(1.0, 0.46, 0.10), vec3(1.0, 0.86, 0.45), glow);
    outColor = vec4(col, glow * vAlpha);
  }
}
`;

interface DecodedCombatAssets {
  atlas: AtlasMeta;
  albedoImg: HTMLImageElement;
  normalImg: HTMLImageElement;
  aoImg: HTMLImageElement;
  maskImg: HTMLImageElement;
  vfxImg: HTMLImageElement;
}

let sharedAssetsPromise: Promise<DecodedCombatAssets> | null = null;

function loadImageCached(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** Pre-decodes all 4 WebP PBR atlases + VFX flipbook once per session for instant zero-lag combat entry! */
export function preloadCombatAssets(): Promise<DecodedCombatAssets> {
  if (!sharedAssetsPromise) {
    sharedAssetsPromise = Promise.all([
      fetch('./sprites/convoy_atlas.json').then((r) => r.json() as Promise<AtlasMeta>),
      loadImageCached('./sprites/convoy_albedo.webp'),
      loadImageCached('./sprites/convoy_normal.webp'),
      loadImageCached('./sprites/convoy_ao.webp'),
      loadImageCached('./sprites/convoy_mask.webp'),
      loadImageCached('./art/vfx_flipbook.webp'),
    ]).then(([atlas, albedoImg, normalImg, aoImg, maskImg, vfxImg]) => ({
      atlas,
      albedoImg,
      normalImg,
      aoImg,
      maskImg,
      vfxImg,
    }));
  }
  return sharedAssetsPromise;
}

const MAX_VFX_INSTANCES = 260;

export class WebGLConvoyRenderer {
  private glCanvas: HTMLCanvasElement;
  private fxCanvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private fxCtx: CanvasRenderingContext2D | null = null;

  private terrainProg: WebGLProgram | null = null;
  private spriteProg: WebGLProgram | null = null;
  private vfxProg: WebGLProgram | null = null;
  private quadVao: WebGLVertexArrayObject | null = null;
  private vfxVao: WebGLVertexArrayObject | null = null;
  private vfxInstBuf: WebGLBuffer | null = null;
  private vfxInstData = new Float32Array(MAX_VFX_INSTANCES * 8);

  private texAlbedo: WebGLTexture | null = null;
  private texNormal: WebGLTexture | null = null;
  private texAO: WebGLTexture | null = null;
  private texMask: WebGLTexture | null = null;
  private texVfx: WebGLTexture | null = null;
  private fallbackAlbedoImg: HTMLImageElement | null = null;
  private vfxFlipbookImg: HTMLImageElement | null = null;

  private atlas: AtlasMeta | null = null;
  private ready = false;
  private dpr = 1;
  private maxDprCap = 2.0;
  private lastCssW = 412;
  private lastCssH = 800;

  // Dynamic camera juice & adaptive thermal/FPS monitoring
  private smoothZoom = 1.0;
  private smoothLeanX = 0;
  private frameAvgMs = 16.6;
  private qualityCheckFrames = 0;
  qualityTier: 'HIGH' | 'BALANCED' | 'ECO' = 'HIGH';

  private tLoc: Record<string, WebGLUniformLocation | null> = {};
  private sLoc: Record<string, WebGLUniformLocation | null> = {};
  private vLoc: Record<string, WebGLUniformLocation | null> = {};

  dragFromIndex: number | null = null;
  dragHoverIndex: number | null = null;
  selectedOrderCarriageTarget = false;

  constructor(glCanvas: HTMLCanvasElement, fxCanvas: HTMLCanvasElement) {
    this.glCanvas = glCanvas;
    this.fxCanvas = fxCanvas;
    // IMPORTANT: NEVER pass desynchronized:true on an alpha 2D canvas stacked over WebGL2!
    // On Android 16 / Chromium WebView (MT6768 / Mali-G52) at native 720x1600, desynchronized:true
    // causes SurfaceFlinger to tear or drop the overlay layer mid-draw (hiding damage numbers!).
    this.fxCtx = fxCanvas.getContext('2d', { alpha: true });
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
    // antialias:false + depth:false + stencil:false skips costly Mali-G52 tile resolve for locked 60 FPS!
    const gl = this.glCanvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: false,
    });
    if (!gl) return;
    this.gl = gl;

    try {
      this.terrainProg = this.linkProgram(gl, TERRAIN_VS, TERRAIN_FS);
      this.spriteProg = this.linkProgram(gl, SPRITE_VS, SPRITE_FS);
      this.vfxProg = this.linkProgram(gl, VFX_VS, VFX_FS);

      for (const name of [
        'uTime', 'uScroll', 'uDarkMode', 'uWindAngle', 'uBiomeIdx',
        'uCamZoom', 'uCamShift', 'uSandLight', 'uSandShadow', 'uConvoyCenter',
      ]) {
        this.tLoc[name] = gl.getUniformLocation(this.terrainProg, name);
      }
      for (const name of [
        'uViewport', 'uPos', 'uSize', 'uAngle', 'uUvRect',
        'uAlbedo', 'uNormal', 'uAO', 'uMask',
        'uDarkMode', 'uHitFlash', 'uBoostGlow', 'uIsShadow',
        'uDamageFrac', 'uTime', 'uSailFlutter', 'uCamZoom', 'uCamOffset',
      ]) {
        this.sLoc[name] = gl.getUniformLocation(this.spriteProg, name);
      }
      for (const name of ['uViewport', 'uCamZoom', 'uCamOffset', 'uVfxAtlas']) {
        this.vLoc[name] = gl.getUniformLocation(this.vfxProg, name);
      }

      const quadVerts = new Float32Array([
        -0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
        -0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
      ]);

      // Standard Sprite VAO
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      this.quadVao = vao;

      // Unified Instanced VFX VAO (single drawArraysInstanced call for all 220+ particles!)
      const vVao = gl.createVertexArray();
      gl.bindVertexArray(vVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.vfxInstData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
      gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null);
      this.vfxVao = vVao;
      this.vfxInstBuf = instBuf;

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      // Immediate warm desert sandstone clear so there is NEVER a single black frame on combat entry!
      gl.clearColor(0.86, 0.76, 0.56, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    } catch (err) {
      console.warn('WebGL2 init fallback to 2D Canvas:', err);
      this.gl = null;
    }
  }

  private createTexture(gl: WebGL2RenderingContext, img: HTMLImageElement): WebGLTexture {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    if (anisoExt) {
      const maxAniso = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4;
      gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  async loadAssets(): Promise<void> {
    if (this.ready) return;
    const assets = await preloadCombatAssets();
    this.atlas = assets.atlas;
    this.fallbackAlbedoImg = assets.albedoImg;
    this.vfxFlipbookImg = assets.vfxImg;

    if (this.gl) {
      this.texAlbedo = this.createTexture(this.gl, assets.albedoImg);
      this.texNormal = this.createTexture(this.gl, assets.normalImg);
      this.texAO = this.createTexture(this.gl, assets.aoImg);
      this.texMask = this.createTexture(this.gl, assets.maskImg);
      this.texVfx = this.createTexture(this.gl, assets.vfxImg);
    }
    this.ready = true;
  }

  /** Applies Android hardware thermal throttling cap cleanly before frames drop. */
  setThermalQualityCap(tier: 'HIGH' | 'BALANCED' | 'ECO'): void {
    const nextCap = tier === 'ECO' ? 1.15 : tier === 'BALANCED' ? 1.5 : 2.0;
    if (this.qualityTier === tier && this.maxDprCap === nextCap) return;
    this.qualityTier = tier;
    this.maxDprCap = nextCap;
    this.resize(this.lastCssW, this.lastCssH);
  }

  /** Rolling FPS monitor that automatically steps DPR down if sustained frame times exceed 24ms. */
  recordFrameDuration(frameMs: number): void {
    this.frameAvgMs = this.frameAvgMs * 0.94 + Math.min(60, frameMs) * 0.06;
    this.qualityCheckFrames += 1;
    if (this.qualityCheckFrames >= 90) {
      this.qualityCheckFrames = 0;
      if (this.frameAvgMs > 24 && this.qualityTier === 'HIGH') {
        this.setThermalQualityCap('BALANCED');
      } else if (this.frameAvgMs > 30 && this.qualityTier === 'BALANCED') {
        this.setThermalQualityCap('ECO');
      }
    }
  }

  resize(cssWidth: number, cssHeight: number): void {
    this.lastCssW = cssWidth;
    this.lastCssH = cssHeight;
    // FULL native hardware DPR (e.g. 2.0x = exact 720x1600 1:1 native pixels on Redmi 17!)
    // Zero bilinear upscaling blur on BOTH WebGL2 canvas AND 2D overlay FX/text canvas!
    const nativeDpr = Math.min(this.maxDprCap, window.devicePixelRatio || 1);
    const glDpr = nativeDpr;
    const fxDpr = nativeDpr;
    this.dpr = glDpr;

    const glW = Math.max(1, Math.round(cssWidth * glDpr));
    const glH = Math.max(1, Math.round(cssHeight * glDpr));
    if (this.glCanvas.width !== glW || this.glCanvas.height !== glH) {
      this.glCanvas.width = glW;
      this.glCanvas.height = glH;
      if (this.gl) {
        this.gl.viewport(0, 0, glW, glH);
        this.gl.clearColor(0.86, 0.76, 0.56, 1.0);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT);
      }
    }

    const fxW = Math.max(1, Math.round(cssWidth * fxDpr));
    const fxH = Math.max(1, Math.round(cssHeight * fxDpr));
    if (this.fxCanvas.width !== fxW || this.fxCanvas.height !== fxH) {
      this.fxCanvas.width = fxW;
      this.fxCanvas.height = fxH;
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
    // Keep canvas backing size locked if Android layout/insets changed after mount
    const cw = this.glCanvas.clientWidth;
    const ch = this.glCanvas.clientHeight;
    if (cw > 0 && ch > 0 && (Math.abs(cw - this.lastCssW) > 1 || Math.abs(ch - this.lastCssH) > 1)) {
      this.resize(cw, ch);
    }
    const isDark = theme === 'dark';
    const biome = BIOMES[run.biomeIndex % BIOMES.length];
    const loco = LOCOMOTIVE_BY_ID[run.locomotiveId];

    // 3D Camera Micro-Zoom (1.045x during 0.25x Slow-Mo or heavy shake) + Lane Swerve Lean!
    const targetZoom = snap.tacticalSlowMo ? 1.048 : snap.shakeTimer > 0.12 ? 1.028 : 1.0;
    this.smoothZoom += (targetZoom - this.smoothZoom) * 0.14;
    const targetLean = -snap.locoTilt * 18;
    this.smoothLeanX += (targetLean - this.smoothLeanX) * 0.12;

    let shakeX = this.smoothLeanX;
    let shakeY = 0;
    if (snap.shakeTimer > 0) {
      shakeX += (Math.random() - 0.5) * 2 * snap.shakeIntensity;
      shakeY += (Math.random() - 0.5) * 2 * snap.shakeIntensity;
    }

    const useGlInstancedVfx = !!(this.gl && this.vfxProg && this.vfxVao && this.texVfx);
    if (this.gl && this.terrainProg && this.spriteProg && this.quadVao) {
      this.renderWebGL(snap, run, biome, loco?.sprite ?? 'loco_rammer', isDark, shakeX, shakeY, useGlInstancedVfx);
    } else {
      this.renderFallback2D(snap, run, biome, loco?.sprite ?? 'loco_rammer', isDark, shakeX, shakeY);
    }

    this.renderOverlay(snap, run, isDark, shakeX, shakeY, useGlInstancedVfx);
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
    sailFlutter: number = 0,
    damageFrac: number = 0,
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
    gl.uniform1f(this.sLoc.uSailFlutter, sailFlutter);
    gl.uniform1f(this.sLoc.uDamageFrac, damageFrac);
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
    renderInstancedVfx: boolean,
  ): void {
    const gl = this.gl!;
    gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);

    // PASS 1: Organic Sculpted Dunes + Per-Biome Weather (Canyon Shadows / Obsidian Embers / Oasis Canals)
    gl.useProgram(this.terrainProg!);
    gl.uniform1f(this.tLoc.uTime, snap.timeElapsed);
    gl.uniform1f(this.tLoc.uScroll, snap.duneScroll);
    gl.uniform1f(this.tLoc.uDarkMode, isDark ? 1.0 : 0.0);
    gl.uniform1f(this.tLoc.uWindAngle, snap.windAngle);
    gl.uniform1f(this.tLoc.uBiomeIdx, run.biomeIndex % 4);
    gl.uniform1f(this.tLoc.uCamZoom, this.smoothZoom);
    gl.uniform2f(this.tLoc.uCamShift, -shakeX / WORLD_W, shakeY / WORLD_H);
    const sandLight = isDark ? biome.sandColorDark : biome.sandColorLight;
    const sandShadow = isDark ? biome.duneShadowDark : biome.duneShadowLight;
    gl.uniform3f(this.tLoc.uSandLight, sandLight[0], sandLight[1], sandLight[2]);
    gl.uniform3f(this.tLoc.uSandShadow, sandShadow[0], sandShadow[1], sandShadow[2]);
    gl.uniform2f(this.tLoc.uConvoyCenter, snap.locoX / WORLD_W, 1.0 - snap.locoY / WORLD_H);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // PASS 2: Grounded Drop Shadows + Animated 4-Map PBR 2.5D Sprites
    gl.useProgram(this.spriteProg!);
    gl.bindVertexArray(this.quadVao!);
    gl.uniform2f(this.sLoc.uViewport, WORLD_W, WORLD_H);
    gl.uniform1f(this.sLoc.uDarkMode, isDark ? 1.0 : 0.0);
    gl.uniform1f(this.sLoc.uTime, snap.timeElapsed);
    gl.uniform1f(this.sLoc.uCamZoom, this.smoothZoom);
    gl.uniform2f(this.sLoc.uCamOffset, shakeX, shakeY);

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
    const hullRatio = snap.hullHp / Math.max(1, snap.hullMaxHp);
    const convoyDmgFrac = hullRatio < 0.6 ? Math.min(1, (0.6 - hullRatio) / 0.45) : 0;

    // 1. Desert Mesas & Ruins
    for (const prop of snap.props) {
      const sz = 96 * prop.scale;
      this.drawGlSprite(prop.sprite, prop.x + shOffX, prop.y + shOffY, sz, prop.rot, 0, 0, true);
      this.drawGlSprite(prop.sprite, prop.x, prop.y, sz, prop.rot, 0, 0, false);
    }

    // 2. Lane Boulders (rendered with 3D baked prop_mesa rock sprite!)
    for (const h of snap.hazards) {
      if (h.kind === 'boulder') {
        this.drawGlSprite('prop_mesa', h.x + shOffX * 0.7, h.y + shOffY * 0.7, 64, h.id * 1.1, 0, 0, true);
        this.drawGlSprite('prop_mesa', h.x, h.y, 64, h.id * 1.1, 0, 0.25, false);
      }
    }

    // 3. Enemy Raiders & Multi-Part Mega-Crawler Bosses (with physical hit knockback recoil!)
    for (const e of snap.enemies) {
      const baseSz = e.isBoss ? 168 : e.isElite ? 96 : e.sprite === 'enemy_skiff' ? 74 : 88;
      const sz = baseSz * (0.4 + 0.6 * Math.min(1, e.spawnScale));
      const ex = e.x + e.hitKnockX;
      const ey = e.y + e.hitKnockY;
      const eDmg = e.hp < e.maxHp * 0.5 ? (0.5 - e.hp / e.maxHp) * 1.8 : 0;
      this.drawGlSprite(e.sprite, ex + shOffX, ey + shOffY, sz, e.angle, 0, 0, true);
      this.drawGlSprite(e.sprite, ex, ey, sz, e.angle, e.hitFlash, e.isElite ? 0.35 : 0, false, 0, eDmg);
    }

    // 4. Articulated Snake-Following Convoy Carriages (with dune rumble bounce, recoil & sail flutter!)
    for (let i = run.carriages.length - 1; i >= 0; i--) {
      const car = run.carriages[i];
      const def = CARRIAGE_BY_ID[car.defId];
      const coord = snap.carriageCoords[i];
      if (!def || !coord) continue;
      const stats = snap.synergy.carriages[i];
      const sway = Math.sin(snap.timeElapsed * 4.2 + i * 0.9) * 1.2;
      const rumbleY = Math.sin(snap.duneScroll * 0.14 + i * 1.7) * 1.3;
      const cx = coord.x + sway;
      const cy = coord.y + rumbleY;
      const boost =
        car.overdriveTimer > 0 || car.masterworkWelded
          ? 1.0
          : stats?.isPressureBoosted
            ? 0.55
            : stats?.inCoolingLoop
              ? 0.35
              : 0.0;
      const sailFlutter = def.sprite === 'car_sail' ? 1.0 : 0.0;

      this.drawGlSprite(def.sprite, cx + shOffX, cy + shOffY, 86, coord.tilt, 0, 0, true, sailFlutter);
      this.drawGlSprite(def.sprite, cx, cy, 86, coord.tilt, 0, boost, false, sailFlutter, convoyDmgFrac);

      if (car.turretId) {
        const tDef = TURRET_BY_ID[car.turretId];
        if (tDef) {
          const rx = -Math.sin(car.turretAngle) * car.recoil * 7.2;
          const ry = Math.cos(car.turretAngle) * car.recoil * 7.2;
          this.drawGlSprite(tDef.sprite, cx + rx, cy + ry - 2, 62, car.turretAngle, car.recoil * 0.4, boost * 0.6, false);
        }
      }
    }

    // 5. Articulated Lead Locomotive
    const lx = snap.locoX;
    const ly = snap.locoY + snap.locoLungeY;
    const ramGlow = snap.activeBuffs.ramSurgeTimer > 0 || snap.overheatProgress > 0.35 ? 1.0 : 0.0;
    const locoSail = locoSprite === 'loco_glider' ? 1.0 : 0.0;
    this.drawGlSprite(locoSprite, lx + shOffX, ly + shOffY, 102, snap.locoTilt, 0, 0, true, locoSail);
    this.drawGlSprite(locoSprite, lx, ly, 102, snap.locoTilt, 0, ramGlow, false, locoSail, convoyDmgFrac);

    // PASS 3: Unified WebGL2 GPU Instanced VFX Particles (SINGLE drawArraysInstanced call!)
    if (renderInstancedVfx) {
      let count = 0;
      for (let i = 0; i < snap.particles.length && count < MAX_VFX_INSTANCES; i++) {
        const pt = snap.particles[i];
        if (!pt.active) continue;
        const t = pt.age / pt.life;
        const alpha = pt.alpha * (1 - t);
        if (alpha <= 0.02) continue;
        const sz = pt.size + (pt.endSize - pt.size) * t;
        const base = count * 8;
        this.vfxInstData[base + 0] = pt.x;
        this.vfxInstData[base + 1] = pt.y;
        this.vfxInstData[base + 2] = sz;
        this.vfxInstData[base + 3] = pt.rot;
        this.vfxInstData[base + 4] = pt.flipbookRow >= 0 ? Math.min(3, Math.floor(t * 4)) : 0;
        this.vfxInstData[base + 5] = Math.max(0, pt.flipbookRow);
        this.vfxInstData[base + 6] = alpha;
        this.vfxInstData[base + 7] = pt.flipbookRow >= 0 ? 0 : pt.kind === 'heat_trail' ? 2 : 1;
        count++;
      }

      if (count > 0) {
        gl.useProgram(this.vfxProg!);
        gl.bindVertexArray(this.vfxVao!);
        gl.uniform2f(this.vLoc.uViewport, WORLD_W, WORLD_H);
        gl.uniform1f(this.vLoc.uCamZoom, this.smoothZoom);
        gl.uniform2f(this.vLoc.uCamOffset, shakeX, shakeY);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texVfx);
        gl.uniform1i(this.vLoc.uVfxAtlas, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vfxInstBuf!);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vfxInstData.subarray(0, count * 8));
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
      }
    }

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
    skipCanvasParticles: boolean,
  ): void {
    const ctx = this.fxCtx;
    if (!ctx) return;
    const pw = this.fxCanvas.width;
    const ph = this.fxCanvas.height;
    ctx.clearRect(0, 0, pw, ph);

    ctx.save();
    ctx.scale(pw / WORLD_W, ph / WORLD_H);
    ctx.translate(WORLD_W * 0.5 + shakeX, WORLD_H * 0.5 + shakeY);
    ctx.scale(this.smoothZoom, this.smoothZoom);
    ctx.translate(-WORLD_W * 0.5, -WORLD_H * 0.5);

    // 0. Persistent Scorched Sand Blast Craters (zero-GC concentric circles — zero createRadialGradient!)
    for (const cr of snap.craters) {
      ctx.fillStyle = `rgba(68, 38, 16, ${cr.alpha * 0.42})`;
      ctx.beginPath();
      ctx.arc(cr.x, cr.y, cr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(26, 14, 6, ${cr.alpha * 0.72})`;
      ctx.beginPath();
      ctx.arc(cr.x, cr.y, cr.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // 0b. Interactive Desert Lane Hazards (Slipstreams, Quicksand, Salvage Crates, Proximity Sand-Mines!)
    for (const h of snap.hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      if (h.kind === 'slipstream') {
        ctx.strokeStyle = 'rgba(72, 232, 224, 0.82)';
        ctx.lineWidth = 2.6;
        for (let k = -1; k <= 1; k++) {
          const wy = ((snap.timeElapsed * 70 + k * 16) % 44) - 22;
          ctx.beginPath();
          ctx.moveTo(-18, wy + 8);
          ctx.lineTo(0, wy - 8);
          ctx.lineTo(18, wy + 8);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(20, 92, 96, 0.85)';
        ctx.beginPath();
        ctx.roundRect(-28, 18, 56, 14, 4);
        ctx.fill();
        ctx.fillStyle = '#B8FFFB';
        ctx.font = '800 8.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TAILWIND', 0, 28);
      } else if (h.kind === 'quicksand') {
        ctx.fillStyle = 'rgba(128, 86, 40, 0.36)';
        ctx.beginPath();
        ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(72, 44, 18, 0.62)';
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(snap.timeElapsed * 1.4);
        ctx.strokeStyle = 'rgba(232, 184, 114, 0.52)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (h.kind === 'salvage_crate') {
        const glow = 0.7 + 0.3 * Math.sin(h.pulse);
        ctx.fillStyle = `rgba(52, 214, 138, ${0.26 * glow})`;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#B8762C';
        ctx.strokeStyle = '#6CF5B8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-13, -13, 26, 26, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E8FFF4';
        ctx.font = '800 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('+BRASS', 0, 24);
      } else if (h.kind === 'sand_mine') {
        const blink = 0.55 + 0.45 * Math.sin(h.pulse * 2.5);
        ctx.fillStyle = '#4A2B18';
        ctx.strokeStyle = `rgba(255, 86, 42, ${blink})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 92, 48, ${blink})`;
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'boulder') {
        ctx.fillStyle = 'rgba(34, 16, 4, 0.82)';
        ctx.beginPath();
        ctx.roundRect(-24, 20, 48, 13, 4);
        ctx.fill();
        ctx.fillStyle = '#FFE08A';
        ctx.font = '800 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('RAM +B', 0, 29);
      }
      ctx.restore();
    }

    // 0c. Animated Rolling Caterpillar Tread Cleats + Reciprocating Boiler Pistons!
    const cleatOff = (snap.duneScroll * 0.42) % 9;
    const drawAnimatedTreads = (x: number, y: number, tilt: number, halfW: number, halfH: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.strokeStyle = 'rgba(38, 22, 10, 0.72)';
      ctx.lineWidth = 2.2;
      for (const side of [-halfW, halfW]) {
        for (let ty = -halfH + cleatOff; ty <= halfH; ty += 9) {
          ctx.beginPath();
          ctx.moveTo(side - 3.5, ty);
          ctx.lineTo(side + 3.5, ty);
          ctx.stroke();
        }
      }
      ctx.restore();
    };
    drawAnimatedTreads(snap.locoX, snap.locoY + snap.locoLungeY, snap.locoTilt, 27, 24);
    for (const cc of snap.carriageCoords) {
      drawAnimatedTreads(cc.x, cc.y, cc.tilt, 22, 18);
    }

    // Reciprocating brass boiler piston pulse on Lead Locomotive synced to live steam output!
    const pistonPhase = Math.sin(snap.timeElapsed * (6 + snap.synergy.totalSteamPerSec * 0.45));
    ctx.fillStyle = '#FFE499';
    ctx.fillRect(snap.locoX - 18, snap.locoY + snap.locoLungeY - 4 + pistonPhase * 4, 3.5, 9);
    ctx.fillRect(snap.locoX + 14.5, snap.locoY + snap.locoLungeY - 4 - pistonPhase * 4, 3.5, 9);

    // Subtle Active Lane Target Indicator ahead of Lead Locomotive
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

    // 2. Carriage Drag-Reorder / Mk Chevrons / Masterwork Weld Crown / Booster Badges
    for (let i = 0; i < snap.carriageCoords.length; i++) {
      const cc = snap.carriageCoords[i];
      const car = run.carriages[i];
      const stats = snap.synergy.carriages[i];
      if (car?.masterworkWelded) {
        ctx.strokeStyle = 'rgba(255, 214, 92, 0.85)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.roundRect(cc.x - 32, cc.y - 25, 64, 50, 8);
        ctx.stroke();
      }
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
      if ((car?.upgradeLevel ?? 1) > 1 || car?.masterworkWelded) {
        ctx.fillStyle = car?.masterworkWelded ? 'rgba(92, 48, 8, 0.94)' : 'rgba(14, 62, 66, 0.92)';
        ctx.beginPath();
        ctx.roundRect(cc.x - 58, cc.y - 24, 30, 17, 5);
        ctx.fill();
        ctx.strokeStyle = car?.masterworkWelded ? '#FFD45E' : '#4CE6DE';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = car?.masterworkWelded ? '#FFF3BF' : '#C6FFFB';
        ctx.font = '800 9.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(car?.masterworkWelded ? 'MW' : `Mk${car.upgradeLevel}`, cc.x - 43, cc.y - 12);
      }
    }

    // 3. Telegraphed Enemy Mortars, Mirror-Relay Solar Beams & Shield-Plow Frontal Barriers
    for (const e of snap.enemies) {
      if (e.frontShieldActive) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.angle);
        ctx.strokeStyle = '#FFD478';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 7, -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.restore();
      }
      if (e.beamTelegraphTimer && e.beamTelegraphTimer > 0) {
        const bx = e.beamTargetX ?? snap.locoX;
        const charge = 1 - Math.min(1, e.beamTelegraphTimer / 1.15);
        ctx.save();
        ctx.fillStyle = `rgba(255, 224, 102, ${0.14 + charge * 0.25})`;
        ctx.fillRect(bx - 22, e.y, 44, WORLD_H - e.y);
        ctx.strokeStyle = '#FFF09E';
        ctx.lineWidth = 2 + charge * 4;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(bx, WORLD_H);
        ctx.stroke();
        ctx.restore();
      }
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

    // 5. Razor-Sharp Kinetic Battle Projectiles (Tapered Ballista Bolts, Finned Mortars, Sand-Shard Cones & Slugs!)
    for (const p of snap.projectiles) {
      const ang = Math.atan2(p.vy, p.vx);
      if (p.fromPlayer) {
        if (p.kind === 'mirror') {
          const tx = p.x - p.vx * 0.056;
          const ty = p.y - p.vy * 0.056;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255, 174, 34, 0.56)';
          ctx.lineWidth = 7.5;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.restore();
        } else if (p.kind === 'mortar') {
          const arc = Math.sin(Math.min(1, p.life / p.maxLife) * Math.PI) * 34;
          // Crisp 3D ground shadow beneath high-arcing mortar shell
          ctx.fillStyle = 'rgba(22, 10, 3, 0.42)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 4, 7.2, 3.6, 0, 0, Math.PI * 2);
          ctx.fill();
          // Finned iron mortar shell + glowing brass fuse
          ctx.save();
          ctx.translate(p.x, p.y - arc);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(255, 128, 32, 0.36)';
          ctx.beginPath();
          ctx.arc(-4, 0, 10.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#2B1A0E';
          ctx.strokeStyle = '#F2B248';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, 8.2, 4.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFF5B8';
          ctx.beginPath();
          ctx.arc(4.5, 0, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'blaster') {
          // Pressurized golden sand-shard burst lance
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.strokeStyle = 'rgba(66, 32, 8, 0.85)';
          ctx.lineWidth = 5.4;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(6, 0);
          ctx.stroke();
          ctx.strokeStyle = '#FFD97A';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(-15, 0);
          ctx.lineTo(6, 0);
          ctx.stroke();
          ctx.fillStyle = '#FFFBEA';
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(2, -3.5);
          ctx.lineTo(2, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          // Crisp tapered brass-and-steel Ballista Bolt with dark outline & bright tip!
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.strokeStyle = 'rgba(32, 14, 4, 0.88)';
          ctx.lineWidth = p.isCrit ? 5.2 : 4.2;
          ctx.beginPath();
          ctx.moveTo(-18, 0);
          ctx.lineTo(7, 0);
          ctx.stroke();
          ctx.strokeStyle = p.isCrit ? '#FFE966' : '#F7C666';
          ctx.lineWidth = p.isCrit ? 2.6 : 2.0;
          ctx.beginPath();
          ctx.moveTo(-17, 0);
          ctx.lineTo(6, 0);
          ctx.stroke();
          // Sharp metallic arrowhead
          ctx.fillStyle = '#FFFDF0';
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(2, -3.4);
          ctx.lineTo(3.5, 0);
          ctx.lineTo(2, 3.4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else {
        // Razor-sharp dark-outlined crimson enemy armor-piercing slug
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        const rad = p.kind === 'enemy_mortar' ? 6.4 : 4.5;
        ctx.fillStyle = '#2A0B05';
        ctx.beginPath();
        ctx.ellipse(0, 0, rad * 1.45, rad * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FF481E';
        ctx.beginPath();
        ctx.ellipse(0.5, 0, rad * 1.15, rad * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF0B8';
        ctx.beginPath();
        ctx.arc(rad * 0.45, 0, rad * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 5b. Crisp Embossed Gold Brass Salvage Coins arcing into the Convoy!
    for (const coin of snap.brassCoins) {
      ctx.fillStyle = '#381C06';
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 6.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D98E24';
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 4.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF09E';
      ctx.beginPath();
      ctx.arc(coin.x - 1.0, coin.y - 1.0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Fallback 2D Canvas Particles (only if WebGL2 Instanced VFX is inactive)
    if (!skipCanvasParticles) {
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

    // Zero-GC Starburst Muzzle Flares (zero createRadialGradient!)
    for (const mf of snap.muzzleFlashes) {
      const t = Math.min(1, mf.age / mf.life);
      const r = mf.size * (1.15 - t * 0.5);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.translate(mf.x, mf.y);
      ctx.rotate(mf.angle);
      ctx.fillStyle = mf.color;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const rad = k % 2 === 0 ? r : r * 0.42;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFDF0';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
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

    // Tactical Slow-Mo Aim Vignette + Low-Hull Critical Diegetic Pulse
    if (snap.tacticalSlowMo) {
      ctx.strokeStyle = 'rgba(240, 186, 72, 0.55)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, WORLD_W - 10, WORLD_H - 10);
    } else if (snap.hullHp / Math.max(1, snap.hullMaxHp) < 0.32) {
      const pulse = 0.25 + 0.25 * Math.sin(snap.timeElapsed * 7);
      ctx.strokeStyle = `rgba(220, 48, 22, ${pulse})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, WORLD_W - 14, WORLD_H - 14);
    }

    if (snap.activeBuffs.dustScreenTimer > 0) {
      const dAlpha = Math.min(0.28, snap.activeBuffs.dustScreenTimer * 0.09);
      ctx.fillStyle = isDark ? `rgba(145, 122, 82, ${dAlpha})` : `rgba(232, 188, 110, ${dAlpha})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 7. Enemy HP Bars, Elite Modifiers & Multi-Part Boss Weakpoint Subsystems
    for (const e of snap.enemies) {
      const bw = e.isBoss ? 156 : 52;
      const bh = e.isBoss ? 10 : 6;
      const bx = e.x - bw * 0.5;
      const by = e.y - e.radius - (e.isBoss ? 24 : 13);
      const ratio = Math.max(0, e.hp / e.maxHp);

      // Crisp segmented brass-rimmed HP bar
      ctx.fillStyle = 'rgba(20, 10, 4, 0.94)';
      ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      ctx.fillStyle = e.isBoss ? '#F03D1E' : '#DF5220';
      ctx.fillRect(bx, by, bw * ratio, bh);
      // Top glossy highlight strip inside HP fill
      ctx.fillStyle = 'rgba(255, 224, 152, 0.42)';
      ctx.fillRect(bx, by, bw * ratio, Math.max(1.5, bh * 0.34));
      // Segment ticks for instant damage readability
      ctx.fillStyle = 'rgba(22, 10, 4, 0.55)';
      const segs = e.isBoss ? 8 : 4;
      for (let s = 1; s < segs; s++) {
        ctx.fillRect(bx + (bw * s) / segs, by, 1.0, bh);
      }
      ctx.strokeStyle = '#F2BF5C';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);

      if (e.eliteModifier && !e.isBoss) {
        ctx.fillStyle = 'rgba(42, 18, 6, 0.9)';
        ctx.beginPath();
        ctx.roundRect(e.x - 42, by - 15, 84, 13, 4);
        ctx.fill();
        ctx.fillStyle = '#FFE08A';
        ctx.font = '800 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(e.eliteModifier, e.x, by - 6);
      }

      if (e.isBoss) {
        ctx.fillStyle = '#FFF5D8';
        ctx.font = '800 12px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(24, 12, 4, 0.94)';
        ctx.lineWidth = 3.4;
        const bossTitle = `${e.name.toUpperCase()} · P${e.bossPhase}`;
        ctx.strokeText(bossTitle, e.x, by - 6);
        ctx.fillText(bossTitle, e.x, by - 6);

        // Multi-Part Boss Weakpoint Mini-Gauges (Left Mortar Pod & Right Armor Plow!)
        if (e.subsystems) {
          const drawSubBar = (sx: number, sy: number, label: string, hp: number, maxHp: number) => {
            if (hp <= 0) return;
            ctx.fillStyle = 'rgba(24, 12, 6, 0.9)';
            ctx.fillRect(sx - 24, sy - 4, 48, 8);
            ctx.fillStyle = '#FFB636';
            ctx.fillRect(sx - 23, sy - 3, 46 * (hp / maxHp), 6);
            ctx.fillStyle = '#FFF6D8';
            ctx.font = '800 8px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(label, sx, sy - 6);
          };
          drawSubBar(e.x - 54, e.y + 38, 'MORTAR POD', e.subsystems.leftPodHp, e.subsystems.leftPodMaxHp);
          drawSubBar(e.x + 54, e.y + 38, 'ARMOR PLOW', e.subsystems.rightPlowHp, e.subsystems.rightPlowMaxHp);
        }
      }
    }

    // 8. Vivid Unmissable Floating Hit Damage Numbers & Combat Popups (clamped inside visible arena!)
    ctx.globalAlpha = 1.0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const c of snap.callouts) {
      const t = Math.min(1, c.age / c.life);
      const pop = t < 0.14 ? 0.65 + (t / 0.14) * 0.68 : 1.33 - Math.min(0.30, (t - 0.14) * 0.55);
      const alpha = t < 0.72 ? 1.0 : Math.max(0, 1 - (t - 0.72) / 0.28);
      // Clamp cleanly so numbers NEVER hide under top HUD (y<136) or bottom cards (y>605) or screen edges!
      const drawX = Math.max(38, Math.min(WORLD_W - 38, c.x));
      const drawY = Math.max(136, Math.min(WORLD_H - 195, c.y));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(drawX, drawY);
      ctx.scale(pop * c.scale, pop * c.scale);
      ctx.font = '900 18.5px sans-serif';
      ctx.strokeStyle = 'rgba(18, 8, 2, 0.98)';
      ctx.lineWidth = 4.6;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}
