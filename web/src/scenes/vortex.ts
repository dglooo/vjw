// Vortex (plan_scenes_wave3.md S3.2, CP3). The transform feedback pass follows points along
// three braided streams. Their inner ends curl into a faster ring around an open throat.
// The tilted disc orbits in XZ so the camera always sees into the well. Burst and nova deform
// the flow without adding light. Additive trails, bloom and tone map are the swarm's.
// Look: TD SN/POP forcePOP ex1 + forceradialPOP ex1–2 (radial + spiral forces with falloff: "gravitational
// wells to chaotic vortexes"), particlePOP ex1, trailPOP ex1 (studied, rewritten). No third-party code
// beyond points.ts's HASH (webgl-noise, MIT) and twgl's m4.
import { bindFramebufferInfo, createProgramInfo, type ProgramInfo } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, renderTarget, tint } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { FOCAL, orbitVP } from '../gl/view'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { HASH, tfPoints } from './points'
import { trailKeep } from './scope'

const N = 32768 // CP3 budget after the original 65536-point pass exceeded 5 ms on dubstep
/** The point count: N on the stage, N/16 for a `size` (a tile, the swarm's 4096-of-65536 ratio). */
export const vortexN = (size?: readonly [number, number]) => (size ? 2048 : N)
const SIZE = 3.6 // sprite diameter at REF_H
const GAIN = 0.21 // deposit at the default 60 Hz trail
const GLOW = 2.2
const REF_H = 1117 // the point size's reference height (creatures')
const TAU = Math.PI * 2

// The nova's envelope, the CP3 contract's seam.
const T = 3 // knob: s (layer clock): the blast, the re-accretion, the settle
const BLAST = 3 // knob: the pull multiplier's depth just after the edge (1 − BLAST < 0: the field flips outward)
const REGAIN = 2.5 // knob: the re-accretion's peak above the settled pull
const ss = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }

/** The pull multiplier `age` s after a drop (PURE, the CP3 contract): a blast outward (negative, u 0→.35),
 *  a strong re-accretion (> 1, peaking at u .8), then exactly 1. age = Infinity: no drop yet. */
export function novaPull(age: number): number {
  if (!Number.isFinite(age) || age < 0) return 1
  const u = Math.min(age / T, 1)
  if (u >= 1) return 1
  return 1 - BLAST * (1 - ss(0, 0.35, u)) + REGAIN * ss(0.35, 0.8, u) * (1 - ss(0.8, 1, u))
}

