// A live scene (design E1–E3, E5, Variant A): renders a SceneDoc into a target every frame, outside React. Per layer the
// generator draws (at size × res), then each effect reads the previous texture as `inputImage`, ping-ponging the two
// engine temps (a post scene: the float `tmpF`); an ISF file runs its PASSES through its own TARGETs; a pasted
// Shadertoy (`toy/…`) is a generator. Each layer is composited onto `acc` with its blend and opacity, except the fast
// path: a bottom layer at normal, opacity 1, res 1 draws straight into `acc`, unless its generator writes straight alpha
// (native/model, LR-7).
// Every layer runs its own clock (`speed`). Bindings write the nodes' uniforms and the layers' opacity/speed per frame.
// The panel (design E6) edits the current scene through `panel`: values and bindings in place, structure by the same one
// op on the built layers (every other node keeps running), each with its inverse recorded for undo (design S3); it saves
// into the library (E4), where `live` finds every scene.
import { bindFramebufferInfo, createTexture, type ProgramInfo } from 'twgl.js'
import { ctx } from '../audio/input'
import type { PresetId } from '../audio/presets'
import type { AudioSettings } from '../audio/settings'
import { analysis, bindable, gain, idle, level, pointBits, type Binding, type BindState, type Sources } from '../bind'
import { cam } from '../camera/camera'
import { sceneCamera } from '../camera/sceneTone'
import * as users from '../camera/users' // users.use(): a bare use() reads as React's hook to the rules-of-hooks lint
import { CODE_MAX, defaults, LAYERS_MAX, legacySlits, type Blend, type Clip, type LayerDoc, type MaskMode, type NodeDoc, type SceneDoc, type SceneId, type Xf } from '../doc'
import * as edit from '../edit'
import { tiles } from '../editor/tiles'
import type { FrameInput, ManualDrop } from '../frame'
import { catalog, lib, toyDef, transitions } from '../fx/catalog'
import { pairsByTarget, sizeExpr } from '../fx/isf'
import { donorChain, pushTrail, SYN_BIND, synClock, synValue, TRAIL } from '../fx/syn'
import { BUFFER_BYTES_MAX, bufferBytes, directive, readsCamera, readsPoints, resolveLink, splitToy, type ChannelSrc, type ToyPass } from '../fx/toy'
import type { EffectDef, Input, InputType, PassDef, ShaderDef, Value } from '../fx/types'
import { library } from '../library'
import { presetGuard, presetNode } from '../presetNode'
import { glideFrame, glideTo, savable, type Glide } from '../presets'
import type { ProgramClip } from '../programFrame'
import type { Cue } from '../setlist'
import { gpuOwner } from '../restore'
import { FRAME_SDF, frameUniforms } from '../scenes/frame'
import { beatClock, motion, Pattern, splitVoltageMotion } from '../scenes/liveMotion'
import { frameMusic } from '../scenes/musicTail'
import { masks } from '../scenes/stageMask'
import { store } from '../store'
import { edits } from '../undo'
import type { WorldControl } from '../world/native'
import { draftAssets, keysOf, retain, trackDraft } from '../world/session'
import { parseWorld, parseWorldEdit, type WorldSpec, type WorldInstance } from '../world/spec'
import type { WorldAssets } from '../worldAssets'
import { caps, sideLimit } from './caps'
import { audioTex, copy, draw, engineFrame, fullscreenProgram, gl, holdToy, program, programAsync, renderTarget, shotSize, temps, type Target } from './engine'
import { finish } from './finish'
import { drawGeo } from './geo'
import { newest } from './newest'
import { admitOnset, boundStep, limitFade, toyStep, type Chain, type FlashState } from './post'
import { straight, type Native, type NativeDef } from './scene'
import { orbitVP } from './view'

export { docs, type NodePath } from '../edit'

export const gpu = gpuOwner(() => gl.isContextLost())

export interface Live {
  readonly doc: SceneDoc; readonly errors: readonly string[]; render(f: FrameInput, s: Sources, acc: Target, clip?: ProgramClip): void; dispose(): void
  /** The panel, after it edited the doc: one input's live value at `p` (undefined: the default), in place; every
   *  binding compiled again. */
  set(p: edit.NodePath, input: string, v: Value | undefined): void; rebind(): void
  /** A preset's values (undefined: the default) onto node `p` over MORPH_S from the values on screen (presets.ts
   *  glideTo, between), from its next render; a `fade` input at once. A set() of one of them meanwhile takes it out. */
  glide(p: edit.NodePath, values: Readonly<Record<string, Value | undefined>>): void
  /** The panel, after edit.ts changed the doc's structure: the same one op on the built layers. Every other node and
   *  layer keeps its state and clock. addFx/addLayer build the doc's fx/layer at `at` (the last one without). */
  addFx(layer: number, at?: number): void; removeFx(layer: number, i: number): void; moveFx(layer: number, from: number, to: number): void
  setGen(layer: number): void; addLayer(at?: number): void; removeLayer(i: number): void; moveLayer(from: number, to: number): void
  /** The doc's post (the Look switch, GPU engine 2.8): its finish built again, or none; the layers keep running. */
  setPost(): void
  setBlend(layer: number, b: Blend): void
  /** camera CP1: the layer's mask; none → a mode takes the layer's camera user, a mode → none releases it. */
  setMask(layer: number, m: MaskMode | undefined): void
  /** The show composition: the layer's frame clip (the scene's first native/frame layer); undefined: none. */
  setClip(layer: number, c: Clip | undefined): void
  /** The doc's xf (GPU engine 4.5) onto the layer: all four keys, or none (render() reads all or none); every binding
   *  compiled again, since x … rot bind only on a layer with one. */
  setXf(layer: number): void
  /** Preview only (design S2), never saved: a muted layer draws nothing. */
  mute(layer: number, on: boolean): void
  /** G's eye (GPU engine 7.3, design C4), never saved: while set, the output pass of the toy at `p` draws a copy of its
   *  buffer `buffer` (A–D) instead, clamped to 0..1 with alpha 1, so it reaches the stage only as that node's output,
   *  through the limiter its picture passes (the node limiter in a legacy scene, the scene limiter in a post scene).
   *  None, or a buffer the code lacks: the picture. */
  preview(p?: edit.NodePath, buffer?: string): void
  /** The AI's still (GPU engine 10.5, design C4): at the next render, layer `layer`'s picture (before its composite),
   *  or buffer `buffer` (A–D) of its generator, drawn into a private w×h target as the preview draws it (clamped to
   *  0..1, alpha 1) and read back: RGBA rows top down. Null when that layer drew nothing that frame (muted, failed,
   *  hidden, none) or has no such buffer, or a newer still took its place. Never on the stage; no state changes.
   *  ponytail: a sync readPixels after that frame (one GPU wait per still); a pixel-pack buffer behind a fence
   *  (tiles.ts read()) if a still ever shows as a late frame. */
  still(layer: number, buffer: string | undefined, w: number, h: number): Promise<ImageData | null>
  /** A bound input's last evaluated value (`key`: `name`, or `name.i` for one component); undefined when unbound. */
  read(p: edit.NodePath, key: string): number | undefined
  world(layer: number): WorldControl | undefined
  loadingWorld(): boolean
  /** GPU3D N7: every layer's generator is hidden (native/model loading, native/camera without a picture), so a render
   *  draws black. The tile bake waits on it. */
  hidden(): boolean
  /** The frames its limiters held back (k < 1): its nodes' toy limiters, a post scene's scene limiter (M3, `stats`).
   *  Counted up to PAGE_AGE frames (½ s) late (readK). */
  readonly limited: number
}

/** A built node: a native, or a shader program and its passes; `u` holds its values (+ the ISF uniforms). The passes
 *  naming one TARGET share a read/write pair, swapped after each of them draws (design E2): a PERSISTENT one reads its
 *  last frame, a later pass what the previous one wrote, and no pass samples the texture it draws into. `w`/`h`: the
 *  size the targets were fitted for. `frames`: a shader's FRAMEINDEX, its own draws so far (0 on its first). `images`:
 *  a synScene's IMAGES textures as they load (null: a native, or freed, when a later load deletes its own); its
 *  syn_LevelTrail texture is one of them, `trail` its texels and level states. A toy pass (design A2) has its own
 *  program `info` where its `fs` differs from the def's, and binds `ch` to iChannel0-3. `toy`: a toy's passes
 *  (fx/toy.ts), for resize()'s byte cap; `over`: above it at the current size, so the node draws black. `links`: the
 *  `layer:<name>` sources its passes read (GPU engine 4.4); `told`: the link sources it warned about (once each).
 *  `release` (5.1): gives back the camera user of a toy that reads `camera` or `mask` and the points claim of one that
 *  reads `hands` or `face` (tracking S4.3; none on a tile), idempotent. */
interface Node { pattern?: Pattern; def: EffectDef; native?: Native; info?: ProgramInfo; u: Record<string, unknown>; events: string[]; passes: { p: PassDef; pair: Target[] | null; info?: ProgramInfo; ch?: readonly ChannelSrc[] }[]; w: number; h: number; frames: number; images: WebGLTexture[] | null; trail?: { t: WebGLTexture; bytes: Uint8Array; states: BindState[] }; lim?: Limiter; toy?: readonly ToyPass[]; over?: boolean; links?: readonly ChannelSrc[]; told?: Set<ChannelSrc>; release?: () => void }
/** A built layer: its nodes (a null one blacks the layer out), its live opacity/speed and xf (bindable) and res, its
 *  clock, the reused FrameInput copy a native reads, its own target once `res` < 1, and the editor's mute (black too).
 *  `mask` (camera CP1): the doc's; `release` gives back the camera user a masked layer holds (K-3), idempotent. `clip`:
 *  the doc's. `v.x` … `v.rot`: the doc's xf (GPU engine 4.2), absent without one. `keep` (GPU engine 4.4, design C8 b):
 *  a `layer:<name>` link above reads it this frame, so its last node draws into its own `kept` target (made at first
 *  use, float in a post scene); `out`: its picture this frame, what that link binds (null: none, or not drawn). */
interface Layer { blend: Blend; mask?: MaskMode; clip?: Clip; release: () => void; nodes: (Node | null)[]; v: { opacity: number; speed: number; res: number } & Partial<Xf>; t: number; layerTime: number; f: FrameInput; small: Target | null; muted: boolean; keep: boolean; kept: Target | null; out: WebGLTexture | null }
/** `y`: the value it evaluated last (Live.read). `donor`: a SYN input's donor chain (fx/syn.ts donorChain; none on a
 *  tile), mixed in by `src.donorMix` (post.ts boundStep). `rest`: its stored value (the slider's, as a number), what
 *  it reads with the analysis off; a SYN level's is its binding's idle value (bind.ts idle). */
interface Bound { u: Record<string, unknown>; name: string; i: number; type: InputType; b: Binding; state: BindState; flash?: FlashState; donor?: Chain; y?: number; rest: number; drop?: StockDrop }
interface StockDrop {
  kind: 'level' | 'open' | 'climax' | 'accent' | 'reset'
  zero: number
  held?: number
  manual?: Chain & { flash?: FlashState; donor?: Chain }
}

