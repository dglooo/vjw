// Creatures (plan_scenes_wave3.md S0.2, picks P2/P3/P5): N GPU points assemble into an animal. Each point owns sample
// i of every animal of its set (shapes.ts: the same mass quantile in each, so the morph is index-stable) and is sprung
// to it — scatter's backward-Euler spring, the home read from the animal's texture. A build loosens the shape into a
// drifting cloud, the drop slams the cloud into the set's next animal, a kick sends a ring through it. The draw is
// the swarm's: additive sprites into a persistent half-float trail, the shared bloom, particles' tone map.
// S0.3 (pick P4): `depth` gives the animal its relief (shapes.ts's z) and `yaw` orbits gl/view.ts's camera around
// it. Render only: the physics stays in the object plane, and at depth 0, yaw 0 the frame is the 2D scene.
// S1.0: `pan` offsets the shape's x in the stage, after the camera (NDC): the spirit's autonomous left–right drift.
// Render only, as depth and yaw: at pan 0 the S0.3 frame is bit-identical (the offset adds 0.0 in NDC).
// S1.3: `wisp` — a point's swirl gain = mix(1, 8·hash³, wisp): a few % of the points stray far along the swirl
// field and stream off the body (the strays). At wisp 0 the gain is exactly 1 and the S1.0 frame is unchanged.
// Look: TD SN/POP sprinklePOP ex1 (points in a shape), phaserPOP ex1 (a staggered point-set transition), particlePOP
// ex3 (image-weighted birth) (studied, rewritten). No third-party code beyond points.ts's NOISE (webgl-noise, MIT).
import { bindFramebufferInfo, createProgramInfo, createTexture, type ProgramInfo } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, renderTarget, tint } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { FOCAL, orbitVP } from '../gl/view'
import { SETS } from './animals'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { HASH, NOISE, tfPoints } from './points'
import { trailKeep } from './scope'
import { morphStep, morphSweep, shapePoints, type Morph } from './shapes'
import { bodies, wildPoints } from './wildformData'

const N = 65536 // knob: point count: P5's fallback. The S0.2 gate read 5.51 ms billed p95 at 131072 (> 4.5), 4.46 at this (≤ 5)
/** The point count: N on the stage, N/10 for a `size` (a tile, 2b S3.2). */
export const creaturesN = (size?: readonly [number, number]) => (size ? Math.round(N / 10) : N)
const COLS = 256 // an animal's texture is COLS × ⌈n / COLS⌉, one RGBA32F texel per point
const REF_N = 131072 // the look's reference: `size` is px at REF_H with REF_N points; the deposit scales to any
const REF_H = 1117 //   count and frame height, so a tile, a governor step and a lower N keep the brightness
const SPRING = 32 // knob: the pull home, ω rad/s (each point 0.7–1.3× its own): the slam reads at 0.2 s and has landed by ≈ 0.45 s
const DAMP = 0.5 // knob: the damping ratio ζ (scatter's): one small overshoot
const C_SCALE = 1.5 // knob: the cloud's flow cells per scene unit
const C_DRIFT = 0.22 // knob: its drift, cells/s
const C_DUST = 0.07 // knob: each point's own share of `scatter` (the rest follows the flow: wisps, not noise)
const C_LIT = 4 // knob: a point this many × brighter per scene unit off its home (past 0.1): the thinned cloud and the slam's flight keep their light
const W_SCALE = 0.9 // knob: the swirl's cells per scene unit: ≈ 1.5 across the animal, so it sways and its edges stay straight
const W_DRIFT = 0.6 // knob: its drift, cells/s
const W_CURL = 0.035 // knob: the curl's gain: `swirl` 0.25 stirs the outline by ≈ 30 px and the animal still reads
const RING = 1.25 // knob: the pulse ring's radius at pulse 0, scene units: past every point of a ±0.8 box
const RING_W = 0.09 // knob: its width
const PUSH = 0.07 // knob: how far it pushes the points it crosses (render only: no spring lag, no wake)
const LOOSE = 0.2 // knob: `scatter` above this pauses the bar clock: the animal a build dissolved is the one the drop replaces
const EDGE = 3.2 // knob: an outline / detail point's brightness, × a body point's
const GAIN = 1.5 // knob: the deposit of a lum-1 point × its size, at REF_N and REF_H
const GLOW = 3 // knob: the bloom strength

