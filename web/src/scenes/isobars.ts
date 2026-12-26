// Isobars (user 2026-11-15: the look stays as its own scene, it is not a laser; a new laser scene is pending).
// TD trace-beam as a CPU native (plan wave 3 S2.1 rework, CP2; design_laser_rework.md Variant A): per-frame
// pattern field → step-lookup into K bands → marching-squares trace → mip-chain haze. The 4×3 mirrored
// emitter lattice now forms twin ridges. Trace lengths budget the light across the levels before occlusion.
// The GPU draws the same field as a solid relief, engraving major and minor contours in one pass.
// Only the ⚡ inputs pop the light or width (flashGate ≤ 3/s).
// Look: TD laserCHOP ex2 + Trace SOP (research_donor_laser.md §1/§3: pattern → step-lookup "topographic lines"
// → trace; thresh/step = our band/cap knobs) and the laser-dome preset's beat-locked discrete re-pose
// (rewritten; nothing copied). No third-party code.
import { bindFramebufferInfo, createProgramInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, renderTarget } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { LINEAR_FS } from './particles'

const TAU = 6.2831853

// Mode 0 emitter lattice: 4 columns × 3 rows in field space (x, y ∈ [0,1], y down). The mirror pair
// (c, 3−c) shares one pose id, so the field is mirror-symmetric about x = ½ (the strict techno geometry).
const COLS = 4
const ROWS = 3
const NEMIT = COLS * ROWS
const EX = [0.187, 0.385]
const EY = [0.19, 0.46, 0.72]
// Emitter constants, stride 11: [ex, ey, dirx, diry, len, R, I, minx, maxx, miny, maxy]. Doubles: a float32
// round of the mirror's ex is not the mirror of a float32 round of ex, and the symmetry test needs the exact pair.
const EMIT = new Float64Array(NEMIT * 11)

// One emitter's constants into EMIT at (r, c): position, beam direction (unit, mostly down), length, capsule
// reach R, intensity I, and the bbox for the grid's quick reject.
function setEmitter(r: number, c: number, ex: number, ey: number, dirx: number, diry: number, len: number, R: number, I: number): void {
  const o = (r * COLS + c) * 11
  EMIT[o] = ex; EMIT[o + 1] = ey; EMIT[o + 2] = dirx; EMIT[o + 3] = diry; EMIT[o + 4] = len; EMIT[o + 5] = R; EMIT[o + 6] = I
  EMIT[o + 7] = ex - (R + Math.abs(dirx) * len); EMIT[o + 8] = ex + (R + Math.abs(dirx) * len)
  EMIT[o + 9] = ey - (R + Math.abs(diry) * len); EMIT[o + 10] = ey + (R + Math.abs(diry) * len)
}

/** The pose's per-emitter terms (the pure core of isobarField, precomputed once per frame). The mirror pair
 *  (c, 3−c) is stored as an EXACT reflection (ex → 1−ex, dirx → −dirx), so the field is mirror-symmetric
 *  about x = ½ to the last bit (the strict techno geometry, tested). `pose` = floor(phase·steps)/steps
 *  (already stepped by the caller; all terms are periodic in pose so pose 1 ≡ pose 0). */
function fillEmitters(t: number, pose: number, amp: number, scan: number): void {
  pose -= Math.floor(pose) // the pose is periodic: pose 1 ≡ pose 0 exactly (the bar saw's end is its start)
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS / 2; c++) {
      const id = r * 2 + c // the mirror pair's shared id 0..5
      const off = id / 6
      // The pose: one stepped term each for the intensity (3 cycles/bar), the lean (2) and the length (1),
      // per-emitter offsets — the picture re-poses beat-locked, and pose 1 wraps to pose 0.
      // Keep the highest pair on the far ridge so a pose change never buries it.
      const I = (c ? 1.05 : 0.64) * (1 - 0.18 * r) * (0.9 + 0.1 * Math.cos(TAU * (3 * pose + off)))
      const lean = 0.5 * Math.sin(TAU * (2 * pose + (id % 3) / 3))
      const lenF = 0.7 + 0.3 * Math.sin(TAU * (pose + off))
      // The wall weave (static per id) + the pose's lean + a slow wobble (the rest is alive).
      const ang = (id / 5 - 0.5) * 1.5 + 0.56 * lean + 0.18 * Math.sin(TAU * (0.09 * t + off * 2))
      // The lattice + the scan shear (top row one way, bottom the other = the wall scan) + the slow drift.
      const ex = EX[c] + 0.12 * scan * (EY[r] - 0.5) + 0.039 * Math.sin(TAU * (0.07 * t + off * 2))
      const ey = EY[r] + 0.015 * Math.cos(TAU * (0.05 * t + off))
      const dirx = Math.sin(ang), diry = Math.cos(ang)
      const len = 0.19 * lenF * (0.8 + 0.55 * amp)
      const R = 0.155 + 0.055 * amp
      setEmitter(r, c, ex, ey, dirx, diry, len, R, I)
      setEmitter(r, COLS - 1 - c, 1 - ex, ey, -dirx, diry, len, R, I) // the exact reflection
    }
}

