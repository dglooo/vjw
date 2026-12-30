// ПОД КОЖЕЙ · Three.js r187 (MIT). A soaked sheet on the GPU, a pine wood in lit fog, and a lens.
import {
  DataTexture, DoubleSide, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh,
  PerspectiveCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { blade, paintBoughs, wood as stand } from '../rustle/foliage'
import air from '../rustle/air.glsl?raw'
import woodVert from '../rustle/wood.vert?raw'
import woodFrag from '../rustle/wood.frag?raw'
import poolVert from '../rustle/pool.vert?raw'
import poolFrag from '../rustle/pool.frag?raw'
import quadVert from '../rustle/quad.vert?raw'
import hazeFrag from '../rustle/haze.frag?raw'
import lensFrag from '../rustle/lens.frag?raw'
import opticFrag from '../rustle/optic.frag?raw'
import { PART, pose, SLOTS } from './body'
import { cells, defines as sheet, DROPS, KNOTS, memory, PASSES, STEP } from './cloth'
import { TIED } from './knots'
import type { Take } from './score'
import { grove, shoot, tall } from './shots'
import fleshGlsl from './flesh.glsl?raw'
import fallFrag from './fall.frag?raw'
import bindFrag from './bind.frag?raw'
import skinFrag from './skin.frag?raw'
import creaseFrag from './crease.frag?raw'
import clothVert from './cloth.vert?raw'
import clothFrag from './cloth.frag?raw'
import sprayFrag from './spray.frag?raw'
import dropVert from './drop.vert?raw'
import dropFrag from './drop.frag?raw'
import ropeVert from './rope.vert?raw'
import ropeFrag from './rope.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'SAMPLE_ALPHA_TO_COVERAGE', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
/** Shared chunks go behind the precision line, where GLSL wants them. */
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)
const LIMB = 4 * PART * SLOTS