// Native motion controllers and Split Voltage own their inputs. The two rigs below
// expose steady geometry separately from a short, flash-gated white accent.
function stockDrop(ref: string, name: string, type: InputType, b: Binding, flash?: FlashState): StockDrop | undefined {
  if (b.source !== 'drop' || b.clock || type === 'event') return
  if (ref === 'native/lasers' && name === 'climax') return { kind: 'climax', zero: idle(b) }
  if ((ref === 'native/isobars' || ref === 'own/laser-grid') && name === 'burst') return { kind: 'open', zero: idle(b) }
  if (ref === 'own/split-voltage' && name === 'surge') return
  if (ref !== 'layer' && !/^(own|isf|syn|toy)\//.test(ref)) return
  const bang = ref.startsWith('syn/') && ['anger_shake', 'jump_forward', 'manual_animation', 'pulser'].includes(name)
  const accent = bang || (flash && !(ref === 'own/bloom' && name === 'level'))
  return { kind: name === 'reset' ? 'reset' : accent ? 'accent' : 'level', zero: idle(b) }
}

function dropVisible(x: Bound, d: StockDrop, y: number) {
  if (x.flash && !y) return false
  if (d.kind === 'climax') return y >= .5
  if (x.type === 'bool') return (y >= .5) !== (d.zero >= .5)
  if (x.type === 'long') return Math.round(y) !== Math.round(d.zero)
  // Ignore less than one part in 1024 of the authored range in a one-pole tail.
  return Math.abs(y - d.zero) > Math.abs(x.b.max - x.b.min) / 1024
}

function stockValue(x: Bound, d: StockDrop, h: ManualDrop | undefined, s: Sources, w: number, onsets: number[], f: FrameInput, start: boolean, reset: boolean) {
  if (reset || !h || start) {
    d.held = d.manual = undefined
    if (d.kind === 'open') x.u.vjOpen = 0
    if (reset) {
      x.state = { y: 0 }
      if (x.flash) x.flash = { prev: 0, blocked: false }
      if (x.donor) x.donor.state = { y: 0 }
    }
  }
  // A private chain buys the onset once, preserves Off's frozen state, and later
  // releases from the accepted value using the original mapping, even in reverse.
  if (start) d.manual = { b: x.b, state: { y: 0 }, flash: x.flash && { prev: 0, blocked: false },
    donor: x.donor && { b: x.donor.b, state: { y: 0 } } }
  if (h?.action === 'release') {
    d.held = undefined
    if (d.kind === 'climax') d.manual = undefined
  }
  const chain = d.manual ?? x
  const off = analysis.off && !d.manual
  const y = d.held !== undefined && d.kind !== 'open' ? d.held : boundStep(chain, s, w, onsets, f.dt, f.time, off)
  const visible = !off && dropVisible(x, d, y)
  if (d.kind === 'reset') {
    // A feedback wipe lasts one draw. Its smoothing tail only rearms the edge.
    const fire = visible && !chain.state.held
    if (!off) chain.state.held = visible
    if (h && fire) h.busy = true
    d.manual = undefined
    return fire || off ? y : d.zero
  }
  if (start && visible && d.kind !== 'accent') d.held = y
  if (d.kind === 'open') {
    const tail = x.b.release > 0 ? Number(x.u.vjOpen ?? 0) * Math.exp(-f.dt / x.b.release) : 0
    x.u.vjOpen = d.held ?? Math.max(y, tail)
  }
  if (h && d.held !== undefined) h.active = true
  const busy = visible || (d.kind === 'open' && dropVisible(x, d, Number(x.u.vjOpen)))
  if (h && busy) h.busy = true
  if (!busy) d.manual = undefined
  return y
}
/** A stored value (or its component `i`) as a bound input's `rest`: a bool 0 / 1, anything else not a number 0. */
const rest = (v: unknown, i: number) => Number(i < 0 ? v : (v as number[])[i]) || 0
// bindable; x … rot only on a layer with an xf (without one: "layer: cannot bind x")
const LAYER_INPUTS: readonly Input[] = ['opacity', 'speed', 'x', 'y', 'scale', 'rot'].map((name) => ({ name, type: 'float' }))
/** The one flash budget: the allowed onsets' `f.time`s, oldest first, shared by every layer of every scene (both of a
 *  fade). ponytail: hidden layers and a fade's outgoing scene spend it too, and two flashes in one frame count twice;
 *  both stricter, harmless. */
export const flashOnsets: number[] = []

// A pad and the keyboard share one request. Measure its age on the same clock at both ends, even at 30 Hz.
let requested: { id: SceneId; at: number } | undefined
let gesture: { id: SceneId; time: number; level: number } | undefined
let incoming: SceneId | null = null, visit = 0
export const manualDrop = {
  get pending() { return !!requested },
  press(id: SceneId, at = performance.now()) { requested ??= { id, at } },
  discard() { requested = undefined },
  cancel() { requested = gesture = undefined; visit++ },
  frame(id: SceneId | null, time: number, { mute, sens }: Pick<AudioSettings, 'mute' | 'sens'>, now = performance.now()) {
    if (id !== incoming) {
      incoming = id
      visit++
    }
    const request = requested
    requested = undefined
    gesture = undefined
    if (!request || !id || request.id !== id || now < request.at || now - request.at > 250) return
    const level = gain({ drop: 1 }, { mute, sens }).drop
    if (level > 0) gesture = { id, time, level }
  },
}

const SIZE = new Float32Array(2) // the shots' size: `inputImage`'s, even from a gen drawn at res < 1 (it is upscaled)
const IRES = new Float32Array([0, 0, 1]) // a toy's iResolution: RENDERSIZE, z = 1 (Shadertoy's pixel aspect)
const RS = IRES.subarray(0, 2) // RENDERSIZE: the size of the target each pass draws into, set before its draw
const DATE = new Float32Array(4)
const IDATE = new Float32Array(4) // a toy's iDate, as Shadertoy's: year, month from 0, day, seconds with ms
const AUDIO_SIZE = [512, 1] // the engine's audio textures
const MAX_SIZE = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
const PARALLEL = !!gl.getExtension('KHR_parallel_shader_compile') // warm() compiles off the main thread
// A toy's fixed uniforms (design E5); iMouse stays 0 (GL zero-fills uniforms). iChannel0 is the audio (row 0 FFT, row 1
// waveform); iChannel1–3 share one 256² RGBA noise texture, mipmapped and repeating as Shadertoy's. `_ps`: a `// @points`
// pass's largest gl_PointSize (fx/glsl.ts pointMain), this GPU's. `iCamXf`: the app's camera fit, cam.xf (camera/xf.ts:
// camUv = stageUv · xy + zw, stage y down), live; fx/lib/camera.glsl and fx/lib/points.glsl declare it (once: VJW_CAM_XF),
// so only a code with either include reads it.
const noise = createTexture(gl, { width: 256, height: 256, src: Uint8Array.from({ length: 256 * 256 * 4 }, () => Math.random() * 256) })
const TOY = {
  iResolution: IRES, iDate: IDATE, iSampleRate: ctx.sampleRate, iChannel0: audioTex.toy, iChannel1: noise, iChannel2: noise, iChannel3: noise,
  iChannelResolution: [512, 2, 1, 256, 256, 1, 256, 256, 1, 256, 256, 1], _ps: caps.pointSize[1], iCamXf: cam.xf,
}
const CH = ['iChannel0', 'iChannel1', 'iChannel2', 'iChannel3']
const TOY_CH: readonly ChannelSrc[] = ['audio', 'noise', 'noise', 'noise'] // a toy pass without `// @channel` lines
const NONE: readonly ChannelSrc[] = [] // a node without links
const black = createTexture(gl, { width: 1, height: 1, src: new Uint8Array(4) }) // a synScene's media stub, and its IMAGES until they load
/** A synScene IMAGES file (fx/syn.ts) as a texture: decoded off the main thread, upright (ISF's), repeating, mipmapped
 *  (Shadertoy's defaults: ⚠️ the donor's are not on file). `url`: under public/, from the app's base (a sub-path build). */
async function image(url: string, id: SceneId, node: Node) {
  const r = await fetch(import.meta.env.BASE_URL + url.slice(1), { signal: gpu.signal })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none' }) // WebGL ignores UNPACK_* for a bitmap
  try {
    if (!node.images || gpu.ended()) return
    return gpu.run(id, () => createTexture(gl, { src: bmp, wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR }))
  } finally { bmp.close() }
}
/** A pasted Shadertoy node's def, from its inline code (design E5); other refs are the catalog's. */
const toyOf = (n: NodeDoc) => (n.ref.startsWith('toy/') ? toyDef(n) : undefined)
/** A toy pass's compile log, its line numbers counted in the code (`prefixLines` off; a multipass toy's `#line`s count
 *  them already) and `pass` (a multipass toy's) written where GL writes the source string: `ERROR: B:12: …` (glsl.ts
 *  toyErrors). `type`: the stage that holds the code (a geometry pass's is its vertex stage). Compiles the shader
 *  again: on a failure only. */
function toyLog(src: string, type: GLenum, prefixLines: number, pass?: string) {
  const sh = gl.createShader(type)!
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  const log = gl.getShaderInfoLog(sh)?.trim() || 'failed to link'
  gl.deleteShader(sh)
  return log.replace(/(ERROR|WARNING): (\d+):(\d+)/g, (_, k: string, s: string, n: string) => `${k}: ${pass ?? s}:${Number(n) - prefixLines}`)
}
/** A toy node's passes (fx/toy.ts) once it can play at `size`, every pass compiled into program()'s cache; else why not:
 *  its issues (as ERROR lines: the shader editor lists them by line), an `f32` buffer on a GPU without RGBA32F targets,
 *  its buffers above BUFFER_BYTES_MAX (both refused before any allocation), or the first failing pass's compile log. A
 *  geometry pass's log is its vertex stage's, named `points` / `lines` (one of each per code). A code of geometry
 *  passes only plays: run() clears its output first. `gen`: a generator's, where a channel reading `input` (the node
 *  before) is an issue at its line (design A6: input is for a toy in a layer's effects). `compile` false: the checks
 *  alone, nothing compiled (setToy's, before its passes compile off the main thread). */
function toyPasses(n: NodeDoc, size: readonly [number, number], gen = false, compile = true): readonly ToyPass[] | string {
  const def = toyDef(n), { passes, issues } = splitToy(n.code ?? '', lib)
  if (gen && passes.some((p) => p.channels.includes('input'))) {
    const lines = (n.code ?? '').split('\n')
    const i = lines.findIndex((s) => {
      const d = directive(s)
      return typeof d === 'object' && d.kind === 'channel' && d.src === 'input'
    })
    issues.push({ line: i + 1, msg: `"${lines[i].trim()}": input is the node before, and a generator has none (put this shader in a layer's effects)` })
  }
  if (issues.length) return issues.map((x) => `ERROR: ${x.pass ?? 0}:${x.line ?? 0}: ${x.msg}`).join('\n')
  if (!caps.f32 && passes.some((p) => p.f32)) return 'this GPU has no 32-bit float targets'
  const side = sideLimit(passes)
  if (side) return side
  const bytes = bufferBytes(passes, size)
  if (bytes > BUFFER_BYTES_MAX) return `the buffers need ${bytes} bytes at ${size.join('x')}: a shader holds at most ${BUFFER_BYTES_MAX}`
  const bad = compile && def.passes.find((p) => !program(p.vs ?? def.vs, p.fs ?? def.fs, true))
  if (!bad) return passes
  const geo = bad.draw?.mode
  return geo ? toyLog(bad.vs ?? def.vs, gl.VERTEX_SHADER, def.prefixLines, geo) : toyLog(bad.fs ?? def.fs, gl.FRAGMENT_SHADER, def.prefixLines, def.passes.length > 1 ? (bad.target ?? 'image') : undefined)
}
/** A Shadertoy node for this code once every pass compiles (toyPasses), else why not: too long, or toyPasses' reason.
 *  Its programs go to the bounded toy cache (engine.ts, GPU engine 9.2). ponytail: toyDef's def (strings, no GPU
 *  memory) stays memoised for the session, one per code; bound it as the programs are if a long session weighs.
 *  `compile` false: the node once its checks pass, nothing compiled (toyPasses). */
function toyNode(code: string, credit: string, compile = true): NodeDoc | string {
  if (code.length > CODE_MAX) return `${code.length} chars: a shader holds at most ${CODE_MAX}`
  const gen: NodeDoc = { ref: `toy/${crypto.randomUUID()}`, code, credit }
  const why = toyPasses(gen, shotSize(), true, compile) // compiled into the cache, where node() finds it
  return typeof why === 'string' ? why : gen
}
/** The AI's scene.check, step 6 (GPU engine 10.2, design §5.4): toy node `n` as setToy runs it, short of the swap. Its
 *  checks first (refused code never compiles), then its passes compile off the main thread into the toy cache (9.1),
 *  then toyPasses again (each pass a cache hit; a failed one compiles again, for its log). Null when it would play,
 *  else why not, as toyPasses says it. Builds no node and draws nothing: no scene and no stage changes. `gen`: a layer's
 *  generator (no `input` channel). */
export async function checkToy(n: NodeDoc, gen: boolean) {
  const why = toyPasses(n, shotSize(), gen, false)
  if (typeof why === 'string') return why
  const def = toyDef(n)
  const id = store.getSnapshot().edited
  await gpu.run(id, () => Promise.allSettled(def.passes.map((p) => programAsync(p.vs ?? def.vs, p.fs ?? def.fs, true))))
  if (gpu.ended()) return 'GPU context lost'
  const log = gpu.run(id, () => toyPasses(n, shotSize(), gen))
  return typeof log === 'string' ? log : null
}
/** The shader editor's swaps (GPU engine 9.1): a lane per layer (newest.ts: a newer edit of that layer wins), and the
 *  ones in flight, which Save and Save as wait for. */
const lanes: ReturnType<typeof newest>[] = []
const swaps = new Set<Promise<unknown>>()
/** A FILTER mipmap target's levels from its level 0 (fx/syn.ts): after each draw into it, and after fit(). */
const mips = (t: Target) => {
  gl.bindTexture(gl.TEXTURE_2D, t.attachments[0])
  gl.generateMipmap(gl.TEXTURE_2D)
}
const free = (t: Target) => {
  gl.deleteFramebuffer(t.framebuffer)
  gl.deleteTexture(t.attachments[0])
}

// The toy flash limiter (post.ts toyLimit, its three lines on the GPU; no readback): a toy off a tile draws into its own
// mipmapped `raw`. LIMIT reads raw's top mip (the frame-mean colour) and the last output's mean (`state`, 1×1) and
// writes this frame's [mean, k]; MIX writes mix(the last output `hist`, raw, k) into the toy's target, which is then
// copied into `hist`. `t`: the last frame it ran, so a toy back on stage after a gap starts as drawn, not from a stale
// frame. ISF effects and the other natives are not touched: their light is gated at their ⚡ inputs. native/video is:
// a user's clip brings its own light (backlog 8). A vs3 native is while its look is above its stock light (S3d, Native
// hot()): `fade` (post.ts limitFade) 0 limits it, 1 is off (it draws straight into dst), in between FADE shows the limited
// frame (kept in hist for the next frame) mixed toward the frame as drawn. A post scene's scene limiter (GPU engine 2.4,
// design §7) is the same: the finish draws into its `raw`, limit() finishes it into the shot. `held`: its scene's count.
// A straight-alpha toy (`// @image alpha`, I-FL1) is measured as its layer's composite shows it: under every blend but
// mask its light is rgb × a (the composite premultiplies it: uPremul, GPU engine 4.4), so LIMIT reads `pm` (raw
// premultiplied, made at its first use), and a matte's is its alpha (LIMIT's uAlpha). ponytail: MIX still mixes rgb and alpha apart, so a
// limited frame's light is off the measured step by k(1 − k)·Δrgb·Δa (0 when only one of them moves); limit premultiplied
// data if a toy shows it.
interface Held { n: number }
interface Limiter { raw: Target; hist: Target; state: Target[]; t: number; fade: number; held: Held; pm?: Target }
const GAP = 0.25 // knob: s without a frame after which the limiter starts again from the toy as drawn
const LIMIT = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uRaw;
uniform sampler2D uState;
uniform float uStep;
uniform bool uFirst;
uniform bool uAlpha;
out vec4 o;
void main() {
  vec4 m = textureLod(uRaw, vec2(0.5), 99.0);
  float cur = uAlpha ? m.a : dot(m.rgb, vec3(0.2126, 0.7152, 0.0722)); // Rec. 709, as H2 reads the stage
  float prev = texelFetch(uState, ivec2(0), 0).r;
  float d = cur - prev;
  float k = uFirst || abs(d) <= uStep ? 1.0 : uStep / abs(d);
  o = vec4(prev + k * d, k, 0.0, 1.0);
}`)
const MIX = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uRaw;
uniform sampler2D uHist;
uniform sampler2D uState;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float k = texelFetch(uState, ivec2(0), 0).g;
  o = texelFetch(uRaw, p, 0);
  if (k < 1.0) o = mix(texelFetch(uHist, p, 0), o, k); // k is one value per frame: the usual frame skips the history read
}`)
const FADE = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uRaw;
uniform sampler2D uHist;
uniform float uFade;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  o = mix(texelFetch(uHist, p, 0), texelFetch(uRaw, p, 0), uFade);
}`)
/** A previewed buffer (Live.preview) as its node's output: stretched over the target, clamped to 0..1, opaque. */
const PEEK = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
out vec4 o;
void main() {
  o = vec4(clamp(texture(uSrc, gl_FragCoord.xy / uRes).rgb, 0.0, 1.0), 1.0);
}`)
const limiter = (held: Held, fade = 0): Limiter => ({ raw: renderTarget(false, false, { min: gl.LINEAR_MIPMAP_LINEAR }), hist: renderTarget(false, true), state: [renderTarget(true), renderTarget(true)], t: -Infinity, fade, held })
const freeLim = (m: Limiter) => [m.raw, m.hist, ...m.state, ...(m.pm ? [m.pm] : [])].forEach(free)
// `limited` without a stall (editor/tiles.ts read()/poll()): limit() reads its new state texel (LIMIT's [mean, k]) into
// the next slot of a pixel-pack page; a page full or PAGE_AGE frames old gets a fence, and countHeld() reads the pages the
// GPU got past, k < 1 a held frame. One getBufferSubData per page: it costs ≈ .3 ms of main thread on the M4 (post.mjs),
// so not one per limiter per frame. The state is RGBA16F (read as FLOAT), or RGBA8 without half-float targets (1 = 255).
const SLOTS = 64 // knob: k texels per page
const PAGE_AGE = 30 // knob: frames (engineFrame) a page stays open: the count's lag
const PX = caps.half ? 16 : 4 // bytes per texel read
const K = caps.half ? new Float32Array(4 * SLOTS) : new Uint8Array(4 * SLOTS)
const reads: { pbo: WebGLBuffer; sync: WebGLSync; held: Held[] }[] = []
const spare: WebGLBuffer[] = []
let page: { pbo: WebGLBuffer; held: Held[]; at: number } | null = null
function readK(held: Held) {
  if (reads.length > 8) return // ponytail: fences that never pass (a lost context) stop the count, not the frame
  if (!page) {
    let pbo = spare.pop()
    if (!pbo) {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, (pbo = gl.createBuffer()))
      gl.bufferData(gl.PIXEL_PACK_BUFFER, PX * SLOTS, gl.STREAM_READ)
    }
    page = { pbo, held: [], at: engineFrame() }
  }
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, page.pbo)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, caps.half ? gl.FLOAT : gl.UNSIGNED_BYTE, PX * page.held.length)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
  if (page.held.push(held) === SLOTS) fence()
}
function fence() {
  reads.push({ pbo: page!.pbo, held: page!.held, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! })
  page = null
}
function countHeld() {
  if (page && engineFrame() - page.at >= PAGE_AGE) fence()
  while (reads.length) {
    const r = reads[0]
    const st = gl.clientWaitSync(r.sync, 0, 0)
    if (st === gl.TIMEOUT_EXPIRED) return
    reads.shift()
    gl.deleteSync(r.sync)
    spare.push(r.pbo)
    if (st === gl.WAIT_FAILED) continue
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, K, 0, 4 * r.held.length)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    r.held.forEach((h, i) => K[4 * i + 1] < (caps.half ? 1 : 255) && h.n++)
  }
}
/** The limited toy into `dst`, from what it drew into `m.raw` (fitted to dst) this frame; `dt`, `time`: real s; `fade`:
 *  the share of the frame as drawn in dst (a vs3 look turning off, S3d). `seen`: a straight-alpha toy's light (I-FL1):
 *  'premul' rgb × a, 'alpha' its alpha; none: rgb. */
