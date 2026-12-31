// The camera overlay (plan_camera_overlay S1.1, Variant B): one look over every scene. This step lands the look data
// (design _b) and the switch with its flash bound, rule I-OV1 (_response_c §R1): the overlay's light is one number k
// (0..1) that moves only in whole linear ramps of RAMP, each started ≥ GAP after the previous start, so any closed 1 s
// holds ≤ 3 runs (≤ 1.5 flashes/s; the app's cap is WCAG = 3, post.ts). No caller writes k: the key, a pad, the
// button, a look pick, a camera drop and an editor screen only change `want` (_response_e §R2).
// S1.4: the plate. plateUniforms turns a look at `k` into the uniforms of one opaque stage pass (design _f "Contract"),
// which joins the shared chunks of native/frame and native/camera (G5) and reads the mixed scene.
// S1.5: the wiring. The store's switch and look (kept in localStorage), and camOverlayFrame: app.ts calls it every frame
// before render(); it steps the switch, keeps the mask handle and sets the engine's stage slot while k > 0.
import { copy, draw, engineFrame, gl, program, setStageOverlay, stage, VS } from '../gl/engine'
import { CAMERA_DIM_EDGE } from '../scenes/camera'
import { FRAME_LINE, FRAME_REACH, FRAME_SDF, frameUniforms } from '../scenes/frame'
import { masks } from '../scenes/stageMask'
import { store } from '../store'
import { cam, camPlateMs, clipStatus, demandPair, paired, readCameraSetting, saveCameraSetting, timed } from './camera'
import * as users from './users' // users.use(): a bare use() reads as React's hook to the rules-of-hooks lint
import { defaults, parseFrame, project, sameFrame, shapes, transform, validate, type FrameSettings } from './frameSettings'
import { camBackgrounds, stageBox, stageFrames, STAGE_WINDOW } from './stageWindow'
import { readStill } from './still'
import { bodyEffect, CAMERA_TONES, camTreatments, treatments, type Treatment } from './tones'
import { coverFit } from './xf'
export { camTreatments }
export { camBackgrounds, stageFrames } from './stageWindow'

/** One look: the whole plate as data (design _b). `frame` and `line` take native/frame's names, units and shape
 *  indices (scenes/frame.ts: 0 rect, 1 rounded rect, 2 circle, 3 hexagon, 4 n-gon; `size` of the stage's height, x
 *  and y of the stage, y up). Pixel order, bottom to top: scene, backdrop, camera picture, line and glow. */
export type OverlayLook = {
  person: 'off' | 'full' | 'cut' // no picture · the whole picture · the person only (needs the mask)
  popout: boolean // 'cut' only: the frame does not clip the person; the person covers the line
  backdrop: [number, number, number, number] // plate colour, straight RGBA; a = 0 leaves the scene visible
  side: 'in' | 'out' // plate inside the frame (camera in a frame) · outside it (the show in a window)
  frame: { shape: number; sides: number; round: number; size: number; aspect: number; x: number; y: number; rotation: number }
  line: { width: number; color: [number, number, number]; glow: number }
  cam: { x: number; y: number; zoom: number } // crop of the picture inside the plate: its centre (of the shown picture, y up) and zoom (> 1 in)
  scene: { x: number; y: number; zoom: number } // the scene's centre and scale; identity = .5, .5, 1
}

// DJ and Cutout use the same live geometry, resolved at the actual pass size in layout().
const dj: OverlayLook = {
  person: 'full', popout: false, backdrop: [0, 0, 0, 0], side: 'in',
  frame: { shape: 0, sides: 5, round: 0, size: 1.2, aspect: 4, x: .5, y: .5, rotation: 0 },
  line: { width: 0, color: [1, 1, 1], glow: 0 },
  cam: { x: .5, y: .5, zoom: 1 }, scene: { x: .5, y: .5, zoom: 1 },
}
const djLook = (name: string) => name === 'DJ' || name === 'cutout'

// ⚠️ Assumption, needs confirmation: every value is a start value until the user's screenshot (D4); the aspects of
// `window` and `half` assume a 16:9 stage. Plain objects, read every frame, not frozen: tuning is live (plan _b).
// The first row is the fallback for an unknown name.
export const LOOKS: Record<string, OverlayLook> = {
  DJ: dj,
  corner: { // a circle, bottom right: the whole picture
    person: 'full', popout: false, backdrop: [0, 0, 0, 1], side: 'in',
    frame: { shape: 2, sides: 5, round: 0, size: 0.34, aspect: 1, x: 0.86, y: 0.22, rotation: 0 },
    line: { width: 0.006, color: [0.2, 0.85, 1], glow: 0.8 },
    cam: { x: 0.5, y: 0.5, zoom: 1.4 }, scene: { x: 0.5, y: 0.5, zoom: 1 },
  },
  card: { // a rounded portrait card, bottom right: the cut person on a colour
    person: 'cut', popout: false, backdrop: [0.1, 0.04, 0.22, 1], side: 'in',
    frame: { shape: 1, sides: 5, round: 0.25, size: 0.56, aspect: 0.75, x: 0.83, y: 0.32, rotation: 0 },
    line: { width: 0.006, color: [1, 0.35, 0.75], glow: 0.6 },
    cam: { x: 0.5, y: 0.5, zoom: 1.2 }, scene: { x: 0.5, y: 0.5, zoom: 1 },
  },
  window: { // the whole scene in a window (scene.zoom = the frame's size) over the whole picture
    person: 'full', popout: false, backdrop: [0, 0, 0, 1], side: 'out',
    frame: { shape: 1, sides: 5, round: 0.06, size: 0.6, aspect: 1.78, x: 0.62, y: 0.6, rotation: 0 },
    line: { width: 0.004, color: [1, 1, 1], glow: 0.4 },
    cam: { x: 0.5, y: 0.5, zoom: 1 }, scene: { x: 0.62, y: 0.6, zoom: 0.6 },
  },
  half: { // the picture in the left half (the frame's right edge at x .5); the scene re-centred on the right half
    person: 'full', popout: false, backdrop: [0, 0, 0, 1], side: 'in',
    frame: { shape: 0, sides: 5, round: 0, size: 1.2, aspect: 0.89, x: 0.2, y: 0.5, rotation: 0 },
    line: { width: 0.004, color: [1, 1, 1], glow: 0.3 },
    cam: { x: 0.5, y: 0.5, zoom: 1 }, scene: { x: 0.75, y: 0.5, zoom: 1 },
  },
  cutout: { ...dj, person: 'cut' },
}

