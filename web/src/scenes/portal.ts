// native/portal — «Cosmic Portal» (user order 2026-12-04, Tier S; his fix list of the same day). A white-line triangle
// stage cut into a neon-green point universe. The triangle is A (0,0) B (1,0) C (.5,.5) in uv at any aspect; the group
// `triangle` moves and scales it (triX, triY, triSize) and sets its edge line (line, lineGlow).
//  · the universe: GL_POINTS whose positions are analytic in the vertex shader (gl_VertexID → a lattice on a parametric
//    surface; no buffers, no transform feedback): the order's torus ring over the apex, tunnel-sector dunes streaming out
//    of the apex (the vanishing point), a ray fan, and a pair that morphs fountain (a dipole's field lines) → vortex →
//    rose. Odd ids mirror x, so the left half is the right half. Crisp anti-aliased discs, smaller and dimmer with
//    depth; curl noise, perspective, additive, the shared bloom. Its origin follows the triangle's apex.
//  · the stage: one fragment pass over the triangle's box (scissor, + a discard past the edge's glow): a hall in
//    one-point perspective (floor grid, wall panels and dashed neon tubes flying into the tunnel, their reflection in
//    the floor, rings under the feet, a halo), then the triangle's edges. All of it in the triangle's own uv (uTri).
//  · the person: the camera's segmentation cut-out (cam.tex / cam.mask) through its own cover (standXf): the picture
//    in high-contrast black-and-white (`contrast`, `exposure`), a white rim on the mask's .5 iso-line (native/outline's
//    rule, `rim` px), mirrored in the floor. No camera, or nobody in frame: the mask is all-zero and the hall stays
//    empty (no placeholder figure).
// Audio: bass expands the shapes and pushes the walls' flight (its speed: nothing jumps), mid deforms and spins the
// shapes, treb twinkles the dots (random phases: the frame's mean luma stays flat). Light on a hit only through ⚡ `hit`
// (flashGate ≤ 3/s, I-FL1); its rising edge also starts a shock wave from the apex (motion; its light rides `hit`).
// Measured (M4, headless, 1728×1118, scale 1, person.mjpeg + dnb174-arr): 121 760 points, the scene's GL timer p95
// 4.5–5.0 ms in 11 of 12 runs (5.7 in one), p50 2.8–4.4, 0 late frames in 10 s. Another app shared the GPU: the
// 72 640-point version, interleaved in the same minutes, read p95 4.1–5.6, p50 3.1–4.5 (alone it had read 3.2 / 3.6).
// The points cost .8 ms, the stage .7, the bloom and the tone map the rest. Stage luma: no step > .10 (the largest .07).
// Look: the user's reference still + his torus sketch (R 1.8, r .45). Credits: VeeJay Wizard; webgl-noise snoise (Ian
// McEwan, Ashima Arts, MIT: points.ts NOISE keeps its header); gl/bloom.ts; MediaPipe's mask (web/THIRD_PARTY.md).
// HDR twin: the same lattices surround a solar gate reflected in a shallow pool. Only the post path draws this look.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget, tint } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { HASH, NOISE } from './points'

// The lattices, per mirrored half: [along, across]. knob: the point budget (a tile draws a 16th).
const RING = [220, 50], WINGS = [236, 130], RAYS = [24, 300], MORPH = [40, 300]
const dims = (q: number) => [RING, WINGS, RAYS, MORPH].map(([a, b]) => [Math.max(2, Math.round(a * q)), Math.max(2, Math.round(b * q))])
/** The universe's point count: every lattice, both mirrored halves (`q` .25 for a tile). */
export const portalN = (q = 1) => 2 * dims(q).reduce((n, [a, b]) => n + a * b, 0)

const GLOW = 0.9 // knob: bloom strength
const FEET = 0.89, HEAD = 0.57 // the figure's window in stage uv, y down: the feet on the rings, the head in the halo
const MIN_H = 0.35 // knob: the smallest box height (of the frame) fitted to the window: a far person is not blown up past it
const FRAME_TAU = 0.5 // knob: s, the box's smoothing (the mask's box jitters per mask)

/** The person's own cover (xf.ts's contract: camUv = stageUv · xf.xy + xf.zw, y down): the mask box's top and bottom
 *  (`y0`, `y1`, 0..1 of the frame) span HEAD..FEET, its centroid `cx` stands under the apex, the picture's aspect kept.
 *  A waist-up framing just ends at the feet line (the shader feathers the frame's edge). */