function limit(m: Limiter, dst: Target, dt: number, time: number, first: boolean, fade = 0, seen?: 'premul' | 'alpha') {
  first ||= time - m.t > GAP
  m.t = time
  mips(m.raw)
  let at = m.raw // LIMIT reads its top mip
  if (seen === 'premul') {
    at = m.pm ??= renderTarget(false, false, { min: gl.LINEAR_MIPMAP_LINEAR })
    at.fit(m.raw.width, m.raw.height)
    bindFramebufferInfo(gl, at)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ZERO, gl.ONE, gl.ZERO) // (rgb × a, a): every blending user sets its own factors
    copy({ uSrc: m.raw.attachments[0], uRes: [at.width, at.height] })
    gl.disable(gl.BLEND)
    mips(at)
  }
  const [s0, s1] = m.state
  bindFramebufferInfo(gl, s1)
  LIMIT({ uRaw: at.attachments[0], uState: s0.attachments[0], uStep: toyStep(dt), uFirst: first, uAlpha: seen === 'alpha' })
  readK(m.held) // s1 is bound
  m.hist.fit(dst.width, dst.height) // persistent: a resize resamples the last output
  bindFramebufferInfo(gl, dst)
  MIX({ uRaw: m.raw.attachments[0], uHist: m.hist.attachments[0], uState: s1.attachments[0] })
  bindFramebufferInfo(gl, m.hist)
  copy({ uSrc: dst.attachments[0], uRes: [dst.width, dst.height] })
  m.state.reverse()
  if (fade <= 0) return
  bindFramebufferInfo(gl, dst)
  FADE({ uRaw: m.raw.attachments[0], uHist: m.hist.attachments[0], uFade: fade })
}

// The layer composite (design E2): the shader pre-scales the source, fixed-function blending does the rest.
// difference/dodge are absent here: they need acc read and written at once, so they go through compositeDst. So does a
// post scene's screen (GPU engine 2.5, design RA7): over a float acc above 1, 1 − dst goes negative.
const BLENDS: Record<Exclude<Blend, 'difference' | 'dodge'>, [mode: number, sf: GLenum, df: GLenum]> = {
  normal: [0, gl.ONE, gl.ONE_MINUS_SRC_ALPHA], // alpha-over × opacity
  add: [1, gl.ONE, gl.ONE], // dst + op·src
  screen: [1, gl.ONE_MINUS_DST_COLOR, gl.ONE], // 1 − (1 − dst)(1 − op·src)
  multiply: [2, gl.DST_COLOR, gl.ZERO], // dst · mix(1, src, op)
  max: [3, gl.ONE, gl.ONE], // MAX(op·src, dst): the render sets the equation to MAX, then resets it to FUNC_ADD
  mask: [4, gl.DST_COLOR, gl.ZERO], // dst · mix(1, src.a, op), alpha too (GPU engine 4.2, design L131): a matte
}
// The layer mask (camera CP1, D4), in both composites: op × m (person) or × (1 − m) (background), m the feathered
// mask through cam.xf, sampled where scenes/camera.ts samples it (xf.ts's space, y down). So every blend runs at op = m
// and nothing darkens the feather twice. uMaskMode 0: op as it was (an unmasked scene renders the same bytes).
// The frame clip (the show composition) multiplies op the same way, by the inside of the scene's first native/frame
// layer (scenes/frame.ts frameIn) or 1 − it; uClip 0: none, or no frame layer.
// A layer's xf (GPU engine 4.2, design L130) places its picture: centre uPlace.xy in 0..1 of the target (y up), turned
// by uPlace.z rad ccw, scaled by uPlace.w, in height units (scenes/frame.ts FRAME_SDF's convention), so it keeps its
// aspect. placed() is where a px reads the layer, `w` the share of the px the layer covers (0 outside, antialiased over
// one px). Outside it the layer is absent: op 0, and a matte's alpha 0. The camera mask follows the picture; the frame
// clip stays on the stage (its frame is a layer of its own). uPlaced false: the px's own place, w 1 (today's bytes).
// ponytail: the node targets have no mips, so a fine pattern shrunk far below scale 1 shimmers; mip the source if it shows.
const MASK = `uniform sampler2D uMask;
uniform int uMaskMode; // 0 none, 1 person, 2 background
uniform vec4 uXf;
uniform float uFeather;
uniform int uClip; // 0 none, 1 inside the frame, 2 outside
uniform bool uPlaced;
uniform vec4 uPlace; // x, y (0..1, y up), rotation (rad, ccw), scale
${FRAME_SDF}
vec2 placed(out float w) {
  w = 1.0;
  if (!uPlaced) return gl_FragCoord.xy / uRes;
  vec2 p = (gl_FragCoord.xy - uPlace.xy * uRes) / uRes.y;
  float cs = cos(uPlace.z), sn = sin(uPlace.z);
  p = mat2(cs, -sn, sn, cs) * p / uPlace.w; // into the layer's frame, unscaled
  vec2 uv = p * vec2(uRes.y / uRes.x, 1.0) + 0.5, e = min(uv, 1.0 - uv) * uRes * uPlace.w; // e: px to its edges
  w = clamp(min(e.x, e.y) + 0.5, 0.0, 1.0);
  return uv;
}
float masked(float op, vec2 uv) {
  if (uClip > 0) {
    float c = frameIn(gl_FragCoord.xy, uRes);
    op *= uClip == 1 ? c : 1.0 - c;
  }
  if (uMaskMode == 0) return op;
  vec2 q = uPlaced ? vec2(uv.x, 1.0 - uv.y) : vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes;
  float m = smoothstep(0.5 - uFeather, 0.5 + uFeather, texture(uMask, q * uXf.xy + uXf.zw).r);
  return op * (uMaskMode == 1 ? m : 1.0 - m);
}`
const MASK_MODE = { person: 1, background: 2 } as const
const CLIP = { inside: 1, outside: 2 } as const
const FRAME = new Float32Array(12) // the clip's shape (frameUniforms), this frame's: both composites read it
const PLACE = new Float32Array(4) // uPlace, the layer's own: both composites read it
const FEATHER = 0.15 // D2's global feather f
// Alpha 0 (add, screen) and 1 (multiply, max) leave acc's alpha as it was; a matte (4) multiplies it with the colour.
// uHdr (a post scene, GPU engine 2.5, design C6 a, L6): the sample clamped to colour >= 0 and alpha 0..1, multiply's
// colour to 0..1. Off in a legacy scene: an ISF's FLOAT TARGET can feed it values outside 0..1, and its bytes stay.
// A matte's alpha is clamped to 0..1 in both: above 1 it would light the layers below.
// uPremul (GPU engine 4.4): the layer's last node is a straight-alpha toy (`// @image alpha`); every blend but normal
// (which premultiplies any source) and mask (alpha only) takes its colour × alpha, as native/model writes it there (N3),
// so a transparent px adds nothing. Under multiply that px is black, as the model's.
const composite = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uOpacity;
uniform int uMode;
uniform bool uHdr;
uniform bool uPremul;
${MASK}
out vec4 outColor;
void main() {
  float w;
  vec2 uv = placed(w);
  vec4 c = texture(uSrc, uv);
  if (uHdr) c = vec4(uMode == 2 ? clamp(c.rgb, 0.0, 1.0) : max(c.rgb, 0.0), clamp(c.a, 0.0, 1.0));
  if (uPremul && uMode != 0) c.rgb *= c.a;
  float op = masked(uOpacity, uv);
  if (uMode == 4) {
    outColor = vec4(1.0 - op + op * w * clamp(c.a, 0.0, 1.0)); // opacity fades the matte toward none
    return;
  }
  op *= w;
  outColor = uMode == 0 ? vec4(c.rgb * c.a, c.a) * op : uMode == 1 ? vec4(c.rgb * op, 0.0) : uMode == 3 ? vec4(c.rgb * op, 1.0) : vec4(1.0 - op + op * c.rgb, 1.0);
}`)
const cu: Record<string, unknown> = { uSrc: null, uRes: SIZE, uOpacity: 1, uMode: 0, uHdr: false, uPremul: false, uMask: null, uMaskMode: 0, uXf: cam.xf, uFeather: FEATHER, uClip: 0, uFrame: FRAME, uPlaced: false, uPlace: PLACE } // reused every composite
// difference/dodge (wave-2 S0.1): the old acc is copied into the scratch below, and this two-sampler pass computes
// the new acc. uMode: 0 difference |acc − op·src|, 1 dodge acc / max(1e-3, 1 − op·src), 2 screen 1 − (1 − acc)(1 − op·src)
// (a post scene's only). uHdr (a post scene, design RA7, L6): both operands clamped to 0..1.
const compositeDst = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uAcc;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uOpacity;
uniform int uMode;
uniform bool uHdr;
uniform bool uPremul;
${MASK}
out vec4 outColor;
void main() {
  float w;
  vec2 uv = placed(w);
  vec4 a = texture(uAcc, gl_FragCoord.xy / uRes);
  vec4 c = texture(uSrc, uv);
  if (uHdr) {
    a = clamp(a, 0.0, 1.0);
    c = clamp(c, 0.0, 1.0);
  }
  if (uPremul) c.rgb *= c.a;
  float op = masked(uOpacity, uv) * w;
  outColor = uMode == 0 ? vec4(abs(a.rgb - op * c.rgb), a.a) : uMode == 1 ? vec4(a.rgb / max(vec3(1e-3), 1.0 - op * c.rgb), a.a) : vec4(1.0 - (1.0 - a.rgb) * (1.0 - op * c.rgb), a.a); // no scalar/vec3 max overload in ES 3.00
}`)
const cd: Record<string, unknown> = { uAcc: null, uSrc: null, uRes: SIZE, uOpacity: 1, uMode: 0, uHdr: false, uPremul: false, uMask: null, uMaskMode: 0, uXf: cam.xf, uFeather: FEATHER, uClip: 0, uFrame: FRAME, uPlaced: false, uPlace: PLACE } // reused like cu
const scratch = renderTarget() // module level, shared by every scene: difference/dodge's old-acc copy, fit at use
// A post scene's float targets (GPU engine 2.5, design C2, plan § Deviations 7), module level and fit at use like
// `scratch` and `hdr`: `tmpF` its node chains' ping-pong (in place of the engine's RGBA8 `temps`), `scratchF` the
// old-acc copy of its screen, dodge and difference. A tile owns its own pair at its size.
const tmpF = [renderTarget(true), renderTarget(true)]
const scratchF = renderTarget(true)
// A post scene's composite destination (GPU engine 2.4, design C2): RGBA16F (RGBA8 without half-float targets: the finish
// then gets clamped values, one warning), module level, shared like `temps` (a fade's scenes draw one after the other),
// fit at use to the shot. A tile has its own at its size. Exported for the harnesses' FLOAT reads (T-C2a, T-C6a, T-RA7).
export const hdr = renderTarget(true)
const box = renderTarget() // Live.still's private target (the AI's still, GPU engine 10.5), module level and fit at use
let warned = false
let built = 0 // buildLayer calls (__cam.builds(), the camera harness's B7)
export const builds = () => built

