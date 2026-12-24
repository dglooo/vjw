// native/echo — «Infernal Echo» (user order 2026-12-05, Tier S; his look reference: scratchpad/infernal-echo/ref.jpg).
// The live camera person, dark, wrapped in a ragged plasma edge; behind the head a column of their past poses rising
// and receding (a "many arms" fan when they move); a halo, a tunnel of light filaments, a black glossy floor.
//  · the recursion: the user's feedback sketch (per step: scale, turn, rise; decay) run on a history ring instead of a
//    ping-pong buffer, so every past pose stays sharp. The figure (the camera's mask + picture through its own cover,
//    ½ stage) is stamped into scenes/history.ts's ring once per `delay` frames; each stamp carries its own similarity
//    and flows on every frame (recede()), so the copies travel smoothly. Drawn far to near: a nearer body hides the
//    ones behind it. Only the figure enters the ring: no background, no post.
//  · the plasma edge: the figure's mask blurred wide (its own mips) gives a distance across ± 16 px; a scrolling,
//    domain-warped turbulence pushes that distance about: a white-gold core, the primary colour, a violet outside.
//  · the threads: where the contour moved (the frame difference), it is left in a half-float trail that a smooth flow
//    carries upward and dissolves.
//  · the space: a halo behind the head, a tunnel of streaky filaments (a tiling noise in log-polar coordinates,
//    mirrored left to right, brightest at the frame's sides), a floor under a low horizon with circles under the feet.
// No camera, or nobody in frame: the mask is all-zero, the trail flows out and the space plays alone. A new camera
// generation (another angle, or the camera switched off) takes the copies and the trail at once.
// Audio: bass swells the halo and the floor circles and speeds the tunnel, mid sways the trail and stirs the plasma,
// the highs (hats) heat the contours and twinkle the dust (random phases: the mean luma stays flat). Light on a hit
// only through ⚡ `hit` (flashGate ≤ 3/s, I-FL1); its rising edge also pushes the recursion one copy ahead (motion), so
// a pose is stamped on the hit.
// Credits: VeeJay Wizard; gl/bloom.ts; MediaPipe's mask (web/THIRD_PARTY.md). No third-party code.
import { bindFramebufferInfo, createTexture } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { createBloom } from '../gl/bloom'
import { copy, fullscreenProgram, renderTarget } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { ring, ringSize, slot } from './history'
import { LINEAR_FS } from './particles'

export const DEPTH = 32 // ring slots: 30 copies + the one fading out
const FEET = 0.93, HEAD = 0.38 // the figure's window in stage uv, y down: the feet on the floor circles' centre
const MIN_H = 0.35, FRAME_TAU = 0.5 // portal.ts's: the smallest box height fitted to the window; s, the box's smoothing
const SURGE = 1, SURGE_TAU = 0.12 // knob: copies a hit pushes the recursion ahead, over ≈ s
const SWAY = 0.012 // knob: rad per copy, the column's slow swing (× .35 + mid)

/** The person's own cover (xf.ts's contract: camUv = stageUv · xf.xy + xf.zw, y down): portal.ts standXf's rule with
 *  this scene's window: the mask box spans HEAD..FEET, its centroid `cx` stands at the stage's centre. */
export function stand(cx: number, y0: number, y1: number, camAspect: number, stageAspect: number, mirror: boolean): [number, number, number, number] {
  const sy = Math.max(y1 - y0, MIN_H) / (FEET - HEAD)
  const sx = ((sy * stageAspect) / camAspect) * (mirror ? -1 : 1)
  return [sx, sy, cx - 0.5 * sx, y1 - FEET * sy]
}

/** A copy's similarity as two complex numbers: its ring pixel q shows at z·q + w. Scene units: y up, the stage 1 tall,
 *  0 = its centre. */