/** The mirror-symmetric field texture: the rest wobble (always on: the rest is alive) and the scan's moiré
 *  shimmer — STANDING waves (the space and the time factor apart): a traveling cos(kx + ωt) would break the
 *  mirror about x = ½ (cos(kx + ωt) ≠ cos(−kx + ωt)), the standing cos(kx)·cos(ωt) does not. */
function interference(x: number, y: number, t: number, scan: number): number {
  let f = 0.035 * Math.cos(TAU * 3 * (x - 0.5)) * Math.cos(TAU * 0.07 * t) * Math.cos(TAU * (2.5 * y - 0.05 * t))
  if (scan > 0) f += 0.07 * scan * Math.cos(TAU * 5 * (x - 0.5)) * Math.cos(TAU * 0.11 * t)
  return f
}

/** The mirrored ridges and their standing waves. x, y ∈ [0,1]. */
export function isobarField(mode: number, x: number, y: number, t: number, pose: number, amp: number, scan: number): number {
  if (mode !== 0) return 0 // mode 1 (the storm): S2.2
  fillEmitters(t, pose, amp, scan)
  const bend = Math.sin(TAU * (0.5 - x)) * Math.cos(TAU * (2.5 * y - 0.05 * t))
  return relief(x + 0.035 * bend, y, interference(x, y, t, scan))
}

function relief(x: number, y: number, f: number): number {
  for (let e = 0; e < NEMIT; e++) {
    const o = e * 11
    if (x < EMIT[o + 7] || x > EMIT[o + 8] || y < EMIT[o + 9] || y > EMIT[o + 10]) continue
    const px = x - EMIT[o], py = y - EMIT[o + 1]
    let tp = px * EMIT[o + 2] + py * EMIT[o + 3]
    if (tp < 0) tp = 0
    else if (tp > EMIT[o + 4]) tp = EMIT[o + 4]
    const qx = px - EMIT[o + 2] * tp, qy = py - EMIT[o + 3] * tp
    const d2 = qx * qx + qy * qy, R2 = EMIT[o + 5] * EMIT[o + 5]
    if (d2 < R2) {
      const s = 1 - d2 / R2, along = tp / EMIT[o + 4]
      f += EMIT[o + 6] * s * s * s * (1 - 0.65 * along * along)
    }
  }
  // Compress intersections and bring the leading edge down below the camera.
  return Math.min(1, (1 - y) * 10) * f / (0.76 + 0.30 * Math.max(0, f) + 0.55 * Math.max(0, f - 1))
}

// The marching-squares edge table: case bits a(TL)=8 b(TR)=4 c(BR)=2 d(BL)=1 (grid y down), edges
// TOP=0 RIGHT=1 BOTTOM=2 LEFT=3. The saddles (5: b,d high; 10: a,c high) route by the four corners' mean
// (mean ≥ t: the minority corners each wrap; else the S through the centre) — deterministic, tested.
const EDGES: readonly (readonly number[])[] = [
  [], [3, 2], [2, 1], [3, 1], [0, 1],
  [0, 3, 2, 1], [0, 2], [0, 3], [0, 3],
  [0, 2], [0, 1, 3, 2], [0, 1], [3, 1], [2, 1], [3, 2],
]
// Index: case 5 → saddle A (0,3,2,1), case 10 → saddle B (0,1,3,2); the mean decides.
const SADDLE_A = [0, 3, 2, 1]
const SADDLE_B = [0, 1, 3, 2]
const edgePoint = (i: number, j: number, e: number, t: number, a: number, b: number, c: number, d: number, out: Float32Array, p: number) => {
  switch (e) {
    case 0: out[p] = i + (t - a) / (b - a); out[p + 1] = j; break // top, between a and b
    case 1: out[p] = i + 1; out[p + 1] = j + (t - b) / (c - b); break // right, between b and c
    case 2: out[p] = i + (t - d) / (c - d); out[p + 1] = j + 1; break // bottom, between d and c
    default: out[p] = i; out[p + 1] = j + (t - a) / (d - a) // left, between a and d
  }
}