/** I-OV1's two knobs (s, real time; D8): module constants, so no look can change the bound. GAP's floor is 0.39 s
 *  (3 × GAP > 1.16 s); T-OV1 asserts ramp starts ≥ 0.5 s apart. */
export const RAMP = 0.2, GAP = 0.5

const shapeNames = Object.keys(shapes) as FrameSettings['shape'][]
type StageWindow = { frame: number; background: number; rim: boolean }
type Live = {
  position?: number; shape?: FrameSettings['shape']; treatment: Treatment; window?: StageWindow
  // A saved look has its own geometry. Neither pad should silently select the first stage aperture.
  background?: 'camera' | 'scene'; unframed?: boolean
  lastFrame?: number; lastCut?: number; parked?: Treatment; restoreRoom?: boolean
}
const original: Live = { treatment: 'normal' }
const equalizer: StageWindow = { frame: 10, background: 0, rim: true }
const initialLive = (name: string): Live => name === 'DJ' ? { ...original, window: equalizer } : original
const moved = (l: Live) => l.position !== undefined || l.shape !== undefined || (!!l.window && l.window !== equalizer)
const corners = [[0, 0], [-1, 1], [1, 1], [1, -1], [-1, -1]] // centre, then clockwise, Y up
const positionOf = ({ x, y }: FrameSettings) =>
  Math.max(0, corners.findIndex(([i, j]) => i * (x - .5) > .16 && j * (y - .5) > .16))
const bareCustom = (name: string, f: FrameSettings) => name === 'custom' && f.shape === 'rect' && !f.feather &&
  f.width === 1 && f.height === 1 && f.x === .5 && f.y === .5

// A pending camera take can already have new raw dimensions while only the old frame is safe.
let shownAspect = 16 / 9
const liveAspect = () => frameOnly ? shownAspect : cam.w && cam.h ? cam.w / cam.h : 16 / 9

// Live controls never write the inspector's frame. Start from its uncropped size each time,
// including after resize, so corner fitting never accumulates or changes the centre size.
function layout(name: string, saved: FrameSettings, l: Live, aspect: number): FrameSettings {
  let f = saved
  if (l.window || djLook(name)) {
    const background = l.window?.background ?? Number(name === 'cutout')
    f = {
      ...defaults, ...(bareCustom(name, saved) ? saved : stageBox(aspect, liveAspect())),
      background: background === 0 ? 'camera' : background === 1 ? 'scene' : 'color',
      ...(name === 'custom' && { edge: saved.edge, softness: saved.softness }),
    }
    if (l.window && !l.position) return f
  } else if (name !== 'custom') {
    const { frame, cam, backdrop, person } = LOOKS[name]
    const inset = name === 'corner' || name === 'card'
    f = {
      ...defaults, shape: shapeNames[frame.shape], zoom: cam.zoom, radius: frame.round / 2 || defaults.radius,
      background: person === 'full' ? 'camera' : backdrop[3] ? 'color' : 'scene',
      ...(inset && { x: frame.x, y: frame.y, height: frame.size, width: frame.size * frame.aspect / aspect }),
      ...(name === 'half' && { x: .25, width: .5 }),
    }
  }
  if (l.background) f = { ...f, background: l.background }
  if (l.shape) f = { ...f, shape: l.shape, radius: f.radius || defaults.radius }
  const { width } = project(f, aspect, 1)
  if (l.unframed) f = { ...f, shape: 'rect', width, feather: 0, background: f.background === 'color' ? 'scene' : f.background }
  if (!moved(l) || (djLook(name) && !l.position)) return f
  const [i, j] = corners[l.position ?? positionOf(f)]
  const scale = i ? Math.min(1, .45 / Math.max(width, f.height)) : 1
  const x = .03 + width * scale / 2, y = .03 + f.height * scale / 2
  return { ...f, width: f.width * scale, height: f.height * scale,
    x: l.position !== undefined ? .5 + i * (.5 - x) : i ? Math.max(x, Math.min(1 - x, f.x)) : f.x,
    y: l.position !== undefined ? .5 + j * (.5 - y) : j ? Math.max(y, Math.min(1 - y, f.y)) : f.y }
}

export type SwitchIn = { on: boolean; pick: string; editing: boolean; picture: boolean }
/** `shown`: the look the pass draws; `started`: the last ramp start or live swap (s; -Infinity before the first); `dir`: the
 *  running ramp, 0 = none. */
export type Switch = { k: number; shown: string; held: boolean; started: number; dir: -1 | 0 | 1 }

const cut = (look: string) => LOOKS[look]?.person === 'cut'

/** One frame of the switch (§R1 rules 1–6, §R2 rules 1–4); `t` = real seconds, not the music clock. A start also writes
 *  `gate.last` (rule I-LG1, lightGate.ts). No gate = the switch's own last start: pure, as before (N5). */