export type Sim = readonly [zr: number, zi: number, wx: number, wy: number]
/** The recursion's eye: the fixed point of "per copy: scale `s` (< 1), turn `a` rad, rise `d`" run as a flow. */
export function eye(s: number, a: number, d: number): [number, number] {
  const l = -Math.log(s), q = d / (l * l + a * a)
  return [-a * q, l * q]
}
/** `m` after `n` more copies' worth of the flow (a fraction per frame): scaled s^n and turned a·n about the eye `c`. */
export function recede(m: Sim, n: number, s: number, a: number, c: readonly [number, number]): Sim {
  const k = s ** n, zr = k * Math.cos(a * n), zi = k * Math.sin(a * n), x = m[2] - c[0], y = m[3] - c[1]
  return [zr * m[0] - zi * m[1], zi * m[0] + zr * m[1], zr * x - zi * y + c[0], zi * x + zr * y + c[1]]
}
/** The shader's side: q = z'·p + w' reads the ring pixel that shows at p. */
export function inverse([zr, zi, wx, wy]: Sim): Sim {
  const n = zr * zr + zi * zi, a = zr / n, b = -zi / n
  return [a, b, -(a * wx - b * wy), -(b * wx + a * wy)]
}
/** The tiling noise: `n`² RGBA8 texels of white noise from a seeded LCG (the same picture on every run). */
export function noiseBytes(n = 256, seed = 20261205): Uint8Array {
  const out = new Uint8Array(4 * n * n)
  for (let i = 0; i < out.length; i++) out[i] = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24
  return out
}

// Smooth value noise from the white-noise texture: x in cells (a texel each), C1 across them.
const VN = `uniform sampler2D uNoise;
vec4 vn(vec2 x) { vec2 f = fract(x); return textureLod(uNoise, (floor(x) + f * f * (3. - 2. * f) + .5) / 256., 0.); }
`

// The figure at stage uv, at the ring's size: R the sure mask (the 3×3 tent's .6–.9), G the camera picture's
// luma, B this pose's soft contour (RIM_FS), A the camera frame's
// feather (a waist-up body fades out at the frame's edge instead of ending on a line). A ring slot is a copy; the stage
// reads the live person from it too.
// ponytail: the fixed .6–.9 window drops the model's haze (≈ .5 over furniture: every edge term lit it whole), and
// thins a low-confidence limb with it. An edge gated by the mask's local contrast if that is missed.
const FIG_FS = `#version 300 es
precision highp float;
uniform sampler2D uMask, uCam;
uniform vec2 uRes;
uniform vec4 uXf;
uniform float uDetail;
out vec4 outColor;
void main() {
  vec2 c = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes * uXf.xy + uXf.zw, t = .5 / vec2(textureSize(uMask, 0));
  float m = smoothstep(.6, .9, .25 * (textureLod(uMask, c - t, 0.).r + textureLod(uMask, c + t, 0.).r + textureLod(uMask, c + vec2(t.x, -t.y), 0.).r + textureLod(uMask, c - vec2(t.x, -t.y), 0.).r));
  float fe = smoothstep(0., .08, c.x) * (1. - smoothstep(.92, 1., c.x)) * smoothstep(0., .03, c.y) * (1. - smoothstep(.9, 1., c.y));
  outColor = vec4(m, dot(textureLod(uCam, c, 0.).rgb, vec3(.2126, .7152, .0722)) * uDetail, 0., fe);
}`

// Pack the rim before stamping. A rotated cross over the current 4×4 mip avoids pulling last frame's
// glow along with a moving hand. The finer centre keeps narrow features alive.
const RIM_FS = `#version 300 es
precision highp float;
uniform sampler2D uRaw;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, a = vec2(3., 1.) / uRes, b = vec2(-1., 3.) / uRes;
  vec4 f = texelFetch(uRaw, ivec2(gl_FragCoord.xy), 0);
  f.b = .2 * (textureLod(uRaw, uv, 1.).r + textureLod(uRaw, uv + a, 2.).r + textureLod(uRaw, uv - a, 2.).r
            + textureLod(uRaw, uv + b, 2.).r + textureLod(uRaw, uv - b, 2.).r);
  outColor = f;
}`

