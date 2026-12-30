// ОПОЗДАВШИЕ ЗЕРКАЛА · Three.js r187 (MIT). He on a tape of two seconds, the mirrors that play it, their picture in the water, the air, a lens.
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, ExternalTexture, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Vector3, WebGLRenderTarget, ZeroFactor,
} from 'three'
import type { Value } from '../../fx/types'
import { ring } from '../../scenes/history'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import type { Person } from '../cinder/person'
import seenFrag from '../cinder/seen.frag?raw'
import reliefFrag from '../volt/relief.frag?raw'
import { silhouette, type Bits } from '../volt/silhouette'
import { measure } from './body'
import quadVert from '../rustle/quad.vert?raw'
import { RINGS, type Take } from './score'
import { hash, prisms, shatter } from './shatter'
import { MOST, shoot, tall } from './shots'
import bakeFrag from './bake.frag?raw'
import lightGlsl from './light.glsl?raw'
import figureFrag from './figure.frag?raw'
import glassVert from './glass.vert?raw'
import glassFrag from './glass.frag?raw'
import personVert from './person.vert?raw'
import personFrag from './person.frag?raw'
import waterVert from './water.vert?raw'
import waterFrag from './water.frag?raw'
import plateFrag from './plate.frag?raw'
import lensFrag from './lens.frag?raw'