export function stepSwitch(prev: Switch, i: SwitchIn, t: number, gate: { last: number } = { last: prev.started }): Switch {
  let { k, shown, started, dir } = prev
  if (dir) { // a running ramp is never stopped and never turned
    const f = Math.min(1, (t - started) / RAMP)
    k = dir > 0 ? f : 1 - f
    if (f === 1) dir = 0
  }
  if (k === 0 && !dir) shown = i.pick // a look changes only while no part of it is drawn
  const want = i.on && !i.editing && shown === i.pick && (LOOKS[shown]?.person === 'off' || i.picture)
  if (!dir && k !== (want ? 1 : 0) && t - gate.last >= GAP) {
    started = gate.last = t
    dir = want ? 1 : -1
  }
  const held = (k > 0 || (i.on && !i.editing)) && (cut(shown) || cut(i.pick))
  return { k, shown, held, started, dir }
}

let release: (() => void) | null = null

/** The overlay's ONE mask handle (§R2 rule 4): taken when `held` turns true, released when it turns false (no linger,
 *  D7). camera.ts keeps the worker while any handle is held, so a scene's teardown or prepare() cannot retire it. */
export function hold(held: boolean) {
  demandPair(held, frameOnly)
  if (held) release ??= users.use(true)
  else {
    release?.()
    release = null
  }
}

/** The look at `k` as the plate pass's uniforms (CP1 contract). Pure; every value finite, a zero-size frame and a
 *  camera without a frame yet (w 0) included. No picture flag: hiding the picture goes through `k` only (N1). */
export function plateUniforms(look: OverlayLook, k: number, stage: { w: number; h: number }, camera: { w: number; h: number; mirror: boolean },
  treatment: Treatment = 'normal', time = 0) {
  const { w: W, h: H } = stage
  const uFrame = new Float32Array(12)
  frameUniforms({ ...look.frame, pulse: 0, width: look.line.width }, uFrame) // C8: frame.ts reads both
  // The picture's box, px, y up: the frame's on the stage, or the stage ('out'). Clipped to the stage, so a frame
  // past its edges (cutout, half) fits the picture to what shows. shortcut: the box ignores `rotation` (every row 0).
  const [x, y, , , hw, hh] = uFrame
  const [x0, y0, x1, y1] = look.side === 'out' ? [0, 0, W, H] : [Math.max(0, x * W - hw * H), Math.max(0, y * H - hh * H), Math.min(W, x * W + hw * H), Math.min(H, y * H + hh * H)]
  const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0) // ≥ 1 px: a zero-size frame stays finite
  const [sx, sy, tx, ty] = coverFit(bw, bh, camera.w || bw, camera.h || bh, camera.mirror) // no frame yet: the box's aspect
  // The camera uv (xf.ts's space) from the frag coord: the box's uv through the fit, then the crop about the centre.
  const { x: cx, y: cy, zoom: z } = look.cam
  const uXf = [sx / bw / z, -sy / bh / z, (tx - (x0 / bw) * sx - 0.5) / z + 0.5 + Math.sign(sx) * (cx - 0.5), (ty + (y1 / bh) * sy - 0.5) / z + 1 - cy]
  // The scene's placement, the row's at every k: sceneUv = (uv − xy) / zoom + .5 = uv · uView.xy + uView.zw.
  const { x: X, y: Y, zoom: Z } = look.scene
  return {
    uRes: [W, H], uFrame, uXf, uView: [1 / Z, 1 / Z, 0.5 - X / Z, 0.5 - Y / Z],
    uTone: [treatments.indexOf(treatment), bodyEffect(treatment) ? time : 0], uWindow: [-1, 0, 0],
    // §R1 rule 1 rev 3 (_response2): k is uK alone, the weight of one mix from T (the scene at the identity) to L (the
    // look at full strength), so a ramp is one luma run. The rest is L's: the line and glow off only at width 0.
    uCustom: [0, 0, 0, 0], uK: k, uBack: look.backdrop, uColor: [...look.line.color, look.line.width > 0 ? 1 : 0], uGlow: look.line.glow,
    uPic: look.person === 'off' ? 0 : 1, uCut: look.person === 'cut' ? 1 : 0, uOut: look.side === 'out' ? 1 : 0, uPop: look.popout && look.person === 'cut' ? 1 : 0,
  }
}