// Half-float at the ring's size. R the threads: where the contour moved (the mask's frame difference on its soft
// band), left in a trail that a smooth flow and the heat's rise carry and that dissolves. G the fire's turbulence: two
// octaves scrolling up, the finer one's domain warped by the coarser. B a second field: the copies' veins.
// ponytail: the mask's difference only, so a hand moving across the body leaves no thread. The camera's luma
// difference inside the mask if that is missed.
const TRAIL_FS = `#version 300 es
precision highp float;
uniform sampler2D uPrev, uFig, uWas;
uniform vec2 uRes;
uniform float uTime, uDt, uWarp, uMid;
out vec4 outColor;
${VN}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, p = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec4 a = vn(p * 13. + vec2(0., -1.3 * uTime)), b = vn(p * 37. + vec2(.4 * uTime, -2.9 * uTime) + (1. + 3. * uWarp) * (a.rg - .5));
  vec2 vel = (vn(p * 3.5 + .07 * uTime).rg - .5) * (.08 + .3 * uWarp) * (1. + uMid) + vec2(0., .07);
  float d = textureLod(uPrev, uv - vel * uDt * vec2(uRes.y / uRes.x, 1.), 0.).r * exp(-uDt / 1.2);
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 f = texelFetch(uFig, ij, 0);
  float seed = smoothstep(.08, .4, abs(f.r - texelFetch(uWas, ij, 0).r)) * 4. * f.r * (1. - f.r) * f.a;
  outColor = vec4(max(d, seed), .62 * a.b + .38 * b.b, b.a, 1.);
}`

// The copies, half-float at the ring's size, premultiplied (rgb the light, a the bodies' cover). Far to near: a nearer
// body hides the ones behind it. A copy: its picture dimmed and tinted, veins of the second field, and the ragged
// plasma edge: the px to the wide mask's .5 line, pushed about by the turbulence.
const ECHO_FS = `#version 300 es
precision highp float;
uniform highp sampler2DArray uRing;
uniform sampler2D uTurb;
uniform vec4 uInv[${DEPTH}], uLook[${DEPTH}]; // newest first. uInv: q = z·p + w (inverse()). uLook: light, tone (0 primary … 1 secondary), cover, scale
uniform int uN;
uniform float uHead, uLine, uWarp;
uniform vec2 uRes;
uniform vec3 uA, uB;
out vec4 outColor;
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * uRes) / uRes.y, asp = vec2(uRes.y / uRes.x, 1.);
  vec3 tb = texelFetch(uTurb, ivec2(gl_FragCoord.xy), 0).rgb, gold = pow(uA, vec3(.37));
  float wisp = pow(1. - abs(2. * tb.b - 1.), 4.); // the outside glow's filaments
  vec4 o = vec4(0.);
  for (int i = uN - 1; i >= 0; i--) {
    vec4 c = uInv[i], l = uLook[i];
    vec2 q = vec2(c.x * p.x - c.y * p.y, c.y * p.x + c.x * p.y) + c.zw, uv = q * asp + .5;
    vec4 s = textureLod(uRing, vec3(uv, mod(uHead - float(i), ${DEPTH}.)), 0.);
    s.a *= step(abs(uv.x - .5), .5) * step(abs(uv.y - .5), .5);
    if ((s.r + s.b) * s.a == 0.) continue; // air: most of the frame
    float lw = uLine * l.w, x = ((.5 - s.b) * 16. + (tb.g - .5) * (2. + 7. * uWarp)) * l.w;
    float xi = x > 0. ? x : -2. * x, core = exp(-xi / (.7 * lw)), body = exp(-xi / (2.6 * lw)), outer = exp(-(x > 0. ? x : -4. * x) / (8. * lw)) * (.35 + 1.3 * wisp);
    float a = s.r, vein = pow(1. - abs(2. * fract(tb.b + .37 * float(i)) - 1.), 7.);
    vec3 tint = mix(uA, uB, l.y);
    vec3 light = ((mix(gold, tint, l.y) * 1.3 + .7 * (1. - l.y) * core) * core + tint * 1.1 * body + uB * .6 * outer) * smoothstep(0., .2, s.b) + tint * (.3 * s.g * sqrt(s.g) + .25 * vein) * a;
    o = o * (1. - a * l.z * s.a) + vec4(light * l.x * s.a, a * l.z * s.a);
  }
  outColor = o;
}`