/** Single-pass marching squares over every band boundary of a w×h grid of step-lookup band coordinates
 *  (integers 0..K = the classic band indices; the draw passes the continuous coordinate F·K, so the
 *  crossings interpolate sub-cell = smooth contours, not the integer grid's staircase). Emits the contour
 *  segments of the thresholds 0.5, 1.5, … as [x0, y0, x1, y1, level] in normalized [0,1]²
 *  (level 0 = the outermost boundary, level K−1 the innermost core). `cap` respected: over budget → the
 *  shortest segments drop first (the TD Trace SOP `step`/`doresample` knob — "how many points you
 *  generate and the un-snoothness you can accept"), never a crash. */
export function traceBands(bands: Float32Array, w: number, h: number, cap: number): [number, number, number, number, number][] {
  const segs: number[] = []
  const ep = new Float32Array(8) // the four edge points (grid units, normalized on the push)
  const nx = 1 / (w - 1), ny = 1 / (h - 1)
  for (let j = 0; j < h - 1; j++) {
    const row = j * w
    for (let i = 0; i < w - 1; i++) {
      const a = bands[row + i], b = bands[row + i + 1], c = bands[row + w + i + 1], d = bands[row + w + i]
      const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d)
      if (mn === mx) continue
      for (let L = Math.max(0, Math.floor(mn - 0.5) + 1); L <= mx - 0.5; L++) { // the active boundaries: t = L + ½ ∈ (mn, mx]
        const t = L + 0.5
        const cs = (a >= t ? 8 : 0) | (b >= t ? 4 : 0) | (c >= t ? 2 : 0) | (d >= t ? 1 : 0)
        let table: readonly number[]
        if (cs === 5 || cs === 10) table = (a + b + c + d) / 4 >= t ? (cs === 5 ? SADDLE_A : SADDLE_B) : (cs === 5 ? SADDLE_B : SADDLE_A)
        else table = EDGES[cs]
        if (table.length < 2) continue
        // the edge points, only where that edge straddles t (either way round)
        if ((a < t) !== (b < t)) edgePoint(i, j, 0, t, a, b, c, d, ep, 0)
        if ((b < t) !== (c < t)) edgePoint(i, j, 1, t, a, b, c, d, ep, 2)
        if ((d < t) !== (c < t)) edgePoint(i, j, 2, t, a, b, c, d, ep, 4)
        if ((a < t) !== (d < t)) edgePoint(i, j, 3, t, a, b, c, d, ep, 6)
        ep[0] *= nx; ep[1] *= ny; ep[2] *= nx; ep[3] *= ny; ep[4] *= nx; ep[5] *= ny; ep[6] *= nx; ep[7] *= ny
        const n = table.length >> 1
        for (let k = 0; k < n; k++) {
          const e0 = table[2 * k], e1 = table[2 * k + 1]
          segs.push(ep[2 * e0], ep[2 * e0 + 1], ep[2 * e1], ep[2 * e1 + 1], L)
        }
      }
    }
  }
  let n = segs.length / 5
  if (n > cap) {
    // over budget: drop the shortest (the squared lengths, grid units).
    const lens = new Float32Array(n)
    for (let s = 0; s < n; s++) {
      const dx = segs[5 * s + 2] - segs[5 * s], dy = segs[5 * s + 3] - segs[5 * s + 1]
      lens[s] = dx * dx + dy * dy
    }
    const sorted = new Float32Array(lens)
    sorted.sort()
    const cut = sorted[cap - 1]
    const kept: number[] = []
    for (let s = 0; s < n && kept.length / 5 < cap; s++) if (lens[s] >= cut) kept.push(segs[5 * s], segs[5 * s + 1], segs[5 * s + 2], segs[5 * s + 3], segs[5 * s + 4])
    segs.length = 0
    segs.push(...kept)
  }
  const out: [number, number, number, number, number][] = new Array(n = segs.length / 5)
  for (let s = 0; s < n; s++) out[s] = [segs[5 * s], segs[5 * s + 1], segs[5 * s + 2], segs[5 * s + 3], segs[5 * s + 4]]
  return out
}