/** `own`: a tile's (tile()): its doc, and the size its own temps and natives are made for. */
function create(id: SceneId, own?: { doc: SceneDoc; size: readonly [number, number] }): Live {
  const errors: string[] = []
  let layers: Layer[] = []
  let bound: Bound[] = []
  let claims: (() => void)[] = [] // tracking P1 site 2: each binding owner's points claim (bindInto), bindAll's last
  const gliding = new Map<Record<string, unknown>, Glide>() // each node's preset glide (Live.glide), by its `u`
  const doc = () => own?.doc ?? find(id)! // the panel's copy (edit.ts) from the scene's first edit on
  /** One input's value into `u` (a node's uniforms or a layer's values), and a bound one's `rest`. */
  const write = (u: Record<string, unknown>, input: string, v: Value | undefined, scratch?: Record<string, number[]>) => {
    if (scratch && Array.isArray(v)) {
      const vector = scratch[input] ??= []
      vector.length = v.length
      for (let i = 0; i < v.length; i++) vector[i] = v[i]
      u[input] = vector
    } else u[input] = Array.isArray(v) ? [...v] : v // our own copy: a binding may write into it
    for (const x of bound) if (x.u === u && x.name === input) x.rest = rest(v, x.i) // a bound input's slider: its value with the analysis off
  }
  const onsets = own ? [] : flashOnsets // a tile never spends the preview's flash budget
  const flashBudget = { time: 0, admit: (): boolean => admitOnset(onsets, flashBudget.time) }
  const held: Held = { n: 0 } // Live.limited
  // A post scene (doc.post, GPU engine 2.4): `post` its built native/finish (null: none, or it failed: the scene draws as
  // before), `sl` its scene limiter (made at its first frame; a tile has none), `hdrOwn` a tile's composite target, `pf`
  // the finish's frame: the stage's clock at the shot's size.
  let post: Node | null = null
  let sl: Limiter | undefined
  let hdrOwn: Target | undefined
  const pf = {} as FrameInput
  let pv: { p: edit.NodePath; buffer: string } | undefined // Live.preview
  let grab: { layer: number; buffer?: string; done: (ok: boolean) => void } | undefined // Live.still's, until its frame
  /** Live.still's draw: `t` (a layer's picture, a buffer's texture; anything else: none) into the box, as PEEK. */
  const take = (t: unknown) => {
    const g = grab!
    grab = undefined
    if (t instanceof WebGLTexture) {
      bindFramebufferInfo(gl, box)
      PEEK({ uSrc: t, uRes: [box.width, box.height] })
    }
    g.done(t instanceof WebGLTexture)
  }
  /** The built node at `p` (none for a layer's own values, or a layer gone; null: it failed, or no post). */
  const nodeAt = (p: edit.NodePath) => (p.node === 'post' ? post : p.node === 'layer' ? undefined : layers[p.layer]?.nodes[p.node === 'gen' ? 0 : p.node + 1])

  const fail = (msg: string) => {
    if (errors.includes(msg)) return null // rebind() meets a bad binding again
    errors.push(msg)
    console.error(`${id}: ${msg}`)
    return null
  }

  /** `fixed`: its def, not looked up (the post node: native/finish is not in the catalog). `gen`: a layer's generator
   *  (toyPasses: no `input`). */
  function node(n: NodeDoc, fixed?: NativeDef, gen?: LayerDoc): Node | null {
    const toy = toyOf(n)
    const def = fixed ?? toy ?? catalog.get(n.ref)
    if (!def) return fail(`unknown ref ${n.ref}`)
    const u: Record<string, unknown> = { ...defaults(def), ...n.values }
    const events = def.inputs.filter((x) => x.type === 'event').map((x) => x.name)
    if ('create' in def) {
      // native/video: a user's clip carries its own light (a filmed strobe), so it runs under the toy limiter too; a vs3
      // look (hot()) only while it is above its stock light, off (fade 1) until then (S3d)
      if (n.ref === 'native/world' && !gen?.world) return fail('Expected a World layer')
      const native = (def as NativeDef).create(gl, own?.size, gen?.world && {
        id, gpu, spec: gen.world, notify: () => { if (!own && store.getSnapshot().edited === id) refreshWorld() },
      })
      return { def, native, u, events, passes: [], w: 0, h: 0, frames: 0, images: null, lim: own ? undefined : native.hot ? limiter(held, 1) : def.id === 'native/video' ? limiter(held) : undefined }
    }
    const { vs, fs, passes, inputs, textures = {} } = def as ShaderDef
    const tp = toy && toyPasses(n, own?.size ?? shotSize(), !!gen)
    if (typeof tp === 'string') return fail(`${n.ref}: ${tp}`)
    const prog = (v: string, f: string) => (toy ? holdToy(program(v, f, true), 1) : program(v, f)) // a toy's: held (never evicted) until freeNode
    const info = prog(vs, fs) // null when it fails to compile; twgl logged why
    if (!info) return fail(`${n.ref}: shader failed to compile`)
    Object.assign(u, { RENDERSIZE: RS, PASSINDEX: 0, DATE, _inputImage_imgSize: SIZE })
    if (toy) Object.assign(u, TOY)
    for (const { name, type } of inputs) {
      if (type !== 'audio' && type !== 'audioFFT') continue
      u[name] = type === 'audio' ? audioTex.wave : audioTex.fft
      u[`_${name}_imgSize`] = AUDIO_SIZE
    }
    const at = pairsByTarget(passes) // passes naming one TARGET share a pair, built to its first pass's FLOAT/PERSISTENT
    const tex = (p: PassDef) => ({ ...(p.filter === 'nearest' && { minMag: gl.NEAREST }), ...(p.filter === 'mipmap' && { min: gl.LINEAR_MIPMAP_LINEAR }), ...(p.wrap && { wrap: gl.REPEAT }) }) // a synScene TARGET's sampling
    // an `f32` pair (a toy's, always sized: fx/toy.ts) is fitted to its own size only, so no resize resamples it (C12)
    const pairs = passes.map((p, j) => (at[j] === j ? [renderTarget(p.f32 ? 'f32' : p.float, p.persistent, tex(p)), renderTarget(p.f32 ? 'f32' : p.float, p.persistent, tex(p))] : null))
    const x: Node = {
      def, info, u, events, w: 0, h: 0, frames: 0, images: [], lim: toy && !own ? limiter(held) : undefined, toy: tp,
      passes: passes.map((p, j) => ({ p, pair: at[j] < 0 ? null : pairs[at[j]], ...((p.vs ?? p.fs) !== undefined && { info: prog(p.vs ?? vs, p.fs ?? fs) }), ...(toy && { ch: p.channels ?? TOY_CH }) })),
      links: [...new Set(passes.flatMap((p) => p.channels ?? []).filter((c) => c.startsWith('layer:')))],
    }
    if (def.id === 'own/ghost-circuit') x.pattern = new Pattern('Решётка')
    if (def.id === 'own/primitiv-chroma') x.pattern = new Pattern('Фигура')
    if (def.id === 'own/split-voltage') {
      x.pattern = new Pattern('Контур молнии')
      x.pattern.voltage = splitVoltageMotion()
    }
    // the claims last, once the node is built: design L140, the native/camera rule (a tile takes none, K-11); tracking
    // P1 site 1, the points families it reads. One release frees both.
    const mask = users.use(!own && !!tp && readsCamera(tp)), points = users.usePoints(!own && tp ? readsPoints(tp) : 0)
    x.release = () => (mask(), points())
    // ponytail: each node loads its own copy, so a library tile bakes (1 frame) before its images land; share a cache
    // by URL if the tiles show it.
    for (const [name, src] of Object.entries(textures)) {
      u[name] = src === 'audio' ? audioTex.toy : src === 'spectrum' ? audioTex.donor : black
      if (src === 'spectrum') u._synMix = 0 // the donor mix, set by run() each frame
      if (src === 'trail') {
        const bytes = new Uint8Array(4 * TRAIL)
        x.trail = { t: createTexture(gl, { width: TRAIL, height: 1, src: bytes, minMag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE }), bytes, states: Array.from({ length: 8 }, () => ({ y: 0 })) } // ours, then the donor chains (pushTrail)
        x.images!.push((u[name] = x.trail.t))
      }
      if (src[0] !== '/') continue
      image(src, id, x).then((t) => {
        if (!t || gpu.ended()) return
        if (!x.images) return gpu.run(id, () => gl.deleteTexture(t)) // freed while it loaded
        x.images.push(t)
        u[name] = t
      }, (e: Error) => fail(`${n.ref}: ${src}: ${e.message}`))
    }
    return x
  }

  /** Compiles `binds` onto `u` (a node's uniforms or a layer's values). An input bound before (in `old`) first gets
   *  its value from `base` back; one still bound keeps its smoothing state. The `flashes` (the def's `flash`, WCAG
   *  2.3.1) are gated by flashGate. A SYN input off a tile also gets its donor chain (state kept the same way). The
   *  owner (a layer, a node, the post) claims the points families its bindings read (tracking P1 site 2; a tile none). */
  function bindInto(u: Record<string, unknown>, inputs: readonly Input[], base: Record<string, unknown>, binds: Record<string, Binding> = {}, ref: string, old: Bound[], flashes?: readonly string[]) {
    for (const x of old) if (x.u === u) {
      u[x.name] = base[x.name]
      if (x.drop?.kind === 'open') u.vjOpen = 0
    }
    let bits = 0, direct = false
    for (const [key, b] of Object.entries(binds)) {
      if (legacySlits(ref, key)) continue
      const [name, idx] = key.split('.')
      const i = idx === undefined ? -1 : Number(idx)
      const v = u[name]
      const input = inputs.find((x) => x.name === name)
      const ok = input && bindable(input) && v !== undefined && (i < 0 ? !Array.isArray(v) : Array.isArray(v) && i < v.length)
      if (!ok) {
        fail(`${ref}: cannot bind ${key}`)
        continue
      }
      if (i >= 0) u[name] = [...(v as number[])] // our own copy: never write into the def's or the doc's array
      bits |= pointBits(b.source)
      direct ||= b.source === 'drop' && !b.clock
      const was = old.find((x) => x.u === u && x.name === name && x.i === i)
      const flash = flashes?.includes(name) ? (was?.flash ?? { prev: 0, blocked: false }) : undefined // kept like `state`: a rebind mid-flash neither re-counts nor leaks
      const d = own ? undefined : donorChain(name, b) // a tile stays ours (w 0)
      const drop = own ? undefined : stockDrop(ref, name, input.type, b, flash)
      bound.push({ u, name, i, type: input.type, b, drop, state: was?.state ?? { y: 0 }, flash, donor: d && { b: d, state: was?.donor?.state ?? { y: 0 } }, rest: Object.hasOwn(SYN_BIND, name) ? idle(b) : rest(base[name], i) })
    }
    if (bits && !own) claims.push(users.usePoints(bits))
    return direct
  }

  /** The doc's bindings (design E3) onto the built layers and nodes: at build, and after the panel's setBinding. */
  function bindAll() {
    hands.clear()
    const watch = (u: object, layer: Layer) => hands.set(u, {
      layer, visible: false, manual: false,
      state: { action: undefined, owned: false, active: false, reversible: false },
    })
    const old = bound, was = claims
    bound = []
    claims = []
    doc().layers.forEach((ld, i) => {
      const l = layers[i]
      if (bindInto(l.v, LAYER_INPUTS, { opacity: ld.opacity, speed: ld.speed, ...ld.xf }, ld.bind, 'layer', old) && !own) watch(l.v, l)
      ;[ld.gen, ...ld.fx].forEach((n, k) => {
        const x = l.nodes[k]
        if (!x) return
        const direct = bindInto(x.u, x.def.inputs, { ...defaults(x.def), ...n.values }, n.bind, n.ref, old, x.def.flash)
        // These generators read the source directly, even without a drop binding.
        const raw = n.ref === 'native/fluid' || n.ref === 'native/world' || n.ref === 'native/slit-vision' || n.ref === 'native/slit-vision-ii'
        const intensity = (x.def as ShaderDef).raws?.some(([name]) => name === 'syn_Intensity')
        if (!own && (direct || raw || intensity)) watch(x.u, l)
      })
    })
    const p = doc().post
    if (post && p) bindInto(post.u, post.def.inputs, { ...defaults(post.def), ...p.values }, p.bind, p.ref, old, post.def.flash)
    was.forEach((f) => f()) // after the new claims (a removed owner's, an old bits'): a family still read never counts 0
  }

  /** A pass's WIDTH/HEIGHT expression in px, or the node's size without one (or when it fails). */
  function dim(expr: string | undefined, vars: Record<string, number>, fallback: number) {
    if (expr === undefined) return fallback
    try {
      return Math.min(MAX_SIZE, Math.max(1, Math.round(sizeExpr(expr, vars))))
    } catch (e) {
      fail((e as Error).message)
      return fallback
    }
  }

  /** Fits a shader node's pass targets to its new size (persistent ones are resampled: design E2). A toy above
   *  BUFFER_BYTES_MAX at the new size fits nothing and draws black (`over`, one warning) until a size under it.
   *  ponytail: inputs named in a size expression are read here only, so binding one resizes nothing until the next
   *  resize; re-check them per frame if an effect needs it. */
  function resize(n: Node, w: number, h: number) {
    n.w = w
    n.h = h
    if (n.toy) {
      const bytes = bufferBytes(n.toy, [w, h]), was = n.over
      n.over = bytes > BUFFER_BYTES_MAX
      if (n.over && !was) console.warn(`${id}: ${n.def.id}: the buffers need ${bytes} bytes at ${w}x${h}, above ${BUFFER_BYTES_MAX}: black until the size drops`)
      if (n.over) return
    }
    const vars: Record<string, number> = { WIDTH: w, HEIGHT: h }
    for (const [k, v] of Object.entries(n.u)) if (typeof v === 'number') vars[k] = v
    for (const [j, { p, pair }] of n.passes.entries()) {
      if (!pair || n.passes.findIndex((x) => x.pair === pair) < j) continue // a shared pair: fitted once, to its first pass
      const tw = dim(p.width, vars, w)
      const th = dim(p.height, vars, h)
      for (const t of pair) t.fit(tw, th)
      if (p.filter === 'mipmap') pair.forEach(mips) // fit() redefines level 0 only: the old levels leave it incomplete
      n.u[p.target!] = pair[0].attachments[0] // a persistent fit() swaps in a new texture
      n.u[`_${p.target}_imgSize`] = [tw, th]
    }
  }

  // The links (GPU engine 4.4, design A6, C8), set by render() per layer: `cur` its index, `below` what the layers under
  // it composited (acc: the shot in a legacy scene, hdr in a post scene; null on the bottom layer).
  let cur = 0
  let below: WebGLTexture | null = null
  /** The layer a `layer:<name>` link of layer `i` reads (fx/toy.ts resolveLink: the lowest of that name below i, by the
   *  doc's names this frame, so a rename or a move rebuilds nothing); -1: none. */
  const linkAt = (i: number, c: ChannelSrc) => {
    const d = doc(), t = resolveLink(d, i, c.slice('layer:'.length))
    return t ? d.layers.indexOf(t) : -1
  }
  /** A link channel's texture: `input` the node before (only a toy in `fx` has one: toyPasses), `below`, `layer:<name>`
   *  that lower layer's picture (its `kept` target or its own); black where there is none, with one warning per node.
   *  No pass samples the target it draws into: above layer 0 nothing draws into acc but the composite, and a picture
   *  linked to is its own layer's, never a shared temp. */
  function link(n: Node, c: ChannelSrc, src: WebGLTexture | null) {
    if (c === 'input') return src ?? black
    // 5.1: the one capture's picture and mask (camera/camera.ts), never a second one; black with the camera off, and
    // the picture also with the main UI's Video switch off (native/camera's hidden rule)
    if (c === 'camera') return cam.live && cam.video && cam.w ? cam.tex : black
    if (c === 'mask') return cam.live ? cam.mask : black
    if (c === 'hands') return cam.hands // tracking P7: always at full size, so every texelFetch stays in range
    if (c === 'face') return cam.face
    if (c === 'below' && below) return below
    const j = c === 'below' ? -1 : linkAt(cur, c)
    if (j >= 0) return layers[j].out ?? black // that layer drew nothing this frame (muted, failed, hidden)
    if (!n.told?.has(c)) {
      ;(n.told ??= new Set()).add(c)
      console.warn(`${id}: ${n.def.id}: ${c === 'below' ? 'below on the bottom layer' : `${c}: no layer of that name below this one`} reads black`)
    }
    return black
  }

  let handAt = -Infinity, heldDrop = false, afterOffDrop = false
  // One packet per node. Only the controller changes the inputs. Keep the manual
  // origin through a visible return, when active and owned are already false.
  const hands = new Map<object, {
    layer: Layer; visible: boolean; manual: boolean; intensity?: number; steady?: boolean
    state: { -readonly [K in keyof ManualDrop]: ManualDrop[K] }
  }>()
  let lastVisit = -1, lastAudio = NaN
  let drawTarget: FrameInput['dropTarget']
  let portrait: ProgramClip | undefined, treated: Node | undefined
  const advance = beatClock()
  let fxBeat = 0

  /** One node into `dst` on its layer's clock; returns the texture it produced: dst's, or its last pass's TARGET. */
  function run(n: Node, l: Layer, f: FrameInput, dt: number, src: WebGLTexture | null, dst: Target, s: Sources, w: number) {
    let out = dst
    const slot = hands.get(n.u)
    const hand = slot?.visible ? slot.state : undefined
    if (hand) hand.reversible = !!slot?.steady
    const m = post ? undefined : n.lim // a post scene runs no node limiter: its scene limiter stands behind every node (design §7)
    if (n.native) {
      const was = m?.fade
      if (m && n.native.hot) m.fade = limitFade(m.fade, n.native.hot(n.u as Record<string, Value>), f.dt) // a vs3 look (S3d)
      const lim = m && m.fade < 1 ? m : undefined // none: straight into dst (a vs3 look at its stock light)
      if (lim) (out = lim.raw).fit(dst.width, dst.height) // a limited native (native/video, a hot vs3 look): limit() finishes it into dst
      bindFramebufferInfo(gl, out)
      const fl = Object.assign(l.f, f) // no allocation: the layer's own copy, on its clock and at its size
      fl.time = l.t
      fl.dt = dt
      fl.maskDt = f.dt * l.v.speed
      fl.layerTime = l.layerTime
      fl.fxRate = own ? 1 : motion.rate
      fl.manualDrop = hand
      flashBudget.time = f.time
      fl.flashBudget = flashBudget
      fl.dropTarget = fl.manualDrop?.action === 'start' ? id : drawTarget
      fl.width = dst.width
      fl.height = dst.height
      fl.hdr = !!post
      const clip = n === treated ? portrait : undefined
      fl.portrait = clip?.fragment.portrait
      fl.portraitBars = clip?.local
      fl.portraitLook = clip?.portraitLook
      fl.portraitPitch = clip?.portraitPitch
      fl.phaserDepth = clip?.phaserDepth
      try {
        n.native.draw(fl, n.u as Record<string, Value>, src, s, l.blend)
      } finally {
        fl.manualDrop = undefined
        fl.portrait = fl.portraitBars = undefined
        fl.portraitLook = fl.portraitPitch = fl.phaserDepth = undefined
      }
      if (n.native.world && gpu.ended()) return null // loss during upload, before the limiter or composite
      // Start as drawn when switched on, or on a blank video frame so a relink cannot blend in its predecessor.
      if (lim) limit(lim, (out = dst), f.dt, f.time, was === 1 || !!n.native.hidden?.(), lim.fade)
    } else {
      n.u.TIME = n.u.iTime = l.t // ISF's names and a toy's
      n.u.TIMEDELTA = n.u.iTimeDelta = dt
      n.u.FRAMEINDEX = n.u.iFrame = n.frames++
      n.u.inputImage = src // the previous draw; unused by a generator
      const { clocks, raws } = n.def as ShaderDef // a synScene's audio clocks (on the layer's clock) and frame values
      if (clocks) for (const c of clocks) n.u[c.u] = synClock((n.u[c.u] as number | undefined) ?? 0, c, n.u, c.frame ? 1 : dt, w) // an event reads 1 on its draw; a SYN clock blends to its donor rate by the mix
      if (raws) for (const [k, read] of raws) {
        if (k === 'syn_BeatTime') {
          n.u[k] = Math.floor(fxBeat)
          continue
        }
        let value = read(f, s)
        if (k === 'syn_Intensity' && hand && slot) {
          // Only drop belongs to D. The build, track energy and donor crossfade stay live.
          const base = Math.max(s.energy ?? 0, s.build ?? 0)
          const audible = w < 1 || s[k] === undefined
          hand.reversible = true
          if (!hand.owned || hand.action === 'release') slot.intensity = undefined
          if (hand.action === 'start' && audible) slot.intensity = s.drop
          if (slot.intensity !== undefined) {
            value = Math.max(base, slot.intensity)
            hand.active = hand.busy = true
          } else if (drawTarget === null) value = base
          else if (audible && value > base + .001) hand.busy = true
        }
        n.u[k] = synValue(k, value, s, w)
      }
      if (n.pattern) {
        const p = n.pattern, u = n.u
        const ghost = n.def.id === 'own/ghost-circuit'
        const beat = ghost ? fxBeat : synValue('syn_BeatTime', f.sync.beat, s, w)
        const step = p.step(f.dt * l.v.speed, beat, own ? 1 : masks.duration, !!own)
        if (n.def.id === 'own/primitiv-chroma') u.syn_BeatTime = Math.floor(p.beat)
        else {
          if (p.voltage) {
            const binding = doc().layers[cur].gen.bind?.surge
            const auto = !own && n !== treated && binding?.source === 'drop' && !binding.clock && s.energy !== undefined
            if (auto && hand) hand.reversible = true
            const hold = p.voltage(+u.surge!, f.sync.bpm, auto ? frameMusic(f, s, hand) : undefined)
            if (step) u.vjHold = hold
          }
          if (step) {
            p.aperture[0] = p.time
            p.aperture[1] = ghost ? +u.bass! : +u.pressure!
            p.aperture[2] = ghost ? +u.grille! : +u.phrase!
            p.aperture[3] = ghost ? 0 : +u.surge!
          }
          if (ghost) u.syn_BeatTime = Math.floor(p.beat)
          u.vjShape = p.aperture
        }
      }
      if (n.trail) {
        pushTrail(n.trail.bytes, n.trail.states, s, f.dt, w)
        gl.bindTexture(gl.TEXTURE_2D, n.trail.t)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TRAIL, 1, gl.RGBA, gl.UNSIGNED_BYTE, n.trail.bytes)
      }
      if ('_synMix' in n.u) n.u._synMix = w // a 'spectrum' texture's node: ours … donor Spectrum (0 on a tile)
      let fresh = true // no pass wrote the node output yet this frame: a geometry pass clears it first (design L4)
      const peek = pv && n === nodeAt(pv.p) ? pv.buffer : undefined // Live.preview's buffer, when it names this node
      for (let j = 0; j < n.passes.length; j++) {
        const { p, pair, info, ch } = n.passes[j]
        if (n.over && pair) continue // above the byte cap (resize()): its buffers stay unfitted
        const to = pair ? pair[1] : m ? m.raw : dst // A4: limit() finishes what writes the output (image, points, lines)
        if (!pair || !ch) out = to // the node's output: a toy's image or geometry pass, ISF's and syn's last pass (a TARGET too)
        if (to === m?.raw) to.fit(dst.width, dst.height)
        bindFramebufferInfo(gl, to)
        if (n.over || (fresh && p.draw)) {
          gl.clearColor(0, 0, 0, 1) // a geometry pass only adds: on the fast path dst is acc, m.raw holds its last frame
          gl.clear(gl.COLOR_BUFFER_BIT)
          if (n.over) continue
        }
        // the preview (design C4): the first output pass draws the buffer's copy, the others nothing; limit() still runs
        const shown = !pair && peek ? n.u[peek] : undefined
        if (shown instanceof WebGLTexture) {
          if (fresh) PEEK({ uSrc: shown, uRes: [to.width, to.height] })
          fresh = false
          continue
        }
        if (!pair) fresh = false
        RS[0] = to.width
        RS[1] = to.height
        n.u.PASSINDEX = j
        // a toy's channels: a buffer's texture now, i.e. its own last frame or an earlier pass's new one (design A3), or a link
        if (ch) for (let k = 0; k < 4; k++) n.u[CH[k]] = ch[k] === 'audio' ? audioTex.toy : ch[k] === 'noise' ? noise : /^[A-D]$/.test(ch[k]) ? n.u[ch[k]] : link(n, ch[k], src)
        if (p.draw) {
          n.u._vp = orbitVP(((n.u.yaw as number) * Math.PI) / 180, ((n.u.pitch as number) * Math.PI) / 180, to.width / to.height) // fx/catalog.ts ORBIT: degrees
          drawGeo(gl, info ?? n.info!, n.u, p.draw) // added, the output's alpha kept (design C6 a)
        } else draw(info ?? n.info!, n.u)
        if (!pair) continue
        if (p.filter === 'mipmap') mips(to)
        pair.reverse() // what it drew is now the one later passes (and the next frame) read
        n.u[p.target!] = pair[0].attachments[0]
      }
      const seen = !straight(n.def) ? undefined : l.blend === 'mask' ? 'alpha' : 'premul' // I-FL1, as the composite shows it (uPremul)
      if (m) limit(m, (out = dst), f.dt, f.time, n.frames === 1, 0, seen)
    }
    for (const e of n.events) n.u[e] = false
    return out.attachments[0]
  }

  // A masked layer holds one camera user (K-3); a tile's holds none (N-4), so a library bake or hover never spawns a host.
  const buildLayer = (l: LayerDoc): Layer => (built++, {
    blend: l.blend, mask: l.mask, clip: l.clip, release: users.use(!!l.mask && !own), nodes: [node(l.gen, undefined, l), ...l.fx.map((x) => node(x))], v: { opacity: l.opacity, speed: l.speed, res: l.res, ...l.xf }, t: 0, layerTime: 0,
    f: {} as FrameInput, small: l.res < 1 ? renderTarget(!!post) : null, muted: false, keep: false, kept: null, out: null, // a post scene's is float (2.5)
  })

  /** The one freeing path, of a disposed scene and of a removed node or layer: a native's own dispose() (a milk/* one
   *  goes back to its pool), every pass target, the IMAGES textures loaded so far. */
  function freeNode(n: Node | null) {
    if (!n) return
    n.native?.dispose?.()
    new Set(n.passes.flatMap((x) => x.pair ?? [])).forEach(free) // a shared pair once
    n.images?.forEach((t) => gl.deleteTexture(t))
    n.images = null
    if (n.lim) freeLim(n.lim)
    n.lim = undefined
    n.release?.()
    if (n.toy) [n.info, ...n.passes.map((x) => x.info)].forEach((i) => holdToy(i, -1)) // evictable again (engine.ts)
  }
  function freeLayer(l: Layer) {
    l.release()
    if (l.small) free(l.small)
    if (l.kept) free(l.kept)
    l.nodes.forEach(freeNode)
  }

  function dispose() {
    if (!own && cache.get(id) === running) {
      if (requested?.id === id) requested = undefined
      if (gesture?.id === id) gesture = undefined
    }
    claims.forEach((f) => f())
    claims = []
    if (!own && edit.dirty.has(id) && layers.some(l => l.nodes[0]?.native?.world)) trackDraft(id, doc())
    layers.forEach(freeLayer)
    layers = []
    freeNode(post)
    post = null
    if (sl) freeLim(sl)
    if (hdrOwn) free(hdrOwn)
    sl = hdrOwn = undefined
    if (own) tmp.forEach(free)
  }

  /** The doc's post into `post` (null before): at build, and on setPost. */
  function buildPost() {
    const pd = doc().post
    if (pd) {
      post = pd.ref === finish.id ? node(pd, finish) : fail(`post.ref: ${pd.ref} is not ${finish.id}`)
      if (post && !caps.half && !warned) {
        warned = true // one warning per session
        console.warn('no half-float targets (EXT_color_buffer_float): a post scene composites in RGBA8, its finish gets clamped values')
      }
    }
  }
  buildPost()
  // The node chains' ping-pong, known once `post` is: a tile's own at its size (float in a post scene), else the stage's,
  // a post scene's float `tmpF` (GPU engine 2.5) or the engine's `temps` (setPost swaps them). The layers come after it:
  // their `small` too.
  let tmp = own ? [renderTarget(!!post), renderTarget(!!post)] : post ? tmpF : temps
  if (own) for (const t of tmp) t.fit(...own.size)
  layers = doc().layers.map(buildLayer)
  bindAll()
  const running: Live = {
    get doc() {
      return doc()
    },
    errors,
    render(f, s, out) {
      if (!own) sceneCamera.begin(id)
      countHeld()
      const w = own ? 0 : (s.donorMix ?? 0) // the donor mix (app.ts), read once; a tile is ours
      const pace = own ? 1 : motion.rate
      if (f.sync) fxBeat = advance(synValue('syn_BeatTime', f.sync.beat, s, w), pace)
      const reset = lastVisit >= 0 && (lastVisit !== visit || f.audioNow < lastAudio || f.audioNow - lastAudio > .5)
      if (reset) {
        handAt = -Infinity
        heldDrop = afterOffDrop = false
      }
      // Decide against the last displayed pose before touching the edge, clock or budget.
      let active = false, manual = false, automatic = false, reversible = false
      for (const slot of hands.values()) {
        const { state: h, layer } = slot
        h.reset = reset || (!slot.visible && lastVisit >= 0)
        slot.visible = incoming === id && !layer.muted && !layer.nodes.includes(null) && !layer.nodes[0]?.native?.hidden?.()
        if (h.reset || !slot.visible) h.active = h.busy = h.reversible = false
        slot.manual = h.active || (slot.manual && !!h.busy)
        active ||= h.active
        manual ||= slot.manual
        automatic ||= !!h.busy && !slot.manual
        reversible ||= h.reversible
      }
      lastVisit = visit
      lastAudio = f.audioNow
      const press = !own && gesture?.id === id && gesture.time === f.time ? gesture.level : 0
      const release = !!press && active
      const rapid = f.time - handAt < 2
      const hand = press && !release && !automatic && (!rapid || reversible) ? press : 0
      for (const { state: h, visible } of hands.values()) {
        h.owned = h.active
        h.action = release && h.owned ? 'release' : hand && visible && (!rapid || h.reversible) ? 'start' : undefined
        h.active = h.busy = false
      }
      if (hand) handAt = f.time
      // A late automatic duplicate cannot replay, even if held beyond the two-second visual gap.
      const limited = manual || f.time - handAt < 2 || heldDrop || (reset && incoming === id)
      heldDrop = limited && s.drop > .25
      const spent = limited || (f.dropTarget !== undefined && (own || f.dropTarget !== id))
      drawTarget = hand && !rapid ? id : spent ? null : f.dropTarget
      // Don't charge smoothing with a held duplicate that will surface when the guard expires.
      const quiet = limited && s.drop ? { ...s, drop: 0 } : s
      const local = hand ? { ...s, drop: hand } : quiet
      const stock = spent && quiet.drop ? { ...quiet, drop: 0 } : quiet
      for (const x of bound) {
        const direct = x.b.source === 'drop' && !x.b.clock
        const slot = direct ? hands.get(x.u) : undefined
        const h = slot?.state
        const d = x.drop
        if (d && slot) {
          const steady = d.kind !== 'reset' && d.kind !== 'accent'
          if (steady && slot.visible) slot.steady = slot.state.reversible = true
          const start = slot.state.action === 'start' && (!rapid || steady)
          const clear = reset || (slot.visible && !!slot.state.reset)
          x.y = stockValue(x, d, slot.visible ? h : undefined, start ? local : stock, w, onsets, f, start, clear)
          if (d.manual) slot.manual = true
          if (x.i >= 0) (x.u[x.name] as number[])[x.i] = x.y
          else if (x.type === 'bool') x.u[x.name] = x.y >= .5
          else x.u[x.name] = x.type === 'long' ? Math.round(x.y) : x.y
          continue
        }
        const start = !!hand && direct && (h ? h.action === 'start' : !rapid)
        const stop = h?.action === 'release'
        // A release is a zero edge. A new rise must earn its own flash, even inside the old smoothing tail.
        if (!analysis.off && direct && (start || stop || reset)) {
          if (x.flash) x.flash = { prev: 0, blocked: false }
          if (h?.reversible || reset) {
            x.state = { y: 0 }
            if (x.donor) x.donor.state = { y: 0 }
            x.y = 0
          }
        }
        const once = analysis.off && (start || stop)
        // Off keeps the live smoothing state frozen. Only the gesture spends the normal shared budget.
        const chain: Bound = once ? { ...x, state: { y: 0 }, flash: x.flash && { prev: 0, blocked: false },
          donor: x.donor && { b: x.donor.b, state: { y: 0 } } } : x
        const ceiling = !start && spent && direct ? (afterOffDrop ? 0 : x.y ?? 0) : Infinity
        const y = stop ? 0 : boundStep(chain, start ? local : direct ? quiet : s, w, onsets, f.dt, f.time, analysis.off && !once, ceiling)
        if (start && chain.flash?.blocked) {
          chain.state.y = 0
          if (chain.donor) chain.donor.state.y = 0
        }
        x.y = y
        if (x.i >= 0) (x.u[x.name] as number[])[x.i] = y
        else if (x.type === 'bool' || x.type === 'event') [x.u[x.name], chain.state.held] = level(x.type, y, chain.state.held, pointBits(x.b.source) ? 0.1 : 0) // C6: a points trigger's hysteresis
        else x.u[x.name] = x.type === 'long' ? Math.round(y) : y
      }
      afterOffDrop = analysis.off && !!hand // show the gesture for one draw, even on an immediate return to On
      const acc = post ? (own ? (hdrOwn ??= renderTarget(true)) : hdr) : out // the layers' destination: a post scene's is float
      if (post) {
        acc.fit(out.width, out.height)
        for (const t of tmp) t.fit(out.width, out.height) // the float pair at the shot's size (a tile's own: already)
      }
      SIZE[0] = acc.width
      SIZE[1] = acc.height
      const d = new Date()
      DATE.set([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()])
      IDATE.set([d.getFullYear(), d.getMonth(), d.getDate(), DATE[3] + d.getMilliseconds() / 1000])
      const frame = layers.find((l) => l.nodes[0]?.def.id === 'native/frame')?.nodes[0] // the clip's: its values bound this frame
      if (frame) frameUniforms(frame.u as Record<string, Value>, FRAME)
      for (const l of layers) l.keep = false // the layers a `layer:<name>` link above reads this frame (linkAt)
      for (let i = 0; i < layers.length; i++)
        for (const n of layers[i].nodes)
          for (const c of n?.links ?? NONE) {
            const j = linkAt(i, c)
            if (j >= 0) layers[j].keep = true
          }
      drawLayers: for (let i = 0; i < layers.length; i++) {
        const l = layers[i]
        const delta = f.dt * l.v.speed
        const dt = delta * pace
        l.layerTime += delta
        l.t += dt
        const gen = l.nodes[0]
        const video = gen?.def.id === 'native/video' // draw first to find a replacement and upload its first frame
        const ok = !l.muted && !l.nodes.includes(null) && (video || !gen?.native?.hidden?.())
        const last = l.nodes[l.nodes.length - 1]
        const small = l.v.res < 1 ? (l.small ??= renderTarget(!!post)) : null // the panel may lower res after the build
        const kept = l.keep ? (l.kept ??= renderTarget(!!post)) : null // a linked layer's picture, its last node's dst
        // The fast path (design E1): its last pass draws straight into acc, unless that pass writes an ISF TARGET or the
        // generator writes straight alpha (LR-7: only the normal composite premultiplies it), or the layer has an xf or
        // is linked (its picture stays its own).
        const xf = l.v.x !== undefined
        const direct = i === 0 && ok && l.blend === 'normal' && l.v.opacity === 1 && !small && !last?.passes.at(-1)?.pair && !l.mask && !l.clip && !straight(l.nodes[0]?.def) && !xf && !kept
        if (i === 0 && !direct) {
          bindFramebufferInfo(gl, acc)
          gl.clearColor(0, 0, 0, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
        }
        l.out = null
        if (!ok) continue
        small?.fit(Math.max(1, Math.round(acc.width * l.v.res)), Math.max(1, Math.round(acc.height * l.v.res)))
        kept?.fit(acc.width, acc.height)
        cur = i
        below = i ? acc.attachments[0] : null // acc is a node's dst on layer 0 only (direct)
        let src: WebGLTexture | null = null
        for (let k = 0; k < l.nodes.length; k++) {
          const end = k === l.nodes.length - 1
          const dst = direct && end ? acc : k === 0 && small ? small : kept && end ? kept : tmp[k % 2]
          const n = l.nodes[k]!
          const raw = hand && hands.get(n.u)?.state.action !== 'start' ? quiet : local
          if (!n.native && (n.w !== dst.width || n.h !== dst.height)) resize(n, dst.width, dst.height)
          const rgb = !own && !n.over && cam.live && cam.video && cam.w && cam.h && users.cameraRGB(n)
          src = rgb ? sceneCamera.draw(id, n.def.id, f.time, () => run(n, l, f, dt, src, dst, raw, w))
            : run(n, l, f, dt, src, dst, raw, w)
          if (src === null) return
          if (k === 0 && video && gen.native?.hidden?.()) continue drawLayers // no FX, linked picture, mask or composite
        }
        if (!own) users.stageLayer(l)
        l.out = src // a kept layer's is its own: `kept`, its `small` (a lone generator) or its last pass's TARGET
        if (grab?.layer === i) take(grab.buffer ? l.nodes[0]?.u[grab.buffer] : src) // before acc gets the layers above
        if (direct) continue
        cu.uMask = cd.uMask = cam.mask // the EMA's current target: it swaps per mask
        cu.uMaskMode = cd.uMaskMode = l.mask ? MASK_MODE[l.mask] : 0
        cu.uClip = cd.uClip = frame && l.clip ? CLIP[l.clip] : 0
        cu.uHdr = cd.uHdr = !!post // both composites clamp what they sample in a post scene only (design C6 a, RA7, L6)
        cu.uPremul = cd.uPremul = !!last?.toy && straight(last.def) // a native/model premultiplies itself (N3)
        cu.uPlaced = cd.uPlaced = xf
        // bound values may leave the doc's ranges (a binding's min/max are free): scale clamped as doc.ts does, never 0
        if (xf) PLACE.set([l.v.x!, l.v.y!, (l.v.rot! * Math.PI) / 180, Math.min(4, Math.max(0.1, l.v.scale!))])
        if (l.blend === 'difference' || l.blend === 'dodge' || (post && l.blend === 'screen')) {
          // acc can't be read and written in one pass: copy it, then compute the new acc from the two samplers. A post
          // scene's copy is float (scratchF, recheck condition 6 a): its operands are clamped to 0..1, never 8-bit.
          const sc = post ? scratchF : scratch
          sc.fit(acc.width, acc.height)
          bindFramebufferInfo(gl, sc)
          copy({ uSrc: acc.attachments[0], uRes: SIZE })
          cd.uAcc = sc.attachments[0]
          cd.uSrc = src
          cd.uOpacity = l.v.opacity
          cd.uMode = l.blend === 'difference' ? 0 : l.blend === 'dodge' ? 1 : 2
          bindFramebufferInfo(gl, acc)
          compositeDst(cd) // linear like composite: a layer drawn at res < 1 is upscaled here
        } else {
          const [mode, sf, df] = BLENDS[l.blend]
          bindFramebufferInfo(gl, acc)
          gl.enable(gl.BLEND)
          gl.blendFunc(sf, df)
          if (l.blend === 'max') gl.blendEquation(gl.MAX) // factors first, then MAX: max(op·src, acc)
          cu.uSrc = src
          cu.uOpacity = l.v.opacity
          cu.uMode = mode
          composite(cu) // linear: a layer drawn at res < 1 is upscaled here
          if (l.blend === 'max') gl.blendEquation(gl.FUNC_ADD) // the next frame's blending (post pass, swarm) assumes it
          gl.disable(gl.BLEND)
        }
      }
      if (grab) take(null) // its layer drew nothing this frame, or is none
      if (!post) return
      // The finish tone-maps hdr into the scene limiter's raw (RGBA8), and limit() finishes that into the shot: the one
      // limiter of a post scene runs after the curve (design §7). A tile has none: the finish draws into its target.
      const lim = own ? undefined : (sl ??= limiter(held))
      lim?.raw.fit(out.width, out.height)
      bindFramebufferInfo(gl, lim?.raw ?? out)
      Object.assign(pf, f).width = out.width // the stage's clock (not a layer's), the shot's size
      pf.height = out.height
      post.native!.draw(pf, post.u as Record<string, Value>, acc.attachments[0])
      if (lim) limit(lim, out, f.dt, f.time, false) // a first frame: limit()'s gap rule (t starts at -∞)
    },
    dispose,
    set(p, input, v) {
      let u: Record<string, unknown> = layers[p.layer].v
      if (p.node !== 'layer') {
        const n = nodeAt(p)
        if (!n) return
        v ??= defaults(n.def)[input] // an undone first value
        u = n.u
      }
      delete gliding.get(u)?.to[input] // a slider, an undo: the hand's now, not the glide's
      write(u, input, v)
    },
    glide(p, values) {
      const n = nodeAt(p)
      if (!n) return
      const d = defaults(n.def), to: Record<string, Value> = {}
      for (const [k, v] of Object.entries(values)) {
        const i = n.def.inputs.find((x) => x.name === k)
        if (i?.fade) write(n.u, k, v ?? d[k]) // vs3's palette: its native crossfades from here
        else if (i) to[k] = v ?? d[k]
      }
      const eased = new Set(n.def.inputs.filter((i) => i.type === 'float' || i.type === 'color' || i.type === 'point2D').map((i) => i.name))
      gliding.set(n.u, glideTo(n.u, to, eased, gliding.get(n.u))) // another node's glide runs on (backlog L76)
    },
    rebind: bindAll,
    // The structural ops, mirrored by index as edit.ts made them (nodes[0] is the gen): only what an op adds is built,
    // only what it removes is freed. bindAll() drops a removed node's bindings, compiles an added one's, keeps every
    // survivor's smoothing (matched by its `u`) and realigns the walk. A move needs none of it: bindings follow `u`.
    // ponytail: errors are not pruned on remove; prune per node if it shows.
    addFx(layer, at = doc().layers[layer].fx.length - 1) {
      layers[layer].nodes.splice(at + 1, 0, node(doc().layers[layer].fx[at])) // a failed one is null: blacks the layer out until removed
      bindAll()
    },
    removeFx(layer, i) {
      freeNode(layers[layer].nodes.splice(i + 1, 1)[0])
      bindAll()
    },
    moveFx(layer, from, to) {
      edit.move(layers[layer].nodes, from + 1, to + 1)
    },
    setGen(layer) {
      const l = layers[layer]
      freeNode(l.nodes[0])
      l.nodes[0] = node(doc().layers[layer].gen, undefined, doc().layers[layer])
      bindAll()
    },
    addLayer(at = doc().layers.length - 1) {
      layers.splice(at, 0, buildLayer(doc().layers[at]))
      bindAll()
    },
    removeLayer(i) {
      freeLayer(layers.splice(i, 1)[0])
      bindAll()
    },
    moveLayer(from, to) {
      edit.move(layers, from, to)
    },
    setPost() {
      freeNode(post)
      post = null
      if (sl) freeLim(sl)
      sl = undefined
      buildPost()
      if (!own) tmp = post ? tmpF : temps
      for (const l of layers) {
        if (l.small) free(l.small)
        if (l.kept) free(l.kept)
        l.small = l.kept = null // made again at its next draw, float in a post scene (2.5)
      }
      bindAll()
    },
    setBlend(layer, b) {
      layers[layer].blend = b // read per frame
    },
    setMask(layer, m) {
      const l = layers[layer]
      if (m && !l.mask) l.release = users.use(!own) // none → a mode; person ↔ background moves nothing
      if (!m) l.release() // a mode → none (idempotent: none → none is a no-op)
      l.mask = m // read per frame
    },
    setClip(layer, c) {
      layers[layer].clip = c // read per frame
    },
    setXf(layer) {
      const xf = doc().layers[layer].xf
      for (const k of ['x', 'y', 'scale', 'rot'] as const) layers[layer].v[k] = xf?.[k] // undefined: off, as bindAll() leaves it
      bindAll()
    },
    mute(layer, on) {
      layers[layer].muted = on // read per frame
    },
    preview(p, buffer) {
      pv = p && buffer ? { p, buffer } : undefined // run() finds its node per frame: a node built again (Apply) stays previewed
    },
    async still(layer, buffer, w, h) {
      grab?.done(false)
      gpu.run(id, () => box.fit(w, h))
      if (!(await new Promise<boolean>((done) => (grab = { layer, buffer, done })))) return null
      if (gpu.ended()) return null
      const px = new Uint8Array(4 * w * h), img = new ImageData(w, h)
      gpu.run(id, () => {
        bindFramebufferInfo(gl, box)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
        bindFramebufferInfo(gl, null)
      }) // the stage's, as engine.ts render() leaves it
      for (let y = 0; y < h; y++) img.data.set(px.subarray(4 * w * (h - 1 - y), 4 * w * (h - y)), 4 * w * y) // GL's rows go bottom up
      return img
    },
    read(p, key) {
      const [name, idx] = key.split('.')
      const i = idx === undefined ? -1 : Number(idx)
      const u = p.node === 'layer' ? layers[p.layer].v : nodeAt(p)?.u
      return bound.find((x) => x.u === u && x.name === name && x.i === i)?.y
    },
    world: layer => layers[layer]?.nodes[0]?.native?.world,
    loadingWorld: () => layers.some(l => l.nodes[0]?.native?.world?.pending),
    hidden: () => layers.every((l) => !!l.nodes[0]?.native?.hidden?.()),
    get limited() {
      return held.n
    },
  }
  // World candidates upload, compile and draw on the first render after decode.
  const drawScene = running.render
  const saved: Record<string, unknown> = Object.create(null)
  const vectors: Record<string, number[]> = Object.create(null)
  const rests: number[] = []
  running.render = (f, s, out, clip) => {
    if (gpu.ended()) return
    gpu.run(id, () => {
      glideFrame(gliding, f.time, write) // the underlying glide continues, even behind a fragment
      const target = clip?.entry.target
      const n = target && nodeAt(target.path)
      if (own || !clip || clip.entry.cue.scene !== id || !target || n?.def !== target.def) return drawScene(f, s, out)
      const values = target.clips[clip.ordinal]
      const { u } = n
      for (const key in values) saved[key] = u[key]
      for (let i = 0; i < bound.length; i++) rests[i] = bound[i].rest
      treated = n
      portrait = clip.fragment.portrait && n.def.id === 'native/slit-vision-ii' ? clip : undefined
      try {
        for (const key in values) write(u, key, values[key], vectors)
        drawScene(f, s, out)
      } finally {
        for (const key in values) u[key] = saved[key]
        for (let i = 0; i < bound.length; i++) bound[i].rest = rests[i]
        portrait = treated = undefined
      }
    })
  }
  running.dispose = () => { if (!gpu.ended()) gpu.run(id, dispose) }
  return running
}