// The stage: the space, the copies over it, the live person, the threads. Scene units as above; lines take their px
// widths from analytic gradients (no screen derivative: the floor and the body sit in branches).
//  · the tunnel: log-polar about VP (the halo's centre), |x| (the walls mirror left to right), mirrored in the floor.
//    Noise draws fibres along the depth, arcs around it, and the patches that light them.
//  · the floor: under the horizon HZ; z = FH / (HZ − y) is its depth, 1 at the feet's circles (F: the lens).
const STAGE_FS = `#version 300 es
precision highp float;
uniform sampler2D uCam, uEcho, uTrail, uFig, uRaw;
uniform vec2 uRes;
uniform vec4 uXf;   // the person's cover (stand)
uniform vec3 uA, uB, uWave; // primary, secondary; s since each of the last three hits
uniform float uTime, uFlow, uHere, uBass, uHigh, uHit, uLine, uWarp, uDetail;
out vec4 outColor;
${VN}
const float PI = 3.14159265, HZ = -.2, FH = .2, F = 2.2;
const vec2 VP = vec2(0., .15);
// a line w px wide at d = 0 in a soft glow (g: |∇d| per px); the same at the integers of c, closing up when they crowd
float lineAt(float d, float g, float w) { float x = abs(d) / g; return clamp(.5 * w + .5 - x, 0., 1.) + .2 * exp(-x / (3. * w)); }
float lines(float c, float g) { return clamp(1. - abs(fract(c - .5) - .5) / g, 0., 1.) * (1. - smoothstep(.12, .4, g)); }
// Each ember keeps its own colour, size and phase as it rises. Broaden its profile below one pixel.
vec3 embers(vec2 p, float k, vec3 gold, float cover) {
  vec2 q = 76. * p + vec2(.45 * sin(12. * p.y + uTime), 0.);
  q.y -= uTime * (1.35 + .62 * sin(17. * floor(q.x)));
  vec4 n = textureLod(uNoise, (floor(q) + .5) / 256., 0.);
  vec2 d = (fract(q) - .5 + .62 * (n.rg - .5)) * (1080. / 76.);
  d.y *= .76;
  float r2 = dot(d, d), w = .35 + n.b * n.b, aa = .22 / (k * k);
  float seed = fract(n.a * 7.), phase = .57 + .43 * sin(6.28 * n.a + uTime * (2. + 2. * seed));
  float light = smoothstep(mix(.84, .35, cover) - .07 * uHigh, 1., seed);
  float spark = exp(-r2 / (w + aa)) * w / (w + aa) + .08 * exp(-.32 * r2);
  return mix(uB, gold, smoothstep(.3, .7, n.a)) * (2.1 * spark * phase * light);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, p = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float px = 1. / uRes.y, k = uRes.y / 1080.; // a px in scene units; the look's px at 1080 rows
  vec3 gold = pow(uA, vec3(.37)); // the primary's hot end: #FFAA00 from #FF5500
  float below = HZ - p.y, rb = 1. + .06 * uBass;
  vec2 e = vec2(abs(p.x), abs(below) + HZ) - VP;
  float r = length(e), a = atan(e.y, e.x) / PI, v = log(max(r, 1e-3));
  float fib = pow(texture(uNoise, vec2(.6 * a, .04 * v - .05 * uFlow)).g, 7.);
  // The narrow spokes need coverage after the power curve. Integrate across the radial pixel.
  vec2 arcUv = vec2(.02 * a + .3, 1.2 * v - .3 * uFlow), du = vec2(0., .3 * px / max(.25, r));
  float arc = .5 * (pow(texture(uNoise, arcUv - du).b, 6.) + pow(texture(uNoise, arcUv + du).b, 6.));
  float lit = smoothstep(.35, .7, texture(uNoise, vec2(.08 * a + .7, .025 * v - .02 * uFlow)).r);
  float side = pow(max(cos(PI * a), 0.), 1.5) * smoothstep(.25, .85, r) * smoothstep(0., .12, abs(below));
  vec2 streak = texture(uNoise, vec2(1.8 * a, .07 * v - .07 * uFlow)).rg;
  float ray = pow(streak.r, 6.) * (.12 + fib + .45 * lit);
  vec3 col = ((uB * 2.8 * fib + uA * 3.2 * arc + gold * 11. * arc * fib + uA * .1 * lit) * lit
    + mix(uB, gold, streak.g) * 2.6 * ray + uB * .09 * streak.r) * side + uB * .05 * exp(-r / .45);
  // the halo behind the head: bass swells it, a hit's wave leaves it (⚡ light)
  float rip = 0.;
  for (int i = 0; i < 3; i++) {
    float dr = (r - .34 - .45 * uWave[i]) / .007;
    rip += exp(-dr * dr - 3. * uWave[i]);
  }
  float halo = r - .34 * rb;
  vec2 plume = vn(vec2(43. * a + .55 * uTime, 11. * halo - .44 * uTime)).rg;
  col += mix(uA, gold, plume.g) * (.28 * exp(-abs(halo) / (.009 + .035 * plume.r * plume.r))
    + .48 * plume.r * lineAt(halo - .006 - .012 * plume.g, px * 1.2, k));
  col += uB * (.035 + .1 * plume.r) * exp(-abs(r - .18 * rb) / .05);
  col += mix(uA, gold, .35) * (1.2 * lineAt(r - .34 * rb, px, 1.5 * k) * (.7 + .6 * texture(uNoise, vec2(.6 * a, .03 * uTime)).a) + 1.3 * uHit * rip)
    + uA * .6 * lineAt(r - .245 * (2. - rb), px, 1.2 * k) + mix(uA, uB, .5) * .45 * lineAt(r - .18 * rb, px, k);
  if (below > 0.) { // the floor: the space above mirrored in its gloss, a faint grid, the circles under the feet, the figure's glow
    float z = FH / below, zz = z * z / FH;
    vec2 f = vec2(p.x * z / F, z - 1.), u = f / max(length(f), 1e-4);
    float d = length(f), g = length(vec2(u.x * z / F, (u.x * p.x / F + u.y) * zz)) * px; // |∇d| per px
    float gloss = vn(vec2(110. * below, 9. * p.x)).g;
    col = col * (.38 + .24 * gloss) * exp(-below / .33) * smoothstep(0., .025, below)
      + uB * .22 * exp(-.5 * z) * (lines(f.x / .05, z / (.05 * F) * length(vec2(1., p.x * z / FH)) * px) + lines(8. * z, 8. * zz * px))
      + ((gold * (lineAt(d - .114 * rb, g, 2. * k) + .8 * lineAt(d - .19 * rb, g, 1.6 * k)) + uA * .7 * lineAt(d - .295 * rb, g, 1.4 * k)) * (1. + .5 * uHit)
        + uA * uHere * (.3 + .25 * uBass) * exp(-d / .09) * (.5 + vn(vec2(90. * p.x, 3.)).r)) * (1. - smoothstep(.03, .12, g));
  }
  col *= 1. - .35 * dot(p, p);
  vec4 ec = texture(uEcho, uv);
  col = col * (1. - ec.a) + ec.rgb;
  // the live person: the picture dimmed, sparkling (the highs light more specks); then the ragged plasma edge: the px to
  // the wide mask's .5 line pushed about by the turbulence: a white-gold core, the primary, a violet outside
  vec3 tb = texture(uTrail, uv).rgb; // threads, turbulence, veins
  vec4 fg = textureLod(uFig, uv, 0.);
  float cover = fg.r * fg.a;
  if (cover > .003) { // explicit lods inside
    float l = dot(textureLod(uCam, vec2(uv.x, 1. - uv.y) * uXf.xy + uXf.zw, 0.).rgb, vec3(.2126, .7152, .0722)) * uDetail;
    float detail = textureLod(uRaw, uv, 2.).g;
    l = clamp(l + .48 * (l - detail), 0., 1.);
    col = mix(col, vec3(.8, .74, 1.) * .43 * l * sqrt(l), cover);
  }
  float lw = uLine * k, x = ((.5 - fg.b) * 32. + (tb.g - .5) * (4. + 14. * uWarp)) * k;
  float xi = x > 0. ? x : -2. * x, core = exp(-xi / (.7 * lw)), body = exp(-xi / (2.6 * lw));
  float outer = exp(-(x > 0. ? x : -4. * x) / (8. * lw)) * (.35 + 1.3 * pow(1. - abs(2. * tb.b - 1.), 4.)); // outside: a glow in filaments
  col += ((gold * 1.4 + .8 * core) * core + uA * 1.2 * body + uB * .7 * outer) * smoothstep(0., .2, fg.b) * fg.a * (1. + .5 * uHigh + .3 * uHit);
  // the threads: violet where they thin out, the primary in their body, gold where they are fresh; the air's dust
  col += (mix(uB, uA, smoothstep(.1, .6, tb.r)) * 1.3 + gold * 1.2 * smoothstep(.7, 1.4, tb.r)) * tb.r
    + embers(p, k, gold, cover);
  outColor = vec4(col, 1.);
}`