const { exp, max, min, sin } = Math
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`), ...Array.from({ length: 8 }, (_, i) => `unit${i}.TEXTURE_2D_ARRAY`)]
const chunk = (src: string, part: string) => src.replace(/((precision high\w+ \w+;\n)+)/, (m: string) => m + part)
const MAP = [640, 360] as const, FRAMES = 48, RATE = 24, CROWN = 1.72
const ROWS = 36
const EMPTY = 8 // s without anybody in front of the camera until somebody of the dark takes his place
interface Eyes { image: WebGLTexture; mask: WebGLTexture; bits: Bits | null; cut: number; empty: boolean }
const smooth = (x: number) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x) }
/** The two beams: where from, how strong · their way, how wide they open. */
const BEAMS = [[-3.05, 2.42, -.55, 1.9], [.72, -.46, -.52, .17], [3.5, 3.3, -3.6, .6], [-.62, -.62, -.3, .17]] as const

export function mirrorStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), BAKE = tile ? 256 : 1024, FIGURE = tile ? [288, 252] as const : [1152, 1008] as const
  const target = (w: number, h: number, more: object = {}) => new WebGLRenderTarget(w, h, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, ...more }), mips = { generateMipmaps: true, minFilter: LinearMipmapLinearFilter }
  const wet = target(BAKE, BAKE, { ...mips, type: undefined, count: 2, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 })
  const seen = target(...MAP, mips), relief = target(...MAP), figure = new WebGLRenderTarget(...FIGURE, { depthBuffer: false })
  const world = fit(null, 16, 16, tile ? 1 : 4), under = target(16, 16, { ...mips, depthBuffer: true }), plate = target(16, 16), soft = target(16, 16), done = target(16, 16)
  const tape = guard('tape', () => ring(gl, FIGURE, FRAMES))
  const image = new ExternalTexture(), mask = new ExternalTexture(), reel = new ExternalTexture(tape.tex)
  const val = <T>(value: T) => ({ value }), vecs = (n: number) => val(new Float32Array(4 * n))
  const u = {
    uImage: val(image), uMask: val(mask), uWas: val(wet.textures[0]), uNow: val(seen.texture), uRelief: val(relief.texture), uNowHim: val(figure.texture), uTape: val(reel), uReel: val([0, FRAMES, 0, RATE]), uLive: val(0), uKeep: val(0), uPose: val(0), uWide: val(16 / 9), uUnit: val(1), uCard: val([1, 1, 0, 0]), uHem: val([0, 0, .2, .2]), 
    uWet: val(wet.textures[0]), uWave: val(wet.textures[1]), uUnder: val(under.texture), uRoom: val(world.texture), uSharp: val(plate.texture), uSoft: val(soft.texture),
    uRes: val([16, 16] as readonly number[]), uEyeAt: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]), uFocus: val([5, 0]), uFlip: val(1), uTrace: val(0),
    uFoot: vecs(MOST), uSlab: vecs(MOST), uMood: vecs(MOST), uFace: vecs(MOST), uGlare: vecs(MOST), uMore: vecs(MOST), uRing: vecs(RINGS), uBeam: vecs(4), uWell: val([0, 0, 1, 0]), uKey: val([1, .5, .2, 1]), uHeart: val(new Vector3()), uTall: val(1),
    uSwirl: val(0), uRun: val(0), uSpark: val(0), uStorm: val(1), uOut: val(1), uDrift: val(0), uFlash: val(0), uLong: val(1), uMirror: val(.4), uCalm: val(1), uFilm: val(1), uMist: val(1), uHalo: val(0), uBank: val(1),
  }
  const flat = { depthTest: false, depthWrite: false }
  const make = (vertexShader: string, fragmentShader: string, more: object = {}, own: object = {}) => new RawShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, uniforms: { ...u, ...own }, defines: { MOST, RINGS, ...('MERGE' in more ? { MERGE: 1 } : {}) }, vertexShader, fragmentShader, ...Object.fromEntries(Object.entries(more).filter(([k]) => k !== 'MERGE')) })
  const over = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendEquationAlpha: AddEquation, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } // how far it is stays in alpha
  const put = (...all: InstanceType<typeof Mesh>[]) => {
    const s = new Scene()
    all.forEach((o, i) => { o.frustumCulled = false; o.renderOrder = i; s.add(o) })
    return s
  }
  const pass = (fragment: string, more: object = {}, own: object = {}) => new Mesh(quad, make(quadVert, fragment, { ...flat, ...more }, own))
  const sheets = Array.from({ length: MOST }, (_, k) => k ? shatter(k, [.3 + .4 * hash(k + .3), .35 + .4 * hash(k + .7)], tile ? 5 : 9, 2, 3) : shatter(7, [.42, .56], tile ? 7 : 13, 3, .9))
  sheets[1] = shatter(5, [.55, .62], tile ? 6 : 7, 1, 2.6, .5) // the cracked one of the picture
  const cut = prisms(sheets), pieces = new BufferGeometry()
  for (const [name, data, n] of [['position', cut.at, 3], ['aOut', cut.out, 3], ['aCell', cut.cell, 4], ['aId', cut.id, 4]] as const) pieces.setAttribute(name, new BufferAttribute(data, n))
  const glass = make(glassVert, chunk(glassFrag, lightGlsl)), him = make(personVert, personFrag, over), trace = make(personVert, personFrag, { ...over, blendSrc: ZeroFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: ZeroFactor }, { uTrace: val(1) })
  const sky = 'precision highp float;\nlayout(location=0) out vec4 frag;\nvoid main() { frag = vec4(0.,0.,0.,30.); }', mapped = { uRes: val(MAP) }
  const shapes = [new Mesh(pieces, glass), new Mesh(quad, him), new Mesh(quad, trace)]
  const scenes = {
    bake: put(pass(bakeFrag)), see: put(pass(seenFrag, {}, mapped)), raise: put(pass(reliefFrag, {}, mapped)), figure: put(pass(figureFrag)),
    under: put(pass(sky), new Mesh(pieces, glass), new Mesh(quad, him)),
    room: put(pass(sky), shapes[0], new Mesh(quad, make(waterVert, chunk(waterFrag, lightGlsl))), shapes[1], shapes[2]),
    air: put(pass(chunk(plateFrag, lightGlsl))), lens: put(pass(lensFrag)), print: put(pass(lensFrag, { MERGE: 1 })),
  }
  const go = (to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size?: readonly number[]) => {
    if (size) u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  let baked = false
  function draw(w: number, h: number, alone: boolean) {
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const, [focus, blur] = u.uFocus.value, eye = u.uEyeAt.value
    for (const o of [world, plate, done]) o.setSize(w, h)
    for (const o of [under, soft]) o.setSize(...half)
    // Everything a second time, upside down below the water.
    u.uFlip.value = -1
    go(under, scenes.under, half)
    u.uFlip.value = 1
    for (const m of shapes) m.visible = !alone
    go(world, scenes.room, [w, h])
    go(plate, scenes.air)
    if (blur <= 0 || !eye) return texture(plate)
    u.uFocus.value = [focus, blur * .5]
    go(soft, scenes.lens, half)
    u.uFocus.value = [focus, blur]
    go(done, scenes.print, [w, h])
    return texture(done)
  }

  const rows = new Float32Array(2 * ROWS)
  let hem = [0, .19], scale = 1.05, sure = 0, met = false, clock = 0, away = 0, dark = false, here = 0, resets = 0
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  /** One more picture of him for the tape. */
  function look(who: Person, eyes: Eyes | null, time: number, cut_: boolean) {
    const live = eyes && !dark
    image.sourceTexture = eyes?.image ?? null
    mask.sourceTexture = eyes?.mask ?? null
    u.uImage.value = u.uMask.value = (live ? null : wet.textures[0]) as never
    if (live) {
      u.uImage.value = image
      u.uMask.value = mask
    }
    u.uLive.value = +!!live
    u.uPose.value = 1.7 * time
    u.uWide.value = who.wide
    u.uUnit.value = who.unit
    // Feet that the camera sees stand on the ground of the water. Else his picture hangs from its crown, and below it he goes on in the dark.
    // Where the lens cuts him off: his middle and half his width there. How large he is, his head tells.
    if (live && eyes.bits && !eyes.empty) silhouette(eyes.bits, rows)
    const [mx, my] = who.place.map(Math.abs), him = live ? measure(rows, mx, my) : { mid: .5, half: .15 * my, size: null }, fresh = cut_ || who.swap || !live || !met
    met = !!live
    // An arm at his side makes him wider there for a while, he himself stays as he is.
    const arm = !!him && him.half > 1.2 * hem[1]
    if (him) hem = [him.mid * who.place[0] + who.place[2], him.half].map((x, i) => fresh ? x : hem[i] + (x - hem[i]) * (arm ? .015 : .3 - .18 * i))
    scale = fresh ? him?.size ?? 1.05 : scale + ((him?.size ?? scale) - scale) * (sure < 12 ? .18 : .02)
    sure = fresh ? 0 : sure + +!!him?.size
    const top = who.up + who.high + .1, cut = smooth((who.low - .05) / .2), size = CROWN / top * (1 - cut) + scale * cut, foot = CROWN - top * size, low = foot + who.low * size, broad = smooth((low - 1) * 4) // cut at the hips, or already at the shoulders
    u.uCard.value = [who.place[0] * size, who.place[1] * size, who.place[2] * size, foot + who.place[3] * size]
    u.uHem.value = [cut * low, hem[0] * size, min(.24 + .05 * broad, max(.07, (.9 + .1 * broad) * hem[1] * size)), min(.36, max(.08, .8 * (1.47 - low)))]
    go(seen, scenes.see)
    go(relief, scenes.raise)
    go(figure, scenes.figure, FIGURE)
  }
  return {
    warm() {
      guard('upload', () => {
        gl.bindVertexArray(null)
        u.uFocus.value = [5, 1]
        draw(16, 16, false)
      })
    },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, who: Person, eyes: Eyes | null, time: number, dt: number) {
      const s = shoot(t.setup, t.u, t.orbit * +v.orbit, t.near), aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360), { mirrors, him: at = [0, 0, 1], well } = t.place
      z.set(s.at[0] - s.eye[0] + 2 * at[0] * max(0, 1 - aspect), s.at[1] - s.eye[1], s.at[2] - s.eye[2]).normalize() // a tall stage looks more at him
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .005 * t.jolt, c = Math.cos(roll), k = sin(roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(...s.eye)
      u.uFocus.value = [s.focus, s.blur * h / 1080]
      u.uHeart.value.set(at[0], 0, at[1])
      u.uTall.value = at[2]
      const wheel = t.wheel, cw = Math.cos(wheel), sw = sin(wheel)
      for (let i = 0; i < MOST; i++) {
        const m = mirrors[i], j = 4 * i
        if (!m) {
          u.uSlab.value[j] = 0
          continue
        }
        // In a build they come closer, each on its own line of sight: the past shuts him in.
        const deep = 3.58 - m.z, near = 1 + ((4.6 + .22 * (deep - 5)) / deep - 1) * smooth(t.near) * .85, mx = m.x * near, mz = 3.58 - deep * near
        u.uFoot.value.set([mx * cw + mz * sw, m.y ?? 0, mz * cw - mx * sw, m.turn + t.turn[i] + wheel], j)
        u.uSlab.value.set([m.w, m.h, .02 + .022 * m.w, m.lean ?? 0], j)
        u.uMood.value.set([t.crack[i], t.away[i], m.roll ?? 0, +!!m.red], j)
        u.uFace.value.set([max(0, t.late[i] - clock), t.shown[i], m.size ?? 1, +!!m.lean], j)
        u.uGlare.value.set([m.glare[0], m.glare[1], m.glare[2] * t.back, m.back * t.back], j)
        u.uMore.value.set([m.spread ?? 0, (m.shaft ?? 0) * t.back, t.lit[i] + .75 * t.near, -1.3 * t.turn[i]], j)
      }
      for (const [i, b] of BEAMS.entries()) u.uBeam.value.set(i % 2 ? [...x.set(b[0], b[1], b[2]).normalize().toArray(), b[3]] : [b[0], b[1], b[2], b[3] * t.beam * (i ? .6 : 1)], 4 * i)
      u.uRing.value.set(t.rings)
      u.uWell.value = well ? [...well, 1] : [0, 0, 1, 0]
      const lamp = (1 + .3 * min(1.6, t.beam) + .9 * t.storm) * (t.place.only ? 3.2 : 1)
      u.uSwirl.value = t.swirl
      u.uRun.value = t.run
      u.uSpark.value = t.spark
      u.uStorm.value = max(.6, t.back) * .62
      u.uOut.value = max(.6, h / 1080)
      u.uDrift.value = t.sim
      u.uFlash.value = t.jolt
      u.uLong.value = t.long * (t.place.only ? .2 : 1)
      u.uMist.value = t.mist * +v.mist
      u.uHalo.value = t.halo
      u.uMirror.value = { below: .95, wheel: .16, burst: .42 }[t.setup as string] ?? .8
      u.uCalm.value = t.setup === 'below' ? .15 : t.setup === 'burst' ? .5 : .55
      u.uFilm.value = { below: 0, burst: .3, giant: .3 }[t.setup as string] ?? 1

      // The camera is on and nobody stands there: the mirrors go empty one after the other. Much later somebody of the dark comes in.
      away = eyes && !who.live && !t.reset ? away + dt : 0
      const ghost = !eyes || away > EMPTY, fresh = t.reset || ghost !== dark
      dark = ghost
      resets += +t.reset
      here = t.reset ? 1 : here + ((ghost || who.live ? 1 : 0) - here) * (1 - exp(-dt / .12))
      u.uKey.value = [1.1 * lamp, .42 + .2 * t.storm, .22 * lamp + .5 * t.storm, here]
      u.uBank.value = t.setup === 'below' || t.setup === 'wheel' ? 0 : here
      clock += dt
      return guard('render', () => {
        gl.bindVertexArray(null)
        if (!baked) go(wet, scenes.bake, [BAKE, BAKE])
        baked = true
        const cut = tape.cut((eyes ? eyes.cut : -1) + 1e4 * (resets % 1e3)) || fresh
        if (cut) tape.filled = 0
        const tick = cut || clock >= 1 / RATE
        if (tick || who.fresh) look(who, eyes, time, cut)
        if (tick) {
          clock = cut ? 0 : min(clock - 1 / RATE, 1 / RATE)
          gl.bindVertexArray(null) // else the copy writes into an array object of Three
          tape.push(texture(figure))
          R.resetState()
        }
        u.uReel.value = [tape.head, FRAMES, tape.filled, RATE]
        return draw(w, h, !!t.place.only)
      }, done.width === w && done.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        tape.dispose()
        const gone = new Set<{ dispose(): void }>([quad, pieces, wet, seen, relief, figure, world, under, plate, soft, done])
        for (const s of Object.values(scenes)) for (const o of s.children) gone.add(o.material)
        for (const o of gone) o.dispose()
      })
    },
  }
}