export function underskinStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(40, 16 / 9, .06, 420)
  const { ring, surface, crease, drops } = memory(tile)
  const wood = fit(null, 16, 16, tile ? 1 : 4), hazed = fit(null, 16, 16, 1), blurred = fit(null, 16, 16, 1), reflection = fit(null, 16, 16, 1)
  const optic = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true
  const boughs = paintBoughs(tile ? 1 : 4)

  const val = <T>(value: T) => ({ value })
  const a = new Float32Array(LIMB), b = a.slice(), ball = new Float32Array(4 * SLOTS), drag = new Float32Array(3 * SLOTS)
  const next = { a: a.slice(), b: a.slice(), ball: ball.slice() }, last = { a: a.slice(), b: a.slice(), ball: ball.slice() }
  const u = {
    uNoise: val(noise), uKey: val(new Vector3(0, .2, -1)), uHaze: val(.02), uGlow: val(1), uDrift: val(0), uBeam: val(7), uClear: val(0), uFlow: val(0),
    uRes: val([16, 16]), uPlaceBody: val([0, 6, 0, 5]), uMirror: val(1), uFocus: val([10, 8, 20]), uSway: val(0),
    uKicks: val(new Float32Array(4).fill(9)), uForce: val(1), uPressure: val(0), uBoughs: val(boughs),
    uX: val(ring[0].texture), uWas: val(ring[1].texture), uA: val(a), uB: val(b), uBall: val(ball), uDrag: val(drag),
    uKnot: val(new Float32Array(4 * KNOTS)), uTie: val(new Float32Array(4 * KNOTS)),
    uDt: val(STEP), uClock: val(0), uDamp: val(.9), uCling: val(0), uWeight: val(9.8), uFree: val(0), uWind: val([0, 0, 0, 0]),
    uWave: val(new Float32Array(16)), uReset: val(1), uStride: val(1), uGive: val(.02), uStiff: val(.03), uGrip: val(.5),
    uBetween: val(1), uLamp: val([1, .1, .2]), uBack: val([0, .2, -1]),
    uPlace: val(surface.textures[0]), uNormal: val(surface.textures[1]), uStrain: val(surface.textures[2]), uDepth: val(surface.textures[3]),
    uCrease: val(crease.texture), uSize: val([crease.width, crease.height]), uCreaseSize: val([crease.width, crease.height]),
    uWindow: val([0, 0, 1, 1]), uLampGain: val(1), uThin: val(.16), uNarrow: val(0), uTremble: val(0), uSoak: val(1), uHot: val([0, 6]),
    uDrop: val(drops[0].textures[0]), uRun: val(drops[0].textures[1]), uStep: val(0), uDice: val(0), uShutter: val(0), uEnd: val(new Float32Array(40)),
  }
  const defines = { ...sheet(tile), SOIL: '-1.25' }
  const make = (vertexShader: string, fragmentShader: string, more: object = {}) => new RawShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, uniforms: u, defines, vertexShader: chunk(vertexShader, air), fragmentShader: chunk(fragmentShader, air), ...more,
  })
  const flat = { depthTest: false, depthWrite: false }
  const quad = new PlaneGeometry(2, 2)
  const pass = (fragment: string, uniforms: object = u) => {
    const s = new Scene()
    s.add(new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms, defines, vertexShader: quadVert, fragmentShader: fragment, ...flat })))
    return s
  }
  const fall = pass(chunk(fallFrag, fleshGlsl)), bind = pass(chunk(bindFrag, fleshGlsl)), skin = pass(chunk(skinFrag, fleshGlsl)), fold = pass(creaseFrag)
  const spray = pass(chunk(sprayFrag, air + fleshGlsl))

  const world = new Scene(), fog = new Scene(), iris = new Scene(), front = new Scene()
  const trees = grove(tile ? 60 : 190), { trunk, boughs: crown } = stand(trees, tile)
  const pines = new Mesh(trunk, make(woodVert, woodFrag, { defines: { ...defines, TRUNK: 1 } }))
  const needles = new Mesh(crown, make(woodVert, woodFrag, { alphaToCoverage: !tile }))
  const [cols, rows] = cells(tile), cloth = new InstancedBufferGeometry()
  {
    const g = blade(cols - 1, rows - 1, 1), p = g.getAttribute('position').array as Float32Array
    for (let i = 0; i < p.length; i += 3) {
      p[i] += .5
      p[i + 1] += .5
    }
    cloth.copy(g)
    cloth.instanceCount = 1
  }
  const veil = new Mesh(cloth, make(clothVert, clothFrag))
  const beads = new Mesh(blade(1, 1, DROPS[0] * DROPS[1]), make(dropVert, dropFrag, { alphaToCoverage: true }))
  beads.visible = !tile // finer than a pixel there
  const line = blade(6, tile ? 48 : 120, TIED.length), instanced = (list: number[][]) => new InstancedBufferAttribute(new Float32Array(list.flat()), list[0].length)
  line.setAttribute('tree', instanced(TIED.map(k => [...trees[+(k[2] > 0)]])))
  line.setAttribute('line', instanced(TIED.map((k, i) => [i, k[3] + (k[1] > .8 ? .35 : k[1] < .1 ? -.3 : .1)])))
  const spine = woodVert.slice(woodVert.indexOf('vec4 seed('), woodVert.indexOf('void main'))
  const ropes = new Mesh(line, make(ropeVert.replace('SPINE', spine), ropeFrag))
  const water = val(1), pool = new Mesh(quad, make(poolVert, poolFrag, { uniforms: { ...u, uReflection: val(reflection.texture), uWater: water, uPlace: u.uPlaceBody } }))
  for (const o of [pines, needles, veil]) o.layers.enable(1)
  world.add(pines, veil, ropes, beads, needles, pool)
  fog.add(new Mesh(quad, make(quadVert.replace('in vec3', 'precision highp float;\nin vec3'), hazeFrag, { uniforms: { ...u, uWood: val(wood.texture) }, ...flat })))
  const half = val([8, 8])
  iris.add(new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { uHazed: val(hazed.texture), uRes: half, uFocus: u.uFocus }, vertexShader: quadVert, fragmentShader: lensFrag, ...flat })))
  front.add(new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { uHazed: val(hazed.texture), uBlurred: val(blurred.texture), uRes: u.uRes }, vertexShader: quadVert, fragmentShader: opticFrag, ...flat })))
  const scenes = [fall, bind, skin, fold, spray, world, fog, iris, front]
  for (const s of scenes) for (const o of s.children) o.frustumCulled = false

  function solve(t: Take, steps: number) {
    let [now, was, spare] = ring
    for (let i = 0; i < steps; i++) {
      // The body reaches this frame's pose in even strides, so a fast press never jumps through the cloth.
      const k = (i + 1) / steps
      for (let j = 0; j < LIMB; j++) {
        a[j] = last.a[j] + (next.a[j] - last.a[j]) * k
        b[j] = last.b[j] + (next.b[j] - last.b[j]) * k
      }
      for (let j = 0; j < ball.length; j++) ball[j] = last.ball[j] + (next.ball[j] - last.ball[j]) * k
      for (let s = 0; s < SLOTS; s++) for (let c = 0; c < 3; c++) drag[3 * s + c] = (next.ball[4 * s + c] - last.ball[4 * s + c]) / steps
      u.uClock.value = t.sim + (i - steps) * STEP
      u.uX.value = now.texture
      u.uWas.value = was.texture
      R.setRenderTarget(spare)
      R.render(fall, camera)
      const old = now
      let from = spare, to = was
      for (const stride of PASSES) {
        u.uStride.value = stride
        u.uX.value = from.texture
        R.setRenderTarget(to)
        R.render(bind, camera)
        ;[from, to] = [to, from]
      }
      now = from
      was = old
      spare = to
      if (u.uReset.value) {
        // Freshly hung: both memories hold the same sheet, so the first step starts without speed.
        u.uReset.value = 0
        u.uX.value = now.texture
        R.setRenderTarget(was)
        R.render(bind, camera)
      }
    }
    ring.splice(0, 3, now, was, spare)
  }
  function draw(t: Take, w: number, h: number, steps: number) {
    gl.bindVertexArray(null)
    solve(t, steps)
    u.uX.value = ring[0].texture
    u.uWas.value = ring[1].texture
    R.setRenderTarget(surface)
    R.render(skin, camera)
    R.setRenderTarget(crease)
    R.render(fold, camera)
    if (u.uStep.value) {
      R.setRenderTarget(drops[1])
      R.render(spray, camera)
      drops.reverse()
      ;[u.uDrop.value, u.uRun.value] = drops[0].textures
      u.uDice.value = (u.uDice.value + 1) % 8192
    }

    u.uRes.value = [w, h]
    for (const rt of [wood, hazed, optic]) rt.setSize(w, h)
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2)
    blurred.setSize(hw, hh)
    reflection.setSize(hw, hh)
    half.value = [hw, hh]
    camera.layers.set(1)
    u.uMirror.value = -1
    R.setRenderTarget(reflection)
    R.render(world, camera)
    camera.layers.set(0)
    u.uMirror.value = 1
    R.setRenderTarget(wood)
    R.render(world, camera)
    for (const [to, scene] of [[hazed, fog], [blurred, iris], [optic, front]] as const) {
      R.setRenderTarget(to)
      R.render(scene, camera)
    }
    return texture(optic)
  }

  let ready = false, debt = 0, light = 0, exposure = 0
  const ids = new Int32Array(SLOTS).fill(-1), knots = u.uKnot.value.slice()
  return {
    warm() { guard('upload', () => draw({ sim: 0 } as Take, 16, 16, 1)) },
    /** What the light of this moment is meant to be, for the iris. In the build only the cloth is lit, so it opens up. */
    level: () => light + exposure,
    render(w: number, h: number, t: Take, dt: number, v: Readonly<Record<string, Value>>) {
      const s = shoot(t.setup, t.u, t.orbit * +v.orbit, t.side, t.hot), first = !ready || t.reset
      camera.fov = tall(s.fov, w / h)
      camera.aspect = w / h
      camera.position.set(...s.eye)
      camera.up.set(0, 1, 0)
      camera.lookAt(...s.at)
      camera.rotateZ(s.roll)
      camera.updateProjectionMatrix()

      // Fixed steps of the sheet, the remainder is shown as a blend of the last two.
      if (first) {
        debt = u.uDice.value = 0
        u.uReset.value = 1
      }
      debt = Math.min(debt + t.advance, 24 * STEP)
      const steps = first ? 90 : Math.floor(debt / STEP + 1e-6)
      if (!first) debt -= steps * STEP
      if (steps) {
        for (const k of ['a', 'b', 'ball'] as const) last[k].set(next[k])
        next.ball.fill(0)
        t.parts.forEach((p, i) => {
          if (p.part) pose(p.part, p.z, p.grip, p.live, p.taps, i, next.a, next.b, next.ball)
          if (first || p.id !== ids[i]) {
            // Somebody else: do not drag him across the cloth from where the last one was.
            ids[i] = p.id
            last.a.set(next.a.subarray(4 * PART * i, 4 * PART * (i + 1)), 4 * PART * i)
            last.b.set(next.b.subarray(4 * PART * i, 4 * PART * (i + 1)), 4 * PART * i)
            last.ball.set(next.ball.subarray(4 * i, 4 * i + 4), 4 * i)
          }
        })
        knots.set(t.knots)
        u.uKnot.value.set(knots)
        u.uTie.value.set(t.ties)
      }
      ready = true
      u.uBetween.value = Math.min(1, debt / STEP)
      u.uDamp.value = t.damp
      u.uCling.value = t.cling
      u.uWeight.value = t.heavy
      u.uFree.value = t.free
      u.uWind.value = t.wind
      u.uWave.value = t.waves

      u.uStep.value = first ? 0 : t.advance
      u.uShutter.value = dt ? t.advance / dt / 60 + .002 : .002
      TIED.forEach(([, v, x, y], i) => {
        // Torn off, the ends whip around the pines and hang down.
        const e = t.on ? Math.exp(-1.5 * t.birth) : 0, a = 9 * t.birth + 2.1 * i, high = i > 7
        u.uEnd.value.set(t.on
          ? [x + Math.sign(x) * .2 + 1.3 * e * Math.sin(a), y + (high ? 3 : -1.1) + .9 * e * Math.cos(a * .7), .5 + 1.8 * e * Math.cos(a), .5]
          : [knots[4 * i], knots[4 * i + 1], knots[4 * i + 2], v > .8 ? .02 : .1], 4 * i)
      })

      light = first || t.light > light ? t.light : light + (t.light - light) * (1 - Math.exp(-dt * 6))
      ;({ exposure } = t)
      u.uGlow.value = light * s.light
      u.uHaze.value = s.haze * +v.fog
      u.uClear.value = s.clear
      u.uBeam.value = 6 * (60 / s.fov) ** 1.5
      u.uKey.value.set(...s.key).normalize()
      u.uDrift.value += dt * .4
      u.uFlow.value = t.sim * 1.6
      u.uKicks.value = t.kicks
      u.uForce.value = .7
      u.uTremble.value = t.flutter
      u.uLamp.value = s.lamp
      u.uHot.value = [t.spot[0] + .9 * Math.sign(s.lamp[0]), t.spot[1] + .3]
      u.uLampGain.value = s.lampGain * t.lamp / Math.max(.01, u.uGlow.value) // the lamp does not dim with the fog
      u.uNarrow.value = t.narrow
      u.uThin.value = t.thin
      u.uSoak.value = +v.soak
      u.uWindow.value = s.window
      const px = h / 1080
      u.uFocus.value = [s.focus, 13 * s.blur * px, 26 * px]
      return guard('render', () => draw(t, w, h, steps), wood.width === w && wood.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const x of scenes) for (const o of x.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        for (const o of [...ring, ...drops, surface, crease, wood, hazed, blurred, optic, reflection, noise, boughs]) o.dispose()
      })
    },
  }
}