// The stage pass: L = the scene, then bottom to top the backdrop, the picture, the line and the glow; with popout the
// person over the line, not clipped. Then T (the scene at the identity) to L by k, the one statement that reads k.
// Opaque, no blend state. The chunks' joins: S1.3's notes (plan _f).
const FS = `#version 300 es
precision highp float;
${FRAME_SDF}
uniform sampler2D uScene; // the mixed scene at the shots' size: shot a, or the fade (engine.ts render)
uniform sampler2D uStill;
uniform sampler2D uCam;
uniform sampler2D uMask;
uniform sampler2D uRef;
uniform vec2 uRes;   // the stage, px
uniform vec4 uXf;    // the camera uv from the frag coord: gl_FragCoord.xy * uXf.xy + uXf.zw
uniform vec4 uView;  // the scene's uv from the stage's: uv * uView.xy + uView.zw
uniform vec4 uBack;  // the backdrop, straight RGBA
uniform vec4 uColor; // the line and the glow
uniform float uGlow;
uniform vec4 uCustom; // custom, mask threshold, half-width, inward feather in pixels
uniform vec2 uTone;   // index in camTreatments, time in seconds for body effects
uniform float uK;    // k: the last statement's weight, its one read
uniform float uPic;  // the picture's share
uniform float uCut;  // 1: the person only (the mask)
uniform float uOut;  // 1: the plate outside the frame
uniform float uPop;  // 1: the person over the line
out vec4 outColor;
const float uHot = 0.0;   // FRAME_LINE's ⚡ light: the overlay has no audio input, so no flash source (design _d)
const float uLimit = 1.0; // CAMERA_DIM_EDGE's limiter, full: a filmed strobe dims as in a camera scene (design _d)
${FRAME_REACH}
${CAMERA_TONES}
${STAGE_WINDOW}
void main() {
${FRAME_LINE}
  vec2 s = gl_FragCoord.xy / uRes * uView.xy + uView.zw;
  vec3 col = texture(uScene, s).rgb * float(s == clamp(s, 0.0, 1.0)); // black outside the scene
  vec2 c = gl_FragCoord.xy * uXf.xy + uXf.zw;
${CAMERA_DIM_EDGE}
  if (uCustom.x > .5) m = smoothstep(uCustom.y - uCustom.z, uCustom.y + uCustom.z, texture(uMask, c).r);
  float pic = uPic * mix(1.0, m, uCut) * float(c == clamp(c, 0.0, 1.0)); // C9: none past the picture's edge (no streak)
  vec3 person = texture(uCam, c).rgb;
  float f = frameIn(gl_FragCoord.xy, uRes);
  if (uTone.x > .5 && pic > 0. && (uOut > .5 || f > 0.)) {
    person = cameraTone(c, person, true);
  }
  person *= dim;
  if (uWindow.x >= 0.) {
    vec2 size = 2.*uFrame[1].xy*uRes.y;
    vec2 uv = .5+(gl_FragCoord.xy-uFrame[0].xy*uRes)/size*vec2(1.,-1.);
    vec2 edge = min(uv,1.-uv);
    float cut = min(edge.x,edge.y);
    if (uWindow.x > 0.) cut = min(cut,opening(uv));
    vec2 slope = vec2(dFdx(cut),dFdy(cut));
    float unit = max(length(slope),1.e-7);
    float depth = cut/unit;
    if (depth > -.65) {
      vec3 base = col;
      if (uWindow.y == ${camBackgrounds.length}.) {
        vec2 ratio = size / vec2(textureSize(uStill, 0));
        vec2 st = .5 + (uv-.5)*ratio/max(ratio.x,ratio.y);
        vec4 photo = textureLod(uStill, st, 0.);
        base = photo.rgb + col*(1.-photo.a);
      } else if (uWindow.y > 1.5) base = interior(uv,size);
      vec3 body = mix(base,person,pic);
      if (uWindow.z > .5) body = bevel(body,uv,size,depth,slope/unit);
      col = mix(col,body,uWindow.x > 0. ? smoothstep(-.65,.65,depth) : f);
    }
  } else if (uCustom.x > .5) {
    float coverage = uCustom.w > 0.0 ? smoothstep(-.5, .5 + uCustom.w, -d * uRes.y) : f;
    vec3 base = mix(col, uBack.rgb, uBack.a);
    col = mix(col, mix(base, person, pic), coverage);
  } else {
    float plate = mix(f, 1.0 - f, uOut);
    col = mix(col, uBack.rgb, uBack.a * plate);
    col = mix(col, person, pic * plate * (1.0 - uPop));
    col = mix(col, uColor.rgb, glow);
    col = mix(col, mix(uColor.rgb, vec3(1.0), 0.5), line); // native/frame's white-hot core, at rest
    col = mix(col, person, pic * uPop); // L
  }
  outColor = vec4(mix(texture(uScene, gl_FragCoord.xy / uRes).rgb, col, uK), 1.0);
}`

const info = program(VS, FS) // C7: built at import, in the engine's cache; null (twgl logged why) keeps the slot null

// The shader reads every sampler even at uPic = 0. A waiting aperture must bind no camera textures.
function pictureInputs(scene: WebGLTexture, texture: WebGLTexture) {
  return frameOnly ? { uPic: 0, uCam: scene, uMask: scene, uRef: scene } : { uCam: texture, uMask: cam.mask, uRef: cam.ref }
}

/** The slot's pass (setStageOverlay; S1.5 hands it the shown look and k): the plate over `scene` into the bound stage,
 *  `uRes` px. */
export function drawPlate(look: OverlayLook, k: number, uRes: number[], scene: WebGLTexture, treatment: Treatment = 'normal') {
  if (bodyEffect(treatment) && look.person === 'full') look = { ...look, person: 'cut', backdrop: LOOKS.cutout.backdrop }
  const source = look.person === 'cut' ? paired : cam
  const u = plateUniforms(look, k, { w: uRes[0], h: uRes[1] }, { w: source.w, h: source.h, mirror: cam.xf[0] < 0 }, treatment, drawTime)
  if (frameOnly && look.person === 'full') u.uBack = LOOKS.cutout.backdrop
  draw(info, { ...u, uScene: scene, uStill: scene, ...pictureInputs(scene, source.tex) })
}

function drawFramed(f: FrameSettings, k: number, [W, H]: number[], scene: WebGLTexture, { treatment, window }: Live, preset?: OverlayLook) {
  const cut = f.background !== 'camera' || bodyEffect(treatment)
  const picture = cut ? paired : cam
  const manual = sw.shown === 'custom' && (!window || bareCustom(sw.shown, applied))
  const source = manual && picture.w && picture.h ? picture.w / picture.h : shownAspect
  const { box, width } = project(f, W / H, source)
  const shape = shapeNames.indexOf(f.shape)
  const frame = { ...LOOKS.cutout.frame, shape, size: f.height, x: f.x, y: f.y, aspect: box, round: f.radius * 2 }
  if (preset && !window) return drawPlate({ ...preset, frame, side: 'in', scene: LOOKS.cutout.scene }, k, [W, H], scene, treatment)
  const u = plateUniforms({ ...LOOKS.cutout, frame }, k, { w: W, h: H }, { w: picture.w, h: picture.h, mirror: false }, treatment, drawTime)
  const color = f.background === 'color' ? [...[1, 3, 5].map(i => parseInt(f.swatch.slice(i, i + 2), 16) / 255), 1] : dj.backdrop
  draw(info, {
    ...u, uScene: scene, uStill: appliedImage ?? scene, ...pictureInputs(scene, picture.tex),
    uXf: transform(f, W, H, source, cam.xf[0] < 0),
    uBack: color,
    uCut: Number(cut),
    uWindow: window ? [window.frame, window.background, Number(window.rim && window.frame > 0)] : u.uWindow,
    uCustom: [1, .5 - .2 * f.edge, f.softness, f.feather * Math.min(width * W, f.height * H)],
  })
}