const cache = new Map<SceneId, Live>()
/** A removed or replaced scene can already be in the prepare-ahead cache. */
export function evict(id: SceneId) {
  cache.get(id)?.dispose()
  cache.delete(id)
}
const find = (id: SceneId) => edit.docs.get(id) ?? library.get(id) // the panel's copy first (edit.ts)
const resolvePreset = (doc: SceneDoc) => presetNode(doc, catalog, library.presets)
export const cuePresetGuard = (cue: Cue) => presetGuard(cue, library.get, find, resolvePreset)

/** The live instance of a scene, built on first use and cached by id. */
export function live(id: SceneId): Live {
  let l = cache.get(id)
  if (!l) {
    if (!find(id)) throw new Error(`unknown scene ${id}`)
    cache.set(id, (l = gpu.run(id, () => create(id))))
  }
  return l
}

/** A library tile's own instance (2b S3.2, design S6): `doc` into the caller's w×h target, outside `cache`, so
 *  prepare() never frees it. Its own temps and flash budget; natives made for [w, h], so the heavy ones shrink (the
 *  ring, scatter's grid, the point counts); a `res` < 1 layer scales with it through its own `small`; a milk/* layer
 *  takes a pooled visualizer, sized to the tile at its draw. dispose() frees all of it. */
export const tile = (doc: SceneDoc, w: number, h: number): Live => gpu.run(doc.id, () => create(doc.id, { doc, size: [w, h] }))

