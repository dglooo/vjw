// ФИБОНАЧЧИ · Three.js r187 (MIT). A black porcelain vortex and the lime crystal that grows on it, one whole number per scale.
import {
  BufferAttribute, DoubleSide, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter,
  Matrix3, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { tall } from '../quicksilver/shots'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import horn from './horn.glsl?raw'
import light from './light.glsl?raw'
import bladeVert from './blade.vert?raw'
import bladeFrag from './blade.frag?raw'
import wallVert from './wall.vert?raw'
import wallFrag from './wall.frag?raw'
import skinFrag from './skin.frag?raw'
import lensFrag from './lens.frag?raw'
import mixFrag from './mix.frag?raw'
import type { Take } from './score'

const COUNT = 2480, CLOSE = 420, GOLDEN = 0.38196601125010515, CLASSES = 10920 // 8 · 3 · 5 · 7 · 13: the arms keep their numbers when the count starts again
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...[1, 2].map(i => `unit${i}.TEXTURE_2D`)]
const mod = (x: number, n: number) => ((x % n) + n) % n

export function fibonacciStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), val = <T>(value: T) => ({ value })
  const side = tile ? 512 : 2048, bare = { type: HalfFloatType, depthBuffer: false }
  const skin = new WebGLRenderTarget(side, side, { ...bare, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 })
  const world = fit(null, 16, 16, 4), soft = new WebGLRenderTarget(16, 16, bare), sharp = new WebGLRenderTarget(16, 16, bare)
  const four = () => val([0, 0, 0, 0] as readonly number[])
  const u = {
    uSkin: val(skin.texture), uWorld: val(world.texture), uSoft: val(soft.texture), uRes: val([16, 16] as readonly number[]), uTime: val(0), uShift: val(0), uDeep: val(0), uSmear: val([.5, .5, 0] as readonly number[]),
    uHorn: four(), uCoil: four(), uArm: four(), uGlint: four(), uRidge: four(), uOpen: four(), uSnap: four(),
    uEye: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1] as readonly number[]), uFocus: val([1, 1, 1] as readonly number[]),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, depthTest: false, depthWrite: false } as const, solid = { ...flat, depthTest: true, depthWrite: true, side: DoubleSide } as const
  const pass = (fragmentShader: string) => {
    const m = new Mesh(quad, new RawShaderMaterial({ ...flat, vertexShader: quadVert, fragmentShader }))
    m.frustumCulled = false
    return new Scene().add(m)
  }
  const bake = pass(skinFrag), iris = pass(lensFrag), join = pass(mixFrag), stage = new Scene()
  // One scale: two ground faces above, two below, every face with its own corners. The nearest scales come first and are finer.
  const crystal = new RawShaderMaterial({ ...solid, vertexShader: horn + bladeVert, fragmentShader: horn + light + bladeFrag })
  const scales = (from: number, count: number, parts: number) => {
    const g = new InstancedBufferGeometry(), at: number[] = [], index: number[] = []
    for (const face of [1, -1]) for (const s of [1, -1]) for (let i = 0; i <= parts; i++) {
      const q = i / parts, along = q + .1 * Math.sin(2 * Math.PI * q) * -.6, n = at.length / 3
      at.push(along, 0, face * (s > 0 ? 1 : 2), along, s, face * (s > 0 ? 1 : 2))
      if (i < parts) index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
    g.setIndex(index)
    g.setAttribute('aCell', new InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, k) => from - k).flatMap(i => [i, i * GOLDEN % 1])), 2))
    g.instanceCount = count
    return new Mesh(g, crystal)
  }
  const shell = new InstancedBufferGeometry(), turns = 180, rows = [...Array.from({ length: 24 }, (_, i) => i * 80), ...Array.from({ length: 71 }, (_, i) => 1920 + i * 8)]
  shell.setAttribute('position', new BufferAttribute(new Float32Array(rows.flatMap(m => Array.from({ length: turns + 1 }, (_, i) => [i / turns, m, 0]).flat())), 3))
  shell.setIndex(rows.slice(1).flatMap((_, r) => Array.from({ length: turns }, (_, i) => r * (turns + 1) + i).flatMap(i => [i, i + 1, i + turns + 1, i + 1, i + turns + 2, i + turns + 1])))
  shell.instanceCount = 1
  stage.add(scales(COUNT - 1, CLOSE, 18), scales(COUNT - 1 - CLOSE, COUNT - CLOSE, 7), new Mesh(shell, new RawShaderMaterial({ ...solid, vertexShader: horn + wallVert, fragmentShader: horn + light + wallFrag })))
  for (const m of stage.children) m.frustumCulled = false

  let ready = false
  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size: readonly number[]) {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    if (!ready) go(skin, bake, [side, side])
    ready = true
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    world.setSize(w, h)
    sharp.setSize(w, h)
    soft.setSize(...half)
    go(world, stage, [w, h])
    go(soft, iris, half)
    go(sharp, join, [w, h])
    return texture(sharp)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const s = t.view, aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360), whole = Math.floor(t.fly)
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const c = Math.cos(s.roll), k = Math.sin(s.roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uEye.value.set(...s.eye)
      u.uTan.value = [tan * aspect, tan]
      u.uFocus.value = [s.focus, s.blur * h / 720, 13 * h / 720]
      u.uHorn.value = t.horn
      u.uCoil.value = [.008, t.fly - whole, mod(-whole * GOLDEN, 1) + t.angle, t.twist]
      u.uShift.value = mod(whole, CLASSES)
      u.uArm.value = [t.arm[0], t.arm[1], t.arm[2], t.arm[3] * +v.glow]
      u.uGlint.value = t.glint
      u.uRidge.value = t.ridge
      u.uOpen.value = t.open
      u.uSnap.value = [t.snap[0], t.snap[1], time % 600, t.since]
      u.uDeep.value = s.deep
      // The smear runs from the throat, wherever it stands in the picture.
      const [dx, dy, dz] = [0 - s.eye[0], 0 - s.eye[1], -2 - s.eye[2]], far = Math.max(.2, dx * z.x + dy * z.y + dz * z.z)
      u.uSmear.value = [.5 + .5 * (dx * r.x + dy * r.y + dz * r.z) / far / (tan * aspect), .5 + .5 * (dx * y.x + dy * y.y + dz * y.z) / far / tan, t.smear]
      u.uTime.value = time
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const o of [bake, iris, join, stage]) for (const m of o.children) m.material.dispose()
        for (const m of stage.children) m.geometry.dispose()
        for (const o of [quad, skin, world, soft, sharp]) o.dispose()
      })
    },
  }
}