// Scene units (y −1..1, x by the aspect). One pass integrates (transform feedback) and draws, as the swarm's.
const VS = `#version 300 es
in vec4 state; // pos.xy, vel.xy
out vec4 stateOut;
out vec3 vColor;
uniform sampler2D uA, uB; // the animal morphed from / to, a texel per point: home.xy, relief z (× uDepth), edge
uniform mat4 uVP; // gl/view.ts's orbit camera: at yaw 0 the z = 0 plane is the 2D scene
uniform float uSeaFit, uChaseFit;
uniform bool uBellA, uBellB, uStagA, uStagB;
uniform float uN, uMix, uDt, uTime, uPx, uGain, uSize, uScatter, uSwirl, uPulse, uHue, uSat, uSparkle, uDepth, uPan, uWisp;
${NOISE}${HASH}
const float FOCAL = ${FOCAL.toFixed(9)};
vec3 hsv(float h, float s) { return mix(vec3(1.0), clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0), s); }
void main() {
  uint id = uint(gl_VertexID);
  ivec2 at = ivec2(gl_VertexID % ${COLS}, gl_VertexID / ${COLS});
  float u = float(gl_VertexID) / uN; // mass quantile, top to bottom (Chase and Abyss: left to right)
  float r1 = hash(id), r2 = hash(id + 0x9e3779b9u), r3 = hash(id + 0x7f4a7c15u), r4 = hash(id + 0x2545f491u);
  vec4 shape = u < uMix ? texelFetch(uB, at, 0) : texelFetch(uA, at, 0); // the staggered switch; the spring eases it
  float hue = uHue + 0.15 * u - 0.03 * shape.w;
  float drift = uScatter;
  bool stag = u < uMix ? uStagB : uStagA;
  if (uChaseFit > 0.) {
    float ink = floor(shape.w), rim = fract(shape.w);
    float front = smoothstep(-.12, .19, shape.z);
    if (stag) {
      // Blue-black mask under a crown of warm tines. Keep the far neck in shadow.
      hue = uHue + (ink > .5 ? -.046 : .49 + .045 * rim);
      shape.w = mix(-.41, .07 + .89 * rim, front);
      if (ink > .5) shape.w = .61 + 1.4 * rim;
      shape.y += .026 * sin(2.25 * uTime) + shape.z * .12 * sin(1.6 * uTime);
      shape.xyz *= vec3(1.12, .87, 1.7);
    } else {
      float x = shape.x, y = shape.y;
      float gait = 8.6 * uTime + .85 * uSwirl;
      // Phase the near and far legs separately. Collect under the belly, then reach outward.
      float side = smoothstep(-.075, .075, shape.z);
      float leg = clamp((-y - .075) / .405, 0., 1.) * smoothstep(.09, .21, abs(x));
      float phase = gait + 1.45 * (1. - side) + .47 * sign(x);
      float reach = cos(phase);
      shape.x += sign(x) * leg * (.08 + .46 * (1. - side) - .43 * (1. - reach));
      shape.y += leg * leg * (.125 + .115 * reach + .09 * sin(phase));
      float tail = smoothstep(.65, 1.33, -x) * smoothstep(.0, .22, y);
      shape.y += .053 * cos(gait + x) - .055 * cos(gait) * (1. - smoothstep(.0, .54, abs(x)));
      shape.y += tail * .15 * sin(5. * x + .65 * gait) - .052;
      shape.x += .10;
      // A hot grazing edge over the shoulders and a darker, copper underbelly.
      hue = uHue - .092 + .087 * rim + .048 * y;
      shape.w = -.24 + .50 * front + 1.94 * rim;
      shape.xyz *= vec3(1.09, 1.15, 2.1);
    }
    if (ink > 1.5) {
      hue = uHue + .41;
      shape.w = stag ? 5. : mix(-.39, 8., front);
    }
    shape.xyz *= uChaseFit;
  }
  if (uSeaFit > 0.0) {
    bool bell = u < uMix ? uBellB : uBellA;
    float ink = floor(shape.w), rim = fract(shape.w);
    float axis = bell ? shape.y : shape.x;
    // Sonar slices wrap the flank. Let the near gill slits and eye cut through the far skin.
    float stripe = smoothstep(.86, 1., cos(46. * axis + 6. * shape.z + 2.4 * uTime));
    float face = smoothstep(-.18, .16, shape.z);
    shape.w = .05 + .73 * rim + (.18 + .72 * face) * stripe;
    if (ink > .5) shape.w = bell ? .26 + .4 * rim : mix(-.32, ink * 1.5, face);
    hue = uHue + clamp(.098 - .21 * shape.y - .10 * shape.z - .068 * stripe, -.063, .215);
    if (ink > .5 && !bell) hue = uHue - .055;
    if (bell) {
      float skirt = smoothstep(-.08, .77, -shape.y);
      float pump = sin(2.7 * uTime + 3. * shape.y);
      shape.xz *= 1. + .09 * pump;
      shape.x += skirt * (.14 + .24 * uSwirl) * sin(8. * shape.y + 2.7 * uTime + 3. * shape.z);
      shape.y += .04 + .052 * pump;
      shape.xy = mat2(.91, -.415, .415, .91) * shape.xy;
    } else {
      float tail = smoothstep(-.22, 1.25, -shape.x);
      float stroke = sin(3.35 * uTime + 3.6 * shape.x);
      shape.z += tail * tail * (.27 + .48 * uSwirl) * stroke;
      shape.x += .086 * tail * stroke * stroke;
      shape.y += .07 * shape.x + (.018 + .035 * tail) * stroke;
    }
    shape.xyz *= vec3(1.04, 1.04, 2.05) * uSeaFit;
    // At the built-in floor keep the anatomy intact, with a thin current drifting off it.
    float stray = smoothstep(.90, 1., r4);
    drift *= mix(.13, 1., smoothstep(.15, .86, uScatter)) + .95 * stray;
    shape.xy += stray * vec2(-.51, .22 * sin(6. * axis + uTime + 2. * r2));
  }
  vec2 home = shape.xy;
  vec2 p = state == vec4(0.0) ? home : state.xy, v = state.zw; // new: at home, at rest (a tile's still is the animal)
  // The cloud: scatter's drifting two-channel field (neighbours drift together and the sheet folds into wisps) plus
  // each point's own slowly circling offset, so the folds read as dust and the silhouette is gone.
  vec3 q = vec3(home * ${C_SCALE.toFixed(2)}, uTime * ${C_DRIFT.toFixed(2)}), g;
  vec2 flow = vec2(snoise(q, g), snoise(q + vec3(31.4, -17.2, 0.0), g)) * vec2(1.3, 0.8); // wider than tall, as the stage
  float a = 6.2831853 * r1 + uTime * (r3 - 0.5) * 1.5;
  vec2 own = vec2(cos(a), sin(a)) * (0.3 + r2);
  vec2 target = home + mix(flow, own, ${C_DUST.toFixed(2)}) * drift + own * 0.0025; // + a 1-px orbit: dust at rest still floats
  // The swirl: the curl of a wide, faster field (along its level sets), so the shape stirs without tearing. Wisp
  // lifts a few % of the points (hash cubed) up to 8x the gain: they stray far along the field and stream off the body.
  snoise(vec3(home * ${W_SCALE.toFixed(2)} + 5.0, uTime * ${W_DRIFT.toFixed(2)}), g);
  float curl = uChaseFit > 0. ? .27 * uSwirl : uSwirl;
  target += vec2(g.y, -g.x) * curl * ${W_CURL.toFixed(2)} * mix(1.0, 8.0 * r4 * r4 * r4, uWisp);
  // scatter's damped spring, backward Euler: stable at any ω and frame time.
  float w = ${SPRING.toFixed(1)} * (0.7 + 0.6 * r2), k = w * w, c = 2.0 * ${DAMP.toFixed(2)} * w;
  v = (v + uDt * k * (target - p)) / (1.0 + uDt * c + uDt * uDt * k);
  p += v * uDt;
  stateOut = vec4(p, v);
  // The depth, render only: the animal's relief once the point has landed (within 0.3 of its target), and while it
  // flies its own signed share of the way still to go, so the slam is a volume closing in on the animal.
  float off = length(p - target);
  float z = uDepth * (shape.z * (1.0 - min(off / 0.3, 1.0)) + (2.0 * r1 - 1.0) * off); // 2 r1 − 1: the side shapes.ts gave its dust
  // Mostly dim dust with a few bright, whiter sparks; the outline and the detail lines burn brighter.
  float spark = r3 * r3 * r3 * r3;
  float lum = (0.08 + 1.6 * spark) * mix(1.0, ${EDGE.toFixed(2)}, shape.w) * (1.0 + ${C_LIT.toFixed(1)} * max(0.0, length(p - home) - 0.1));
  float twinkle = 1.0 + uSparkle * (4.0 * hash(id ^ mixu(floatBitsToUint(uTime))) - 2.0); // hats: zero-mean, per point
  // The pulse: a ring that runs from the centre out as the kick's envelope falls and pushes what it crosses outward.
  // The points bunch on its front and thin behind it: a crest of light, the frame no brighter.
  float d = length(p), band = (d - (1.0 - uPulse) * ${RING.toFixed(2)}) / ${RING_W.toFixed(2)};
  p += p / max(d, 1e-4) * exp(-band * band) * smoothstep(0.0, 0.15, uPulse) * smoothstep(0.0, 0.25, d) * ${PUSH.toFixed(2)}; // no hole punched at the centre
  if (uChaseFit > 0. && r4 < .115) {
    // Reserve some dust for fast tracer strokes. Wrap them outside the action, after the spring.
    uint lane = id % 56u;
    float h = hash(lane + 731u), speed = hash(lane + 911u);
    float age = fract(hash(lane + 13u) + uTime * (.45 + .58 * speed));
    float along = age * 3.5 - r2 * (.12 + .33 * speed + .31 * uSwirl);
    if (stag) {
      p = vec2((.5 + h) * (lane % 2u == 0u ? -1. : 1.), along - 1.4);
    } else {
      p = vec2(.55 - along, (h - .5) * 1.44 + .047 * along);
    }
    p *= uChaseFit;
    z = uDepth * (speed - .5);
    hue = uHue - .095 + .08 * speed;
    lum = 4.5 * (1. - r2) * smoothstep(0., .19, along) * (1. - smoothstep(2.1, 2.9, along));
  }
  vec4 pos = uVP * vec4(p, z, 1.0);
  // Counter the perspective shift of the near fin as the camera orbits the longer body.
  float pan = uSeaFit > 0. ? (uPan + .26 * uVP[0][3]) * uSeaFit : uPan;
  if (uChaseFit > 0.) pan = (.59 * uPan + .32 * uVP[0][3]) * uChaseFit;
  pos.x += pan * pos.w;
  gl_Position = pos;
  float near = FOCAL / max(gl_Position.w, FOCAL / 3.0); // the perspective: 1 on the z = 0 plane; a point nearer the eye is bigger and brighter (≤ 3×: a fly-by is no flash)
  float s = uSize * uPx * (0.6 + 0.8 * r1) * near, ps = max(s, 1.0); // px; under 1 px the point stays 1 px and dims instead
  vColor = hsv(hue, uSat * (1.0 - 0.3 * spark)) * lum * twinkle * near * uGain / uSize * (s * s) / (ps * ps); // ÷ size: a swell reads thicker, not size² brighter
  gl_PointSize = ps;
}`
// A soft round sprite (particles.ts's): the falloff anti-aliases a 2-px point, so a slow drift does not shimmer.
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
const texes = new Map<string, WebGLTexture>() // an animal's points at a count, for the page's life: every instance shares them
// Only Creatures draws the Chase and Abyss volumes. Plexus still samples the flat emblems.
export function creaturePoints(id: string, n: number) {
  if (id === 'panther') return wildPoints(bodies[2], n)
  if (id === 'stag') return wildPoints(bodies[3], n)
  if (id === 'shark') return wildPoints(bodies[4], n)
  if (id === 'jellyfish') return wildPoints(bodies[5], n)
  return shapePoints(id, n)
}

