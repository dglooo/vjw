// ТЕНИ · Three.js r187 (MIT). A flooded pine wood in red mist, and the shadows of people who are not there.
import {
  AddEquation, BufferAttribute, CustomBlending, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter,
  Matrix3, Mesh, OneFactor, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { BONES, pose } from '../twice/skeleton'
import type { Raw } from '../twice/flesh'
import quadVert from '../rustle/quad.vert?raw'
import lensFrag from '../ash/lens.frag?raw'
import calmFrag from '../pillars/calm.frag?raw'
import opticFrag from '../twice/optic.frag?raw'
import { ARM, COAT, figure, HAIR, ROBE } from './people'
import { bough, boughs, inView, NEAR, TREES, trunk, wood } from './pine'
import { RINGS, type Take } from './score'
import { ray, tall } from './shots'
import shade from './shade.glsl?raw'
import treeGlsl from './tree.glsl?raw'
import castVert from './cast.vert?raw'
import castFrag from './cast.frag?raw'
import barkFrag from './bark.frag?raw'
import planVert from './plan.vert?raw'
import planFrag from './plan.frag?raw'
import stemVert from './stem.vert?raw'
import stemFrag from './stem.frag?raw'
import boughVert from './bough.vert?raw'
import boughFrag from './bough.frag?raw'
import airFrag from './air.frag?raw'
import clearFrag from './clear.frag?raw'
import mixFrag from './mix.frag?raw'
import rainVert from './rain.vert?raw'
import rainFrag from './rain.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)
const WHO = 8, LAMPS = 4, WIDE = 3 * BONES, PLAN = 90, HATS = 60 // people and lamps at once; texels of one body; metres of ground that the shafts cover

export function umbraStage(gl: WebGL2RenderingContext, tile: boolean, scan: { hand: Raw; head: Raw }) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), val = <T>(value: T) => ({ value }), vec4s = (n: number) => val(Array.from({ length: n }, () => new Vector4()))
  const table = new Float32Array(4 * WIDE * WHO), bones = new DataTexture(table, WIDE, WHO, RGBAFormat, FloatType), rows = new Float32Array(8 * TREES), trees = new DataTexture(rows, 2, TREES, RGBAFormat, FloatType)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = LinearMipmapLinearFilter
  noise.magFilter = LinearFilter
  noise.generateMipmaps = true
  noise.anisotropy = 8
  noise.needsUpdate = true
  const bare = { type: HalfFloatType, depthBuffer: false }, mips = { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true }, side = tile ? 512 : 1024
  const cast = new WebGLRenderTarget(side, side, { ...mips, type: UnsignedByteType, depthBuffer: false, samples: 4 }), plan = new WebGLRenderTarget(512, 512, { type: UnsignedByteType, depthBuffer: false })
  const bark = new WebGLRenderTarget(1024, 1024, { ...bare, ...mips, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 8 })
  const world = fit(null, 16, 16, 4), [fog, air, whole, soft, sharp] = Array.from({ length: 5 }, () => new WebGLRenderTarget(16, 16, bare))
  const u = {
    uBones: val(bones), uTrees: val(trees), uNoise: val(noise), uCast: val(cast.texture), uPlan: val(plan.texture), uBark: val(bark.texture), uWorld: val(world.texture), uFog: val(fog.texture), uSoft: val(soft.texture), uBlurred: val(air.texture), uRes: val([16, 16] as readonly number[]),
    uEyeAt: val(new Vector3(0, 1.5, 0)), uFocus: val([20, 5, 14]), uLook: val(new Matrix3()), uTan: val([1, 1]), uLamp: val(Array.from({ length: LAMPS }, () => new Vector3(0, 1, 0))), uStand: vec4s(LAMPS), uPane: vec4s(LAMPS), uDark: vec4s(LAMPS), uWho: vec4s(WHO), uHow: vec4s(WHO), uWear: vec4s(WHO),
    uGlow: val(new Vector4(0, 0, -1, 2)), uAir: val([.016, 1.6, 2.2, .55] as readonly number[]), uRed: val(1), uPlanAt: val([0, -PLAN / 2, 1 / PLAN, 1 / PLAN]), uSun: val(new Vector2(0, -90)), uPush: val([0, 0, 0, 0] as readonly number[]), uRings: vec4s(RINGS), uDrip: val([0, 9, 0] as readonly number[]), uGust: val([0, 0] as readonly number[]), uBlast: val([0, 0, 99] as readonly number[]),
    uMirror: val(1), uSway: val(0), uFlow: val(0), uWet: val(1), uInk: val(.05), uFilm: val(.05), uLow: val(.4), uRays: val(.32),
  }
  const defines = { WHO, LAMPS, RINGS, STEPS: tile ? 16 : 22, RAIN: tile ? 300 : 2600 }
  const flat = { glslVersion: GLSL3, uniforms: u, defines, depthTest: false, depthWrite: false } as const
  const lone = (mesh: InstanceType<typeof Mesh>) => { mesh.frustumCulled = false; return new Scene().add(mesh) }
  const pass = (fragment: string, more = {}) => lone(new Mesh(quad, new RawShaderMaterial({ ...flat, vertexShader: quadVert, fragmentShader: fragment, ...more })))
  const lit = (src: string) => chunk(src, shade), wooden = (src: string) => chunk(src, shade + treeGlsl)

  const f = figure(scan), body = new InstancedBufferGeometry()
  body.setAttribute('position', new BufferAttribute(f.pos, 3))
  body.setAttribute('aBones', new BufferAttribute(f.bones, 3))
  body.setAttribute('aCloth', new BufferAttribute(f.cloth, 4))
  body.setIndex(new BufferAttribute(f.idx, 1))
  body.instanceCount = WHO
  // Four lamps draw into one picture, each into a channel of its own.
  const add = { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, side: DoubleSide }
  const people = lone(new Mesh(body, new RawShaderMaterial({ ...flat, ...add, vertexShader: castVert, fragmentShader: castFrag })))

  const quads = (n: number) => {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', quad.getAttribute('position'))
    g.setIndex(quad.index)
    g.instanceCount = n
    return g
  }
  const shafts = lone(new Mesh(quads(TREES), new RawShaderMaterial({ ...flat, ...add, vertexShader: chunk(planVert, treeGlsl), fragmentShader: planFrag })))
  const rain = lone(new Mesh(quads(defines.RAIN + HATS), new RawShaderMaterial({ ...flat, ...add, vertexShader: lit(rainVert), fragmentShader: rainFrag })))
  const solid = { ...flat, depthTest: true, depthWrite: true, side: DoubleSide }, forest = new Scene()
  const stems = (first: number, count: number, sides: number, tall_: number) => {
    const g = new InstancedBufferGeometry(), t = trunk(sides, tall_)
    g.setAttribute('position', new BufferAttribute(t.pos, 3))
    g.setIndex(t.idx)
    g.instanceCount = count
    return new Mesh(g, new RawShaderMaterial({ ...solid, defines: { ...defines, FIRST: first }, vertexShader: wooden(stemVert), fragmentShader: lit(stemFrag) }))
  }
  const crowns: { all: Float32Array; where: InstanceType<typeof InstancedBufferAttribute>; mesh: InstanceType<typeof Mesh> }[] = []
  const branches = (pos: Float32Array, from: number, to: number, each: number, seed: number, low: number, high: number, long = 1) => {
    const g = new InstancedBufferGeometry(), all = boughs(from, to, each, seed, low, high, long), where = new InstancedBufferAttribute(new Float32Array(all.length), 4)
    g.setAttribute('position', new BufferAttribute(pos, 3))
    g.setAttribute('aBough', where)
    const mesh = new Mesh(g, new RawShaderMaterial({ ...solid, vertexShader: wooden(boughVert), fragmentShader: lit(boughFrag) }))
    crowns.push({ all, where, mesh })
    forest.add(mesh)
    return mesh
  }
  forest.add(stems(0, NEAR, tile ? 24 : 64, tile ? 40 : 150), stems(NEAR, TREES - NEAR, 10, 10))
  // The water shows the near trees only up to their first boughs.
  const close = [3, 11, 29].map((seed, i) => branches(bough(seed, tile ? 8 : 24, tile ? 2 : 5, tile ? 6 : 11, .0028), 0, NEAR, 6, 5 + i, .3, .97))
  close.push(branches(bough(7, 11, 0, 0, 0), 0, NEAR, 7, 91, .15, .42, .55))
  for (const [i, seed] of [17, 41].entries()) branches(bough(seed, 10, 2, 6, .0062, 1), NEAR, TREES, 13, 50 + i, .26, .99)
  for (const m of forest.children) m.frustumCulled = false

  const skin = pass(barkFrag), haze = pass(lit(airFrag)), clear = pass(clearFrag, { uniforms: { ...u, uFog: val(air.texture) } }), join = pass(lit(mixFrag)), calm = pass(calmFrag)
  const fromWhole = { uniforms: { ...u, uWorld: val(whole.texture) } }, lens = pass(lensFrag, fromWhole), optic = pass(opticFrag, fromWhole)
  const scenes = [people, shafts, rain, forest, skin, haze, clear, join, calm, lens, optic]
  let ready = false, ratio = 0
  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, w: number, h: number, over = false) {
    u.uRes.value = [w, h]
    R.setRenderTarget(to)
    R.autoClear = !over
    R.render(scene, camera)
    R.autoClear = true
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    if (!ready) go(bark, skin, 1024, 1024)
    ready = true
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2)
    for (const t of [world, whole, sharp]) t.setSize(w, h)
    for (const t of [fog, air, soft]) t.setSize(hw, hh)
    R.setClearColor(0, 0)
    go(cast, people, side, side)
    go(plan, shafts, 512, 512)
    // The wood, and the same wood upside down under the water.
    u.uMirror.value = 1
    go(world, forest, w, h)
    u.uMirror.value = -1
    for (const m of close) m.visible = false
    go(world, forest, w, h, true)
    for (const m of close) m.visible = true
    go(air, haze, hw, hh)
    go(fog, clear, hw, hh)
    go(whole, join, w, h)
    go(whole, rain, w, h, true)
    go(soft, lens, hw, hh)
    go(air, calm, hw, hh) // the mist is in the picture already: its target is free
    go(sharp, optic, w, h)
    return texture(sharp)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const s = t.view, aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360)
      if (t.cut || aspect !== ratio) {
        ratio = aspect
        wood(s, rows, tan * aspect)
        trees.needsUpdate = true
        for (const { all, where, mesh } of crowns) {
          ;(mesh.geometry as InstanceType<typeof InstancedBufferGeometry>).instanceCount = inView(all, rows, s, tan * aspect + .06, Math.atan(tan) + .04, where.array as Float32Array)
          where.needsUpdate = true
        }
      }
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const c = Math.cos(s.roll), k = Math.sin(s.roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(...s.eye)
      u.uFocus.value = [s.focus, s.blur * h / 1080, 14 * h / 1080]
      // The light keeps its place to the lens. When a snare holds a shadow, it goes on without it.
      const side_ = s.glow[0] - 9 * t.aside, a = Math.atan2(z.x, -z.z) * 180 / Math.PI, [gx, gy, gz] = ray(a + side_, s.glow[1])
      u.uGlow.value.set(gx, gy, gz, s.glow[2] * (1 + 1.5 * t.shut))
      u.uSun.value.set(s.eye[0] + 90 * gx, s.eye[2] + 90 * gz)
      u.uPlanAt.value = [s.eye[0] + .44 * PLAN * z.x, s.eye[2] + .44 * PLAN * z.z, 1 / PLAN, 1 / PLAN]
      u.uRed.value = s.red * (1 + t.swell) // the bass alone, and slowly: red must not flicker
      u.uAir.value = [s.air[0] * +v.mist, s.air[1], s.air[2], s.air[3]]
      u.uInk.value = 3 / s.focus * +v.dark
      u.uFilm.value = s.film
      u.uLow.value = s.groups[0].lamp[2] > 0 ? .4 : 0
      u.uRays.value = s.rays
      u.uPush.value = t.push
      u.uFlow.value = u.uSway.value = time
      u.uDrip.value = t.drip
      u.uGust.value = t.gust
      u.uBlast.value = t.blast
      u.uWet.value = +v.rain * (1 - .85 * t.shut)
      t.rings.forEach((g, i) => u.uRings.value[i].set(...g.at, Math.max(0, g.age), g.age < 0 ? 0 : g.force))

      t.lights.forEach((l, i) => {
        const [lx, ly, lz] = l.lamp, far = Math.hypot(lx, lz), n = [-lx / far, -lz / far], at = [l.at[0] + lx, l.at[1] + lz]
        u.uLamp.value[i].set(at[0], ly, at[1])
        u.uStand.value[i].set(n[0], n[1], l.at[0] * n[0] + l.at[1] * n[1], 1 / far)
        u.uPane.value[i].set(l.at[1] * n[0] - l.at[0] * n[1] + l.pane[0], l.pane[1], 1 / l.pane[2], 1 / l.pane[3])
        u.uDark.value[i].set(l.dark * +v.dark, l.reach, l.soft, l.pull)
      })
      for (let i = t.lights.length; i < LAMPS; i++) u.uDark.value[i].set(0, 1, 0, 0)
      t.bodies.forEach((b, i) => {
        pose(b.pose, table, 4 * WIDE * i)
        u.uWho.value[i].set(...b.at, b.size)
        u.uHow.value[i].set(b.yaw * Math.PI / 180, b.group, b.blow, b.force)
        u.uWear.value[i].set(+!!(b.wear & COAT), +!!(b.wear & HAIR), +!!(b.wear & ARM), b.wear & ROBE ? 1 + b.open : 0)
      })
      body.instanceCount = t.bodies.length
      bones.needsUpdate = true
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of scenes) for (const o of s.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        for (const o of [quad, bones, trees, noise, cast, plan, bark, world, fog, air, whole, soft, sharp]) o.dispose()
      })
    },
  }
}
