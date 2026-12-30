// ДВА ВРЕМЕНИ · Three.js r187 (MIT). One body at eighty moments, its cloth and spray, a flooded birch wood, and a lens.
import {
  BackSide, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, RawShaderMaterial,
  RepeatWrapping, RGBAFormat, Scene, Vector3, WebGLRenderTarget, ZeroFactor,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { smooth } from '../../scenes/flight'
import { fit, RENDER_LIST, three } from '../host'
import { blade } from '../rustle/foliage'
import { tall } from '../rustle/shots'
import { arms, hand, head, legs, merge, mirror, trunk, type Raw, type Skin } from './flesh'
import { hang, sprinkle } from './cloth'
import type { Take } from './score'
import { MARKS, SHOTS, type Shot } from './shots'
import { along, ANKLE, BONES, LEG, place, pose, type P3 } from './skeleton'
import air from './air.glsl?raw'
import time from './time.glsl?raw'
import bodyVert from './body.vert?raw'
import bodyFrag from './body.frag?raw'
import clothVert from './cloth.vert?raw'
import clothFrag from './cloth.frag?raw'
import birchVert from './birch.vert?raw'
import birchFrag from './birch.frag?raw'
import waterVert from './water.vert?raw'
import waterFrag from './water.frag?raw'
import sprayVert from './spray.vert?raw'
import sprayFrag from './spray.frag?raw'
import skyFrag from './sky.frag?raw'
import lensFrag from './lens.frag?raw'
import opticFrag from './optic.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'SAMPLE_ALPHA_TO_COVERAGE', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const quadVert = 'precision highp float;\nin vec3 position;\nvoid main() { gl_Position = vec4(position.xy,1.,1.); }'
const NOW = 40, ROWS = 2 * NOW + 1, WIDE = 3 * BONES, TREES = 90, POSTS = 3, GHOSTS = 6
const { sin, cos, max, min, exp, PI } = Math
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function twiceStage(gl: WebGL2RenderingContext, tile: boolean, scan: { hand: Raw; head: Raw }) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(40, 16 / 9, .04, 260)
  const world = fit(null, 16, 16, tile ? 1 : 4), blurred = fit(null, 16, 16, 1), reflection = fit(null, 16, 16, 1)
  const optic = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true
  const table = new Float32Array(4 * WIDE * ROWS), moments = new DataTexture(table, WIDE, ROWS, RGBAFormat, FloatType)
  moments.minFilter = moments.magFilter = NearestFilter

  const val = <T>(value: T) => ({ value })
  const u = {
    uNoise: val(noise), uTime: val(moments), uNow: val(NOW), uRed: val([0, 1, 0, 1]), uBlue: val([0, 1, 0, 1]), uDeep: val([0, 0]), uDrift: val(0), uHaze: val(.1), uMirror: val(1), uCore: val(.6),
    uTurn: val(0), uWrap: val(.9), uReach: val(0), uPivot: val(new Vector3()), uSlide: val(new Vector3()), uBehind: val(new Vector3()), uRes: val([16, 16]), uGain: val([1, 1]), uSink: val(0), uSwell: val(0), uWave: val(0),
    uTick: val(0), uFray: val(.2), uTear: val(1), uThick: val(.001), uInside: val(0), uFront: val(0), uRim: val(1.1), uKicks: val(new Float32Array(4).fill(9)), uForce: val(1), uFeet: val([0, 0, 0, 0]),
    uFocus: val([5, 10, 20]), uFlow: val(0), uLine: val(0), uUnproject: val(new Matrix4()),
  }
  const chunk = (src: string, more = '') => src.replace('precision highp float;\n', m => m + air + more)
  const make = (vert: string, frag: string, more: object = {}, own: object = {}) => new RawShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, uniforms: { ...u, ...own }, vertexShader: vert, fragmentShader: chunk(frag), ...more,
  })
  // Light is added, cloth takes away what is behind it. The alpha channel keeps the distance of the solid world.
  const veil = { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, depthWrite: false }
  const quad = new PlaneGeometry(2, 2)

  const right = hand(scan.hand), limb = merge([right, mirror(right), arms()]), skull = head(scan.head)
  const flesh = (s: Skin) => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(s.pos, 3))
    g.setAttribute('aBones', new BufferAttribute(s.bones, 3))
    g.setIndex(new BufferAttribute(s.idx, 1))
    g.computeVertexNormals()
    return g
  }
  const whole = flesh(merge([limb, skull, trunk(), legs()])), parts = flesh(merge([limb, skull]))
  const bodies = chunk(bodyVert, time)
  const body = new Mesh(whole, make(bodies, bodyFrag)), rim = new Mesh(whole, make(bodies, bodyFrag, { side: BackSide, defines: { RIM: 1 } }))

  const sides = [-1, 1].map((side, i) => {
    const own = { uSide: val(side), uSpan: val(1), uBlack: val(0), uAway: val(1), uGhosts: val(new Float32Array(GHOSTS)) }
    const strips = new Mesh(hang(tile ? 18 : [52, 16][i], 12, tile ? 20 : 44, 11 + i, 'cloth', [1, .4][i]), make(chunk(clothVert, time), clothFrag, veil, own))
    const threads = new Mesh(hang(tile ? 60 : [420, 300][i], 1, tile ? 16 : 40, 21 + i, 'thread'), make(chunk(clothVert, time), clothFrag, { ...veil, defines: { THREAD: 1 } }, own))
    const spray = new Mesh(sprinkle(tile ? 600 : 8000, 31 + i), make(chunk(sprayVert, time), sprayFrag, { ...veil, depthTest: true }, own))
    const echo = new InstancedBufferGeometry()
    echo.setIndex(parts.index)
    for (const k of ['position', 'normal', 'aBones']) echo.setAttribute(k, parts.getAttribute(k))
    echo.instanceCount = tile ? 1 : GHOSTS
    const ghosts = new Mesh(echo, make(chunk(bodyVert, `${time}\nuniform float uGhosts[${GHOSTS}];\n`), bodyFrag, { ...veil, defines: { GHOST: 1 } }, own))
    return { own, strips, threads, spray, ghosts }
  })
  // Black rags and wet hair stay with the body and follow it.
  const rag = { uSide: val(-1), uSpan: val(.42), uBlack: val(1), uFray: val(.6), uTear: val(.8), uSink: val(.12), uThick: val(.0015), uBehind: val(new Vector3()) }
  const rags = new Mesh(hang(tile ? 20 : 120, 6, 26, 5, 'rag'), make(chunk(clothVert, time), clothFrag, {}, rag))
  const hair = new Mesh(hang(tile ? 80 : 760, 1, 30, 7, 'hair'), make(chunk(clothVert, time), clothFrag, { defines: { THREAD: 1 }, alphaToCoverage: !tile }, rag))
  const drops = new Mesh(sprinkle(tile ? 160 : 1800, 41), make(chunk(sprayVert, time), sprayFrag, { ...veil, defines: { SPLASH: 1 } }, sides[0].own))

  const forest = blade(10, 22, TREES), stand = new InstancedBufferAttribute(new Float32Array(4 * TREES), 4)
  forest.setAttribute('aTree', stand)
  const birches = new Mesh(forest, make(chunk(birchVert), birchFrag))
  const pool = new Mesh(quad, make(waterVert, waterFrag, {}, { uReflection: val(reflection.texture) }))
  const sky = new Mesh(quad, make(quadVert, skyFrag, { depthWrite: false }))
  const solid = [body, rags, hair, rim, birches, pool, sky], soft = sides.flatMap(s => [s.ghosts, s.strips, s.threads, s.spray])
  const stage = new Scene(), iris = new Scene(), front = new Scene()
  ;[...solid, ...soft, drops].forEach((o, i) => {
    o.renderOrder = i
    stage.add(o)
    if (o !== pool) o.layers.enable(1)
  })
  const half = val([8, 8]), flat = { depthTest: false, depthWrite: false }
  const pass = (frag: string, uniforms: object) => new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms, vertexShader: quadVert, fragmentShader: frag, ...flat }))
  iris.add(pass(lensFrag, { uWorld: val(world.texture), uRes: half, uFocus: u.uFocus }))
  front.add(pass(opticFrag, { uWorld: val(world.texture), uBlurred: val(blurred.texture), uRes: u.uRes }))
  const scenes = [stage, iris, front]
  for (const s of scenes) for (const o of s.children) o.frustumCulled = false

  function draw(w: number, h: number, s: Shot) {
    gl.bindVertexArray(null)
    u.uRes.value = [w, h]
    world.setSize(w, h)
    optic.setSize(w, h)
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2)
    half.value = [hw, hh]
    blurred.setSize(hw, hh)
    reflection.setSize(hw, hh)
    // The same wood upside down, but the water has kept the other time.
    camera.layers.set(1)
    u.uMirror.value = -1
    const [past, future] = u.uGain.value
    u.uGain.value = [past * s.pastBelow, future * s.futureBelow]
    R.setRenderTarget(reflection)
    R.render(stage, camera)
    camera.layers.set(0)
    u.uMirror.value = 1
    u.uGain.value = [past * s.past, future * s.future]
    R.setRenderTarget(world)
    R.render(stage, camera)
    R.setRenderTarget(blurred)
    R.render(iris, camera)
    R.setRenderTarget(optic)
    R.render(front, camera)
    return texture(optic)
  }

  let ready = false, light = 0, side = 1, way = 1
  const still = new Float32Array(12 * BONES), aim = new Vector3(), seen = new Vector3(), fwd = new Vector3(), over = new Vector3()
  const glow = [new Vector3(), new Vector3()], heart: P3 = [0, 1.2, 0]
  const at = (row: number, [p, bone]: readonly [P3, number]) => place(table, 4 * WIDE * row + 12 * bone, p)
  /** The wood is set anew for every shot. Nothing grows in the view, over the whole travel of the lens. */
  function dress(s: Shot, eye: InstanceType<typeof Vector3>) {
    const a = stand.array as Float32Array
    let state = 20270101
    const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
    const ex = eye.x - aim.x, ez = eye.z - aim.z, views = [-1.3, -.65, 0, .65, 1.3].map(k => {
      const q = k * s.sweep * PI / 180, x = ex * cos(q) + ez * sin(q), z = ez * cos(q) - ex * sin(q), l = Math.hypot(x, z) || 1
      return [aim.x + x, aim.z + z, -x / l, -z / l, l]
    })
    for (let i = POSTS; i < TREES; i++) {
      const angle = 2 * PI * rand(), far = 1.5 + 17 * rand(), x = far * sin(angle), z = far * cos(angle), r = .07 + .1 * rand() ** 2
      const free = views.every(([vx, vz, dx, dz, l]) => {
        const deep = (x - vx) * dx + (z - vz) * dz, off = Math.abs((x - vx) * dz - (z - vz) * dx)
        return deep < -.5 || deep > l + .8 || off > .5 + .36 * max(0, deep)
      })
      a.set([x, z, free ? r : 0, rand()], 4 * i)
    }
  }
  /** Black trunks in front belong to the operator: they slide past the glass a little, and never cover it. */
  function posts(s: Shot, orbit: number) {
    const a = stand.array as Float32Array, l = Math.hypot(fwd.x, fwd.z) || 1, dx = fwd.x / l, dz = fwd.z / l, { x, z } = camera.position
    for (let i = 0; i < POSTS; i++) {
      const [aside, deep, r] = s.posts[i] ?? [0, 1, 0], off = side * aside - .3 * orbit
      a.set([x + dx * deep - dz * off, z + dz * deep + dx * off, r, .13 + .31 * i], 4 * i)
    }
    stand.needsUpdate = true
  }
  return {
    warm() { guard('upload', () => draw(16, 16, SHOTS.flood)) },
    level: () => light,
    render(w: number, h: number, t: Take, dt: number, v: Readonly<Record<string, Value>>) {
      const force = +v.stroke, s = SHOTS[t.setup], first = !ready || t.reset
      ready = true
      if (first || t.cut) side = t.phrase % 2 ? -1 : 1
      // One gesture at eighty moments. A kick bends the knees at every one of them.
      const kick = min(...t.kicks), dip = force * (exp(-7 * kick) - exp(-30 * kick)) * (1 - t.hush)
      for (let i = 0; i < ROWS; i++) {
        const k = i - NOW, x = k < 0 ? lerp(t.body, t.tail, -k / NOW) : lerp(t.body, t.lead, k / NOW), p = along(t.keys, x)
        for (const [j, d] of [[29, 9], [31, 20], [33, 9], [35, 20], [6, -8]]) p[j] += d * dip
        pose(p, table, 4 * WIDE * i)
      }
      moments.needsUpdate = true

      // The operator knows the score: he frames the place where the body will land, and leaves for the next one with the future.
      const target = new Vector3()
      const next = .4 * smooth((t.phase - .3) / .5)
      for (const [i, share] of [1 - next, next].entries()) {
        pose(along(t.keys, t.count + 1 + i), still)
        target.addScaledVector(over.set(...place(still, 12 * s.mark[1], s.mark[0])), share)
      }
      aim.lerp(target, t.cut || first ? 1 : 1 - exp(-dt * 5))
      const lens = t.punch, orbit = t.orbit / 1.15 * +v.orbit
      const az = (side * s.az + side * s.sweep * orbit) * PI / 180, up = (s.up + .12 * s.sweep * orbit) * PI / 180, far = max(.3, s.far - s.push * t.u)
      camera.position.set(aim.x + far * cos(up) * sin(az), max(s.low, aim.y + far * sin(up)), aim.z + far * cos(up) * cos(az))
      camera.fov = tall(s.fov * lens, w / h)
      camera.aspect = w / h
      camera.up.set(0, 1, 0)
      camera.lookAt(aim)
      // Rule the mark out of the centre: turn the head of the camera, not the set.
      camera.rotateY(-side * s.shift[0] * camera.fov * PI / 180)
      camera.rotateX(-s.shift[1] * camera.fov * PI / 180)
      camera.rotateZ(side * s.roll * (1 - .5 * t.u) * PI / 180)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      u.uUnproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
      if (first || t.cut) dress(s, camera.position)
      camera.getWorldDirection(fwd)
      posts(s, orbit)

      // Each time is lit by its own matter.
      for (const [i, rows] of [[4, 14, 24], [58, 68, 78]].entries()) {
        seen.set(0, 0, 0)
        for (const row of rows) for (const m of [MARKS.HAND, MARKS.OTHER, MARKS.BREAST]) seen.add(over.set(...at(row, m)))
        seen.multiplyScalar(1 / 9)
        glow[i].lerp(seen, t.cut || first ? 1 : 1 - exp(-dt * 9))
      }
      const chest = at(NOW, [heart, 2]), awake = 1 - t.hush, only = t.only
      u.uPivot.value.set(...chest)
      const want = (t.on ? 1.1 + .3 * exp(-3 * t.birth) : .8 + .1 * t.open) * (1 - .62 * t.hush) * (1 - .08 * t.drain) * s.expose
      light = first || want > light ? want : light + (want - light) * (1 - exp(-dt * 6))
      // Red leaves behind the body, blue comes back in front of it.
      if (t.burst) way = (glow[0].z - chest[2]) * fwd.x > (glow[0].x - chest[0]) * fwd.z ? 1 : -1
      const show = [only === 'future' ? .12 : 1, only === 'past' ? .05 : .85]
      // The glow hangs behind whatever the operator looks at. The matter only pulls it aside.
      const shine = glow.map((g, i) => {
        const pull = [.3, .75][i] * (1 + .5 * t.reach), a = way * t.swing * .8, q = g.clone().sub(aim).multiplyScalar(pull)
        return [aim.x + q.x * cos(a) + q.z * sin(a) + s.back * fwd.x, max(.3, aim.y + q.y), aim.z + q.z * cos(a) - q.x * sin(a) + s.back * fwd.z, show[i] * (i ? .32 * awake : max(.13, awake))]
      })
      u.uRed.value = shine[0]
      u.uBlue.value = shine[1]
      u.uDeep.value = [.05 * awake + .012, .008 * awake]
      u.uHaze.value = .42 * +v.fog * s.haze
      u.uCore.value = s.core
      u.uGain.value = [1.4 * show[0] * (1 - .6 * t.hush), 1.15 * show[1] * awake]
      u.uTurn.value = way * t.swing
      u.uReach.value = t.reach * force
      u.uSlide.value.copy(fwd).multiplyScalar(.55 * t.apart * force * min(1, s.far / 2.5))
      u.uWrap.value = 1 - s.wrap
      ;(rags.geometry as InstanceType<typeof InstancedBufferGeometry>).instanceCount = Math.ceil((tile ? 20 : 120) * s.rags)
      u.uBehind.value.copy(fwd).multiplyScalar(min(.75, .16 + .25 * s.far))
      u.uSink.value = .06 + .34 * (1 - exp(-1.1 * t.since))
      u.uSwell.value = t.pressure * force * .5
      u.uWave.value = t.sim * .7 + t.beat * .12
      u.uTick.value = t.tick
      u.uFray.value = .22 + .4 * t.loose
      u.uThick.value = s.thread
      u.uInside.value = t.inside
      u.uFront.value = min(.6, .18 * s.far)
      u.uDrift.value += dt * (.35 + .8 * t.pressure)
      u.uFlow.value = t.sim * 1.3
      u.uKicks.value = t.kicks
      u.uForce.value = force * (t.on ? 1.1 : .7) * awake
      u.uLine.value = 1.5 * t.hush
      const px = h / 1080
      u.uRim.value = 1.15 * px
      u.uFeet.value = [0, 1].flatMap(i => { const f = at(NOW, [[i ? -ANKLE[0] : ANKLE[0], .02, .02], LEG + 2 + 3 * i]); return [f[0], f[2]] })
      sides.forEach(({ own }, i) => {
        const far_ = i ? (t.lead - t.body) : (t.body - t.tail)
        own.uAway.value = min(1, 2.5 * far_)
        const g = own.uGhosts.value
        for (let k = 0; k < GHOSTS; k++) g[k] = i ? 1 - .13 * k : .16 + .168 * k
        for (const o of [sides[i].strips, sides[i].threads, sides[i].spray, sides[i].ghosts]) o.visible = far_ > .02 && (s.cloth || o !== sides[i].strips)
      })
      u.uFocus.value = [max(.2, camera.position.distanceTo(aim) - s.pull), s.iris * 15 * px, 26 * px]
      return guard('render', () => draw(w, h, s), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of scenes) for (const o of s.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        for (const o of [world, blurred, optic, reflection, noise, moments, parts]) o.dispose()
      })
    },
  }
}