const ON_KEY = 'vjw.camOverlay'
const LOOK_KEY = 'vjw.camLook'
const FRAME_KEY = 'vjw.camFrame.v1'
const SNAPSHOT_KEY = 'vjw.camSnapshot.v1'
const FIRST = Object.keys(LOOKS)[0]
const known = (name: string | null | undefined) => name && (name === 'custom' || Object.hasOwn(LOOKS, name)) ? name : FIRST
function person(name: string, f: FrameSettings, l: Live = appliedLive) {
  if (l.window) return l.window.background === 0 && !bodyEffect(l.treatment) ? 'full' : 'cut'
  if (l.background) return l.background === 'camera' && !bodyEffect(l.treatment) ? 'full' : 'cut'
  const mode = name === 'custom' ? (f.background === 'camera' ? 'full' : 'cut') : LOOKS[name].person
  return mode === 'full' && bodyEffect(l.treatment) ? 'cut' : mode
}

let requested = parseFrame(readCameraSetting(FRAME_KEY)), applied = requested
const initialLook = known(readCameraSetting(LOOK_KEY))
let live = initialLive(initialLook), appliedLive = live
let image: WebGLTexture | null = null, appliedImage: WebGLTexture | null = null
let imageRequest = 0
const overridden = () => moved(live) || live.treatment !== 'normal' || !!live.background || !!live.unframed || !!live.parked
let revision = 0, appliedRevision = 0
store.patch({ camOverlay: readCameraSetting(ON_KEY) === '1', camLook: initialLook })

// Pad 6 parks the fill for restore. Aperture 0 selected with K1 still uses its own fill.
function visibleLive(): Live {
  const { window } = live
  return live.unframed && window && window.background > 1 ? { ...live, window: { ...window, background: 1 } } : live
}

function decorationChanged(paired: boolean) {
  if (!!live.unframed !== !!appliedLive.unframed) return true
  if (!paired || revision === appliedRevision) return false
  const from = appliedLive.window, to = visibleLive().window
  // With the picture withheld, both the camera and transparent fills show the underlying scene.
  const fill = (w?: StageWindow) => Math.max(1, w?.background ?? 1)
  return from?.frame !== to?.frame || from?.rim !== to?.rim || fill(from) !== fill(to) ||
    (to?.background === camBackgrounds.length && appliedImage !== image)
}

export function frameStatus() {
  const s = store.getSnapshot()
  const clip = clipStatus()
  const mediaTime = person(sw.shown, applied) === 'full' ? clip.rawMediaTime : clip.mediaTime
  return { requested, applied, look: s.camLook, shown: sw.shown, on: s.camOverlay, k: sw.k,
    effective: layout(s.camLook, requested, visibleLive(), stage.width / stage.height), override: overridden(),
    stageFrame: live.unframed ? 0 : live.window?.frame ?? null, camBackground: live.window?.background ?? null,
    stageRim: !!live.window?.frame && live.window.rim, camImage: !!image,
    treatment: live.treatment, appliedTreatment: appliedLive.treatment,
    revision, appliedRevision, ...clip, mediaTime, needsMask: person(s.camLook, requested, live) === 'cut' }
}

export function setCamOverlay(on: boolean) {
  store.patch({ camOverlay: on })
  saveCameraSetting(ON_KEY, on ? '1' : '0')
}

function revise(name: string) {
  if (person(name, requested, live) === 'cut' && person(sw.shown, applied) === 'full') veto = true
  revision++
}

export function cycleCamShape() {
  const { effective, look } = frameStatus()
  live = { ...live, window: undefined, unframed: false, restoreRoom: undefined,
    background: live.restoreRoom ? 'scene' : live.background,
    shape: shapeNames[(shapeNames.indexOf(effective.shape) + 1) % shapeNames.length] }
  revise(look)
}

function setWindow(patch: Partial<StageWindow>, from = live, unframed = patch.frame === undefined && from.unframed) {
  const look = store.getSnapshot().camLook
  // The first aperture must retain the saved cutout even after a body effect is removed.
  const background = Number(person(look, requested, { ...original, background: from.background }) === 'cut')
  const window = { frame: from.unframed ? 0 : 1, background, rim: true, ...from.window, ...patch }
  live = { position: from.position, window, unframed,
    lastFrame: from.window?.frame || from.lastFrame, lastCut: (!from.restoreRoom && from.window?.background) || from.lastCut,
    treatment: window.background && from.parked ? from.parked : from.treatment,
    parked: window.background ? undefined : from.parked }
  revise(look)
}

export function setStageFrame(frame: number) {
  if (Number.isInteger(frame) && stageFrames[frame] && (live.unframed || frame !== live.window?.frame)) setWindow({ frame })
}

// A bare live cut stays cut even if K2 leaves a body effect. Only a second 6 can restore a parked room.
function liveFrame(frame: number, bypass = false) {
  if (frame || live.window?.background !== 0) return setWindow({ frame }, live, bypass)
  live = { ...live, window: { ...live.window, frame: 0, background: 1 }, unframed: bypass,
    lastFrame: live.window.frame || equalizer.frame, restoreRoom: bypass && !bodyEffect(live.treatment) }
  revise(store.getSnapshot().camLook)
}