const edited = () => live(store.getSnapshot().edited)
const refreshWorld = () => store.patch({ worldRev: store.getSnapshot().worldRev + 1 })
const rerender = () => store.patch({ editRev: store.getSnapshot().editRev + 1 })
/** A structural edit (design E6): the doc changes, `sync` mirrors that one op on the running scene, the panel
 *  re-renders once. Returns what the op returned (a removed node or layer, the old gen or blend); false: refused,
 *  nothing synced. */
function restructure<T>(apply: (doc: SceneDoc) => T, sync: (l: Live) => void): T | false {
  const l = edited()
  const r = apply(l.doc)
  if (r === false) return false
  trackDraft(l.doc.id, l.doc)
  gpu.run(l.doc.id, () => sync(l))
  rerender()
  return r
}
const fresh = (ref: string) => edit.newNode(ref, catalog.get(ref)?.bind) // with its VJW_BIND suggestions

// The plain ops (design S2): the doc, then the same op on the running scene. `panel` records them; undo and redo run
// them again, so they record nothing.
const op = {
  addFx: (layer: number, n: NodeDoc, at: number) => restructure((d) => edit.addFx(d, layer, n, at), (l) => l.addFx(layer, at)),
  removeFx: (layer: number, i: number) => restructure((d) => edit.removeFx(d, layer, i), (l) => l.removeFx(layer, i)),
  moveFx: (layer: number, from: number, to: number) => restructure((d) => edit.moveFx(d, layer, from, to), (l) => l.moveFx(layer, from, to)),
  setGen: (layer: number, n: NodeDoc, world?: WorldSpec) => restructure((d) => edit.setGen(d, layer, n, world), (l) => l.setGen(layer)),
  insertLayer: (ld: LayerDoc, at: number) => restructure((d) => edit.insertLayer(d, ld, at), (l) => l.addLayer(at)),
  removeLayer: (i: number) => restructure((d) => edit.removeLayer(d, i), (l) => l.removeLayer(i)),
  moveLayer: (from: number, to: number) => restructure((d) => edit.moveLayer(d, from, to), (l) => l.moveLayer(from, to)),
  setBlend: (layer: number, b: Blend) => restructure((d) => edit.setBlend(d, layer, b), (l) => l.setBlend(layer, b)),
  setMask: (layer: number, m: MaskMode | undefined) => restructure((d) => edit.setMask(d, layer, m), (l) => l.setMask(layer, m)),
  setClip: (layer: number, c: Clip | undefined) => restructure((d) => edit.setClip(d, layer, c), (l) => l.setClip(layer, c)),
  setGenre: (g: PresetId | undefined) => restructure((d) => edit.setGenre(d, g), () => {}), // app.ts reads the doc's per frame: nothing to mirror
  setPost: (n: NodeDoc | undefined) => restructure((d) => edit.setPost(d, n), (l) => l.setPost()),
  setName: (layer: number, name: string | undefined) => restructure((d) => edit.setName(d, layer, name), () => {}), // linkAt reads the doc's names per frame
  /** As setValue: in place, no re-render (a slider's drag). */
  setXf(layer: number, xf: Xf | undefined, bind?: LayerDoc['bind']) {
    const l = edited()
    const old = edit.setXf(l.doc, layer, xf, bind)
    l.setXf(layer) // rebinds from the doc
    return old
  },
  setValue(p: edit.NodePath, input: string, v: Value | undefined) {
    const l = edited()
    const old = edit.setValue(l.doc, p, input, v)
    l.set(p, input, v)
    return old
  },
  /** `glide`: the running scene gets there over MORPH_S (Live.glide); the doc at once. */
  setValues(p: edit.NodePath, values: Readonly<Record<string, Value | undefined>>, glide = false) {
    const l = edited()
    const old = edit.setValues(l.doc, p, values)
    if (glide) l.glide(p, values)
    else for (const [k, v] of Object.entries(values)) l.set(p, k, v)
    return old
  },
  setBinding(p: edit.NodePath, key: string, b: Binding | null) {
    const l = edited()
    const old = edit.setBinding(l.doc, p, key, b)
    l.rebind()
    return old
  },
}

