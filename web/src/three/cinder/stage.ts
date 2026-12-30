// ЧЕЛОВЕК ИЗ ПЕПЛА · Three.js r187 (MIT). A live person, rebuilt from burnt paper in a burnt wood, and a lens.
import {
  BufferGeometry, CustomBlending, DataTexture, DoubleSide, ExternalTexture, Float32BufferAttribute, FloatType, GLSL3, HalfFloatType, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, Vector3, WebGLRenderTarget, ZeroFactor,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { blade, paintBoughs } from '../rustle/foliage'
import { tall } from '../rustle/shots'
import opticFrag from '../twice/optic.frag?raw'
import { crowd, plant, ROWS, sheet, TREES } from '../ash/grove'
import { SHOTS as ASH } from '../ash/shots'
import air from '../ash/air.glsl?raw'
import clock from '../ash/clock.glsl?raw'
import path from '../ash/path.glsl?raw'
import trunkVert from '../ash/trunk.vert?raw'
import limbVert from '../ash/limb.vert?raw'
import limbFrag from '../ash/limb.frag?raw'
import lensFrag from '../ash/lens.frag?raw'
import type { Person } from './person'
import type { Take } from './score'
import { SHOTS, type Shot } from './shots'
import seat from './seat.glsl?raw'
import seenFrag from './seen.frag?raw'
import flowFrag from './flow.frag?raw'
import reliefFrag from './relief.frag?raw'
import driftFrag from './drift.frag?raw'
import countVert from './count.vert?raw'
import flakeVert from './flake.vert?raw'
import looseVert from './loose.vert?raw'
import streamVert from './stream.vert?raw'
import flakeFrag from './flake.frag?raw'
import coreVert from './core.vert?raw'
import coreFrag from './core.frag?raw'
import trunkFrag from './trunk.frag?raw'
import groundFrag from './ground.frag?raw'
import smokeVert from './smoke.vert?raw'
import smokeFrag from './smoke.frag?raw'
import mistFrag from './mist.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'SAMPLE_ALPHA_TO_COVERAGE', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const countFrag = 'precision highp float;\nin vec2 vLayers;\nout vec4 frag;\nvoid main() { frag = vec4(vLayers,0.,1.); }'
const quadVert = 'precision highp float;\nin vec3 position;\nvoid main() { gl_Position = vec4(position.xy,1.,1.); }'
const MAP = [448, 256] as const, FLAKES = [128, 80] as const // the picture of the person, and the flakes that make them
const { sin, cos, max, min, exp, PI } = Math
const many = ([position, index]: readonly [readonly number[], readonly number[]], n: number) => {
  const g = new InstancedBufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(position, 3))
  g.setIndex([...index])
  g.instanceCount = n
  return g
}

// Where a blow lands on the person (from the middle: towards the arm, up, to the lens), how far it reaches, and which way it throws, m and m/s.
const BLOWS = [[.1, .08, .12, .2, 1.6, .3, 2.4], [-.12, -.02, .12, .21, -2.2, .3, 1.9], [.27, .12, .06, .16, 2.6, .5, 1.3], [.22, .02, .1, .19, 2.4, -.3, 1.8], [0, -.15, .12, .22, .5, -.5, 2.6]] as const
// In the storm the person stands up somewhere else each time: aside, and how large.
const SPOTS = [[0, 1], [.3, 1.15], [-.35, 1.05], [0, 1.25], [-.15, 1.2]] as const
const IDLE: Person = { live: false, swap: true, fresh: true, unit: .9, heart: .475, wide: 16 / 9, place: [2, -1.1, -.95, 2], box: [.2, .05, .8, 1], carry: [0, 0], torn: 1, up: 1.3, low: .9, high: .5, lost: 0, let: false }

// The lens of ПЕПЕЛ, but the blur of a pixel is read as it is: the mean of a near one (+) and a far one (-) would pass for sharp.
const lens = lensFrag.replace('c.z*.5', 'texelFetch(uWorld,ivec2(gl_FragCoord.xy)*2,0).z*.5')