export function cycleStageFrame(direction: 1 | -1 = 1) {
  const count = stageFrames.length
  let frame = ((live.window?.frame ?? 0) + direction + count) % count
  if (frame === 0 && person(store.getSnapshot().camLook, requested, live) === 'full') frame = direction === 1 ? 1 : count - 1
  liveFrame(frame)
}

export function toggleStageFrame() {
  const look = store.getSnapshot().camLook
  const bare = djLook(look) || bareCustom(look, requested)
  if (live.restoreRoom) return requestRoom(live.lastFrame)
  if (live.window || (bare && !live.shape)) {
    const bypass = !!live.window && (!!live.window.frame || person(look, requested, live) === 'full')
    liveFrame(bypass ? 0 : live.lastFrame ?? 1, bypass)
    return
  }
  live = { ...live, unframed: !live.unframed }
  revise(look)
}

// The outgoing texture belongs to the lit plate until the new revision commits.
function replaceImage(next: WebGLTexture | null) {
  if (image && image !== appliedImage) gl.deleteTexture(image)
  image = next
}

export async function loadCamImage(file: File) {
  const token = ++imageRequest, start = revision
  const current = () => token === imageRequest && revision === start
  const result = await readStill(file, current)
  if (!current()) {
    if (result && typeof result !== 'string') gl.deleteTexture(result)
    return token === imageRequest ? 'Кадр изменился. Выберите картинку ещё раз.' : undefined
  }
  if (!result || typeof result === 'string') return result
  replaceImage(result)
  setWindow({ background: camBackgrounds.length })
  return ''
}

export function clearCamImage() {
  imageRequest++
  replaceImage(null)
  if (live.window?.background === camBackgrounds.length) setWindow({ background: 1 })
}

if (typeof document !== 'undefined') stage.addEventListener('webglcontextlost', () => {
  imageRequest++
  image = appliedImage = null // app.ts reloads the whole runtime on loss
})

// Only the picker and K4 are filtered. Cutout and saved looks keep their original shader IDs.
const visibleBackgrounds: readonly number[] = [0, 4, 5, 7, 8, 9]
export const camBackgroundIds = () => image ? [...visibleBackgrounds, camBackgrounds.length] : visibleBackgrounds

const backgroundCount = () => camBackgrounds.length + Number(!!image)
export function setCamBackground(background: number) {
  if (!Number.isInteger(background) || background < 0 || background >= backgroundCount()) return
  if (background === 0 && live.unframed && live.window) return requestRoom()
  if (background !== live.window?.background || live.restoreRoom) setWindow({ background })
}

function requestRoom(frame = live.window?.frame) {
  setWindow({ frame: frame || equalizer.frame, background: 0 })
}

export function cycleCamBackground(direction: 1 | -1 = 1) {
  const ids = camBackgroundIds()
  const current = live.window?.background ?? Number(store.getSnapshot().camLook === 'cutout')
  const background = direction === 1
    ? ids.find(id => id > current) ?? ids[0]
    : ids.findLast(id => id < current) ?? ids[ids.length - 1]
  if (background === 0) requestRoom()
  else setWindow({ background })
}

export function toggleCamCutout() {
  const look = store.getSnapshot().camLook
  const showRoom = person(look, requested, live) === 'cut'
  if (showRoom && bodyEffect(live.treatment)) live = { ...live, parked: live.treatment, treatment: 'normal' }
  if (live.window || (djLook(look) && !live.shape)) {
    if (showRoom) return requestRoom()
    const cut = live.lastCut ?? 1
    setWindow({ background: cut < backgroundCount() ? cut : 1 })
    return
  }
  const savedRoom = person(look, requested, original) === 'full'
  live = { ...live, background: showRoom === savedRoom ? undefined : showRoom ? 'camera' : 'scene',
    treatment: showRoom ? live.treatment : live.parked ?? live.treatment, parked: showRoom ? live.parked : undefined }
  revise(look)
}

export function toggleStageRim() {
  if (live.window?.frame) setWindow({ rim: !live.window.rim })
}

// Unlike selecting the frameless aperture, this also clears the corner, treatment and backdrop.
export function clearStageFrame() {
  setWindow({ frame: 0, background: 0 }, original)
}

export function setCamTreatment(id: Treatment) {
  if (id === live.treatment || !Object.hasOwn(camTreatments, id)) return
  live = { ...live, treatment: id, parked: undefined, restoreRoom: live.restoreRoom && !bodyEffect(id) }
  revise(store.getSnapshot().camLook)
}

export function cycleCamTreatment(direction: 1 | -1 = 1) {
  setCamTreatment(treatments[(treatments.indexOf(live.treatment) + direction + treatments.length) % treatments.length])
}

export function cycleCamPosition() {
  const { effective, look } = frameStatus()
  const current = live.position ?? positionOf(effective)
  live = { ...live, position: (current + 1) % corners.length }
  revise(look)
}

export function setCamLook(name: string) {
  const camLook = known(name)
  const same = camLook === store.getSnapshot().camLook
  if (same && !overridden()) return
  live = initialLive(camLook)
  revise(camLook)
  if (same) return
  store.patch({ camLook })
  saveCameraSetting(LOOK_KEY, camLook)
}

export function setFrame(patch: Partial<FrameSettings>) {
  const next = validate({ ...requested, ...patch })
  const same = sameFrame(next, requested)
  const reset = overridden()
  if (same && !reset) return
  const name = store.getSnapshot().camLook
  live = initialLive(name)
  requested = next
  if (reset || name === 'custom') revise(name)
  if (!same) saveCameraSetting(FRAME_KEY, JSON.stringify(next))
}