/** Runs a structural op and records it with its inverse (design S3), made from what it returned; false: refused,
 *  nothing recorded. */
function act<T>(run: () => T | false, undo: (r: T) => unknown, keys?: readonly string[], fresh?: WorldAssets) {
  const release = keys?.length ? retain(keys, fresh) : undefined
  const r = run()
  if (r === false) {
    release?.()
    return false
  }
  edits.record({ undo: () => undo(r), redo: run, release })
  return true
}
/** A value or binding step: its undo and redo re-render the panel, which a drag never does. */
const shown = (f: () => unknown) => () => {
  f()
  rerender()
}
/** A layer at `at` (the top without); false at LAYERS_MAX layers. Duplicate = a structuredClone of one at i + 1. */
const insertLayer = (ld: LayerDoc, at = edited().doc.layers.length) => act(() => op.insertLayer(ld, at), () => op.removeLayer(at), ld.world?.assets)

/** The panel's actions on the edited scene (design E6, contract CP5). Each records its inverse into `edits` (design S3)
 *  where it has the data: the old value, the removed node or layer. setValue and setBinding change the running scene
 *  in place and no store field: a dragged slider never re-renders React, and one drag is one step (by key). A
 *  structural one builds only what it added and frees only what it removed. Moving an fx across layers: not built. */