// The frame out: the stage + its glow through the tone map (particles' COMPOSITE_FS curve). The bloom runs on a ½-size
// copy of the stage (a full-size one costs ≈ 1 ms more here); gl/bloom.ts returns that copy + the glow, so the glow is
// the difference.
const OUT_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uHalf, uLit;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  outColor = vec4(1. - exp(-1.2 * (texture(uSrc, uv).rgb + max(texture(uLit, uv).rgb - texture(uHalf, uv).rgb, 0.))), 1.);
}`

const ID: Sim = [1, 0, 0, 0]

export const echo: NativeDef = {
  id: 'native/echo', name: 'Infernal Echo', kind: 'generator', category: 'feedback', credit: 'VeeJay Wizard', inputs: [
    { name: 'count', label: 'Echo Count', type: 'float', min: 0, max: DEPTH - 2, default: 6 }, // copies behind the person (the reference shows 4–5)
    { name: 'decay', label: 'Feedback Decay', type: 'float', min: 0.5, max: 0.98, default: 0.8 }, // a copy's light, × this per copy
    { name: 'delay', label: 'Echo Delay', type: 'float', min: 2, max: 60, default: 20 }, // frames (at 60 /s) between two copies
    { name: 'scale', label: 'Recursive Scale', type: 'float', min: 0.8, max: 0.98, default: 0.93 }, // per copy
    { name: 'rise', label: 'Vertical Offset', type: 'float', min: 0, max: 0.15, default: 0.075 }, // stage heights per copy: a head above a head
    { name: 'twist', label: 'Rotation', type: 'float', min: -0.2, max: 0.2, default: 0 }, // rad per copy: the column spirals
    { name: 'line', label: 'Outline Thickness', type: 'float', min: 1, max: 8, default: 3.5 }, // px: the plasma edge's core, its body 3.7 ×
    { name: 'plasma', label: 'Plasma Distortion', type: 'float', min: 0, max: 1, default: 0.5 }, // how ragged the edge is; the threads' swirl
    { name: 'bloom', label: 'Bloom Intensity', type: 'float', min: 0, max: 2, default: 1, bindable: false }, // light: a knob, never a hit's
    { name: 'primary', label: 'Primary Color', type: 'color', default: [1, 1 / 3, 0, 1] }, // #FF5500; its hot end is the gold
    { name: 'secondary', label: 'Secondary Color', type: 'color', default: [160 / 255, 32 / 255, 240 / 255, 1] }, // #A020F0
    { name: 'sens', label: 'Audio Sensitivity', type: 'float', min: 0, max: 2, default: 1, bindable: false }, // × the four below
    { name: 'bass', type: 'float', min: 0, max: 1, default: 0.4 }, // the halo and the floor circles swell, the tunnel speeds up
    { name: 'mid', type: 'float', min: 0, max: 1, default: 0.4 }, // the column sways, the threads swirl
    { name: 'high', type: 'float', min: 0, max: 1, default: 0.3 }, // the contours heat, the dust twinkles
    { name: 'hit', type: 'float', min: 0, max: 1, default: 0 }, // ⚡ the recursion jumps a copy ahead; its light
  ],
  flash: ['hit'],
  bind: { // smoothed: nothing steps; the highs' release ≥ .3 s (their light is slow)
    bass: { source: 'bass', amount: 1, attack: 0.06, release: 0.35, min: 0, max: 1 },
    mid: { source: 'mid', amount: 1, attack: 0.1, release: 0.5, min: 0, max: 1 },
    high: { source: 'hats', amount: 1, attack: 0.08, release: 0.35, min: 0, max: 1 }, // the built-ins bind no `treb` source (design_td_look policy)
    hit: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 }, // ⚡ builtin.ts KICK_HIT
  },
  create(gl, size) {
    const res = ringSize(size?.[0] ?? gl.drawingBufferWidth, size?.[1] ?? gl.drawingBufferHeight, DEPTH) // ring()'s own: ½ stage
    const figure = fullscreenProgram(FIG_FS), rim = fullscreenProgram(RIM_FS)
    const trails = fullscreenProgram(TRAIL_FS), copies = fullscreenProgram(ECHO_FS)
    const stage = fullscreenProgram(STAGE_FS), composite = fullscreenProgram(OUT_FS)
    const linear = fullscreenProgram(LINEAR_FS) // f.hdr (a post scene): the light as is, the finish blooms and tone-maps it (backlog L70)
    const r = ring(gl, size, DEPTH) // 62 MB at 1728×1118, as every ring native
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, min: gl.LINEAR_MIPMAP_LINEAR, mag: gl.LINEAR, wrap: gl.REPEAT })
    const raw = renderTarget(false, false, { min: gl.LINEAR_MIPMAP_NEAREST })
    const fig = [renderTarget(), renderTarget()] // ping-pong pairs
    const trail = [renderTarget(true), renderTarget(true)]
    const echoes = renderTarget(true), target = renderTarget(true), half = renderTarget(true)
    const small = [raw, ...fig, ...trail, echoes]
    for (const t of small) t.fit(res[0], res[1]) // fixed, as the ring: a governor step keeps the history
    gl.bindTexture(gl.TEXTURE_2D, raw.attachments[0])
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 2)
    const bloom = createBloom(gl)
    const release = users.use(!size) // a tile takes no camera user (K-11)
    const sims = Array.from({ length: DEPTH }, () => ID), born = new Array<number>(DEPTH).fill(0) // by ring slot
    const inv = new Float32Array(4 * DEPTH), look = new Float32Array(4 * DEPTH) // newest first
    const wave = [99, 99, 99] // s since the last three hits
    const box = { cx: 0.5, y0: 0, y1: 1 } // the mask box, smoothed
    let clock = 0, flow = 0, here = 0, flip = 0, held = 0, next = 0, gone = Infinity
    return {
      draw(f, v) {
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null // the engine's target: read before a clear binds another
        if (r.cut(clipStatus().generation)) { // nothing of the old angle: its copies, threads and box
          for (const t of [...fig, ...trail]) {
            bindFramebufferInfo(gl, t)
            gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]) // leaves the engine's clearColor alone
          }
          gone = Infinity
        }
        const dt = Math.min(f.dt, 0.05), w = f.width, h = f.height
        const poseDt = Math.min(f.maskDt ?? f.dt, .05)
        const n = (k: string) => v[k] as number
        const [bass, mid, high] = ['bass', 'mid', 'high'].map((k) => Math.min(1.5, n(k) * n('sens')))
        const hit = Math.min(1, n('hit') * n('sens'))
        const A = (v.primary as number[]).slice(0, 3), B = (v.secondary as number[]).slice(0, 3)
        // ponytail: the box of one mask's > 50 % pixels, eased (portal.ts's rule); a stray blob moves it.
        const st = cam.stats, seen = st.area > 0.01 && st.box[3] - st.box[1] > 0.08
        if (seen) {
          const k = gone > 1 ? 1 : 1 - Math.exp(-poseDt / FRAME_TAU) // back after a second away: no glide from the old place
          box.cx += k * (st.cx - box.cx)
          box.y0 += k * (st.box[1] - box.y0)
          box.y1 += k * (st.box[3] - box.y1)
          gone = 0
        } else gone += poseDt
        here += ((seen ? 1 : 0) - here) * (1 - Math.exp(-poseDt / 0.4)) // the figure's glow on the floor comes and goes with it
        const xf = stand(box.cx, box.y0, box.y1, cam.w ? cam.w / cam.h : 16 / 9, w / h, cam.xf[0] < 0)
        // The recursion's clock, in copies: 60 / delay a second, + SURGE after a hit (flashGate's on-line: ≤ 3/s).
        for (let i = 0; i < 3; i++) wave[i] += dt
        if (hit >= 0.5 && held < 0.5) wave[next++ % 3] = 0
        held = hit
        const s = n('scale'), c = eye(s, n('twist'), n('rise'))
        const turn = n('twist') + SWAY * (0.35 + mid) * Math.sin(0.7 * f.time)
        const adv = Math.min(1, dt * (60 / n('delay') + (SURGE / SURGE_TAU) * wave.reduce((x, a) => x + Math.exp(-a / SURGE_TAU), 0)))
        const was = Math.floor(clock)
        clock += adv
        flow = (flow + dt * (0.25 + 0.9 * bass)) % 100 // the tunnel's: every read of the noise wraps whole at 100
        for (let k = 0; k < r.filled; k++) sims[slot(r.head, k, DEPTH)] = recede(sims[slot(r.head, k, DEPTH)], adv, s, turn, c)

        const now = fig[flip], plasma = trail[flip]
        flip = 1 - flip
        const detail = cam.live && cam.video && cam.w ? 1 : 0 // Video off hides the picture; the mask's silhouette stays
        bindFramebufferInfo(gl, raw)
        figure({ uMask: cam.mask, uCam: cam.tex, uRes: res, uXf: xf, uDetail: detail })
        gl.bindTexture(gl.TEXTURE_2D, raw.attachments[0])
        gl.generateMipmap(gl.TEXTURE_2D)
        bindFramebufferInfo(gl, now)
        rim({ uRaw: raw.attachments[0], uRes: res })
        if (Math.floor(clock) > was) { // a new copy: this frame's figure, already clock − ⌊clock⌋ on its way
          r.push(now.attachments[0])
          sims[r.head] = recede(ID, clock - Math.floor(clock), s, turn, c)
          born[r.head] = Math.floor(clock)
        }
        const count = n('count')
        let m = 0
        for (; m < r.filled; m++) {
          const j = slot(r.head, m, DEPTH), t = clock - born[j], fade = Math.min(1, count - t)
          if (fade <= 0) break
          inv.set(inverse(sims[j]), 4 * m)
          // light (the three nearest take the hit's), tone, cover, scale
          look.set([n('decay') ** t * fade * (1 + 0.6 * hit * Math.max(0, 1 - t / 3)), 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / count)), 0.9 * fade, Math.hypot(sims[j][0], sims[j][1])], 4 * m)
        }
        bindFramebufferInfo(gl, plasma)
        trails({ uPrev: trail[flip].attachments[0], uFig: now.attachments[0], uWas: fig[flip].attachments[0], uNoise: noise, uRes: res, uTime: f.time, uDt: dt, uWarp: n('plasma'), uMid: mid })
        bindFramebufferInfo(gl, echoes)
        copies({ uRing: r.tex, uTurb: plasma.attachments[0], uInv: inv, uLook: look, uN: m, uHead: r.head, uLine: Math.max(0.6, (n('line') * res[1]) / h), uWarp: n('plasma'), uRes: res, uA: A, uB: B })
        target.fit(w, h)
        bindFramebufferInfo(gl, target)
        stage({
          uCam: cam.tex, uEcho: echoes.attachments[0], uTrail: plasma.attachments[0], uFig: now.attachments[0], uRaw: raw.attachments[0], uNoise: noise,
          uRes: [w, h], uXf: xf, uA: A, uB: B, uWave: wave, uTime: f.time, uFlow: flow, uHere: here, uBass: bass, uHigh: high, uHit: hit,
          uLine: n('line'), uWarp: n('plasma'), uDetail: detail,
        })
        if (f.hdr) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, out)
          gl.viewport(0, 0, w, h)
          return linear({ uSrc: target.attachments[0], uRes: [w, h] })
        }
        half.fit(Math.max(1, w >> 1), Math.max(1, h >> 1))
        bindFramebufferInfo(gl, half)
        copy({ uSrc: target.attachments[0], uRes: [half.width, half.height] })
        const lit = bloom.apply(half.attachments[0], half.width, half.height, n('bloom') * (1 + 0.3 * hit))
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, w, h)
        composite({ uSrc: target.attachments[0], uHalf: half.attachments[0], uLit: lit, uRes: [w, h] })
      },
      dispose() {
        release()
        bloom.dispose()
        r.dispose()
        gl.deleteTexture(noise)
        for (const t of [...small, target, half]) {
          gl.deleteFramebuffer(t.framebuffer)
          gl.deleteTexture(t.attachments[0])
        }
      },
    }
  },
}