/** What the scene may read of the camera: two textures of its own, never a copy that leaves the graphics card. */
export interface Eyes { image: WebGLTexture; mask: WebGLTexture }

export function cinderStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(40, 16 / 9, .04, 260)
  const world = fit(null, 16, 16, tile ? 1 : 4), smoke = fit(null, 16, 16, 1), blurred = fit(null, 16, 16, 1)
  Object.assign(world.texture, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter }) // the dark between the flakes is read from coarse mips
  const optic = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const map = (w: number, h: number, mips = false) => new WebGLRenderTarget(w, h, { type: HalfFloatType, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? LinearMipmapLinearFilter : LinearFilter })
  const seen = [map(...MAP, true), map(...MAP, true)], coarse = [map(28, 16), map(56, 32)], flow = [map(112, 64), map(112, 64)], relief = map(...MAP, true), layers = map(28, 16)
  const drift = [0, 1].map(() => new WebGLRenderTarget(...FLAKES, { count: 4, type: FloatType, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter }))
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true
  const zero = new DataTexture(new Uint8Array(4), 1, 1)
  zero.needsUpdate = true
  const table = new Float32Array(4 * TREES * ROWS), trees = new DataTexture(table, TREES, ROWS, RGBAFormat, FloatType)
  trees.minFilter = trees.magFilter = NearestFilter
  const boughs = paintBoughs(4), image = new ExternalTexture(), mask = new ExternalTexture()

  const val = <T>(value: T) => ({ value })
  const u = {
    uNoise: val(noise), uKey: val(new Vector3(0, 0, -1)), uGlow: val(1), uHaze: val(.06), uClear: val(4), uHeat: val(1), uCrawl: val(0), uSheen: val(1), uSeal: val(0), uAge: val(0),
    // The person
    uMask: val(mask), uImage: val(image), uNow: val(seen[0].texture), uWas: val(seen[1].texture), uCoarse: val(zero), uPast: val(flow[1].texture), uRelief: val(relief.texture), uFlow: val(flow[0].texture),
    uCrowd: val(zero), uCells: val([28, 16]), uLive: val(0), uKeep: val(0), uPose: val(0), uWide: val(16 / 9), uLevel: val(4), uFade: val(.9), uHeart: val([.5, .5]), uFolds: val(.5), uUnit: val(1), uDeep: val(1), uPlace: val([1, 1, 0, 0]), uStand: val([0, 0, 1, 0]), uTorn: val([1, 1, 0]),
    // The flakes
    uA: val(drift[0].textures[0]), uB: val(drift[0].textures[1]), uC: val(drift[0].textures[2]), uD: val(drift[0].textures[3]), uWindow: val([0, 0, 1, 1]), uBlow: val([0, 0, 0, 0]), uShove: val(new Vector3()), uWind: val(new Vector3(2, 0, 0)), uAt: val(new Vector3()),
    uCarry: val([0, 0]), uDt: val(0), uStep: val(0), uFresh: val(1), uGrip: val(17), uHome: val(2.6), uCall: val(0), uStop: val(0), uSwell: val(0), uBurst: val(0), uHang: val(.2), uFling: val(1.3), uGust: val(1), uFirst: val(1400), uBack: val(0), uPart: val(1), uBase: val([0, 0, 0, 1]), uRoot: val(1.3), uHead: val([0, 2, 0, 0]), uLamp: val(new Vector3(0, 1, 0)), uRun: val(new Vector3()),
    uLift: val(0), uAlive: val(.3), uPale: val(1), uClosed: val(0), uWhole: val(1), uOver: val(0), uBare: val(0), uCoals: val(1), uBank: val(1), uCave: val(.8),
    // The wood of ПЕПЕЛ
    uTrees: val(trees), uBoughs: val(boughs), uHit: val([0, 0, 0, 60]), uCrack: val([0, 0, 1, 1]), uPush: val(new Vector3()), uForce: val(1), uTau: val(0), uTick: val(0), uFlutter: val(0), uBox: val([0, 1, 0, 1]), uNear: val(1), uShutter: val(.012), uFlight: val(new Vector3()), uSmoke: val(1), uWall: val(1), uStream: val(0), uRush: val(0),
    uRes: val([16, 16]), uFocus: val([5, 10, 20]), uUnproject: val(new Matrix4()), uLow: val(1),
  }
  const chunk = (src: string, more = '') => src.replace(/precision highp float;\n/, m => m + air + more)
  const make = (vert: string, frag: string, more: object = {}, own: object = {}) => new RawShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, uniforms: { ...u, ...own }, vertexShader: vert, fragmentShader: frag, ...more,
  })
  const quad = new PlaneGeometry(2, 2), flat = { depthTest: false, depthWrite: false }, cover = { alphaToCoverage: !tile }
  const veil = { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, ...flat }
  const all = FLAKES[0] * FLAKES[1], first = 1400, mine = (src: string) => chunk(src, seat)
  const puffs = crowd(...sheet(1, 1), 80), limbs = crowd(...sheet(1, 1, 0), tile ? 3000 : 12000), loose = crowd(...sheet(4, 6), tile ? 60 : 500), gale = crowd(...sheet(2, 5), tile ? 400 : 3600), trunk = blade(tile ? 7 : 12, tile ? 10 : 22, TREES)
  puffs.take(0, puffs.room)
  loose.take(0, loose.room)
  gale.take(0, gale.room)
  const p = trunk.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + .5, p.getY(i) + .5, 0)
  const near = { uSize: val(.05) }
  const solid = [
    new Mesh(quad, make(quadVert, chunk(groundFrag), flat)),
    new Mesh(trunk, make(chunk(trunkVert, clock), mine(trunkFrag))),
    new Mesh(limbs.g, make(chunk(limbVert, clock + path), chunk(limbFrag), cover)),
    new Mesh(many(sheet(tile ? 112 : 224, tile ? 64 : 128), 1), make(mine(coreVert), mine(coreFrag))),
    new Mesh(many(sheet(4, 7), first), make(mine(flakeVert), mine(flakeFrag), cover, { uFirst: val(0), uSize: val(1) })),
    new Mesh(many(sheet(2, 4), all - first), make(mine(flakeVert), mine(flakeFrag), cover, { uFirst: val(first), uSize: val(1) })),
    new Mesh(loose.g, make(mine(looseVert), mine(flakeFrag), cover, near)),
    new Mesh(gale.g, make(mine(streamVert), mine(flakeFrag), cover, { uSize: val(.078) })),
  ]
  const stage = new Scene(), pass = (frag: string, own: object = {}) => {
    const scene = new Scene(), mesh = new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { ...u, ...own }, vertexShader: quadVert, fragmentShader: frag, ...flat }))
    mesh.frustumCulled = false
    scene.add(mesh)
    return scene
  }
  solid.forEach((o, i) => {
    o.renderOrder = i
    o.frustumCulled = false
    stage.add(o)
  })
  const size = val([16, 16]), half = val([8, 8]), own = { uRes: size }
  const see = pass(chunk(seenFrag), own), follow = pass(flowFrag, own), raise = pass(reliefFrag, own), carry = pass(mine(driftFrag))
  const haze = pass(mine(mistFrag), { uWood: val(world.texture) }), iris = pass(lens, { uWorld: val(smoke.texture), uRes: half }), front = pass(opticFrag, { uWorld: val(smoke.texture), uBlurred: val(blurred.texture) })
  const fumes = new Mesh(puffs.g, make(mine(smokeVert), chunk(smokeFrag), veil, { uWood: val(world.texture) }))
  fumes.frustumCulled = false
  fumes.renderOrder = 1
  haze.add(fumes)
  const tally = new Scene(), dots = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(new Float32Array(3 * all), 3)), make(mine(countVert), countFrag, { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, ...flat }))
  dots.frustumCulled = false
  tally.add(dots)
  const scenes = [stage, tally, see, follow, raise, carry, haze, iris, front]
  const to = (rt: InstanceType<typeof WebGLRenderTarget> | null, what: InstanceType<typeof Scene>) => {
    if (rt) size.value = [rt.width, rt.height]
    R.setRenderTarget(rt)
    R.render(what, camera)
  }

  let now = 0, last = 0, turn = 0, steps = 0
  /** A new picture of the person: what is seen, how it moved, and the body that it makes. */
  function look(who: Person, eyes: Eyes | null, time: number) {
    now = 1 - now
    image.sourceTexture = eyes?.image ?? null
    mask.sourceTexture = eyes?.mask ?? null
    u.uLive.value = +(who.live && !!eyes)
    u.uKeep.value = who.swap ? 0 : who.live ? .3 : 0
    u.uPose.value = time
    u.uWide.value = who.wide
    u.uWas.value = seen[1 - now].texture
    to(seen[now], see)
    // Another body, or another camera: nothing has moved yet, and nothing is left of the old one.
    u.uNow.value = seen[now].texture
    u.uWas.value = seen[who.swap ? now : 1 - now].texture
    u.uFade.value = who.swap ? 0 : .93
    turn = 1 - turn
    u.uPast.value = flow[1 - turn].texture
    const levels = [coarse[0], coarse[1], flow[turn]]
    levels.forEach((rt, i) => {
      u.uCoarse.value = i ? levels[i - 1].texture : zero
      u.uLevel.value = 4 - i
      to(rt, follow)
    })
    u.uFlow.value = flow[turn].texture
    u.uUnit.value = who.unit
    u.uHeart.value = [who.heart, .5]
    to(relief, raise)
  }
  function move() {
    const from = drift[last].textures, on = drift[1 - last]
    ;[u.uA.value, u.uB.value, u.uC.value, u.uD.value] = from
    to(on, carry)
    last = 1 - last
    ;[u.uA.value, u.uB.value, u.uC.value, u.uD.value] = on.textures
    u.uStep.value = ++steps
    to(layers, tally)
    u.uCrowd.value = layers.texture
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    u.uRes.value = [w, h]
    for (const o of [world, smoke, optic]) o.setSize(w, h)
    half.value = [Math.ceil(w / 2), Math.ceil(h / 2)]
    blurred.setSize(half.value[0], half.value[1])
    for (const [rt, what] of [[world, stage], [smoke, haze], [blurred, iris], [optic, front]] as const) to(rt, what)
    return texture(optic)
  }

  let ready = false, light = 0, flank = 1, crawl = 0, middle = 1.3, was = [0, 1.3, 0, 1]
  const aim = new Vector3(), fwd = new Vector3(), eye = new Vector3()
  /** The lens on its way round the person. */
  function stand(s: Shot, t: Take, who: Person, orbit: number, w: number, h: number) {
    const az = (-flank * s.from + s.sweep * orbit) * PI / 180, up = (s.up + .1 * s.sweep * Math.abs(orbit)) * PI / 180, far = max(.2, s.far - s.push * t.u)
    // Where the camera cuts the person off is never in the picture.
    // On a tall stage a close shot is a portrait: .72 m across is enough.
    const wide = tall(s.fov, w / h), fov = min(wide, max(s.fov, Math.atan(.36 * h / w / s.far) * 360 / PI)), rise = max(0, far * Math.tan(fov * PI / 360) / s.size - .85 * (who.up - who.low) - s.mark[1])
    aim.set(-flank * s.mark[0] * min(1, (w / h) ** 2) * s.size, middle + (s.mark[1] + rise) * s.size, 0)
    camera.position.set(aim.x + far * cos(up) * sin(az), max(.12, aim.y + far * sin(up)), aim.z + far * cos(up) * cos(az))
    camera.fov = fov
    camera.aspect = w / h
    camera.up.set(0, 1, 0)
    camera.lookAt(aim)
    camera.rotateY(-flank * s.shift[0] * min(1, .6 * w / h) * camera.fov * PI / 180) // on a tall stage there is little room beside the person
    camera.rotateX(-s.shift[1] * camera.fov * PI / 180)
    camera.rotateZ(t.side * s.roll * (1 - .6 * t.u) * PI / 180)
    // The operator feels the blow.
    const hit = min(...t.kicks), jolt = exp(-13 * hit) * sin(75 * hit) * (t.on ? .006 : .002) * s.fov / 34
    camera.rotateX(jolt)
    camera.rotateZ(.7 * jolt)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    u.uUnproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    camera.getWorldDirection(fwd)
    return far
  }
  function dress(s: Shot, t: Take) {
    const grown = plant({ ...ASH.skin, hero: s.hero, posts: s.posts, rows: s.rows, lane: s.lane, broken: s.broken, rings: 0, fov: s.fov, sweep: s.sweep, up: 0 }, camera.position, aim, -flank, t.phrase + (t.on ? 100 : 0))
    table.fill(0)
    limbs.clear()
    grown.forEach(([x, z, r, seed, tallness, broken, boughs], i) => {
      table.set([x, z, r * s.slim, seed], 4 * i)
      table.set([0, tallness, 1, 1], 4 * (TREES + i))
      table.set([tallness, broken, boughs, 0], 4 * (2 * TREES + i))
      limbs.take(i, 5 * boughs)
    })
    trunk.instanceCount = grown.length
    trees.needsUpdate = true
  }
  return {
    warm() { guard('upload', () => { look({ ...IDLE }, null, 0); u.uFresh.value = 1; move(); draw(16, 16) }) },
    level: () => light,
    render(w: number, h: number, t: Take, dt: number, v: Readonly<Record<string, Value>>, who: Person, eyes: Eyes | null, time: number) {
      const force = +v.stroke, s = SHOTS[t.setup], fresh = !ready || t.reset
      ready = true
      // The height of the body in this picture. The lens follows it like a tripod head: late and softly.
      const root = s.size * who.up
      middle += (root - middle) * (fresh || t.cut ? 1 : 1 - exp(-dt / 1.5))
      if (fresh || t.cut) {
        flank = who.torn
        stand(s, { ...t, u: 0, shot: 0 }, who, 0, w, h)
        dress(s, t)
        eye.copy(camera.position)
      }
      const far = stand(s, t, who, t.orbit * +v.orbit, w, h)
      u.uFlight.value.subVectors(camera.position, eye).multiplyScalar(dt > 0 ? .014 / dt : 0)
      eye.copy(camera.position)
      const turn_ = Math.atan2(fwd.x, fwd.z) - flank * s.key[0] * PI / 180, tilt = Math.asin(fwd.y) + s.key[1] * PI / 180
      u.uKey.value.set(sin(turn_) * cos(tilt), sin(tilt), cos(turn_) * cos(tilt))
      const want = (t.on ? 1 + .3 * exp(-3 * t.birth) : 1) * (1 - .5 * t.shut) * s.expose * 1.75
      light = fresh || want > light ? want : light + (want - light) * (1 - exp(-dt * 6))
      crawl += dt * +v.rate * (.5 + 1.2 * t.flutter + .4 * +t.on)
      u.uGlow.value = 1 - .35 * t.shut
      u.uHaze.value = s.haze * +v.fog
      u.uClear.value = s.clear
      u.uHeat.value = s.heat * (t.on ? 1.25 : 1) * (.62 + .55 * t.pressure * force) * (1 - .97 * t.shut * t.shut)
      u.uCrawl.value = crawl
      u.uAge.value = t.age
      // The person
      const [mx, my, x0, y0] = who.place, [aside, grown] = SPOTS[t.on ? t.spot % SPOTS.length : 0], room = min(1, s.far / 3), stray = s.size * room * min(1, camera.aspect ** 2) // on a tall stage there is no aside
      // It grows only as far as the crown stays in the picture.
      const fits = 2 * (aim.y - middle + .9 * far * Math.tan(camera.fov * PI / 360)), large = max(s.size, min(fits, s.size * (1 + (grown - 1) * room)))
      const lift = root / large // a larger body grows from its middle
      u.uPlace.value = [mx, my, x0, y0 - who.up + lift]
      u.uStand.value = [flank * aside * stray, 0, large, 0]
      const is = [flank * aside * stray, lift * large, 0, large], k = is[3] / was[3]
      u.uBase.value = t.cut && !fresh ? [is[0] - k * was[0], is[1] - k * was[1], is[2] - k * was[2], k] : [0, 0, 0, 1]
      was = is
      u.uRoot.value = is[1]
      u.uHead.value = [is[0], is[1] + who.high * large, is[2] + .1 * large, 0]
      u.uLamp.value.set(-flank * s.lamp[0], s.lamp[1], s.lamp[2]).normalize()
      u.uTorn.value = [flank, t.tear * s.tear * +v.tear, s.over]
      u.uDeep.value = s.deep
      u.uWindow.value = who.box
      u.uCarry.value = who.carry
      u.uOver.value = who.lost
      // The flakes
      const [wx, wy, wz] = s.wind, gust = s.gust * (t.on ? 1.6 : 1) * force
      u.uWind.value.set(flank * wx * (1 + .8 * +t.on), wy, wz).multiplyScalar(large)
      u.uDt.value = min(1 / 24, dt)
      if (!t.stopped) u.uRun.value.addScaledVector(u.uWind.value, dt / large)
      u.uFresh.value = +fresh
      u.uGrip.value = t.grip
      u.uHome.value = t.home
      u.uCall.value = max(t.call, who.swap ? 1 : 0)
      u.uStop.value = +t.stopped
      u.uSwell.value = large * (t.swell * .5 * force + +who.let * 1.2 + (who.swap && !fresh ? 1.2 : 0))
      u.uBack.value = +t.returns
      u.uBurst.value = t.burst * 9 * force * large
      u.uPart.value = t.part
      u.uAt.value.set(is[0], is[1], is[2] - .4 * large)
      u.uHang.value = t.hang
      u.uGust.value = gust
      const where = BLOWS[t.blows % BLOWS.length]
      u.uBlow.value = t.blow ? [is[0] - flank * where[0] * large, is[1] + where[1] * large, is[2] + where[2] * large, where[3] * large] : [0, -99, 0, .01]
      u.uShove.value.set(-flank * where[4], where[5], where[6]).multiplyScalar(force * large)
      u.uTick.value = t.tick % 2 ? 1 : 0
      u.uFlutter.value = t.flutter
      u.uLift.value = .06 - .1 * t.shut
      u.uClosed.value = t.shut
      u.uWhole.value = t.whole
      u.uBare.value = t.bare
      u.uPale.value = s.pale
      u.uSmoke.value = s.smoke * (1 - .8 * t.shut) * (1 + .5 * +t.on)
      u.uStream.value = (t.on ? 1 : .3) * t.tear * +v.tear
      u.uRush.value = t.rush
      u.uWall.value = s.wall * (1 - .7 * t.shut) * (t.on ? .4 : 1) // in the storm the person needs a pale ground
      u.uBank.value = s.bank
      u.uCave.value = s.cave
      u.uCoals.value = s.coals * (1 - .8 * t.shut)
      u.uLow.value = s.low
      solid[4].material.uniforms.uSize.value = solid[5].material.uniforms.uSize.value = s.flake * (1 + .25 * t.shut)
      const [ahead, box, size_, part] = s.loose, c = camera.position
      u.uBox.value = [c.x + ahead * fwd.x, c.y + ahead * fwd.y, c.z + ahead * fwd.z, box]
      near.uSize.value = size_
      u.uNear.value = part * (1 - t.shut)
      const px = h / 1080
      u.uFocus.value = [s.focus || max(.15, far - .1), s.iris * 15 * px, 26 * px]
      return guard('render', () => {
        if (fresh) u.uCrowd.value = zero
        if (who.fresh || fresh) look(who, eyes, time)
        if (dt > 0 || fresh) move()
        return draw(w, h)
      }, world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of scenes) for (const o of s.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        for (const o of [world, smoke, blurred, optic, ...seen, ...coarse, ...flow, relief, layers, ...drift, noise, zero, trees, boughs]) o.dispose()
      })
    },
  }
}