/** The unit contour normal (scene units, y up) at (x, y) ∈ [0,1]² of a w×h band grid: the gradient, bilinear over
 *  the nodes' central differences. A function of the point alone, so the two segments meeting at a traced
 *  endpoint get the same normal and their ribbon quads share the joint's vertex pair (no hairline, no overlap).
 *  Grid y runs down, scene y up; a cell is aspect:1 in scene units. Writes `out`; false when flat. */
export function contourNormal(g: Float32Array, w: number, h: number, x: number, y: number, aspect: number, out: Float64Array): boolean {
  const X = x * (w - 1), Y = y * (h - 1)
  const i0 = Math.min(w - 2, Math.max(0, Math.floor(X))), j0 = Math.min(h - 2, Math.max(0, Math.floor(Y)))
  const fx = X - i0, fy = Y - j0
  let gx = 0, gy = 0
  for (let k = 0; k < 4; k++) {
    const i = i0 + (k & 1), j = j0 + (k >> 1)
    const wt = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy)
    gx += wt * (g[j * w + Math.min(i + 1, w - 1)] - g[j * w + Math.max(i - 1, 0)])
    gy += wt * (g[Math.min(j + 1, h - 1) * w + i] - g[Math.max(j - 1, 0) * w + i])
  }
  const nx = (gx * (w - 1)) / aspect, ny = -gy * (h - 1), l = Math.sqrt(nx * nx + ny * ny)
  if (!(l > 1e-9)) return false
  out[0] = nx / l
  out[1] = ny / l
  return true
}

const GRID = 96 // knob: the field grid per frame on the main thread (the plan's lever, in order: 96 → 64 → K → cap)
/** The tile (2b S3.2, design S6): half the grid (the swarm's ×.1 precedent, grid-shaped). */
export const isobarGrid = (size?: readonly [number, number]) => (size ? GRID / 2 : GRID)
const SEG_CAP = 8000 // knob: the trace budget (the TD `step` knob; the shortest drop first when over)
const CHASE_LIT = 3
const DIM = 0.42
const LIGHT = 36 // integrated contour brightness in projected scene units, before occlusion
const SKIRT_A = 0.58 // valley share relative to summit
const WIDTH_POP = 0.8 // ⚡ `width` (kick): the half-widths ×(1 + 0.8·width) — the beam pop (flash-gated)
const HIT_POP = 0.5 // ⚡ `hit` (kick): the total light ×(1 + 0.5·hit) (flash-gated)
const BURST_W = 0.5 // ⚡ `burst` (drop): full width — the half-widths ×(1 + 0.5·open), all K levels, the widest pose, the chase stopped
const BURST_L = 0.5 // ⚡ `burst`: the light ×(1 + BURST_L·burst) — the drop's white burst (flash-gated, decays with the drop)
const K_OPEN = 6 // the full open's band count: the build ramp's top (the K bind's max), held through the drop, not the build source's reset
const HAZE_GAIN = 0.75
const HAZE_FAR = 1.16
const HAZE_NEAR_N = 140 // the near haze's mip level: ≈ this many texels over the height (⅛ res at 1118 px)
const HAZE_FAR_N = 32 // the far haze's grid: ≈ 32 texels over the height, blurred σ 3 texels (≈ 9 % of the height)
const EXPOSURE = 1.2 // the tone map (particles' COMPOSITE_FS)
const CHASE_SPEED = 2.2 // the chase's rotation, levels/s at dash 1 (the hats flutter it)

