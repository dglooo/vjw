// АТЛЕТИКА ЗВУКА · DJ Разряд · Three.js r187 (MIT). The artist's wordmark as a gate of steel, a live person in the gap, and the current that strikes and lights them.
import {
  AddEquation, BoxGeometry, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DataUtils, DoubleSide, DynamicDrawUsage, ExternalTexture, ExtrudeGeometry, Float32BufferAttribute, GLSL3, HalfFloatType, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute,
  LinearFilter, LinearMipmapLinearFilter, Matrix3, MaxEquation, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Path, PlaneGeometry, Points, RawShaderMaterial, RedFormat, RepeatWrapping, Scene, Shape, Sphere, Vector2, Vector3, WebGLRenderTarget, ZeroFactor,
} from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import eyeGlsl from '../arcflash/eye.glsl?raw'
import grainFrag from '../arcflash/grain.frag?raw'
import metalFrag from '../arcflash/metal.frag?raw'
import { tall } from '../arcflash/shots'
import sparkFrag from '../arcflash/spark.frag?raw'
import type { Person } from '../cinder/person'
import seenFrag from '../cinder/seen.frag?raw'
import type { Eyes } from '../cinder/stage'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import { bridge, DEEP, field, FIELD, GLYPHS, rows, SIZE, spot, stand, walk, type P2, type P3 } from './letters'
import type { Take } from './score'
import { framed, mirrored, SHOTS, type Contact } from './shots'
import { silhouette, type Bits } from './silhouette'
import { add, bolts, far, GREAT, MOST, SLOTS, SMALL, STRIDE, STRIKES } from './tree'
import placeGlsl from './place.glsl?raw'
import lightGlsl from './light.glsl?raw'
import letterVert from './letter.vert?raw'
import letterFrag from './letter.frag?raw'
import floorVert from './floor.vert?raw'
import floorFrag from './floor.frag?raw'
import reliefFrag from './relief.frag?raw'
import probeFrag from './probe.frag?raw'
import bodyVert from './body.vert?raw'
import bodyFrag from './body.frag?raw'
import hazeFrag from './haze.frag?raw'
import plateFrag from './plate.frag?raw'
import irisFrag from './iris.frag?raw'
import frontFrag from './front.frag?raw'
import currentGlsl from './current.glsl?raw'
import boltVert from './bolt.vert?raw'
import boltFrag from './bolt.frag?raw'
import sparkVert from './spark.vert?raw'
import grainVert from './grain.vert?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 8 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const VIEW = eyeGlsl + placeGlsl, LIT = VIEW + lightGlsl
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)
const HITS = 16, SCARS = 16, PROBE = 64, MAP = [448, 256] as const
// The core is always white. Two colours at a time: electric blue for the person, amber or hot magenta for the letters.
const PAIRS = [[[.24, .43, 1], [1, .42, .07]], [[.3, .34, 1], [1, .08, .33]]] as const
// The colours of DJ Тесла: deep electric blue for the person, cyan for the letters, whatever the phrase.
const TESLA = [[.06, .2, 1], [.03, .74, 1]] as const
const POSE = 6 // s: the dark figure has one arm up
const LAMP = 1.5 // how much light the current gives
const NOBODY: Person = { live: false, swap: true, fresh: true, unit: .9, heart: .475, wide: 16 / 9, place: [2, -1.1, -.95, 2], box: [.2, .05, .8, 1], carry: [0, 0], torn: 1, up: 1.3, low: .9, high: .5, lost: 0, let: false }
const CROWN = 2.2, LOW = .42 // m: the top of the person, and where the lower word hides the end of the picture
const { min, max, exp, abs, hypot, sin, cos, atan2, PI, tan, round } = Math
/** What the camera gives now. `id` is another one for every picture; `away`: nobody is in it. */
type Sight = Eyes & { bits: Bits | null; id: string; away: boolean }
const near = (a: number, b: number, k: number) => a + (b - a) * k, unitTo = (a: P3, b: P3) => add([0, 0, 0], add(b, a, -1), 1 / far(a, b))