export function standXf(cx: number, y0: number, y1: number, camAspect: number, stageAspect: number, mirror: boolean): [number, number, number, number] {
  const sy = Math.max(y1 - y0, MIN_H) / (FEET - HEAD)
  const sx = ((sy * stageAspect) / camAspect) * (mirror ? -1 : 1)
  return [sx, sy, cx - 0.5 * sx, y1 - FEET * sy]
}

/** The triangle's box in target px, grown by `pad` (its edge's glow) and clipped to the w × h target: the stage pass's
 *  scissor [x, y, width, height]. `tx`, `ty`: its base's centre off (.5, 0), of the stage; `ts`: its size (1: the order's). */
export function triBox(tx: number, ty: number, ts: number, pad: number, w: number, h: number): [number, number, number, number] {
  const x0 = Math.max(0, Math.floor((0.5 + tx - ts / 2) * w - pad)), y0 = Math.max(0, Math.floor(ty * h - pad))
  const x1 = Math.min(w, Math.ceil((0.5 + tx + ts / 2) * w + pad)), y1 = Math.min(h, Math.ceil((ty + ts / 2) * h + pad))
  return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)]
}

// The universe. Screen units: the stage is 2 tall, the apex (the screen centre) is the origin and the vanishing point;
// every family is built on the right (x ≥ 0 where its seam needs it) and mirrored by the id's parity. uSpin and uFlow
// are phases integrated on the CPU (mid and bass change their speed, never their value) and enter only as fract()s of
// integer multiples, so their wrap at 1 is seamless.
const pointsVs = (q: number) => {
  const [[ru, rv], [wt, wz], [rn, rm], [ma, mb]] = dims(q)
  return `#version 300 es
precision highp float;
uniform float uTime, uAspect, uPx, uBass, uMid, uTreb, uHit, uSpin, uFlow;
uniform bool uHdr;
uniform vec3 uWave; // s since each of the last three hits
uniform vec2 uApex; // the triangle's apex off the screen centre (clip units): the universe's origin follows it
out vec3 vColor;
out float vD; // the dot's diameter, px
${NOISE}${HASH}
const float PI = 3.14159265, TAU = 6.2831853, D = 3.2; // D: the eye's distance
const int RU = ${ru}, RV = ${rv}, WT = ${wt}, WZ = ${wz}, RN = ${rn}, RM = ${rm}, MA = ${ma}, MB = ${mb};
const int SEQ[4] = int[4](0, 1, 0, 2); // the morph's order: the fountain is home

// The morphing pair's shapes: a = which line, b = along it.
vec3 shape(int s, float a, float b) {
  if (s == 0) { // the fountain: a dipole's field lines out of the apex and back, r = L sin²ψ, stretched up
    float lam = PI * (fract(a * 4. + 2. * uSpin) - .5), psi = PI * fract(b + 2. * uFlow);
    float rr = (.5 + .3 * floor(a * 4.)) * (1. + .25 * uBass) * sin(psi) * sin(psi);
    return vec3(rr * sin(psi) * cos(lam), 1.8 * rr * cos(psi), rr * sin(psi) * sin(lam));
  }
  if (s == 1) { // the vortex: a five-arm spiral on a tilted disc
    float rad = .06 + .62 * pow(b, .8);
    float th = TAU * floor(a * 5.) / 5. + 5. * rad + .9 * (fract(a * 5.) - .5) + TAU * 3. * uSpin;
    vec3 o = vec3(rad * cos(th), .05 * sin(9. * rad - uTime) * (1. + 2. * uMid), rad * sin(th));
    o.yz = vec2(.6 * o.y - .8 * o.z, .8 * o.y + .6 * o.z);
    return o + vec3(1.02, .55, .5);
  }
  float th = PI * b, ph = TAU * a + TAU * 2. * uSpin; // the rose: a sphere breathing in petals
  float rr = .46 * (1. + .28 * sin(4. * th + uTime * .6) * sin(3. * ph)) * (1. + .15 * uBass);
  return rr * vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph)) + vec3(1., .52, .4);
}
void main() {
  int k = gl_VertexID >> 1, k1 = k - RU * RV, k2 = k1 - WT * WZ, k3 = k2 - RN * RM;
  uint id = uint(k);
  float r1 = hash(id), r2 = hash(id + 0x9e3779b9u);
  vec3 ink = vec3(.1, 1., .03);
  const vec3 indigo = vec3(.14, .09, .63), jade = vec3(.035, .94, .76), sun = vec3(1., .5, .125);
  vec3 p;
  float gain = 1., sz = .7, szs = 1.; // the dot's diameter, px at 1080 rows: sz + szs · (its perspective scale)²
  if (k1 < 0) { // the order's torus (R 1.8, r .45): half of it, flowing back to front; the mirror closes the ring
    int iu = k % RU;
    float u = PI * (fract((float(iu) + .5) / float(RU) - 3. * uSpin) - .5), v = TAU * (float(k / RU) + .5 * float(iu & 1)) / float(RV);
    float r = .45 + .12 * sin(u * 6. + uTime * 2.), R = 1.8 * (1. + .2 * uBass);
    p = vec3((R + r * cos(v)) * cos(u), .3 * r * sin(v), (R + r * cos(v)) * sin(u)); // the tube flattened: a band, its hole open from the side
    if (uHdr) {
      // The far limb sinks into indigo. A pair of coiling filaments trace the near lip.
      float face = .5 - .5 * sin(u), cord = cos(2. * v - 6. * u + 1.2 * uTime);
      p.y += (.085 + .12 * uMid) * sin(5. * p.x - uTime);
      p *= vec3(.59, .61, .48);
      ink = mix(indigo, jade, face);
      gain = (.12 + .55 * smoothstep(.53, 1., cord)) * (.4 + .6 * face);
      szs = 1.45;
    } else {
      p.y += sin(p.x * 3. + uTime) * uMid * .3;
      p *= .45;
    }
    p.yz = vec2(.936 * p.y + .352 * p.z, -.352 * p.y + .936 * p.z); // tilted: the near rim dips to the apex
    p += vec3(0., .44, .3);
  } else if (k2 < 0) { // the dunes: a tunnel's side sector, its ribs streaming out of the apex
    float a = (float(k1 % WT) + .5) / float(WT), sv = fract((float(k1 / WT) + .5) / float(WZ) + uFlow);
    float s = mix(.14, 1.15, sv * sv), lz = -log(s); // the rib's perspective scale: spread evenly over the screen
    float th = mix(-atan(1., uAspect) - .12, 1.2, a); // from the triangle's flank up the side
    // ridges across the view, moving out: amplitude × frequency just under the radius, so the ribs bunch into bright
    // crests and spread on the slopes (past it the wall folds over itself on screen)
    float w = .29 * sin(5. * lz + uTime * .6 + 1.3 * sin(2. * th + uTime * .25) + th) + (.06 + .2 * uMid) * sin(3. * th - 2.2 * lz + uTime * .8);
    float rho = (1.7 + w) * (1. + .15 * uBass);
    p = vec3(rho * cos(th), rho * sin(th), D / s - D);
    gain = .8 * smoothstep(.14, .32, s) * (1. - smoothstep(1., 1.15, s)) * (1. - smoothstep(.75, 1., a)); // far ribs fade: no blob at the apex
    sz = .8; szs = 2.8;
    if (uHdr) {
      // Leave air between the wavelike sheets and let their crests catch the light.
      float crest = .5 + .5 * cos(21. * a + 4. * w + 1.8 * lz);
      ink = mix(indigo, jade, smoothstep(.27, 1., s + .26 * w));
      gain *= (.07 + .75 * crest * crest * crest) * smoothstep(.16, .46, s);
    }
  } else if (k3 < 0) { // the ray fan: streams rising out of the apex
    int ir = k2 % RN;
    float t = fract((float(k2 / RN) + r1) / float(RM) + 3. * uFlow);
    float bend = (float(ir) + .5) / float(RN) * 1.1 * (1. + .7 * t) + .1 * uMid * sin(6. * t - uTime * 1.5 + float(ir));
    float rr = t * (1.15 + .3 * hash(uint(ir) + 77u)) * (1. + .2 * uBass);
    p = vec3(rr * sin(bend), rr * cos(bend), 0.);
    gain = .9 * sin(PI * t);
    if (uHdr) {
      ink = sun;
      gain *= .04 + .44 * r1 * r1 * r1;
    }
    sz = 1.5; szs = 0.;
  } else { // the morphing pair: each dot leaves on its own time
    float a = (float(k3 % MA) + .5) / float(MA), b = (float(k3 / MA) + .5) / float(MB), seg = uTime / 12.;
    int i0 = int(mod(floor(seg), 4.));
    p = mix(shape(SEQ[i0], a, b), shape(SEQ[(i0 + 1) % 4], a, b), smoothstep(.55 + .25 * r1, .75 + .25 * r1, fract(seg)));
    gain = .9 * smoothstep(.03, .2, length(p)); // the fountain's lines all meet at the apex
    if (uHdr) {
      ink = mix(vec3(.55, .13, .58), sun, smoothstep(-.45, .8, p.z));
      gain *= .09 + .48 * smoothstep(.57, 1., cos(12.56637 * a + 9. * b - uTime));
    }
  }
  vec3 g;
  snoise(p * .7 + vec3(0., uTime * .11, uTime * .07), g);
  g = (g.yzx - g.zxy) * (.006 + .016 * uMid); // curl of the potential (n, n, n): divergence-free; a slow warp, the lattices stay readable
  g.x *= min(1., 8. * abs(p.x)); // no push across x = 0: the mirror's seam stays closed
  p += g;
  float s = D / (D + p.z);
  vec2 q = p.xy * s;
  float d = length(q), push = 0.;
  for (int i = 0; i < 3; i++) push += exp(-pow((d - 1.7 * uWave[i]) / .13, 2.) - 1.4 * uWave[i]); // the hits' shock waves
  q *= 1. + .07 * push / max(d, .05);
  q.x *= (gl_VertexID & 1) == 1 ? -1. : 1.; // the left half mirrors the right
  // treb: each dot on its own phase (zero-mean), 1 % of them sparkle; ⚡ hit lights the waves' fronts
  float tw = 1. + uTreb * (.8 * sin(uTime * (5. + 9. * r1) + TAU * r2) + 3. * step(.99, hash(id ^ mixu(uint(uTime * 9. + 7. * r2)))));
  // depth: a far dot is smaller and dimmer (s: 1 on the apex's plane); #39FF14 after the tone map
  vColor = ink * 2.4 * gain * tw * mix(.4, 1., smoothstep(.25, 1.05, s)) * (1. + .3 * uHit + 2.5 * uHit * push);
  vD = max(uPx * (sz + szs * min(s * s, 3.)), 1.); // under 1 px a dot keeps its light (a tile's)
  gl_PointSize = vD + 1.; // + the disc's edge
  gl_Position = vec4(q * min(1., uAspect / 1.5) / vec2(uAspect, 1.) + uApex, 0., 1.); // a narrow stage shrinks the universe
}
`
}
const POINTS_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vD;
out vec4 outColor;
// a crisp disc vD px across, its edge 1 px of anti-aliasing
void main() { outColor = vec4(vColor * clamp(.5 * vD + .5 - length(gl_PointCoord - .5) * (vD + 1.), 0., 1.), 1.); }`

// The stage, premultiplied over the universe (alpha = the triangle's mask). uv: y up. The hall: the eye 1 above the
// floor, the view ray (x, y, 1) = (uv − the vanishing point (.5, HZ)) / F; side walls at |x| = WALL, the back wall at
// ZB. No branches but main()'s one discard: fwidth needs uniform control flow; its spikes at the surfaces' seams are
// faded out in the lines.
const STAGE_FS = `#version 300 es
precision highp float;
uniform sampler2D uCam, uMask;
uniform vec2 uRes;
uniform vec4 uXf;   // the person's cover (standXf)
uniform vec3 uWave; // s since each of the last three hits
uniform vec3 uTri;  // the triangle: its base's centre off (.5, 0) in screen uv, its size (1: the base spans the stage)
uniform vec2 uLine; // its edge line: thickness, glow (1, 1: the order's)
uniform vec2 uTone; // the person's picture: contrast, exposure
uniform float uBass, uHit, uRim, uDetail, uFly, uTime;
uniform bool uHdr;
out vec4 outColor;
const float HZ = .2, F = .5, WALL = 3.2, ZB = 14., FEET = ${(1 - FEET).toFixed(3)}, ZP = F / (HZ - FEET), HALO_R = .08;
const vec2 HALO = vec2(.5, .39);
// lines w px wide at the integers of c / at c = 0; lines closer than ~3 px (and a seam's fwidth spike) fade out
float ln(float c, float w) { float fw = max(fwidth(c), 1e-5); return clamp(.5 * w + .5 - abs(fract(c - .5) - .5) / fw, 0., 1.) * (1. - smoothstep(.12, .4, fw)); }
float one(float c, float w) { float fw = max(fwidth(c), 1e-5); return clamp(.5 * w + .5 - abs(c) / fw, 0., 1.) * (1. - smoothstep(.5, 1.5, fw)); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); } // p off the segment a b