export const panel = {
  addWorld(spec?: WorldSpec, assets?: WorldAssets) {
    const layer = edit.newLayer({ ref: 'native/world' })
    if (spec) layer.world = parseWorld(spec)
    const doc = edited().doc
    const at = doc.layers.length
    const addFinish = layer.world?.stage === 'night-shift' && !doc.post
    return act(() => {
      if (!op.insertLayer(layer, at)) return false
      if (addFinish) op.setPost({ ref: finish.id, values: { bloom: .18, vignette: .43, saturation: 1.08, contrast: 1.07 } })
      return true
    }, () => {
      if (addFinish) op.setPost(undefined)
      op.removeLayer(at)
    }, layer.world!.assets, assets)
  },
  /** Pass a fresh spec and a stable field key for a drag. One inverse per drag. */
  setWorld(layer: number, next: WorldSpec, field?: string | symbol, assets?: WorldAssets) {
    const old = edited().doc.layers[layer].world!
    const clean = parseWorldEdit(old, next)
    const key = !field || assets ? undefined : typeof field === 'symbol' ? field : `world/${layer}/${field}`
    const release = retain([...old.assets, ...clean.assets], assets)
    const apply = (spec: WorldSpec) => {
      const l = edited()
      gpu.run(l.doc.id, () => l.world(layer)!.edit(spec, assets))
      edit.setWorld(l.doc, layer, spec)
      trackDraft(l.doc.id, l.doc)
      refreshWorld()
    }
    try {
      apply(clean)
    } catch (error) {
      release()
      throw error
    }
    edits.record({ undo: () => apply(old), redo: () => apply(clean), key, release })
  },
  /** Duplicate from a leased digest, or add/replace with a verified local GLB.
   *  Only a successful first draw enters the document and its history. */
  async loadWorld(layer: number, item: WorldInstance, blob?: Blob, name?: string) {
    const l = edited(), world = l.world(layer)!, id = l.doc.id
    const off = store.subscribe(() => {
      if (store.getSnapshot().edited !== id) world.cancel()
    })
    try {
      const next = await world.load(item, blob, name)
      if (!next || l !== edited()) return false
      const at = l.doc.layers.findIndex((_, i) => l.world(i) === world)
      if (at < 0) return false
      panel.setWorld(at, next, undefined, blob && new Map([[item.digest, blob]]))
      return true
    } finally { off() }
  },
  setValue(p: edit.NodePath, input: string, v: Value) {
    const old = op.setValue(p, input, v)
    edits.record({ undo: shown(() => op.setValue(p, input, old)), redo: shown(() => op.setValue(p, input, v)), key: `${p.layer}/${p.node}/${input}` })
  },
  /** A preset (presets.ts) onto node `p`: exactly its values, one undo step; the panel's controls start again from them.
   *  `glide` (a pick of the scene on stage): the picture glides there over MORPH_S (the donor's preset morph); its undo
   *  and redo land at once. */
  setValues(p: edit.NodePath, values: Readonly<Record<string, Value>>, glide = false) {
    const old = op.setValues(p, values, glide)
    edits.record({ undo: shown(() => op.setValues(p, old)), redo: shown(() => op.setValues(p, values)) })
    rerender()
  },
  /** The edited scene's node with presets: the first one with any, layer by layer, a generator before its effects (vs3
   *  limitless is a filter); its list: the factory's, then the user's from `factory` on. `now`: the one its values
   *  match, undefined: custom. Undefined before Start, or with none. */
  presetNode(doc?: SceneDoc) {
    if (!doc && !store.getSnapshot().edited) return undefined
    return resolvePreset(doc ?? edited().doc)
  },
  /** presetNode()'s next (1) or previous (-1) preset; from custom the first or the last (keys ↓ / ↑, app.ts). */
  stepPreset(d: 1 | -1) {
    const t = panel.presetNode()
    if (!t) return
    const n = t.list.length, i = t.now ? t.list.indexOf(t.now) : d > 0 ? -1 : n
    panel.setValues(t.path, t.list[(i + d + n) % n].values, true)
  },
  /** presetNode()'s values as the user's preset `name`, over one of that name. */
  savePreset(name: string) {
    const t = panel.presetNode()
    if (t) library.savePreset(t.ref, name, savable(t.def, t.cur))
  },
  /** An event's trigger: it fires on the node's next draw only (run() clears it), and never reaches the doc or undo. */
  pulse: (p: edit.NodePath, input: string) => edited().set(p, input, true),
  /** The editor's New (2b S2.4): an unsaved one-layer Spectrum scene. Returns its id, for the caller's cut. */
  newScene: () => edit.newScene(fresh('native/spectrum')).id,
  setBinding(p: edit.NodePath, key: string, b: Binding | null) {
    const old = op.setBinding(p, key, b)
    if (old === false) return // refused (edit.ts): nothing to undo
    edits.record({ undo: shown(() => op.setBinding(p, key, old)), redo: shown(() => op.setBinding(p, key, b)), key: `${p.layer}/${p.node}/${key} bind` })
  },
  addFx(layer: number, ref: string, at = edited().doc.layers[layer].fx.length) {
    const n = fresh(ref)
    return act(() => op.addFx(layer, n, at), () => op.removeFx(layer, at))
  },
  removeFx: (layer: number, i: number) => act(() => op.removeFx(layer, i), (n) => op.addFx(layer, n, i)),
  moveFx: (layer: number, from: number, to: number) => act(() => op.moveFx(layer, from, to), () => op.moveFx(layer, to, from)),
  /** `gen`: a catalog ref, or a node to copy (a library toy, 2b S3.1: its code is in the node). */
  setGen(layer: number, gen: string | NodeDoc) {
    const n = typeof gen === 'string' ? fresh(gen) : structuredClone(gen)
    if (n.ref === 'native/world' && edited().doc.layers.some(l => l.world)) return false
    const world = edited().doc.layers[layer].world
    return act(() => op.setGen(layer, n), (old) => op.setGen(layer, old, world), world?.assets)
  },
  insertLayer,
  addLayer: (genRef: string) => insertLayer(edit.newLayer(fresh(genRef))),
  removeLayer: (i: number) => act(() => op.removeLayer(i), (ld) => op.insertLayer(ld, i), edited().doc.layers[i].world?.assets),
  moveLayer: (from: number, to: number) => act(() => op.moveLayer(from, to), () => op.moveLayer(to, from)),
  setBlend: (layer: number, b: Blend) => act(() => op.setBlend(layer, b), (old) => op.setBlend(layer, old)),
  /** camera CP1: 'person' | 'background', undefined = none (S1.5's setMask). */
  setMask: (layer: number, m: MaskMode | undefined) => act(() => op.setMask(layer, m), (old) => op.setMask(layer, old)),
  /** The show composition: 'inside' | 'outside' the scene's frame layer, undefined = none. */
  setClip: (layer: number, c: Clip | undefined) => act(() => op.setClip(layer, c), (old) => op.setClip(layer, old)),
  /** The scene's genre profile (doc.ts), undefined = none: app.ts puts it in force while the scene is on stage. */
  setGenre: (g: PresetId | undefined) => act(() => op.setGenre(g), (old) => op.setGenre(old)),
  /** The Look switch (GPU engine 2.8): on, a finish at its defaults (doc.post); off, none. One undo step. */
  setPost: (on: boolean) => act(() => op.setPost(on ? edit.newNode(finish.id) : undefined), (old) => op.setPost(old)),
  /** The layer's xf (GPU engine 4.5): all four keys, or undefined (the whole stage); never one key alone, which would
   *  place the layer at NaN. `key`: a slider's, so one drag is one step, as setValue's; without one (on / off) the
   *  panel re-renders, its sliders come or go. */
  setXf(layer: number, xf: Xf | undefined, key?: string) {
    const [old, bind] = op.setXf(layer, xf) // off: its x…rot bindings go in this step too (backlog L72)
    edits.record({ undo: shown(() => op.setXf(layer, old, bind)), redo: shown(() => op.setXf(layer, xf)), key })
    if (!key) rerender()
  },
  /** The layer's name (what a `layer:<name>` link reads), undefined: none. The caller keeps LAYER_NAME (fx/toy.ts). */
  setName: (layer: number, name: string | undefined) => act(() => op.setName(layer, name), (old) => op.setName(layer, old)),
  /** The AI's scene.put (GPU engine 10.3): `doc` becomes the edited scene's whole doc (its id kept), one undo step; the
   *  scene is built again from it at once (its toys are in the program cache by then: the put's check compiled them). */
  setDoc(doc: SceneDoc) {
    const id = store.getSnapshot().edited
    const swap = (d: SceneDoc) => {
      const old = edit.setDoc(live(id).doc, d)
      trackDraft(id, d)
      evict(id)
      live(id)
      rerender()
      return old
    }
    act(() => swap(doc), swap, [...keysOf(live(id).doc), ...keysOf(doc)])
  },
  /** Preview only (design S2): never saved, never undone. */
  mute: (layer: number, on: boolean) => edited().mute(layer, on),
  /** A pasted Shadertoy `mainImage` (spec §4.4, design E5) as a new top layer. Returns why not (too long, its compile
   *  log with the paste's line numbers, LAYERS_MAX layers), or null once the layer plays. */
  pasteToy(code: string, credit: string) {
    const gen = gpu.run(store.getSnapshot().edited, () => toyNode(code, credit))
    if (typeof gen === 'string') return gen
    return insertLayer(edit.newLayer(gen)) ? null : `The scene has ${LAYERS_MAX} layers: remove one first`
  },
  /** The shader editor (vs3 port): the edited scene's `layer` (G's layer target, 7.4) plays this Shadertoy code once it
   *  compiles, one undo step (the same code and credit: none). Its passes compile off the main thread while the layer's
   *  last good shader plays (GPU engine 9.1, design RA8). Resolves why not, as pasteToy, or when that layer plays no
   *  Shadertoy (the scene before the editor's draft lands); null once it plays; undefined when a newer edit of that
   *  layer began meanwhile, or another scene came on stage (then this edit is dropped). The layer's clock runs on, so
   *  iTime never restarts.
   *  ponytail: the swap's first draws still stall the GPU process (M4 / ANGLE Metal: ~0.35 s for five 64-line passes,
   *  ~1.7 s for five 256-line ones, as the sync path); draw each new program once, one a frame, before the swap if it shows. */
  setToy(code: string, credit: string, layer = 0) {
    const id = store.getSnapshot().edited, gen = toyNode(code, credit, false) // its checks, nothing compiled yet
    const def = typeof gen === 'string' ? undefined : toyDef(gen)
    const programs = def ? def.passes.map((p) => ({ vs: p.vs ?? def.vs, fs: p.fs ?? def.fs })) : []
    const swap = (lanes[layer] ??= newest((vs, fs) => gpu.run(store.getSnapshot().edited, () => programAsync(vs, fs, true))))(programs, () => {
      if (gpu.ended() || store.getSnapshot().edited !== id) return undefined
      const old = edited().doc.layers[layer]?.gen
      if (!old?.ref.startsWith('toy/')) return layer ? 'That layer plays no shader' : 'No shader scene on stage yet'
      if (typeof gen === 'string') return gen
      const why = gpu.run(id, () => toyPasses(gen, shotSize(), true)) // each pass a cache hit by now; a failed one compiles again here, for its log
      if (typeof why === 'string') return why
      if (old.code !== code || old.credit !== credit) panel.setGen(layer, gen)
      return null
    })
    const done = () => swaps.delete(swap)
    swaps.add(swap)
    swap.then(done, done)
    return swap
  },
  // Storage (design E4, plan S6.1). Each resolves to an error message, or null once stored.
  /** The edited scene into the library, its tile baked again (a Save as's new id bakes as any new block). A built-in
   *  can't be saved in place: its message says Save as. */
  async save() {
    await Promise.allSettled(swaps) // what the editor typed last first: a click on Save blurs its field, which runs setToy
    const { doc } = edited()
    try {
      const revision = edit.rev()
      await library.put(doc, draftAssets(doc))
      tiles.invalidate(doc.id, library.get(doc.id)) // the stored copy: later edits don't reach the tile
      if (revision === edit.rev()) {
        edit.dirty.delete(doc.id)
        trackDraft(doc.id)
      }
      return null
    } catch (e) {
      return (e as Error).message
    }
  },
  /** The edited scene as a new, unstarred user scene `id`, which takes its edits: the original goes back to its stored
   *  doc, built again when next shown. The caller cuts to `id` (director.cut), so the panel edits the new scene. A New
   *  draft has no stored doc to go back to: it stays in `docs`, since `store.edited` names it until the cut lands and a
   *  render in between must still find it. */
  async saveAs(name: string, id: SceneId = crypto.randomUUID()) {
    await Promise.allSettled(swaps) // as save()
    const { doc } = edited()
    const revision = edit.rev()
    try {
      await library.put({ ...doc, id, name, star: false, created: Date.now() }, draftAssets(doc))
    } catch (e) {
      return (e as Error).message
    }
    if (revision !== edit.rev()) return 'Saved a copy. Newer edits remain in the original draft.'
    if (library.get(doc.id)) edit.docs.delete(doc.id)
    trackDraft(doc.id)
    edit.dirty.delete(doc.id)
    panel.forget(doc.id)
    return null
  },
  /** Scene `id`'s live instance, built from a draft gone under another id (Save as; an AI save into its copy, aisave.ts
   *  aiSave): freed, so the scene is built again from its doc when next shown. The undo steps were that draft's. */
  forget(id: SceneId) {
    evict(id)
    edits.clear() // app.ts clears again when the cut lands
  },
  toggleStar() {
    const { id } = edited().doc
    library.setStar(id, !library.get(id)?.star)
  },
}

/** Prepare-ahead (design E2), between fades: builds these scenes now and disposes every other live instance, so a
 *  fade into the next scene neither builds nor frees anything. */
export function prepare(keep: readonly SceneId[]) {
  for (const id of cache.keys()) if (!keep.includes(id)) evict(id)
  for (const id of keep) {
    if (gpu.ended()) break
    live(id)
  }
}

const frame = () => new Promise(requestAnimationFrame)

/** Compile-all at Start (design E2): the programs of every effect in these scenes and of every transition, so no
 *  switch compiles mid-show.
 *  Shaders compile in parallel off the main thread (KHR_parallel_shader_compile; without it 4 per frame). A native's
 *  programs live inside its create(), so a throwaway instance compiles them into the engine's cache, one per frame. A
 *  native with warm() (milk/*: an async preset load) warms itself instead, awaited, one at a time. */
export async function warm(ids: readonly SceneId[], onProgress?: (done: number, total: number) => void) {
  if (!ids.length || gpu.ended()) return
  // Deduplicate the built-ins as before. Attribute a shared compile to its first requester.
  const owners = new Map<EffectDef, SceneId>()
  for (const id of ids) {
    const doc = find(id)
    if (!doc) continue
    for (const layer of doc.layers) for (const n of [layer.gen, ...layer.fx]) {
      const def = toyOf(n) ?? catalog.get(n.ref)
      if (def && !owners.has(def)) owners.set(def, id)
    }
    if (doc.post && !owners.has(finish)) owners.set(finish, id)
  }
  for (const ref of transitions) {
    const def = catalog.get(ref)
    if (def && !owners.has(def)) owners.set(def, ids[0])
  }
  const defs = [...owners.keys()]
  const natives = defs.filter((d) => 'create' in d) as NativeDef[]
  const shaders = defs.filter((d) => !('create' in d)) as ShaderDef[]
  let done = 0
  const tick = () => onProgress?.(++done, defs.length)
  onProgress?.(0, defs.length)
  const jobs: Promise<unknown>[] = []
  for (const [i, shader] of shaders.entries()) {
    if (gpu.ended()) return
    const { id, vs, fs } = shader
    const scene = owners.get(shader)!
    // A failed compile counts as done too: twgl logged it, and live() reports it when the scene is built.
    const toy = id.startsWith('toy/') // a Shadertoy code's: the bounded cache, where node() looks
    if (PARALLEL) jobs.push(gpu.run(scene, () => programAsync(vs, fs, toy)).catch(() => {}).finally(tick))
    else {
      gpu.run(scene, () => program(vs, fs, toy))
      tick()
      if (i % 4 === 3) await frame()
    }
  }
  for (const d of natives) {
    if (gpu.ended()) return
    const id = owners.get(d)!
    if (d.warm) await gpu.run(id, () => d.warm!())
    else gpu.run(id, () => d.create(gl).dispose?.())
    tick()
    await frame()
  }
  await Promise.all(jobs)
}