/** The print, cut out of a plate and bevelled; two cables for every letter that hangs. */
function steel() {
  return mergeGeometries(GLYPHS.map((g, i) => {
    const line = (r: readonly P2[]) => r.map(([x, y]) => new Vector2(x * SIZE, y * SIZE)), shape = new Shape(line(g.rings[0]))
    for (const r of g.rings.slice(1)) shape.holes.push(new Path(line(r)))
    const thick = .013, body = new ExtrudeGeometry(shape, { depth: DEEP - 2 * thick, bevelThickness: thick, bevelSize: .011, bevelOffset: -.011, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, thick - DEEP / 2)
    const parts = [toCreasedNormals(body.deleteAttribute('uv'), .7)]
    if (!g.row) for (const x of cables(i)) parts.push(new BoxGeometry(.008, 3, .008).toNonIndexed().deleteAttribute('uv').translate(x * SIZE, g.box[3] * SIZE + 1.5, 0))
    const all = mergeGeometries(parts), n = all.getAttribute('position').count
    return all.setAttribute('aBody', new Float32BufferAttribute(Float32Array.from({ length: 3 * n }, (_, k) => [i, (g.box[0] + g.box[2]) / 2 * SIZE, g.row ? 0 : g.box[3] * SIZE][k % 3]), 3))
  }))
}
/** Where the two cables of a letter hold it, in units of the print. */
function cables(i: number) {
  const { rim, box } = GLYPHS[i], xs = rim.filter(p => p.at[1] > box[3] - 1).map(p => p.at[0]), a = Math.min(...xs), b = Math.max(...xs)
  return [near(a, b, .2), near(a, b, .8)]
}
/** Iron dust: on the edges of the letters, on the outline of the person, and loose in the air. */
function dust(n: number) {
  const at = new Float32Array(3 * n), way = new Float32Array(4 * n), seeds = new Float32Array(n)
  let s = 77
  const rand = () => (s = s * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < n; i++) {
    const kind = rand(), letter = Math.floor(rand() * 13), { rim } = GLYPHS[letter], { at: p, out } = rim[Math.floor(rand() * rim.length)]
    seeds[i] = rand()
    way.set(kind < .62 ? [out[0], out[1], .9 * (rand() - .3), letter] : [0, 0, 0, kind < .74 ? -1 : -2], 4 * i)
    if (kind < .62) at.set([(p[0] + (rand() - .5) * 4 * out[1]) * SIZE, (p[1] + (rand() - .5) * 4 * out[0]) * SIZE, (rand() - .5) * DEEP], 3 * i)
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3)).setAttribute('aWay', new BufferAttribute(way, 4)).setAttribute('aSeed', new BufferAttribute(seeds, 1))
  g.boundingSphere = new Sphere()
  return g
}