// The person at stage uv p (y down): x = the cut-out's cover, y = the rim, the mask's .5 iso-line uRim px wide
// (native/outline's rule; the gradient from the tent's four taps, so no screen derivative), z = the camera's picture
// in black-and-white: its luma × the exposure, the contrast about mid-grey, a soft toe and shoulder. The frame's edges
// are feathered: a waist-up body fades into the floor, the clamped texture never smears.
vec3 person(vec2 p) {
  vec2 c = p * uXf.xy + uXf.zw, ts = vec2(textureSize(uMask, 0)), t = .5 / ts;
  float a = textureLod(uMask, c - t, 0.).r, b = textureLod(uMask, c + t, 0.).r;
  float e = textureLod(uMask, c + vec2(t.x, -t.y), 0.).r, f = textureLod(uMask, c - vec2(t.x, -t.y), 0.).r;
  float m = .25 * (a + b + e + f);
  float g = length(.5 * vec2(b + e - a - f, b + f - a - e) * ts * abs(uXf.xy) / (uRes * uTri.z)); // per screen px
  float d = g > 1e-6 ? abs(m - .5) / g : 1e6;
  float fe = smoothstep(0., .03, c.x) * (1. - smoothstep(.97, 1., c.x)) * smoothstep(0., .03, c.y) * (1. - smoothstep(.92, 1., c.y));
  float y = clamp((dot(textureLod(uCam, c, 0.).rgb, vec3(.2126, .7152, .0722)) * uTone.y - .5) * uTone.x + .5, 0., 1.);
  return vec3(vec2(smoothstep(.35, .65, m), clamp(.5 * uRim + .5 - d, 0., 1.)) * fe, y * y * (3. - 2. * y) * uDetail);
}
// The side walls' light tubes, one per 4 of depth (zf: the wall's own depth): a thin neon core in a soft halo, wider on
// a near tube, cut into dashes that run up it (each tube on its own phase). They fade out before the back wall.
float tubes(float zf, float z, float y) {
  float c = zf * .25 - .5, fw = max(fwidth(c), 1e-5), d = abs(fract(c - .5) - .5) / fw; // px off the nearest tube
  float sy = y * 1.5, dash = clamp((.41 - abs(fract(sy - uTime * .7 - 1.7 * floor(c + .5)) - .5)) / max(fwidth(sy), 1e-5) + .5, 0., 1.);
  return (2. * clamp(1.3 - d, 0., 1.) + .5 * exp(-d / (1.5 + 12. / z))) * dash
    * (1. - step(5.2, y)) * (1. - smoothstep(ZB - 3., ZB - .3, z)) * (1. - smoothstep(.12, .4, fw));
}
// The hall along a ray: z = its wall's depth (a side wall's, or ZB), y = the height above the floor, x across the back
// wall. The side walls fly into the tunnel: their panels and tubes sit at zf, moving to the vanishing point (uFly: a
// phase of 4, the pattern's period, so its wrap is seamless).
float walls(float z, float y, float x) {
  float low = 1. - step(3.6, y), ax = abs(x), zf = z - uFly;
  float side = ln(zf * .5, 1.2) * low * .55                                           // panel seams, up to the top rail
    + mix(ln(zf * .5 + y / 1.8, 1.), ln(zf * .5 - y / 1.8, 1.), step(1.8, y)) * low * mod(floor(zf * .5), 2.) * .4 // braces
    + tubes(zf, z, y);
  float back = one(ax - 1.9, 2.2) * (1. - step(5.2, y)) * 1.5                         // the gate's posts
    + one(y - 5.2, 1.6) * (1. - step(1.9, ax)) * 1.2                                  // and lintel
    + one(ax - WALL, 1.5) * .6;                                                       // the corners
  float rails = (one(y - 3.6, 1.2) + one(y - 1.8, 1.)) * .6;                          // run to the vanishing point, and round
  return step(0., y) * (mix(side + rails, back + rails * step(1.9, ax), step(ZB, z)) + one(y, 1.2) * .6);
}
// The floor at f = (across, depth): the grid, the rings under the feet (bass breathes them), the hits' ripples (⚡ light).
float ground(vec2 f) {
  float d = length(f - vec2(0., ZP)), rb = 1. + .07 * uBass, rip = 0.;
  for (int i = 0; i < 3; i++) rip += exp(-pow((d - 7. * uWave[i]) / .35, 2.) - 2.5 * uWave[i]);
  return max(ln(f.x / .8, 1.), ln(f.y, 1.)) * .3 * exp(-f.y / 12.)
    + one(d - .85 * rb, 1.8) + .8 * one(d - 1.6 * rb, 1.4) + .55 * one(d - 2.5 * rb, 1.1) + 1.2 * uHit * rip;
}
// Fold the hall at its waterline so the eclipse and the pillars only need one evaluation.
vec3 solarHall(vec2 r, float z, float tf, out float drift) {
  vec2 p = r * F;
  float pool = max(-p.y - F / z, 0.), wet = smoothstep(0., .006, pool);
  float x = abs(p.x), t = uTime;
  float wave = sin(178. * pool - 1.8 * t + 3. * sin(13. * x + t))
    + .55 * sin(421. * pool + 2. * t - 19. * x + 2. * sin(27. * x - t));
  drift = (.003 * wet + .065 * pool) * wave;
  p.x = abs(p.x + sign(p.x) * drift);
  p.y += 2.58 * pool + drift * .65;

  // An incandescent lip, a shadowed interior and the broken outer corona.
  vec2 e = p - vec2(0., .109);
  float radius = length(e), d = radius - .13 - .005 * uBass;
  vec2 n = e / max(radius, .001);
  float arc = .5 + .5 * sin(8. * n.y + t + 2. * sin(5. * n.x - t));
  float streak = .5 + .5 * sin(68. * n.x + 112. * n.y + 4. * sin(24. * n.y - t));
  float rim = abs(d), fringe = abs(d - .011 - .003 * arc);
  vec3 gold = vec3(1., .45, .115), ice = vec3(.07, .68, .79);
  vec3 c = vec3(.009, .013, .04) + gold * (
    (3.3 + 1.6 * uHit) * exp(-rim * 385.) + .68 * exp(-fringe * 630.)
    + (.29 + .48 * arc) * exp(-rim * 73.)
    + smoothstep(-.004, .008, d) * (.21 + .18 * streak) * exp(-rim * 17.));
  c += ice * .24 * exp(-abs(d + .013) * 192.);

  // Oblique fins with a jade bevel. Their clipped faces darken toward the viewer.
  float depth = WALL * F / max(.1, p.x + .27 * p.y);
  float panel = fract(.5 * (depth - uFly));
  float fin = min(panel, 1. - panel);
  float side = smoothstep(.145, .194, p.x);
  float width = max(.013, .3 * fwidth(depth));
  vec3 wall = mix(vec3(.015, .019, .052), vec3(.08, .14, .28), panel * panel)
    + ice * (.02 / width * exp(-fin / width) + .34 * exp(-fin * 8.));
  c += wall * side * (1. - .8 * smoothstep(.35, .87, p.x));
  float caustic = ground(vec2(r.x + drift, 1.) * tf);
  return mix(c, c * (.46 + .21 * wave) + ice * .23 * caustic + vec3(.015, .038, .065), wet);
}
void main() {
  // the stage's own px and uv: the screen's, moved and scaled with the triangle (uTri), so all of it follows
  float S = uTri.z, px = uRes.y / 1080.;
  vec2 fc = (gl_FragCoord.xy - vec2(.5 + uTri.x, uTri.y) * uRes) / S + vec2(.5 * uRes.x, 0.), uv = fc / uRes;
  // the order's mask, d = uv.y + |uv.x − .5| − .5, in screen px off the flanks (analytic: fwidth breaks at the apex's
  // kink); yb: px above the base
  float dfl = S * (uv.y + abs(uv.x - .5) - .5) / length(1. / uRes), yb = S * fc.y, dtri = max(dfl, -yb);
  float mask = 1. - smoothstep(-1., 1., dtri);
  // dg: px off the outline, round at the corners (dtri's mitre runs far out of a base corner): the edge's glow. Past it
  // nothing is drawn. The hall's fwidth()s in the 2 × 2 quads on that line are undefined, and unused: mask is 0 there,
  // and the output below selects by it (a NaN × 0 would reach the bloom).
  vec2 P = S * fc, B = vec2(S * uRes.x, 0.), C = .5 * S * uRes; // screen px from the base's left corner
  float dg = min(min(seg(P, vec2(0.), B), seg(P, B, C)), seg(P, C, vec2(0.)));
  if (dtri > 0. && dg > 40. * px * max(1., uLine.x)) discard;
  vec2 r = vec2((uv.x - .5) * uRes.x / uRes.y, uv.y - HZ) / F;
  float zn = min(WALL / max(abs(r.x), 1e-3), ZB), tf = 1. / max(-r.y, 1e-3), up = -r.y * zn - 1.; // up: the mirrored hit's height
  vec3 col;
  float drift = 0.;
  if (uHdr) {
    col = solarHall(r, zn, tf, drift);
  } else {
    float hall = mix(walls(zn, r.y * zn + 1., r.x * ZB),
      ground(vec2(r.x, 1.) * tf) + .35 * exp(-max(up, 0.) / 3.) * walls(zn, up, r.x * ZB), step(tf, zn)); // a glossy floor
    float hd = S * (length(fc - HALO * uRes) - HALO_R * uRes.y); // the halo: a clean disc behind the head
    col = vec3(hall * smoothstep(2. * px, 8. * px, hd) + 1.5 * clamp(1.2 * px + .5 - abs(hd), 0., 1.) + .22 * (1. + uHit) * exp(-abs(hd) / (9. * px)));
  }
  vec3 pe = person(vec2(uv.x, 1. - uv.y)), pr = person(vec2(uv.x + drift * uRes.y / uRes.x, 1. - 2. * FEET + uv.y));
  float under = 1. - step(FEET, uv.y);
  col = col * (1. - .8 * pr.x * under) + (.4 * pr.y + .3 * pr.x * pr.z) * under * exp(-(FEET - uv.y) / .06);
  col = mix(col, vec3(.8 * pe.z), pe.x) + 1.7 * pe.y; // the picture in the cut-out (.8: its whites barely bloom), the rim
  // the edge line, lw: its half-width. The base is as thick, its outer side on the base line (the stage's bottom edge
  // by default); the flanks end there.
  float lw = 1.6 * px * uLine.x;
  float edge = max(clamp(lw + .5 - abs(dfl), 0., 1.), clamp(lw + .5 - abs(yb - lw), 0., 1.) * step(dfl, lw)) * clamp(yb + .5, 0., 1.);
  vec3 body = mask > 0. ? col * mask : vec3(0.);
  if (uHdr) {
    float bevel = dg / (px * uLine.x);
    vec3 glass = mix(vec3(.075, .57, .75), vec3(1., .56, .17), smoothstep(.31, .46, uv.y));
    vec3 frame = 1.34 * edge * glass + .38 * edge + .52 * uLine.y * glass * exp(-bevel * .13);
    frame += mask * glass * (.34 * exp(-abs(bevel - 11.) * .8) + .16 * exp(-bevel * .052));
    outColor = vec4(body + frame, mask);
  } else {
    outColor = vec4(body + 1.8 * edge + .3 * uLine.y * exp(-dg / (6. * px * uLine.x)), mask);
  }
}
`

export const portal: NativeDef = {
  id: 'native/portal', name: 'Cosmic Portal', kind: 'generator', category: 'geometry', credit: 'VeeJay Wizard', inputs: [
    { name: 'bass', type: 'float', min: 0, max: 1, default: 0.5 }, // the shapes expand
    { name: 'mid', type: 'float', min: 0, max: 1, default: 0.5 }, // deformation and spin
    { name: 'treb', type: 'float', min: 0, max: 1, default: 0.3 }, // the dots twinkle and sparkle
    { name: 'hit', type: 'float', min: 0, max: 1, default: 0 }, // ⚡ a shock wave from the apex and its light
    { name: 'rim', type: 'float', min: 1, max: 8, default: 2 }, // px: the person's white rim
    { name: 'contrast', type: 'float', min: 0.5, max: 4, default: 1.8 }, // the person's black-and-white picture, about mid-grey
    { name: 'exposure', type: 'float', min: 0.3, max: 3, default: 1 }, // its gain: a dark room's camera reads low
    // the triangle; the hall, the figure, the reflection and the universe's origin (the apex) follow it
    { name: 'triX', label: 'x', group: 'triangle', type: 'float', min: -0.5, max: 0.5, default: 0 }, // its base's centre, of the stage's width off the middle
    { name: 'triY', label: 'y', group: 'triangle', type: 'float', min: -0.3, max: 0.6, default: 0 }, // its base, of the stage's height above the bottom edge
    { name: 'triSize', label: 'size', group: 'triangle', type: 'float', min: 0.3, max: 1.6, default: 1 }, // 1: the base spans the stage, the apex at its centre
    { name: 'line', group: 'triangle', type: 'float', min: 0.25, max: 4, default: 1 }, // the edge line's thickness (1: 3.7 px at 1080 rows)
    { name: 'lineGlow', label: 'glow', group: 'triangle', type: 'float', min: 0, max: 4, default: 1 }, // its halo
  ],
  flash: ['hit'],
  bind: { // smoothed: nothing steps; treb's release ≥ .3 s (its sparkle adds a little light)
    bass: { source: 'bass', amount: 1, attack: 0.06, release: 0.35, min: 0, max: 1 },
    mid: { source: 'mid', amount: 1, attack: 0.1, release: 0.5, min: 0, max: 1 },
    treb: { source: 'hats', amount: 1, attack: 0.08, release: 0.35, min: 0, max: 1 }, // the built-ins bind no `treb` source (design_td_look policy)
    hit: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 }, // ⚡ builtin.ts KICK_HIT
  },
  create(gl, size) {
    const q = size ? 0.25 : 1 // a tile: a 16th of the points
    const pts = program(pointsVs(q), POINTS_FS)
    const n = portalN(q)
    const vao = gl.createVertexArray() // no attributes: the positions come from gl_VertexID
    const stage = fullscreenProgram(STAGE_FS)
    const composite = fullscreenProgram(COMPOSITE_FS)
    const linear = fullscreenProgram(LINEAR_FS)
    const bloom = createBloom(gl)
    const target = renderTarget(true)
    const release = users.use(!size) // a tile takes no camera user (K-11)
    const wave = [99, 99, 99] // s since the last three hits
    const box = { cx: 0.5, y0: 0, y1: 1 } // the mask box, smoothed
    let spin = 0, flow = 0, fly = 0, held = 0, next = 0, gone = Infinity, gen = -1
    return {
      draw(f, v) {
        const dt = Math.min(f.dt, 0.05), w = f.width, h = f.height
        const [bass, mid, treb, hit, tx, ty, ts, line] = [v.bass, v.mid, v.treb, v.hit, v.triX, v.triY, v.triSize, v.line] as number[]
        spin = (spin + dt * (0.012 + 0.05 * mid)) % 1
        flow = (flow + dt * (0.03 + 0.05 * bass)) % 1
        fly = (fly + dt * (0.6 + 3 * bass)) % 4 // knob: the walls' flight, depth units a second: the bass pushes it
        for (let i = 0; i < 3; i++) wave[i] += dt
        if (hit >= 0.5 && held < 0.5) wave[next++ % 3] = 0 // flashGate's on-line: one wave per allowed hit (≤ 3/s)
        held = hit
        // ponytail: the box of one mask's > 50 % pixels, eased; a stray blob moves it. A torso tracker if that bites.
        const s = cam.stats, { generation } = clipStatus()
        if (generation !== gen) gone = Infinity // another camera angle: its first box snaps
        gen = generation
        if (s.area > 0.01 && s.box[3] - s.box[1] > 0.08) {
          const k = gone > 1 ? 1 : 1 - Math.exp(-dt / FRAME_TAU) // back after a second away: no glide from the old place
          box.cx += k * (s.cx - box.cx)
          box.y0 += k * (s.box[1] - box.y0)
          box.y1 += k * (s.box[3] - box.y1)
          gone = 0
        } else gone += dt
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null // the engine's target
        target.fit(w, h)
        bindFramebufferInfo(gl, target)
        gl.viewport(0, 0, w, h)
        tint({ uColor: [0, 0, 0, 1] })
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.useProgram(pts.program)
        gl.bindVertexArray(vao)
        setUniforms(pts, { uHdr: !!f.hdr, uTime: f.time, uAspect: w / h, uPx: h / 1080, uBass: bass, uMid: mid, uTreb: treb, uHit: hit, uSpin: spin, uFlow: flow, uWave: wave, uApex: [2 * tx, 2 * ty + ts - 1] })
        gl.drawArrays(gl.POINTS, 0, n)
        gl.bindVertexArray(null) // fullscreen passes set their attributes on the default VAO
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) // premultiplied: the stage replaces the universe inside the triangle
        gl.enable(gl.SCISSOR_TEST) // the triangle's box + its edge's glow, as far as the shader's discard
        gl.scissor(...triBox(tx, ty, ts, (40 * Math.max(1, line) * h) / 1080, w, h))
        stage({
          uHdr: !!f.hdr, uCam: cam.tex, uMask: cam.mask, uRes: [w, h], uWave: wave, uBass: bass, uHit: hit, uRim: v.rim, uFly: fly, uTime: f.time,
          uTri: [tx, ty, ts], uLine: [line, v.lineGlow], uTone: [v.contrast, v.exposure],
          uXf: standXf(box.cx, box.y0, box.y1, cam.w ? cam.w / cam.h : 16 / 9, w / h, cam.xf[0] < 0),
          uDetail: cam.live && cam.video && cam.w ? 1 : 0, // Video off hides the picture; the mask's silhouette stays
        })
        gl.disable(gl.SCISSOR_TEST)
        gl.disable(gl.BLEND)
        const lit = f.hdr ? target.attachments[0] : bloom.apply(target.attachments[0], w, h, GLOW * (1 + 0.4 * hit)) // f.hdr: the finish blooms
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, w, h)
        ;(f.hdr ? linear : composite)({ uSrc: lit, uRes: [w, h] })
      },
      dispose() {
        release()
        bloom.dispose()
        gl.deleteFramebuffer(target.framebuffer)
        gl.deleteTexture(target.attachments[0])
        gl.deleteVertexArray(vao)
      },
    }
  },
}