function shapeTex(gl: WebGL2RenderingContext, id: string, n: number) {
  const key = `${id}:${n}`
  let tex = texes.get(key)
  if (!tex) {
    const rows = Math.ceil(n / COLS)
    const data = new Float32Array(COLS * rows * 4) // the last row's tail stays 0: no point reads it
    data.set(creaturePoints(id, n))
    tex = createTexture(gl, { src: data, width: COLS, height: rows, internalFormat: gl.RGBA32F, minMag: gl.NEAREST, wrap: gl.CLAMP_TO_EDGE, auto: false })
    texes.set(key, tex)
  }
  return tex
}

/** Bindings: plan_scenes_wave3.md § Scenes row 1 (Spirit, the default set), all ⚠️ assumptions until the CP1 demo.
 *  S1.0 (user: the DnB drive): the scatter floor .15, the pulse's release .12 (the harder kick), the swirl .05→.4,
 *  and yaw / pan on their own lfo sines (the autonomous orbit and left–right drift). The bass class binds reese
 *  (swirl; Auto-style maps it to wobble in Dubstep); trail, hold and depth stay static (the builtin sets depth .35:
 *  3D on by default). No input brightens the frame on a hit: the ring only moves points, the sparkle is zero-mean. */
export const creatures: NativeDef = {
  id: 'native/creatures', name: 'Creatures', kind: 'generator', category: 'geometry', tags: ['particles', 'animals'], credit: 'VeeJay Wizard', inputs: [
    { name: 'set', type: 'long', values: SETS.map((_, i) => i), labels: SETS.map((s) => s.name), default: 0 }, // the animals it morphs through
    { name: 'size', type: 'float', min: 1, max: 8, default: 3 }, // px on a 1117-px-high stage
    { name: 'trail', type: 'float', min: 0, max: 0.99, default: 0.5 }, // what one 60 Hz frame keeps of the last
    { name: 'scatter', type: 'float', min: 0, max: 1.5, default: 0 }, // the cloud: how far the points drift off the animal, scene units
    { name: 'swirl', type: 'float', min: 0, max: 0.5, default: 0.02 }, // the curl that sways the shape: 0.25 moves its outline by ≈ 30 px
    { name: 'pulse', type: 'float', min: 0, max: 1, default: 0 }, // the ring: 1 at the centre, 0 past the rim (gone)
    { name: 'hue', type: 'float', min: 0, max: 1, default: 0.52 }, // the top's hue, turns; the bottom's is +0.15
    { name: 'sat', type: 'float', min: 0, max: 1, default: 0.92 },
    { name: 'sparkle', type: 'float', min: 0, max: 0.5, default: 0 }, // per-point twinkle, zero-mean
    { name: 'depth', type: 'float', min: 0, max: 0.6, default: 0 }, // the animal's thickness, scene units each way: 0 = flat, the 2D scene
    { name: 'yaw', type: 'float', min: -1, max: 1, default: 0 }, // the camera's orbit around it, turns
    { name: 'pan', type: 'float', min: -1, max: 1, default: 0 }, // the shape's x offset in the stage, scene units: 0 = centred, render only
    { name: 'wisp', type: 'float', min: 0, max: 1, default: 0 }, // S1.3: a point's swirl gain = mix(1, 8·hash³, wisp): a few % stray far along the field (0 = the S1.0 look)
    { name: 'hold', type: 'float', min: 0, max: 64, default: 32 }, // bars an animal holds before a calm morph; 0 = only `next` switches
    { name: 'next', type: 'event' }, // slam into the set's next animal
  ],
  bind: {
    scatter: { source: 'build', amount: 1, attack: 1, release: 0.15, min: 0.15, max: 0.9 }, // S1.0: the floor .15 — the points always breathe; a build loosens the animal into a cloud
    next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop slams the cloud into the next animal
    pulse: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 1 }, // S1.0: release .12 — the harder, tighter kick punch; a ring through the shape
    hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.52, max: 0.72 }, // a snare turns the colour
    swirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.05, max: 0.4 }, // S1.0: .05→.4 — the bass stirs the shape
    size: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 2.5, max: 4.5 }, // the sub swells the points
    sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle them
    yaw: { source: 'lfo', shape: 'sine', rate: 0.06, amount: 1, attack: 0, release: 0, min: -0.09, max: 0.09 }, // S1.0: the autonomous slow orbit, a 16.7 s breath, never edge-on
    pan: { source: 'lfo', shape: 'sine', rate: 0.04, amount: 1, attack: 0, release: 0, min: -0.35, max: 0.35 }, // S1.0: the autonomous left–right drift, a 25 s breath, no stage clip at the extremes
  },
  create(gl, size) {
    const prog = (program ??= createProgramInfo(gl, [VS, FS], { transformFeedbackVaryings: ['stateOut'] }))
    const composite = fullscreenProgram(COMPOSITE_FS)
    const linear = fullscreenProgram(LINEAR_FS)
    const bloom = createBloom(gl)
    const trail = renderTarget(true, true) // persistent: the trails survive a governor step
    const n = creaturesN(size)
    const pts = tfPoints(gl, prog, n) // zero states: the first frame puts every point on its animal
    // The stage's animals, rasterised and uploaded here: Start's warm-up pays for them, not the first cut. A tile
    // takes its own (smaller) ones at its first draw.
    if (!size) for (const s of SETS) for (const id of s.ids) shapeTex(gl, id, n)
    let morph: Morph = { from: 0, to: 0, mix: 1, slot: NaN, dur: 1 }
    let held = false
    return {
      draw(f, v) {
        const next = !!v.next && !held // the rising edge, as the swarm's spawn
        held = !!v.next
        const dt = Math.min(f.dt, 0.05)
        const { name, ids } = SETS[v.set as number] ?? SETS[0]
        // A loose cloud pauses the bar clock (hold 0): a calm morph nobody sees would turn the drop's animal back.
        const hold = (v.scatter as number) > LOOSE ? 0 : (v.hold as number)
        morph = morphStep(morph, ids.length, next, f.sync.bar, hold, dt, f.manualDrop, v.set as number)
        // Shorten Chase's exposure so successive paw placements stay separate.
        const keep = trailKeep(v.trail as number, name === 'chase' ? dt * 4 : dt)
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null // the engine's target
        trail.fit(f.width, f.height)
        bindFramebufferInfo(gl, trail)
        gl.viewport(0, 0, f.width, f.height) // the points at the trail's px (the default viewport is the canvas')
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ZERO, gl.SRC_ALPHA) // dst × keep: the engine's post-pass fade, no texture read
        tint({ uColor: [0, 0, 0, keep] })
        gl.blendFunc(gl.ONE, gl.ONE)
        const from = ids[morph.from % ids.length], to = ids[morph.to % ids.length]
        const { a, b, mix } = morphSweep(morph, from, to)
        pts.run({
          uA: shapeTex(gl, a, n), uB: shapeTex(gl, b, n), uN: n, uMix: mix,
          uSeaFit: name === 'abyss' ? Math.min(1, f.width / (1.72 * f.height)) : 0,
          uBellA: a === 'jellyfish', uBellB: b === 'jellyfish',
          uChaseFit: name === 'chase' ? Math.min(1, f.width / (1.74 * f.height)) : 0,
          uStagA: a === 'stag', uStagB: b === 'stag',
          uDt: dt, uTime: f.time, uVP: orbitVP((v.yaw as number) * 2 * Math.PI, 0, f.width / f.height), uPx: f.height / REF_H,
          uGain: (GAIN * (1 - keep) * REF_N) / n, // × (1 − keep): a point at rest is as bright at any `trail`, a moving one smears
          uSize: v.size, uScatter: v.scatter, uSwirl: v.swirl, uPulse: v.pulse, uHue: v.hue, uSat: v.sat, uSparkle: v.sparkle, uDepth: v.depth,
          uPan: (v.pan as number) * f.height / f.width, // scene units → NDC: the stage's x offset after the camera
          uWisp: v.wisp,
        })
        gl.disable(gl.BLEND)
        const lit = f.hdr ? trail.attachments[0] : bloom.apply(trail.attachments[0], f.width, f.height, GLOW) // f.hdr: the finish blooms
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