type LookFx = { glitch: boolean; invert: boolean }
type Snapshot = LookFx & {
  camOverlay: boolean; camLook: string; frame: FrameSettings
  position: number | null; shape: FrameSettings['shape'] | null; treatment: Treatment
  window: { frame: number; background: number | 'image'; rim: boolean } | null
  mask: ReturnType<typeof masks.snapshot>
}

function readSnapshot(raw: string) {
  let s: Snapshot
  try { s = JSON.parse(raw) } catch { return }
  if (!s || Object.keys(s).length !== 10 || typeof s.camOverlay !== 'boolean' ||
      typeof s.camLook !== 'string' || known(s.camLook) !== s.camLook ||
      typeof s.glitch !== 'boolean' || typeof s.invert !== 'boolean' || !masks.validSnapshot(s.mask) ||
      !treatments.includes(s.treatment) || (s.shape !== null && !shapeNames.includes(s.shape))) return
  const index = (n: number, count: number) => Number.isInteger(n) && n >= 0 && n < count
  if (s.position !== null && !index(s.position, corners.length)) return
  const w = s.window
  if (w !== null && (!w || s.shape !== null || Object.keys(w).length !== 3 || !index(w.frame, stageFrames.length) ||
      typeof w.rim !== 'boolean' || (w.background !== 'image' && !index(w.background, camBackgrounds.length)))) return
  const frame = validate(s.frame, true)
  // A valid all-defaults frame gets its own copy. The singleton signals a validation failure.
  if (frame !== defaults) return { ...s, frame }
}

export function saveLook({ glitch, invert }: LookFx) {
  const { camOverlay, camLook } = store.getSnapshot()
  const { position = null, shape = null, treatment, window } = visibleLive()
  // Preserve the adaptive DJ pair across pad 5. Other switched looks need an editable v1 crop.
  const look = djLook(camLook) ? (person(camLook, requested, live) === 'full' ? 'DJ' : 'cutout') : camLook
  const custom = !window && (live.unframed || (live.background && !djLook(camLook)))
  const frame = custom ? layout(camLook, requested, live, stage.width / stage.height) : requested
  const raw = JSON.stringify({
    camOverlay, camLook: custom ? 'custom' : look, frame, position: custom ? null : position,
    shape: custom ? null : shape, treatment, mask: masks.snapshot(), glitch, invert,
    window: window ? { ...window, background: window.background === camBackgrounds.length ? 'image' : window.background } : null,
  } satisfies Snapshot)
  if (!readSnapshot(raw)) return 'Не удалось сохранить снимок. Проверьте настройки.'
  saveCameraSetting(SNAPSHOT_KEY, raw)
  return readCameraSetting(SNAPSHOT_KEY) === raw ? 'Снимок сохранён' : 'Снимок не сохранён. Проверьте доступ к хранилищу.'
}

export function recallLook() {
  const raw = readCameraSetting(SNAPSHOT_KEY)
  if (!raw) return { status: 'Нет сохранённого снимка' }
  const s = readSnapshot(raw)
  if (!s) return { status: 'Снимок повреждён. Сохраните новый.' }
  const { camLook, camOverlay, window, mask, glitch, invert } = s
  const missing = window?.background === 'image' && !image
  const imageBackground = image ? camBackgrounds.length : 1
  // One request, including the live overrides that individual inspector edits would clear.
  requested = s.frame
  live = {
    position: s.position ?? undefined, shape: s.shape ?? undefined, treatment: s.treatment,
    window: window ? { ...window, background: window.background === 'image' ? imageBackground : window.background }
      : s.shape ? undefined : initialLive(camLook).window,
  }
  revise(camLook)
  masks.restore(mask)
  store.patch({ camLook, camOverlay })
  saveCameraSetting(FRAME_KEY, JSON.stringify(requested))
  saveCameraSetting(LOOK_KEY, camLook)
  saveCameraSetting(ON_KEY, camOverlay ? '1' : '0')
  const status = missing ? 'Снимок применён. Картинка не загружена, фон — сцена.' : 'Снимок применён'
  return { status, fx: { glitch, invert }, seconds: mask.seconds }
}

let sw: Switch = { k: 0, shown: FIRST, held: false, started: -Infinity, dir: 0 }
let drawn = false // the engine's slot is set
let veto = false
let continuous = false, frameOnly = false
let drawTime = 0, drawGate = { last: -Infinity }
let cameraFrame = -1
const sceneCamera = () => cameraFrame === engineFrame()
let appliedSource = clipStatus()
const ready = (mode: OverlayLook['person'], s: ReturnType<typeof clipStatus>) =>
  mode === 'off' || (mode === 'cut' ? s.maskReady : s.videoReady)

/** Charge once, even if a hidden picture or a lost source is back before the next render. */
export function checkPicture(t: number, gate = { last: sw.started }) {
  if (!sw.k && !sw.dir) {
    frameOnly = veto = false
    return
  }
  const s = clipStatus()
  const mode = person(sw.shown, applied)
  const source = s.generation !== appliedSource.generation
  const warm = source && s.take === s.generation && s.videoReady
  const changed = mode !== 'off' && (s.visibility !== appliedSource.visibility ||
    (!warm && (source || ((mode === 'cut' || frameOnly) && s.epoch !== appliedSource.epoch))))
  if (warm && !changed) appliedSource = s // the take already charged the gate for this checked whole picture
  const state = store.getSnapshot()
  if (continuous && sw.k && sw.dir !== -1 && !changed && !sceneCamera() &&
      state.camOverlay && !state.editor && !state.shader && cam.live && cam.video) {
    // Coalesce rapid turns across body effects before a single frame has seen the cutout.
    if (veto && person(state.camLook, requested, live) === 'full') veto = false
    // ALIGN skips uploads while a mask is in flight. A warm input can keep the frame, never its old pixels.
    const feed = s.videoReady || s.maskReady || (s.rawId > 0 && (s.rawAgeMs < 250 || state.angles[state.camAir]?.state === 'warm'))
    const waiting = mode === 'cut' && (warm || (!s.maskReady && revision !== appliedRevision))
    if (feed && (frameOnly || veto || waiting)) {
      if (!frameOnly && sw.held) demandPair(true, true) // a late take can send its first mask before the next hold()
      frameOnly = true
      veto = false
      appliedSource = s
      return
    }
  }
  if (veto || frameOnly || changed || (warm && mode === 'cut') || !ready(mode, s)) {
    frameOnly = false
    sw = { ...sw, k: 0, dir: 0, started: Math.max(t, sw.started) }
    gate.last = Math.max(t, gate.last)
    if (drawn) setStageOverlay(null)
    drawn = false
  }
  veto = false
}

