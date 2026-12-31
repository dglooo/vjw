// МНОГОРУКОСТЬ · Three.js r187 (MIT). The sun, its tracery, a tape of his best gestures as a fan of arms, dust, and he himself in front.
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, ExternalTexture, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, WebGLArrayRenderTarget, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import { arms, type Arm, type Bits, type Head } from './arms'
import { PAIRS, place, type Take } from './score'
import bakeFrag from './bake.frag?raw'
import seenFrag from './seen.frag?raw'
import matteFrag from './matte.frag?raw'
import lensGlsl from './lens.glsl?raw'
import sunFrag from './sun.frag?raw'
import linesFrag from './lines.frag?raw'
import armVert from './arm.vert?raw'
import armFrag from './arm.frag?raw'
import dustVert from './dust.vert?raw'
import dustFrag from './dust.frag?raw'
import manFrag from './man.frag?raw'

const { exp, floor, max, min } = Math
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`), ...Array.from({ length: 8 }, (_, i) => `unit${i}.TEXTURE_2D_ARRAY`)]
const ARMS = 2 * PAIRS, LAYERS = 16, MOTES = 9600, GOOD = .33
const CROWN = .075, HALF = .158 // where his crown is in the world, half the width of his head there
export interface Eyes { image: WebGLTexture; mask: WebGLTexture; bits: Bits | null; stats: { area: number; cx: number }; aspect: number; mirror: boolean; cut: number; frame: string }
interface Gesture { layer: number; head: Head; sides: readonly [Arm | null, Arm | null]; way: number; wide: number; born: number }
const COPY = 'precision highp float;\nuniform sampler2D uFigure;\nuniform vec2 uRes;\nlayout(location=0) out vec4 frag;\nvoid main() { frag = texture(uFigure,gl_FragCoord.xy/uRes); }'

export function handsStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), BAKE = tile ? 256 : 1024, SEEN = [640, 360] as const, FIGURE = tile ? [320, 180] as const : [960, 540] as const
  const mips = { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }
  const stuff = new WebGLRenderTarget(BAKE, BAKE, { ...mips, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 })
  const seen = new WebGLRenderTarget(...SEEN, { ...mips, count: 2 }), figure = new WebGLRenderTarget(...FIGURE, mips)
  const tape = new WebGLArrayRenderTarget(...FIGURE, tile ? 1 : LAYERS, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
  const world = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
  const image = new ExternalTexture(), mask = new ExternalTexture()
  const val = <T>(value: T) => ({ value }), vecs = (n: number) => val(new Float32Array(4 * n))
  const u = {
    uImage: val(image), uMask: val(mask), uHim: val(seen.textures[0]), uWall: val(seen.textures[1]), uFigure: val(figure.texture), uTape: val(tape.texture), uStuff: val(stuff.texture),
    uRes: val([16, 16] as readonly number[]), uView: val([0, 0, 1, 0]), uFit: val(1), uTime: val(0), uSun: val([0, 0, 1, 0]), uRing: vecs(4), uRose: val([1, 0, 1, 1]), uTight: val(0), uDark: val(0), uFlare: val(0), uWide: val(16 / 9), uBody: val([.9, .1, .1, 0]),
    uBone: vecs(ARMS), uTip: vecs(ARMS), uLook: vecs(ARMS), uFrom: vecs(ARMS), uHead: vecs(ARMS), uThrow: val([9, 0, 9, 0]), uPlace: val([.9, .1, 1, 0]), uStand: val([0, CROWN, 1, 1]),
  }
  const flat = { depthTest: false, depthWrite: false }, over = { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }, glow = { ...over, blendDst: OneFactor }
  const lens = (src: string) => src.replace(/((precision high\w+ \w+;\n)+)/, (m: string) => m + lensGlsl)
  const make = (vertexShader: string, fragmentShader: string, more: object = {}) => new RawShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, uniforms: u, defines: { ARMS }, vertexShader, fragmentShader, ...flat, ...more })
  const put = (...all: { frustumCulled: boolean; renderOrder: number }[]) => {
    const s = new Scene()
    all.forEach((o, i) => { o.frustumCulled = false; o.renderOrder = i; s.add(o as InstanceType<typeof Mesh>) })
    return s
  }
  const pass = (fragment: string, more?: object) => new Mesh(quad, make(quadVert, fragment, more))
  // One strip for every arm.
  const LONG = 26, at: number[] = [], faces: number[] = []
  for (let k = 0; k < ARMS; k++) for (let i = 0; i <= LONG; i++) {
    const n = at.length / 3
    at.push(i / LONG, -1, k, i / LONG, 1, k)
    if (i < LONG) faces.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
  }
  const strips = new BufferGeometry(), motes = new BufferGeometry(), dice = new Float32Array(4 * MOTES)
  strips.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  strips.setIndex(faces)
  for (let i = 0; i < dice.length; i++) { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; dice[i] = x - floor(x) }
  motes.setAttribute('position', new BufferAttribute(dice, 4))
  const scenes = {
    bake: put(pass(bakeFrag)), see: put(pass(seenFrag)), matte: put(pass(matteFrag)), keep: put(pass(COPY)),
    world: put(pass(lens(sunFrag)), new Mesh(strips, make(lens(armVert), lens(armFrag), over)), pass(lens(linesFrag), glow), new Points(motes, make(lens(dustVert), dustFrag, over)), pass(lens(manFrag), over)),
  }
  const go = (to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size: readonly number[], layer = 0) => {
    u.uRes.value = size
    R.setRenderTarget(to, layer)
    R.render(scene, camera)
  }
  const find = arms(), kept: Gesture[] = [], cast: (Gesture | null)[] = Array(PAIRS).fill(null), ids: number[] = Array(PAIRS).fill(-1)
  let baked = false, frame = '', cut = NaN, here = 0, met = false, scale = 1.35, body: ReturnType<typeof find> = null, since = 9, count = 0, turn = 0

  /** Keeps this moment on the tape, if a hand is up, clear and somewhere new, in place of the oldest one that is not in the fan. */
  function keep(now: NonNullable<typeof body>, way: number, wide: number) {
    const last = kept.at(-1), best = max(now.sides[0]?.good ?? 0, now.sides[1]?.good ?? 0)
    if (best < GOOD || last && [0, 1].every(i => { const a = now.sides[i], b = last.sides[i]; return !a || a.good < GOOD || !!b && Math.hypot(a.hand[0] - b.hand[0], a.hand[1] - b.hand[1]) < (since > 2.5 ? .4 : 1.2) * now.head.half })) return
    let layer = kept.length < LAYERS ? kept.length : -1
    if (layer < 0) {
      const old = kept.findIndex(g => !cast.includes(g))
      if (old < 0) return
      layer = kept.splice(old, 1)[0].layer
    }
    go(tape as never, scenes.keep, FIGURE, layer)
    since = 0
    kept.push({ layer, head: { ...now.head }, sides: now.sides, way, wide, born: count++ })
    const empty = cast.indexOf(null)
    if (empty >= 0) cast[empty] = kept.at(-1)!
  }
  return {
    warm() {
      guard('upload', () => {
        gl.bindVertexArray(null)
        world.setSize(16, 16)
        u.uImage.value = u.uMask.value = null as never
        for (const [to, s] of [[seen, scenes.see], [figure, scenes.matte], [tape, scenes.keep], [world, scenes.world]] as const) go(to as never, s, [16, 16])
      })
    },
    /** For the test and the tool: how many of his gestures are on the tape. */
    tape: () => kept.length,
    render(w: number, h: number, t: Take, _v: Readonly<Record<string, Value>>, eyes: Eyes | null, dt: number) {
      const there = !!eyes && eyes.stats.area > .012, way = eyes?.mirror ? -1 : 1
      const fit = max(.56, min(1, w / h / 1.62)) // a tall stage shows less of the fan and more of him
      u.uFit.value = fit
      u.uView.value = t.view
      u.uTime.value = t.sim
      u.uSun.value = t.sun
      u.uRing.value.set(t.rings)
      u.uRose.value = t.rose
      u.uTight.value = t.tight
      u.uFlare.value = t.flare
      u.uThrow.value = t.throw
      const dark = t.moon * (t.on ? 1 : .55 * t.fold)
      u.uDark.value = dark
      return guard('render', () => {
        gl.bindVertexArray(null)
        if (!baked) go(stuff, scenes.bake, [BAKE, BAKE])
        baked = true
        world.setSize(w, h)
        if (eyes && (eyes.cut !== cut || t.reset)) {
          // Another take or another camera: the gestures of the old one are gone.
          cut = eyes.cut
          kept.length = 0
          cast.fill(null)
          met = false
        }
        if (there && eyes.frame !== frame) {
          frame = eyes.frame
          image.sourceTexture = eyes.image
          mask.sourceTexture = eyes.mask
          u.uImage.value = image
          u.uMask.value = mask
          u.uWide.value = eyes.aspect
          body = eyes.bits ? find(eyes.bits, eyes.aspect, eyes.stats.cx, !met) : body
          if (body) u.uBody.value = [body.head.x, body.head.top, body.head.half, 1]
          go(seen, scenes.see, SEEN)
          go(figure, scenes.matte, FIGURE)
          if (body) {
            // The picture of the camera ends below the frame, never in it.
            const { half, top } = body.head, want = max(HALF / half, (1.12 / fit + CROWN) / max(.2, 1 - top))
            scale = met ? scale + (want - scale) * .06 : want
            met = true
            if (since > .3 && !tile) keep(body, way, eyes.aspect)
          }
        }
        since += dt
        if (!there && here < .01) met = false
        here = t.reset ? +(there && !!body) : here + (+(there && !!body) - here) * (1 - exp(-dt / .22))

        for (let j = 0; j < PAIRS; j++) {
          const id = floor(t.walk) - ((floor(t.walk) - j) % PAIRS + PAIRS) % PAIRS, rank = t.walk - id
          if (id !== ids[j]) {
            // Newer gestures first; when he has had his arms down for long, the last ones go round. Until he has made a few, some hands are drawn.
            ids[j] = id
            cast[j] = [...kept].reverse().find(g => !cast.includes(g)) ?? (kept.length > 3 ? kept[turn++ % kept.length] : null)
          }
          const g = cast[j]
          for (const side of [-1, 1]) {
            const i = 2 * j + (side > 0 ? 1 : 0), o = 4 * i, p = place(t, rank, side)
            const own = g ? g.sides[side * g.way > 0 ? 1 : 0] : null, other = g ? g.sides[side * g.way > 0 ? 0 : 1] : null, mine = !!own && own.good >= GOOD && own.good > .5 * (other?.good ?? 0), arm = mine ? own : other && other.good >= GOOD ? other : null
            const size = g ? .85 * HALF / g.head.half : 1
            u.uBone.value.set([...p.shoulder, ...p.elbow], o)
            u.uTip.value.set([...p.hand, size, g?.layer ?? 0], o)
            u.uLook.value.set([p.solid * here, p.sharp, p.dust, +!!arm], o)
            if (g && arm) {
              u.uFrom.value.set([...arm.hand, ...arm.dir], o)
              u.uHead.value.set([g.head.x, g.head.top, g.head.half, g.way * (mine ? 1 : -1)], o)
            } else u.uHead.value.set([0, 0, 1, side], o)
          }
        }
        if (body) u.uPlace.value = [body.head.x, body.head.top, scale * way, here * t.man]
        else u.uPlace.value = [.9, .1, 1, 0]
        u.uStand.value = [0, CROWN, 1 - .8 * dark, 1 + .35 * dark]
        go(world, scenes.world, [w, h])
        return texture(world)
      }, world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        const gone = new Set<{ dispose(): void }>([quad, strips, motes, stuff, seen, figure, tape as never, world])
        for (const s of Object.values(scenes)) for (const o of s.children) gone.add(o.material)
        for (const o of gone) o.dispose()
      })
    },
  }
}