const VS = `#version 300 es
in vec4 state; // stream progress, radial speed, spin angle, elastic displacement
out vec4 stateOut;
out vec3 vColor;
uniform mat4 uVP;
uniform float uDt, uTime, uPx, uSize, uSpin, uPull, uNova, uBurst, uHue, uSparkle, uDeposit, uFit;
${HASH}
const float FOCAL = ${FOCAL.toFixed(9)};
vec3 hsv(float h, float s) { return mix(vec3(1.0), clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0), s); }
void main() {
  uint id = uint(gl_VertexID);
  float seed = hash(id + 1u);
  float grain = hash(id + 0x9e3779b9u);
  float side = 2.0 * hash(id + 0x632be5abu) - 1.0;
  float lift = 2.0 * hash(id + 0x7feb352du) - 1.0;
  bool lip = id % 9u == 0u;
  bool dust = grain < 0.23;

  // Smooth the impulse in space too. The inner braid responds before the outer veil.
  float target = 0.13 * uBurst - 0.31 * uPull * uNova;
  float velocity = mix(state.y, target, 1.0 - exp(-6.0 * uDt));
  float travel = fract(state.x + velocity * uDt * (0.78 + 0.44 * grain));
  float spin = mod(state.z + uDt * uSpin * (lip ? 1.9 : 0.48), 6.2831853);
  float push = mix(state.w, 0.075 * uBurst + 0.052 * (1.0 - uNova), 1.0 - exp(-17.0 * uDt));
  stateOut = vec4(travel, velocity, spin, push);

  float t = fract(seed + travel);
  float inward = 1.0 - t;
  float arm = float((id / 9u) % 3u) * 2.0943951;
  float lane = float((id / 27u) % 5u) - 2.0;
  float braid = 9.0 * t + 1.256637 * lane + arm - spin;
  float twist = inward * (1.9 + 3.75 * inward);
  float a = spin + arm + twist + 0.17 * lane + 0.18 * sin(braid);
  a += side * (dust ? 1.03 : 0.064) + 2.8 * push * inward;
  float r = 0.36 + t * (0.76 + 0.075 * cos(arm + spin)) + push * (0.58 + 0.41 * sin(3.14 * t));
  float h = (0.03 + 0.1 * t) * (cos(braid) + lift * (dust ? 1.35 : 0.19));
  float fade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.8, 1.0, t));

  // A continuous folded inner edge anchors the silhouette even when infall reverses.
  if (lip) {
    a = spin + seed * 6.2831853;
    r = 0.328 + 0.57 * push + 0.053 * side * side + 0.009 * sin(a * 4.0 - spin);
    h = 0.022 * side + 0.011 * lift;
    fade = 0.54;
  }
  vec2 disc = r * vec2(cos(a), sin(a));
  vec3 world = vec3(0.974 * disc.x - 0.225 * h, 0.225 * disc.x + 0.974 * h, disc.y);
  // Compress perspective at the near edge without changing the focal plane.
  vec4 pos = uVP * vec4(world * 0.55, 1.0);
  pos.xy *= uFit / 0.55;
  pos.y += 0.06 * uFit * pos.w;
  float depth = FOCAL - pos.w;
  float edge = lip ? 1.0 : (1.0 - abs(side)) * inward;
  float hue = uHue + 0.09 + (lip ? 0.0 : 0.16 * t + 0.026 * lane);
  vec3 c = hsv(hue, 0.94 - 0.48 * edge);
  float twinkle = 1.0 + uSparkle * (4.0 * hash(id ^ mixu(floatBitsToUint(uTime))) - 2.0);
  float s = uSize * uPx * (0.68 + 0.65 * grain) * (1.0 + 0.29 * depth);
  float ps = max(s, 1.0);
  vColor = c * uDeposit * twinkle * fade * (1.0 + 0.93 * depth) * (s * s) / (ps * ps);
  gl_PointSize = ps;
  gl_Position = pos;
}`
// The soft round sprite (creatures'): the falloff anti-aliases a 2-px point, so a slow drift does not shimmer.
const FS = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float a = max(0.0, 1.0 - dot(q, q));
  outColor = vec4(vColor * a * a, 1.0);
}`

let program: ProgramInfo | undefined // as the swarm's tfProgram: compiled once and shared

/** The bindings (plan § Scenes row 9, all ⚠️ assumptions until the CP3 demo): the reese spins the disc up
 *  (Auto-style moves it to wobble under Dubstep), the sub breathes the pull (min > max inverts), the kick
 *  punches it outward, the snare walks the colour, the hats twinkle, the build lengthens the trails, the
 *  drop runs novaPull (the blast out and the re-form), and the yaw's saw orbits (one turn per 33 s; the saw
 *  wraps, so the phase is continuous). pitch .17 turns is the row's static. No input brightens the frame on
 *  a hit: the burst and the nova move points, the sparkle is zero-mean. */
export const vortex: NativeDef = {
  id: 'native/vortex', name: 'Vortex', kind: 'generator', category: 'geometry', tags: ['particles', 'vortex', '3d'], credit: 'VeeJay Wizard', inputs: [
    { name: 'spin', type: 'float', min: 0, max: 3, default: 0.4 }, // orbital speed
    { name: 'pull', type: 'float', min: 0, max: 1, default: 0.6 }, // the inward field × novaPull: the accretion rate
    { name: 'burst', type: 'float', min: 0, max: 1.5, default: 0 }, // the kick's radial push
    { name: 'hue', type: 'float', min: 0, max: 1, default: 0.6 }, // the base hue, turns
    { name: 'sparkle', type: 'float', min: 0, max: 0.5, default: 0 }, // per-point twinkle, zero-mean
    { name: 'trail', type: 'float', min: 0, max: 0.99, default: 0.88 }, // what one 60 Hz frame keeps of the last
    { name: 'yaw', type: 'float', min: 0, max: 1, default: 0 }, // the camera's orbit about the disc's normal, turns
    { name: 'pitch', type: 'float', min: 0, max: 0.5, default: 0.17 }, // camera elevation within the useful viewing arc
    { name: 'nova', type: 'event' }, // the drop: the blast out and the re-form (novaPull's envelope)
  ],
  bind: {
    spin: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.4, max: 2.5 }, // Auto-style's one: the reese spins the disc up
    pull: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.6, max: 0.25 }, // the sub breathes it (min > max inverts: the pull eases)
    burst: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 1.5 }, // a kick punches the disc outward
    hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.25 }, // a snare walks the colour
    sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle the points
    trail: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.88, max: 0.97 }, // a build lengthens the trails
    nova: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop: the blast out and the re-form
    yaw: { source: 'lfo', shape: 'saw', rate: 0.03, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // one orbit per 33 s (the saw wraps: continuous)
  },
  create(gl, size) {
    const prog = (program ??= createProgramInfo(gl, [VS, FS], { transformFeedbackVaryings: ['stateOut'] }))
    const composite = fullscreenProgram(COMPOSITE_FS)
    const linear = fullscreenProgram(LINEAR_FS) // f.hdr (a post scene): the light as is, the finish blooms and tone-maps it (backlog L70)
    const bloom = createBloom(gl)
    const trail = renderTarget(true, true) // persistent: the trails survive a governor step
    const pts = tfPoints(gl, prog, vortexN(size)) // zero states: the first frame seeds every point inside the disc
    let held = false
    let novaT = -Infinity, manual = false, closing = false
    let edges = 0, age = Infinity, nova = 1
    return {
      novaState: () => ({ edges, age, nova }), // the bench reads the nova clock's CPU truth (wireform's morphState precedent)
      draw(f, v) {
        const hand = f.manualDrop
        if (hand) hand.reversible = true
        const start = hand?.action === 'start' && !!v.nova && (age >= T || closing)
        const edge = !!v.nova && !held && !hand?.action
        held = !!v.nova
        if (hand?.reset) {
          novaT = -Infinity
          manual = closing = false
        } else if (manual && hand?.owned && hand.action === 'release') {
          novaT = f.time
          manual = false
          closing = true
        } else if (start || (edge && !manual && !closing)) {
          novaT = f.time
          manual = start
          closing = false
          edges++
        }
        // Hold only the outward field. The stream still integrates velocity and wraps below.
        age = manual ? 0 : f.time - novaT
        if (age >= T) closing = false
        if (hand && manual) hand.active = true
        if (hand && age >= 0 && age < T) hand.busy = true
        nova = novaPull(age)
        const dt = Math.min(f.dt, 0.05)
        const keep = trailKeep(v.trail as number, dt || 1 / 60)
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null // the engine's target
        trail.fit(f.width, f.height)
        bindFramebufferInfo(gl, trail)
        gl.viewport(0, 0, f.width, f.height) // the points at the trail's px (the convention: explicit)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ZERO, gl.SRC_ALPHA) // dst × keep: the engine's post-pass fade, no texture read
        tint({ uColor: [0, 0, 0, keep] })
        gl.blendFunc(gl.ONE, gl.ONE)
        pts.run({
          uDt: dt, uTime: f.time,
          uVP: orbitVP((v.yaw as number) * TAU, 0.55 + 0.7 * (v.pitch as number), f.width / f.height),
          uFit: Math.min(1, 0.8 * f.width / f.height),
          // Keep long trails from washing out the strands. A still or paused frame still deposits.
          uDeposit: GAIN * Math.min(1.7, (1 - keep) / 0.12),
          uSpin: v.spin, uPull: v.pull, uNova: nova, uBurst: v.burst, uHue: v.hue, uSparkle: v.sparkle,
          uPx: f.height / REF_H, uSize: SIZE * (size ? 4 : 1), // 1/16 as many points on a tile
        })
        gl.disable(gl.BLEND)
        const lit = f.hdr ? trail.attachments[0] : bloom.apply(trail.attachments[0], f.width, f.height, GLOW)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, f.width, f.height)
        ;(f.hdr ? linear : composite)({ uSrc: lit, uRes: [f.width, f.height] })
      },
      dispose() {
        bloom.dispose()
        gl.deleteFramebuffer(trail.framebuffer)
        gl.deleteTexture(trail.attachments[0])
        pts.dispose()
      },
    }
  },
}