// Height never changes x, so the per-row strips can paint back to front without a depth attachment.
const VS = `#version 300 es
in float aBand;
uniform int uGrid;
uniform float uK, uSway;
out float vBand;
out float vDepth;
void main() {
  vec2 uv = vec2(gl_VertexID % uGrid, gl_VertexID / uGrid) / float(uGrid - 1);
  float z = 1.0 - 2.0 * uv.y;
  float x = 2.40 * (uv.x - 0.5) + z * uSway;
  float y = -0.32 + 0.49 * z + aBand / uK;
  gl_Position = vec4(x, y, 0.0, 1.0 + 0.26 * z);
  vBand = aBand;
  vDepth = z;
}`
const FS = `#version 300 es
precision highp float;
uniform float uK, uPop, uWhite, uBurst, uFlow;
uniform float uLevelA[8];
in float vBand;
in float vDepth;
out vec4 outColor;
void main() {
  vec2 slope = vec2(dFdx(vBand), dFdy(vBand));
  float grad = max(length(slope), 0.00001);
  float h = vBand / uK;
  float band = clamp(vBand - 0.5, 0.0, uK - 1.0);
  int i = int(band);
  float ink = mix(uLevelA[i], uLevelA[min(i+1,7)], fract(band));
  float key = 0.5 + 0.5 * dot(slope / grad, vec2(0.8, 0.6));
  float crest = abs(fract(vBand) - 0.5) / grad;
  float fine = abs(fract(5.0 * vBand + uFlow) - 0.5) / (5.0 * grad);
  float w = uPop * (0.82 + 0.26 * key - 0.14 * vDepth);
  float majorLine = 1.0 - smoothstep(1.15*w - 0.55, 1.15*w + 0.55, crest);
  float fineLine = 1.0 - smoothstep(0.48*w - 0.55, 0.48*w + 0.55, fine);
  // Subpixel contours on receding slopes dissolve before they can alias.
  fineLine *= 1.0 - smoothstep(0.045, 0.095, grad);
  float sheen = 0.025 + 0.065 * key * key + 0.13 * exp(-crest / (3.7*w));
  float lines = max(majorLine, fineLine * (0.24 + 0.31 * key));
  vec3 jade = mix(vec3(0.015,0.51,0.46), vec3(0.20,1.0,0.52), h);
  vec3 pearl = mix(vec3(0.52,1.0,0.79), vec3(1.0), uBurst);
  vec3 col = mix(jade, pearl, majorLine * (0.54 + 0.42*h));
  col = mix(col, vec3(col.g), uWhite * (0.38 + 0.62*h));
  outColor = vec4(col * ink * (sheen + lines) * smoothstep(0.026, 0.16, h), 1.0);
}`
// The haze reads the beam pass's mip chain (box-filtered: the thin moving beams never alias). The far haze (the lit
// air between the beams): a separable Gaussian, σ 3 texels, over the mip level of ≈ HAZE_FAR_N rows (a coarse mip
// read directly shows box creases). The near halo: a 3×3 tent in the composite. Linear in the beams: P7 holds.
export const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;  // the target size
uniform vec2 uStep; // one source texel along the blur axis (uv)
uniform float uLod;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = vec3(0.0);
  float ws = 0.0;
  for (int i = -9; i <= 9; i++) {
    float w = exp(-float(i * i) / 18.0);
    c += w * textureLod(uSrc, uv + float(i) * uStep, uLod).rgb;
    ws += w;
  }
  outColor = vec4(c / ws, 1.0);
}`
// The composite: the beams + the near halo (a 3×3 tent (1 2 1 / 2 4 2 / 1 2 1)/16 at its mip level) + the far haze,
// tone-mapped.
const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform sampler2D uFar;
uniform vec2 uRes;
uniform float uLod; // the near halo's mip level
uniform vec2 uGain; // the near / far haze gains
out vec4 outColor;
vec3 tent(vec2 uv, float lod) {
  vec2 d = exp2(lod) / uRes;
  vec3 c = 4.0 * textureLod(uSrc, uv, lod).rgb
    + 2.0 * (textureLod(uSrc, uv + vec2(d.x, 0.0), lod).rgb + textureLod(uSrc, uv - vec2(d.x, 0.0), lod).rgb + textureLod(uSrc, uv + vec2(0.0, d.y), lod).rgb + textureLod(uSrc, uv - vec2(0.0, d.y), lod).rgb)
    + textureLod(uSrc, uv + d, lod).rgb + textureLod(uSrc, uv - d, lod).rgb + textureLod(uSrc, uv + vec2(d.x, -d.y), lod).rgb + textureLod(uSrc, uv + vec2(-d.x, d.y), lod).rgb;
  return c / 16.0;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = textureLod(uSrc, uv, 0.0).rgb + uGain.x * tent(uv, uLod) + uGain.y * texture(uFar, uv).rgb;
  outColor = vec4(1.0 - exp(-c * ${EXPOSURE.toFixed(2)}), 1.0);
}`

/** Bindings (row 6 of plan § Scenes; ⚠️ planner assumptions — the design §2 table, confirmed at the CP2
 *  demo). No bass-class default, so Auto-style moves `scan` (reese) to wobble under Dubstep. */