// Both branches draw before the engine tests its stage slot. Cut immediately on either claim and keep
// the stamp through the next pre-render tick so a long camera scene never reopens a mask lease.
users.onStageCamera(() => {
  cameraFrame = engineFrame()
  if (sw.k || sw.dir) {
    veto = true
    checkPicture(drawTime, drawGate)
  }
  if (sw.held) {
    hold(false)
    sw.held = false
  }
})

function plate(uRes: number[], scene: WebGLTexture) {
  checkPicture(drawTime, drawGate)
  if (!sw.k) return copy({ uSrc: scene, uRes })
  timed(camPlateMs, () => {
    shownAspect = liveAspect()
    let preset = djLook(sw.shown) ? undefined : LOOKS[sw.shown]
    if (preset && appliedLive.background) preset = { ...preset, backdrop: LOOKS.cutout.backdrop,
      person: appliedLive.background === 'camera' ? 'full' : 'cut' }
    if (preset && appliedLive.unframed) preset = { ...preset, line: LOOKS.cutout.line, backdrop: LOOKS.cutout.backdrop }
    if (preset && !moved(appliedLive) && !appliedLive.unframed) drawPlate(preset, sw.k, uRes, scene, appliedLive.treatment)
    else drawFramed(layout(sw.shown, applied, appliedLive, uRes[0] / uRes[1]), sw.k, uRes, scene, appliedLive, preset)
  })
}

/** Demand segmentation before testing readiness. Keep the old lease until its last lit frame. */
export function camOverlayFrame(t: number, gate = { last: sw.started }, hide = false, admit?: () => boolean) {
  if (!info) return
  const s = store.getSnapshot()
  const on = s.camOverlay && !hide && !s.editor && !s.shader && !sceneCamera()
  continuous = on && !!admit
  checkPicture(t, gate)
  const mode = person(s.camLook, requested, live)
  const need = () => cam.live && cam.video && ((on && (mode === 'cut' || frameOnly)) ||
    ((sw.k > 0 || sw.dir !== 0) && person(sw.shown, applied) === 'cut'))
  const held = need()
  hold(held)
  const status = clipStatus()
  let applyNow = !sw.k && !sw.dir
  // An edit keeps the approved plate lit, including during the original show ramp.
  const pending = continuous && !applyNow && (frameOnly || revision !== appliedRevision)
  sw = stepSwitch(sw, {
    on: on && (pending || applyNow || revision === appliedRevision),
    pick: pending ? sw.shown : s.camLook, editing: false, picture: pending || ready(mode, status),
  }, t, gate)
  // A matching pair can still be empty or held. A visible frame edit can spend its own onset.
  const waiting = frameOnly && mode === 'cut' && !status.subjectReady
  const canApply = waiting ? decorationChanged(status.maskReady) : ready(mode, status)
  if (pending && sw.k === 1 && !sw.dir && canApply && t - gate.last >= GAP && admit?.()) {
    sw.started = gate.last = t
    sw.shown = s.camLook
    applyNow = true
  }
  if (applyNow || (!sw.k && !sw.dir)) {
    appliedSource = status
    applied = requested
    appliedLive = visibleLive()
    if (appliedImage && appliedImage !== image) gl.deleteTexture(appliedImage)
    appliedImage = appliedLive.window?.background === camBackgrounds.length ? image : null
    appliedRevision = revision
    frameOnly = waiting
  }
  sw.held = need()
  if (held !== sw.held) hold(sw.held)
  drawTime = t
  drawGate = gate
  if (drawn === (sw.k > 0)) return
  drawn = sw.k > 0
  setStageOverlay(drawn ? plate : null)
}
export function camOverlayStatus(suppressed: boolean) {
  const { camOverlay: manual, camLook } = store.getSnapshot()
  return { manual, suppressed: suppressed || sceneCamera(), visible: drawn, opacity: sw.k, ready: !!info && ready(person(camLook, requested, live), clipStatus()) }
}
/** Some part of the overlay is on the stage: the slot is set (the AI still waits for false, _response_f). */
export const camOverlayDrawn = () => drawn
/** The switch as is: overlay-runner's meter G reads its exact `started` and `dir` (plan_reaction_hotkeys S0.3, N1). */
export const camOverlaySwitch = () => sw
/** `fn` inside the first animation frame in which `drawn()` is false; until then `raf` asks for the next one (§R3 layer
 *  2, _response_f: Shader.tsx still() copies the stage in that callback, so the AI never gets the overlay; its in3s ends
 *  the wait). ponytail: a wait in3s gave up on keeps one check per frame until the overlay is off, then copies once for
 *  no one; give it a deadline if such waits ever pile up. */
export function whenOverlayOff(drawn: () => boolean, raf: (cb: () => void) => void, fn: () => void) {
  const frame = () => (drawn() ? raf(frame) : fn())
  raf(frame)
}