/** `blue`: in the colours of DJ Тесла. Compiled apart, so that the other look keeps its shaders to the letter. */
export function voltStage(gl: WebGL2RenderingContext, tile: boolean, blue = false) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE), own = (o: object) => R.properties.get(o)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2)
  const SPARKS = tile ? 800 : 7200, GRAINS = tile ? 1200 : 26000, TILE = tile ? 256 : 1024
  const map = (w: number, h: number, more: object = {}) => new WebGLRenderTarget(w, h, { type: HalfFloatType, depthBuffer: false, ...more }), mips = { generateMipmaps: true, minFilter: LinearMipmapLinearFilter }
  const metal = map(TILE, TILE, { ...mips, count: 2, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 })
  const seen = map(...MAP, mips), relief = map(...MAP), probe = new WebGLRenderTarget(PROBE, 1, { depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter })
  const album = [0, 1].map(() => new WebGLRenderTarget(16, 16, { depthBuffer: false })) // the last two pictures of the camera
  const world = fit(null, 16, 16, tile ? 1 : 4), mirror = map(16, 16, { ...mips, depthBuffer: true }), haze = map(16, 16), plate = map(16, 16), soft = map(16, 16), front = map(16, 16)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  const print = new DataTexture(Uint16Array.from(field(), x => DataUtils.toHalfFloat(x)), ...FIELD, RedFormat, HalfFloatType)
  for (const t of [noise, print]) {
    t.minFilter = t.magFilter = LinearFilter
    t.needsUpdate = true
  }
  const image = new ExternalTexture(), mask = new ExternalTexture(), tree = bolts(), stream = new InstancedInterleavedBuffer(tree.data, STRIDE).setUsage(DynamicDrawUsage)
  const val = <T>(value: T) => ({ value }), vecs = (n: number) => val(new Float32Array(n))
  const u = {
    uNoise: val(noise), uStuff: val(metal.textures[0]), uSlope: val(metal.textures[1]), uPrint: val(print), uDeep: val(world.texture), uMirror: val(mirror.texture), uHaze: val(haze.texture), uPlate: val(plate.texture), uSoft: val(soft.texture),
    uImage: val(album[0].texture), uMask: val(mask), uWas: val(noise), uNow: val(seen.texture), uRelief: val(relief.texture), uProbe: val(probe.texture), uLive: val(0), uKeep: val(0), uPose: val(POSE), uWide: val(16 / 9), uUnit: val(1), uHere: val(1), uHeld: val(0), uCard: val([1, 1, 0, 0]), uStand: val([0, 0, 0, 0]), uFill: val(1),
    uRes: val([16, 16] as readonly number[]), uHalf: val([8, 8]), uEyeAt: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]), uFocus: val([4, 0]), uLimit: val(8), uFlip: val(1),
    uRow: vecs(12), uSway: vecs(52), uLamp: vecs(64), uHue: vecs(24), uKey: val([0, 1, 0, 1]), uScar: vecs(4 * SCARS), uWet: val(1), uBass: val(0),
    uArc: vecs(4 * SLOTS), uRun: vecs(4 * SLOTS), uTint: vecs(6), uClock: val(0), uHit: vecs(4 * HITS), uOut: vecs(4 * HITS),
    uGlow: val([0, 0]), uSmoke: val(1), uVeil: val(1), uAir: val(0), uDither: val(0), uSheet: val(0), uBreath: val(0), uStiff: val(0), uDrift: val(0), uTremble: val(0),
  }
  const defines = { SLOTS, STRIKES, GREAT, SMALL, HITS, SCARS, ...(blue ? { BLUE: 1 } : {}) }, flat = { depthTest: false, depthWrite: false }
  const make = (vertexShader: string, fragmentShader: string, more: object = {}, extra: object = {}) => new RawShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, uniforms: { ...u, ...extra }, defines: { ...defines, ...('ROOM' in more ? { ROOM: 1 } : {}) }, vertexShader, fragmentShader, ...Object.fromEntries(Object.entries(more).filter(([k]) => k !== 'ROOM')) })
  const over = { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendEquation: AddEquation, blendEquationAlpha: AddEquation, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } // what is far away stays in alpha
  const light = { ...over, ...flat }, hot = { ...light, blendDst: OneFactor, blendEquation: MaxEquation }
  const sheet = () => new InstancedBufferGeometry().copy(quad as never) as InstanceType<typeof InstancedBufferGeometry>
  const steps = sheet(), drops = sheet(), letters = steel(), grains = dust(GRAINS)
  for (const [i, name] of ['aFrom', 'aTo', 'aFork'].entries()) steps.setAttribute(name, new InterleavedBufferAttribute(stream, 4, 4 * i))
  steps.instanceCount = MOST
  drops.instanceCount = SPARKS
  const put = (...all: InstanceType<typeof Mesh>[]) => {
    const s = new Scene()
    all.forEach((o, i) => { o.frustumCulled = false; o.renderOrder = i; s.add(o) })
    return s
  }
  const pass = (fragment: string, extra: object = {}) => new Mesh(quad, make(quadVert, fragment, flat, extra))
  const letter = make(chunk(letterVert, VIEW), chunk(letterFrag, LIT)), person = make(chunk(bodyVert, VIEW), chunk(bodyFrag, LIT), { ...over, depthWrite: false }, { uTrace: val(0) })
  const trace = make(chunk(bodyVert, VIEW), chunk(bodyFrag, LIT), { ...over, depthWrite: false, blendSrc: ZeroFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: ZeroFactor }, { uTrace: val(1) })
  const sky = 'precision highp float;\nout vec4 frag;\nvoid main() { frag = vec4(0.,0.,0.,14.); }'
  const copy = 'precision highp float;\nuniform sampler2D uFrom;\nuniform vec2 uRes;\nout vec4 frag;\nvoid main() { frag = texture(uFrom,gl_FragCoord.xy/uRes); }'
  const boltV = chunk(boltVert, VIEW + currentGlsl), sparkV = chunk(sparkVert, LIT), room = { ROOM: 1 }
  const mapped = { uRes: val(MAP) }
  const scenes = {
    keep: put(pass(copy, { uFrom: val(image) })), bake: put(pass(metalFrag)), see: put(pass(seenFrag, mapped)), raise: put(pass(reliefFrag, mapped)), feel: put(pass(probeFrag, { uRes: val([PROBE, 1]) })),
    under: put(pass(sky), new Mesh(letters, letter), new Mesh(quad, person), new Mesh(steps, make(boltV, boltFrag, { ...hot, depthTest: true })), new Mesh(drops, make(sparkV, sparkFrag, light))),
    stage: put(pass(sky), new Mesh(quad, make(chunk(floorVert, VIEW), chunk(floorFrag, LIT))), new Mesh(letters, letter), new Mesh(quad, person), new Mesh(quad, trace)),
    air: put(pass(chunk(hazeFrag, LIT))), plate: put(pass(chunk(plateFrag, VIEW))), iris: put(pass(irisFrag)),
    front: put(pass(frontFrag), new Points(grains, make(chunk(grainVert, LIT), grainFrag, { ...light, ...room })), new Mesh(steps, make(boltV, boltFrag, { ...hot, ...room })), new Mesh(drops, make(sparkV, sparkFrag, { ...light, ...room }))),
  }
  const go = (to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size?: readonly number[]) => {
    if (size) u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  let baked = false
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2)
    for (const o of [world, plate, front]) o.setSize(w, h)
    for (const o of [mirror, haze, soft]) o.setSize(w2, h2)
    u.uHalf.value = [w2, h2]
    if (!baked) go(metal, scenes.bake, [TILE, TILE])
    baked = true
    u.uFlip.value = -1
    go(mirror, scenes.under, [w2, h2])
    u.uFlip.value = 1
    go(world, scenes.stage, [w, h])
    go(haze, scenes.air, [w2, h2])
    go(plate, scenes.plate, [w, h])
    go(soft, scenes.iris)
    go(front, scenes.front)
    return texture(front)
  }

  // The outline of the person, from the mask that the camera has on this side. The dark figure keeps its pose, so it is read once.
  const seenRows = new Float32Array(2 * PROBE), figure = new Float32Array(2 * PROBE)
  let taken: Sight['id'] = '', known = false, edge: { at: P3; out: P3; row: number; left: boolean }[] = []
  /** The mask comes after its picture, and by then the camera shows the next one. Shown is the picture that the mask was made
   *  from: no wall hangs on a quick arm, and the last one stays when the camera is switched off. */
  function keep(eyes: Sight, who: Person) {
    if (eyes.id !== taken) {
      const size = [min(1280, round(720 * who.wide)), 720]
      taken = eyes.id
      album.reverse()
      album[1].setSize(size[0], size[1])
      image.sourceTexture = eyes.image
      go(album[1], scenes.keep, size)
      u.uImage.value = album[who.swap ? 1 : 0].texture
    } else if (who.fresh) u.uImage.value = album[1].texture
  }
  /** A new picture of the person: what is seen, the body it makes, and its outline. */
  function look(who: Person, eyes: Sight | null) {
    mask.sourceTexture = eyes?.mask ?? null
    u.uLive.value = +(who.live && !!eyes)
    u.uWide.value = who.wide
    u.uUnit.value = who.unit
    go(seen, scenes.see)
    go(relief, scenes.raise)
    go(probe, scenes.feel)
    if (eyes?.bits) silhouette(eyes.bits, seenRows)
    if (who.live || known) return
    known = true
    const bytes = new Uint8Array(4 * PROBE)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, own(probe).__webglFramebuffer as WebGLFramebuffer)
    gl.readPixels(0, 0, PROBE, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    for (let i = 0; i < 2 * PROBE; i++) figure[i] = (bytes[2 * i] + bytes[2 * i + 1] / 255) / 255
  }

  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  let ready = false, sign = 0, shown = 1, grown = 1.7, top = .56, cut = .4, scars = 0
  const hits = [0, 0]
  const spots: { at: P3; out: P3; born: number; much: number }[] = Array.from({ length: HITS }, () => ({ at: [0, -9, 0], out: [0, 1, 0], born: -99, much: 0 })), burns = Array.from({ length: SCARS }, () => ({ at: [0, 99, 0] as P3, born: -99 }))
  interface End { at: P3; out: P3; letter: number; x: number; y: number } // letter: -1 the person, -2 the floor, -3 the air
  const ways: { ends: End[]; spine: P3[] }[] = [], small: (readonly [P3, P3] | null)[] = Array.from({ length: SLOTS - STRIKES }, () => null)

  return {
    warm() { guard('upload', () => { look(NOBODY, null); draw(16, 16) }) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, who: Person, eyes: Sight | null, time: number, dt: number) {
      const fresh = !ready || t.reset, aspect = w / h, upright = aspect < .9, tint = blue ? TESLA : PAIRS[t.pair]
      // On a tall stage the view along the letters would put the strike over the face: there it is the whole gate from the other side.
      const other = upright && t.setup === 'along', shot = SHOTS[other ? 'whole' : t.setup], s = framed(t.side < 0 !== other ? mirrored(shot) : shot, upright ? .45 * t.gate : 0, upright ? 1.22 : 1)
      ready = true
      // The person: as large as fits between the crown line and the lower word. Slowly, like a tripod head.
      const ease = fresh || who.swap ? 1 : 1 - exp(-dt / 1.6)
      top = near(top, min(.95, who.high + .1), ease)
      cut = near(cut, max(.12, who.up - who.low), ease)
      grown = max(1.45, min(3.2, (CROWN - LOW) / (top + cut))) * +v.zoom
      // Who walks out of the picture or loses the camera is gone at once. The dark figure stands there only when there is no camera at all.
      const there = +(who.live ? !!eyes && !eyes.away : !eyes)
      shown = near(shown, there, fresh || who.swap ? 1 : 1 - exp(-dt / .15))
      const here = shown * min(1, 3 * (1 - who.lost)), middle = CROWN - top * grown
      const right = s.eye[0] - s.at[0], ahead = s.eye[2] - s.at[2], turn = .8 * atan2(right, ahead), c = cos(turn), k = sin(turn)
      const card = [who.place[0] * grown, who.place[1] * grown, who.place[2] * grown + (who.live ? 0 : .02 * sin(time * .61) + .01 * sin(time * 1.07)), middle + (who.place[3] - who.up) * grown] as const
      const body = (a: number, b: number, off = 0): P3 => { const q = a * card[0] + card[2]; return [q * c + off * k, b * card[1] + card[3], off * c - q * k] }

      const outline = who.live ? seenRows : figure
      edge = []
      if (here > .3) for (let i = 0; i < PROBE; i++) {
        const a = outline[2 * i], b = outline[2 * i + 1], r = (i + .5) / PROBE
        if (b - a > .012) for (const [q, left] of [[a, true], [b, false]] as const) if (min(q, 1 - q) > .025) edge.push({ at: body(q, r, .05), out: [(left ? -1 : 1) * Math.sign(card[0]) * c, .25, .35], row: i, left })
      }
      const wall = rows(t.gate, upright), sway = t.letters
      /** The nearest part of the person, but never the face, and nothing that the lower word hides. */
      const touch = (from: P3) => {
        const free = edge.filter(({ at: [a, b] }) => b > 1 && (b < CROWN - .31 * grown || hypot(a, 0) > .2 * grown))
        const way = (e: typeof edge[0]) => far(e.at, from) + 1.2 * (CROWN - e.at[1]) // rather a shoulder than a hand
        return free.length ? free.reduce((a, b) => way(a) <= way(b) ? a : b) : null
      }
      const free = (at: P3, letter: number): End => ({ at, out: [0, 1, 0], letter, x: 0, y: 0 })
      // The lens as the shot begins, for the places outside its picture.
      const half = tan(tall(s.fov, aspect) * PI / 360), away = far(s.eye, s.at), piece = (tile ? .04 : .0125) * 2 * half * away
      z.set(...s.at).sub(y.set(...s.eye)).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const beyond = ([a, b]: P2, near_: number) => [0, 1, 2].map(i => s.eye[i] + (away - near_) * (z.getComponent(i) + a * half * aspect * x.getComponent(i) + b * half * y.getComponent(i))) as unknown as P3
      const contact = (q: Contact, from: P3): End => {
        if (q === 'behind') return free([.3 * from[0] / (1 + abs(from[0])), CROWN - .16 * grown, -.45], -3)
        if (q === 'floor') return free([1.08 * from[0], .01, from[2] + .3], -2)
        if (q !== 'dj' && 'out' in q) return free(beyond(q.out, q.near * away / far(SHOTS.whole.eye, SHOTS.whole.at)), -3)
        if (q === 'dj') {
          const near_ = touch(from)
          if (near_) return { ...near_, letter: -1, x: 0, y: near_.row }
          q = [from[0] < 0 ? 4 : 3, from[0] < 0 ? 0 : 1, .7] // nobody there: over the gap, into the other wing
        }
        const { at: p, out } = spot(q[0], q[1], q[2]), off = (q[3] ?? 0) / SIZE, a = stand(q[0], p[0] + off * out[0], p[1] + off * out[1], DEEP / 2, wall, sway), b = stand(q[0], p[0] + (off + 1) * out[0], p[1] + (off + 1) * out[1], DEEP / 2, wall, sway)
        return { at: a, out: [(b[0] - a[0]) / SIZE, (b[1] - a[1]) / SIZE, .5], letter: off ? -3 : q[0], x: p[0], y: p[1] }
      }
      // The drops of the big strikes have places of their own: no small arc takes them out of the air.
      const throwOff = (at: P3, out: P3, much: number, big = false) => { spots[big ? hits[0]++ % (HITS / 2) : HITS / 2 + hits[1]++ % (HITS / 2)] = { at, out, born: t.matter, much: much * +v.spray } }
      const burnt = (q: End) => { if (q.letter >= 0) burns[scars++ % SCARS] = { at: [q.x * SIZE, q.y * SIZE - 9 * GLYPHS[q.letter].row, DEEP / 2], born: t.matter } }
      const upload = ([start, count]: readonly [number, number]) => { stream.addUpdateRange(start * STRIDE, count * STRIDE); stream.needsUpdate = true }
      stream.clearUpdateRanges()

      // The strikes. Every stroke takes the same way again, a little different, and goes along with what it stands on.
      t.burns.forEach((b, i) => {
        if (!t.struck[i] && !t.landed[i] && !t.again[i]) return
        let from: P3 = [0, 1.4, 0]
        const ends = b.way.map(q => { const e = contact(q, from); from = e.at; return e }), route = ends.map(q => q.at), force = tile ? .3 : b.force
        const off = t.struck[i] || !ways[i] ? 9 : max(...route.map((p, k) => far(p, ways[i].ends[k].at)))
        if (t.again[i] || off > .03) {
          // On the picture its pieces are equally long, near the lens and far away.
          const way = off < .4 ? tree.again(i, b.seed, route, force) : tree.strike(i, b.seed, route, piece * route.reduce((d, p) => d + far(p, s.eye), 0) / route.length / away, force)
          upload(way.wrote)
          ways[i] = { ends, spine: way.spine }
        }
        if (t.landed[i]) for (const q of ends.slice(1)) if (q.letter > -3) { throwOff(q.at, q.out, b.force > .7 ? 1 : .35, b.force > .7); burnt(q) }
      })
      // The small arcs, on the metal and on the outline.
      for (const b of t.born) {
        const face = DEEP / 2 + .008, on = (i: number, pts: readonly P2[]) => pts.map(p => stand(i, p[0], p[1], face, wall, sway))
        let lines: P3[][] = []
        if (b.kind === 'gap') {
          const [p, q] = bridge(b.letter, b.other, 60 + b.seed % 140), a = stand(b.letter, p[0], p[1], face, wall, sway), o = stand(b.other, q[0], q[1], face, wall, sway)
          upload(tree.arc(b.slot, b.seed + 10007 * b.turn, a, o, .5))
          small[b.slot - STRIKES] = [a, o]
          if (!b.turn) throwOff(a, [o[0] - a[0], .1, .12], .15)
          continue
        }
        const target = b.letter < 0 ? ways[b.of]?.ends.slice(1).find(q => q.letter > -2) : null
        if (b.letter < 0 && !target) continue // its strike has gone, and another one burns in that place
        const i = target ? target.letter : b.letter
        if (target && i < 0) {
          // Over the outline of the person and across the chest, away from where it struck; not over the face.
          const here_ = edge.find(e => e.row === target.y && far(e.at, target.at) < .02), side = edge.filter(e => e.left === here_?.left), other = new Map(edge.filter(e => e.left !== here_?.left).map(e => [e.row, e.at])), from = side.indexOf(here_!)
          const calm = (p: P3) => p[1] < CROWN - .3 * grown || abs(p[0]) > .22 * grown
          // The outline jumps where an arm begins; the arc does not.
          const whole = (l: P3[]) => { const i = l.findIndex((p, n) => n > 0 && far(p, l[n - 1]) > .2); return i < 0 ? l : l.slice(0, i) }
          if (from >= 0) lines = [1, -1, 1, -1].map((d, j) => Array.from({ length: 9 }, (_, n) => side[from + d * (j > 1 ? n >> 1 : n)]).filter(Boolean).map((e, n): P3 => {
            const q = other.get(e.row)
            return j > 1 && q ? add(add(e.at, add(q, e.at, -1), min(.55, .06 * n)), [0, 0, .1 * sin(min(1, n / 5) * PI / 2)]) : add(e.at, e.out, .012)
          }).filter(calm)).map(whole)
        } else {
          const g = GLYPHS[i], [px, py] = target ? [target.x, target.y] : [near(g.box[0], g.box[2], b.seed % 97 / 97), near(g.box[1], g.box[3], b.seed % 89 / 89)], n = b.kind === 'ring' ? 22 : 20
          lines = b.kind === 'ring' ? [on(i, walk(i, px, py, n)), on(i, walk(i, px, py, -n)), on(i, walk(i, px, py, 8).map((p, m) => [near(p[0], (g.box[0] + g.box[2]) / 2, .07 * m), near(p[1], 110, .07 * m)] as const))] : [on(i, walk(i, px, py, b.seed % 2 ? n : -n))]
          if (b.kind === 'ring' && !target && !b.turn) throwOff(lines[0][0], [b.seed % 2 ? .7 : -.7, .5, .45], .2)
        }
        if (lines.some(l => l.length > 1)) upload(tree.creep(b.slot, b.seed + 10007 * b.turn, lines, b.kind === 'ring' ? .55 : .3))
        const l = lines.find(q => q.length > 1)
        small[b.slot - STRIKES] = l ? [l[0], l.at(-1)!] : null
      }

      // The lens.
      const breath = (q: number) => sin(time * q) + .5 * sin(time * q * 2.3 + q), glide = s.swing * t.orbit * +v.orbit
      z.set(...s.at).sub(y.set(...s.eye)).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      const eye: P3 = [0, 1, 2].map(i => s.eye[i] + s.push[i] * t.u + glide * x.getComponent(i) + .005 * away * breath([.9, 1.3, .7][i])) as unknown as P3
      z.set(...s.at).sub(y.set(...eye)).normalize()
      z.y += .012 * t.jolt * sin(38 * t.age)
      x.crossVectors(z.normalize(), y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .012 * t.jolt * t.side * sin(31 * t.age + 1) + .004 * breath(1.1), r = x.clone().multiplyScalar(cos(roll)).addScaledVector(y, sin(roll))
      y.multiplyScalar(cos(roll)).addScaledVector(x, -sin(roll))
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uEyeAt.value.set(...eye)
      u.uTan.value = [half * aspect, half]
      const iris = 17 * s.blur * h / 1080, person_ = -eye[0] * z.x + (CROWN - .3 - eye[1]) * z.y - eye[2] * z.z
      u.uFocus.value = [s.focus || person_, iris]
      u.uLimit.value = max(2, 1.5 * iris)

      wall.forEach((q, i) => u.uRow.value.set([...q.at, q.turn], 4 * i))
      u.uSway.value.set(sway)
      u.uCard.value = [...card]
      u.uStand.value = [0, 0, turn, 0]
      u.uHere.value = here
      u.uHeld.value = +(who.live && !eyes)

      // The current, and the light it gives. A small arc is a small lamp, as long as no strike burns.
      const L = u.uLamp.value, C = u.uHue.value, mixed = tint.map(q => q.map(e => near(e, 1, .16)))
      L.fill(0)
      let lamps = 0
      const lamp = (a: P3, b: P3, power: number, hue: 0 | 1) => { L.set([...a, power * LAMP, ...b, 0], 8 * lamps); C.set(mixed[hue], 3 * lamps++) }
      t.burns.forEach((b, i) => { u.uArc.value.set([b.channel, b.front, 0, .5 + 1.1 * b.force ** 1.5], 4 * i); u.uRun.value.set([b.branches, b.older, b.torn, b.hue], 4 * i) })
      t.arcs.forEach((a, i) => { u.uArc.value.set([1.7 * a.light, a.front, a.tail, 1.35], 4 * (i + STRIKES)); u.uRun.value.set([1.7 * a.light, 0, 0, a.hue], 4 * (i + STRIKES)) })
      // Eight lamps for all of it: three stretches of the strongest strike, two of the next one, one for each of the others, and what is left for the small arcs.
      const order = <T>(all: readonly T[], much: (q: T) => number) => all.map((q, i) => ({ q, i })).filter(({ q }) => much(q) > .004).sort((a, b) => much(b.q) - much(a.q))
      order(t.burns, b => b.lamp).filter(({ i }) => ways[i]).forEach(({ q, i }, n) => {
        // They stand a hand's breadth before the channel: where it touches the steel, the steel does not burn out.
        const parts = [3, 2][n] ?? 1, at = (k: number) => { const p = ways[i].spine[round(8 * k)]; return add(p, unitTo(p, s.eye), .1) }
        for (let j = 0; j < parts && lamps < 8; j++) lamp(at(j / parts), at((j + 1) / parts), q.lamp * (n ? 1 : 4 / 3), q.hue)
      })
      for (const { q, i } of order(t.arcs, a => a.light)) if (lamps < 8 && small[i]) lamp(...small[i], .13 * q.light, q.hue)
      u.uTint.value.set([...tint[0], ...tint[1]])
      u.uClock.value = t.matter
      spots.forEach((q, i) => { u.uHit.value.set([...q.at, max(0, t.matter - q.born)], 4 * i); u.uOut.value.set([...q.out, q.much], 4 * i) })
      burns.forEach((q, i) => u.uScar.value.set([...q.at, q.born < 0 ? 0 : 1.15 * exp(-.5 * (t.matter - q.born))], 4 * i))

      // The red sign never goes out: it breathes with the bass, holds its breath in a build and burns in the hold. The blue edge is the charge.
      sign = near(sign, t.on ? 1 + .12 * t.pressure : (t.tense ? .5 : .66) + .14 * t.pressure, fresh ? 1 : 1 - exp(-dt / .22))
      u.uGlow.value = [sign, t.on ? .5 + .75 * t.light : .3 + .6 * t.load]
      const k_ = x.set(...s.key).normalize()
      const lift = blue ? t.tense ? 2.4 : 1.7 : t.tense ? 2.4 : t.on ? 2.7 : 1 // silver wants light, and between two strikes nothing else shows the word
      u.uKey.value = [k_.x, k_.y, k_.z, s.cold * t.cold * lift]
      u.uFill.value = s.fill * t.fill * lift
      u.uSheet.value = s.sheet * min(1.2, t.light * 1.6)
      u.uBreath.value = t.breath
      u.uBass.value = t.pressure
      u.uSmoke.value = +v.fog * s.haze
      u.uVeil.value = t.on ? .62 * t.cold : s.cold * t.cold
      u.uAir.value = t.matter * .25
      u.uDither.value = Math.floor(time * 60) % 64
      u.uStiff.value = t.stiff
      u.uDrift.value = t.matter
      u.uTremble.value = min(1.5, .3 * t.flutter + t.load + t.jolt)
      return guard('render', () => {
        if (eyes) keep(eyes, who)
        if (who.fresh || fresh) look(who, eyes)
        return draw(w, h)
      }, world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const scene of Object.values(scenes)) for (const o of scene.children) o.material.dispose()
        for (const o of [quad, steps, drops, letters, grains, metal, ...album, seen, relief, probe, world, mirror, haze, plate, soft, front, noise, print]) o.dispose()
      })
    },
  }
}