export const isobars: NativeDef = {
  id: 'native/isobars', name: 'Isobars', kind: 'generator', category: 'geometry', tags: ['isobars', 'trace'], credit: 'VeeJay Wizard',
  inputs: [
    { name: 'mode', type: 'long', values: [0, 1], labels: ['grid', 'storm'], default: 0 }, // S2.2 adds the storm field
    { name: 'K', type: 'float', min: 2, max: 8, default: 5 }, // the step-lookup's band count (build 3 → 6: the density ramp)
    { name: 'steps', type: 'long', values: [2, 3, 4, 5, 6, 7, 8], default: 4 }, // the poses per bar (the TD pattern_steps cycles)
    { name: 'phase', type: 'float', min: 0, max: 1, default: 0 }, // the bar saw: pose = floor(phase·steps)/steps
    { name: 'amp', type: 'float', min: 0, max: 1, default: 0 }, // the sub: the blobs' reach
    { name: 'scan', type: 'float', min: 0, max: 1, default: 0 }, // the reese: the moiré drift = the wall scan
    { name: 'dash', type: 'float', min: 0, max: 1, default: 0 }, // the hats: the light-neutral level chase
    { name: 'hue', type: 'float', min: 0, max: 1, default: 0 }, // green (0) ↔ white (0.25)
    { name: 'width', type: 'float', min: 0, max: 1, default: 0 }, // ⚡ the kick: the beam pop
    { name: 'haze', type: 'float', min: 0, max: 1, default: 0.5 }, // the ⅛-res tent's gain (internal, the S1.3 bloom ruling)
    { name: 'trail', type: 'float', min: 0, max: 1, default: 0 }, // S2.2 (the storm's streaks; the grid has no trail)
    { name: 'hit', type: 'float', min: 0, max: 1, default: 0 }, // ⚡ the kick: the light pop
    { name: 'burst', type: 'float', min: 0, max: 1, default: 0 }, // ⚡ the drop: full open
  ],
  flash: ['hit', 'width', 'burst'], // width [F] per row 6 / the step's behaviour ("flash-gated"); the contract's list named hit + burst only
  bind: {
    phase: { source: 'bar', shape: 'saw', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the bar runs the poses: a tick per beat (4/bar at steps 4)
    K: { source: 'build', amount: 1, attack: 1, release: 0.3, min: 3, max: 6 }, // the build densifies the contours into the drop
    amp: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0, max: 1 }, // the sub reaches the blobs
    scan: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0, max: 1 }, // Auto-style's one: the wall scan
    dash: { source: 'hats', amount: 1, attack: 0, release: 0.06, min: 0, max: 1 }, // the hats flutter the level chase
    hue: { source: 'snare', amount: 1, attack: 0, release: 0.25, min: 0, max: 0.25 }, // a snare walks green → white
    width: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 0.6 }, // ⚡ a kick pops the beams
    hit: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 0.5 }, // ⚡ a kick lifts the light (row 6 omits it; the test line binds the ⚡ pair from 0)
    burst: { source: 'drop', amount: 1, attack: 0, release: 0.4, min: 0, max: 1 }, // ⚡ the drop full-opens: all K levels, the widest pose, the chase stopped
  },
  create(gl, size) {
    const G = isobarGrid(size)
    const cap = size ? SEG_CAP / 2 : SEG_CAP
    const terrain = createProgramInfo(gl, [VS, FS], { attribLocations: { aBand: 0 } })
    const composite = fullscreenProgram(COMPOSITE)
    const linear = fullscreenProgram(LINEAR_FS) // f.hdr (a post scene): the beams as is, the finish blooms (the haze's place) and tone-maps them (backlog L70)
    const blur = fullscreenProgram(BLUR)
    const tH = renderTarget(true), tV = renderTarget(true) // the far haze: the horizontal pass, then the vertical
    const tA = renderTarget(true) // the relief's mip chain supplies the haze
    gl.bindTexture(gl.TEXTURE_2D, tA.attachments[0])
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR) // fit() keeps it (same texture)
    const field = new Float32Array(G * G)
    const strips = new Uint16Array((G - 1) * (2 * G + 1))
    let offset = 0
    for (let j = 0; j < G - 1; j++) {
      for (let i = 0; i < G; i++) {
        strips[offset++] = j * G + i
        strips[offset++] = (j + 1) * G + i
      }
      strips[offset++] = 0xffff // WebGL2 fixed primitive restart
    }
    const lenL = new Float32Array(8) // the traced length per level (the light's bookkeeping)
    const uLevelA = new Float32Array(8)
    const cosX = new Float32Array(G), cosScanX = new Float32Array(G), cosY = new Float32Array(G)
    const bend = new Float32Array(G)
    for (let i = 0; i < G; i++) bend[i] = 0.035 * Math.sin(TAU * (0.5 - i / (G - 1)))
    const vao = gl.createVertexArray()
    const buf = gl.createBuffer()
    const indices = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, field.byteLength, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, strips, gl.STATIC_DRAW)
    gl.bindVertexArray(null)
    let chaseT = 0 // the chase's rotation (the state: the hats integrate it, a burst stops it)
    let state: { pose: number; K: number; M: number; o: number; segs: number; burst: number; width: number; dash: number } =
      { pose: 0, K: 5, M: CHASE_LIT, o: 0, segs: 0, burst: 0, width: 0, dash: 0 } // the isobarState()'s CPU truth (per instance)
    return {
      isobarState() { // the harness reads the pose / chase / trace's CPU truth (the plexus `nodes` precedent)
        return { pose: state.pose, K: state.K, M: state.M, o: state.o, chase: chaseT, segs: state.segs, burst: state.burst, width: state.width, dash: state.dash }
      },
      draw(f, v) {
        const dt = Math.min(f.dt, 0.05)
        const aspect = f.width / f.height
        const burst = v.burst as number
        // The full open holds while the drop's level is over the flash ON line (½), then releases with it: K_OPEN
        // bands (not the build source's reset), every level lit, full width, the widest pose, the chase stopped.
        const open = Math.min(1, 2 * Math.max(burst, Number(v.vjOpen ?? 0)))
        const kv = v.K as number
        const K = Math.min(8, Math.max(2, Math.round(kv + Math.max(0, K_OPEN - kv) * open)))
        const steps = Math.min(8, Math.max(2, (v.steps as number) | 0))
        const amp = v.amp as number, scan = v.scan as number
        // The stepped pose (the TD pattern_steps): floor(phase·steps)/steps — it ticks, it does not glide.
        let pose = Math.floor((v.phase as number) * steps) / steps
        if (open > 0) {
          // the widest step: the candidate that maximizes the mean beam length, toward which a burst mixes
          let best = 0, bw = -1
          for (let k = 0; k < steps; k++) {
            const p = k / steps
            let s = 0
            for (let id = 0; id < 6; id++) s += 0.7 + 0.3 * Math.sin(TAU * (p + id / 6))
            if (s > bw) { bw = s; best = p }
          }
          pose += (best - pose) * open
        }
        const M = Math.min(CHASE_LIT, K)
        chaseT += (v.dash as number) * CHASE_SPEED * (1 - open) * dt // the chase: the hats run it, the full open stops it
        const o = ((Math.floor(chaseT) % K) + K) % K
        // The field → the K bands: the emitters' constants once, the interference precomputed per row/column.
        fillEmitters(f.time, pose, amp, scan)
        const ig = 1 / (G - 1), half = (G + 1) >> 1
        for (let j = 0; j < G; j++) {
          const y = j * ig
          cosY[j] = Math.cos(TAU * (2.5 * y - 0.05 * f.time))
        }
        const wT = Math.cos(TAU * 0.07 * f.time) // the standing waves' time factors (the x parts, per column)
        const sT = scan > 0 ? Math.cos(TAU * 0.11 * f.time) : 0
        for (let i = 0; i < G; i++) {
          const x = i * ig
          cosX[i] = Math.cos(TAU * 3 * (x - 0.5))
          cosScanX[i] = scan > 0 ? Math.cos(TAU * 5 * (x - 0.5)) : 0
        }
        for (let j = 0; j < G; j++) {
          const y = j * ig, row = j * G, cy = cosY[j]
          for (let i = 0; i < half; i++) {
            const x = i * ig
            const waves = 0.035 * cosX[i] * cy * wT + 0.07 * scan * cosScanX[i] * sT
            const F = relief(x + bend[i] * cy, y, waves)
            const band = Math.min(K + 0.49, Math.max(0, F * K))
            field[row + i] = band
            field[row + G - 1 - i] = band // the mirror: the picture is symmetric to the last bit
          }
        }
        const width = v.width as number
        const wPop = 1 + WIDTH_POP * width + BURST_W * open
        // Measure the projected major contours at their true elevations, matching the vertex shader.
        const sway = 0.105 * Math.sin(0.31 * f.time)
        const segs = traceBands(field, G, G, cap)
        lenL.fill(0, 0, K)
        for (let s = 0; s < segs.length; s++) {
          const seg = segs[s], l = seg[4]
          const z0 = 1 - 2 * seg[1], z1 = 1 - 2 * seg[3]
          const d0 = 1 / (1 + 0.26 * z0), d1 = 1 / (1 + 0.26 * z1)
          const y = -0.32 + (l + 0.5) / K
          const dx = ((2.4 * (seg[0] - 0.5) + z0 * sway) * d0 - (2.4 * (seg[2] - 0.5) + z1 * sway) * d1) * aspect
          const dy = (y + 0.49 * z0) * d0 - (y + 0.49 * z1) * d1
          lenL[l] += Math.sqrt(dx * dx + dy * dy)
        }
        const hitPop = (1 + HIT_POP * (v.hit as number)) * (1 + BURST_L * burst)
        // q·ρ per level: the chase's lit share × the cross-section (ρ: the skirt faint → the core 1)
        let S = 0
        for (let l = 0; l < K; l++) {
          const c = K > 1 ? l / (K - 1) : 1
          const lit = ((l - o) % K + K) % K < M ? 1 : DIM
          uLevelA[l] = (lit + (1 - lit) * open) * (SKIRT_A + (1 - SKIRT_A) * c) // the full open lights every level
          S += uLevelA[l] * lenL[l]
        }
        for (let l = 0; l < K; l++) uLevelA[l] *= LIGHT * hitPop / Math.max(S, 11)
        for (let l = K; l < 8; l++) uLevelA[l] = 0
        state = { pose, K, M, o, segs: segs.length, burst, width, dash: v.dash as number }
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
        tA.fit(f.width, f.height)
        bindFramebufferInfo(gl, tA)
        gl.viewport(0, 0, f.width, f.height) // Conventions: before every geometry draw
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.disable(gl.BLEND)
        gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, field)
        gl.bindVertexArray(vao)
        gl.useProgram(terrain.program)
        setUniforms(terrain, {
          uGrid: G, uSway: sway, uK: K, uLevelA, uBurst: Math.min(1, 2 * burst),
          uPop: wPop * Math.max(0.68, f.height / 540),
          uFlow: 0.37 * f.time + chaseT, uWhite: Math.min(1, (v.hue as number) / 0.25),
        })
        gl.drawElements(gl.TRIANGLE_STRIP, strips.length, gl.UNSIGNED_SHORT, 0)
        gl.bindVertexArray(null)
        // The haze: the beam pass's mip chain, read by the composite (internal to the native: the S1.3 bloom
        // ruling — own/bloom as a def pass billed +3.3 ms over the gate).
        gl.bindTexture(gl.TEXTURE_2D, tA.attachments[0])
        gl.generateMipmap(gl.TEXTURE_2D) // also under f.hdr: tA samples LINEAR_MIPMAP_LINEAR, so it needs its chain
        if (f.hdr) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, out)
          gl.viewport(0, 0, f.width, f.height)
          return linear({ uSrc: tA.attachments[0], uRes: [f.width, f.height] })
        }
        const L =Math.max(0, Math.round(Math.log2(f.height / HAZE_FAR_N))), hw = Math.max(1, f.width >> L), hh = Math.max(1, f.height >> L)
        tH.fit(hw, hh)
        tV.fit(hw, hh)
        bindFramebufferInfo(gl, tH) // (sets the viewport)
        blur({ uSrc: tA.attachments[0], uRes: [hw, hh], uStep: [1 / hw, 0], uLod: L })
        bindFramebufferInfo(gl, tV)
        blur({ uSrc: tH.attachments[0], uRes: [hw, hh], uStep: [0, 1 / hh], uLod: 0 })
        gl.bindFramebuffer(gl.FRAMEBUFFER, out) // the engine's target (a raw framebuffer, as plexus)
        gl.viewport(0, 0, f.width, f.height)
        const haze = v.haze as number
        composite({ uSrc: tA.attachments[0], uFar: tV.attachments[0], uRes: [f.width, f.height], uLod: Math.max(0, Math.log2(f.height / HAZE_NEAR_N)), uGain: [HAZE_GAIN * haze, HAZE_FAR * haze] })
      },
      dispose() {
        for (const t of [tA, tH, tV]) {
          gl.deleteFramebuffer(t.framebuffer)
          gl.deleteTexture(t.attachments[0])
        }
        gl.deleteBuffer(buf)
        gl.deleteBuffer(indices)
        gl.deleteProgram(terrain.program)
        gl.deleteVertexArray(vao)
      },
    }
  },
}
