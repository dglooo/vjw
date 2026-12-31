// МЕРКАБА · Three.js r187 (MIT). Split basalt and cast glass over black water, held together by one open seam of light.
import {
  AdditiveBlending, BufferAttribute, Data3DTexture, DoubleSide, Euler, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter,
  LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, NoBlending, OrthographicCamera, PerspectiveCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, UnsignedByteType, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import { FACES, frame, REACH, shard, WALLS } from './frame'
import { tall } from './shots'
import star from './star.glsl?raw'
import skyGlsl from './sky.glsl?raw'
import skinFrag from './skin.frag?raw'
import bodyVert from './body.vert?raw'
import rockFrag from './rock.frag?raw'
import glassFrag from './glass.frag?raw'
import chipsVert from './chips.vert?raw'
import chipsFrag from './chips.frag?raw'
import seamVert from './seam.vert?raw'
import seamFrag from './seam.frag?raw'
import skyFrag from './sky.frag?raw'
import waterVert from './water.vert?raw'
import waterFrag from './water.frag?raw'
import type { Take } from './score'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 4 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const WATER = -2.05, SLOPE = .185 // the seam climbs from lower left to upper right

/** The same splinters on every machine. */
function seeds(n: number) {
  let s = 20261231
  const even = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32 }
  const normal = () => Math.sqrt(-2 * Math.log(1 - even())) * Math.cos(2 * Math.PI * even())
  const seed = new Float32Array(4 * n), more = new Float32Array(4 * n)
  for (let i = 0; i < n; i++) {
    seed.set([even(), even(), even(), even()], 4 * i)
    // A few large ones, some you can count, and dust.
    more.set([normal(), normal(), normal(), i < 44 ? .1 + .13 * even() : i < 1100 ? .03 + .065 * even() ** 2 : .006 + .017 * even() ** 2], 4 * i)
  }
  return { seed, more }
}

export function merkabaStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const none = new OrthographicCamera(), lens = new PerspectiveCamera(40, 1, .06, 900), quad = new PlaneGeometry(2, 2), val = <T>(value: T) => ({ value })
  const noise = new Data3DTexture(noiseBytes(256).slice(0, 4 * 32 ** 3), 32, 32, 32)
  noise.format = RGBAFormat
  noise.type = UnsignedByteType
  noise.minFilter = noise.magFilter = LinearFilter
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping
  noise.needsUpdate = true
  const side = tile ? 1024 : 2048, bare = { type: HalfFloatType, depthBuffer: false }
  const skin = (n: number) => new WebGLRenderTarget(n, n, { ...bare, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 })
  const stone = skin(side), veins = skin(1024), world = fit(null, 16, 16, 4), sharp = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: true })
  const along = new Vector3(Math.cos(SLOPE), Math.sin(SLOPE), 0), across = new Vector3(0, 1, 0), deep = new Vector3(0, 0, 1)
  const u = {
    uFace: val(FACES.map(f => new Vector4(...f))), uWall: val(WALLS.map(f => new Vector4(...f))), uBody: val([new Matrix3(), new Matrix3()]), uTurn: val([0, 1, 2, 3].map(() => new Matrix3())), uShift: val([0, 1, 2, 3].map(() => new Vector3())),
    uCut: val(across), uAlong: val(along), uEye: val(new Vector3(0, 0, 8)), uKey: val(new Vector3(-.74, .6, .42).normalize()), uView: val(new Matrix4()), uTime: val(0), uHot: val(1), uGap: val(.05), uWater: val(WATER), uSide: val(1),
    uNoise: val(noise), uSkin: val(stone.texture), uVein: val(veins.texture), uMirror: val(sharp.texture), uRes: val([16, 16] as readonly number[]), uTan: val([1, 1] as readonly number[]), uLook: val(new Matrix3()),
    uFlow: val(0), uSuck: val(0), uBlast: val(0), uStorm: val(0), uTick: val(0), uThin: val(0), uRush: val(0), uPart: val(0), uRing: val([0, 1, 2].map(() => new Vector4(0, 0, 9, 0))),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, side: DoubleSide, blending: NoBlending } as const, screen = { ...flat, depthTest: false, depthWrite: false } as const
  const pass = (fragment: string, defines = {}) => {
    const s = new Scene(), m = new Mesh(quad, new RawShaderMaterial({ ...screen, defines, vertexShader: quadVert, fragmentShader: fragment }))
    m.frustumCulled = false
    return s.add(m)
  }
  const paint = pass(skinFrag), cast = pass(skinFrag, { VEIN: 1 })
  const attributes = (g: InstanceType<typeof InstancedBufferGeometry>, a: Record<string, [ArrayLike<number>, number]>) => {
    for (const [name, [data, size]] of Object.entries(a)) g.setAttribute(name, new BufferAttribute(new Float32Array(data), size))
    return g
  }
  const body = (nx: number, ny: number, fragment: string, defines: Record<string, number>) => {
    const f = frame(nx, ny), g = attributes(new InstancedBufferGeometry(), { position: [f.position, 3], normal: [f.normal, 3], along: [f.along, 3], uv: [f.uv, 2], rim: [f.rim, 4] })
    g.setIndex(f.index)
    g.instanceCount = 2
    return new Mesh(g, new RawShaderMaterial({ ...flat, defines, vertexShader: star + bodyVert, fragmentShader: star + fragment }))
  }
  const rock = body(tile ? 48 : 84, tile ? 8 : 14, rockFrag, { ROCK: 1, BODY: 0 }), glass = body(1, 1, glassFrag, { BODY: 1 })
  const s = shard(), count = tile ? 2600 : 6400, cloud = attributes(new InstancedBufferGeometry(), { position: [s.position, 3], normal: [s.normal, 3], bary: [s.bary, 3] }), born = seeds(count)
  cloud.setAttribute('aSeed', new InstancedBufferAttribute(born.seed, 4))
  cloud.setAttribute('aMore', new InstancedBufferAttribute(born.more, 4))
  cloud.instanceCount = count
  const chips = new Mesh(cloud, new RawShaderMaterial({ ...flat, vertexShader: star + chipsVert, fragmentShader: star + chipsFrag }))
  const light = new Mesh(quad, new RawShaderMaterial({ ...flat, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, vertexShader: star + seamVert, fragmentShader: star + seamFrag }))
  const sky = new Mesh(quad, new RawShaderMaterial({ ...screen, vertexShader: quadVert, fragmentShader: star + skyGlsl + skyFrag })), water = new Mesh(quad, new RawShaderMaterial({ ...flat, vertexShader: star + waterVert, fragmentShader: star + skyGlsl + waterFrag }))
  const stage = new Scene()
  ;[sky, water, rock, glass, chips, light].forEach((m, i) => {
    m.frustumCulled = false
    m.renderOrder = i
    stage.add(m)
  })

  let ready = false
  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size: readonly number[]) {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, none)
  }
  const flipped = new Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * WATER, 0, 0, 1, 0, 0, 0, 0, 1), eye = new Vector3(), tip = new Vector3(), top = new Vector3(), view = new Matrix4(), squeeze = new Matrix4()
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    if (!ready) {
      go(stone, paint, [side, side])
      go(veins, cast, [1024, 1024])
      ready = true
    }
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    world.setSize(w, h)
    sharp.setSize(...half)
    // First what the water sees: the same star from under its surface.
    view.copy(u.uView.value)
    eye.copy(u.uEye.value)
    // A low lens sees only the tip mirrored: swell stretches the image towards it, so more of the star is drawn into the strip of water.
    tip.set(0, WATER, 0).applyMatrix4(view)
    const tall = top.set(0, REACH, 0).applyMatrix4(view).y - tip.y, seen = Math.min(1, Math.max(.2, (tip.y + 1) / Math.max(.1, .62 * tall)))
    const k = seen + (1 - seen) * Math.min(1, Math.max(0, Math.abs(u.uLook.value.elements[7]) * 2.6 - .6))
    u.uView.value.multiply(flipped).premultiply(squeeze.set(1, 0, 0, 0, 0, k, 0, tip.y * (1 - k), 0, 0, 1, 0, 0, 0, 0, 1))
    u.uEye.value.y = 2 * WATER - eye.y
    u.uSide.value = -1
    sky.visible = water.visible = false
    go(sharp, stage, half)
    u.uView.value.copy(view)
    u.uEye.value.copy(eye)
    u.uSide.value = 1
    sky.visible = water.visible = true
    go(world, stage, [w, h])
    return texture(world)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3(), turn = new Matrix4(), basis = new Matrix4(), home = new Matrix4()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const shot = t.view, aspect = w / h
      lens.fov = tall(shot.fov, aspect)
      lens.aspect = aspect
      lens.updateProjectionMatrix()
      lens.position.set(...shot.eye)
      lens.up.set(...(shot.up ?? [0, 1, 0]))
      lens.lookAt(...shot.at)
      lens.rotateZ(shot.roll + t.shake * +v.orbit)
      lens.updateMatrixWorld(true)
      u.uView.value.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse)
      lens.matrixWorld.extractBasis(x, y, z)
      u.uLook.value.set(x.x, y.x, -z.x, x.y, y.y, -z.y, x.z, y.z, -z.z)
      u.uEye.value.copy(lens.position)
      const tan = Math.tan(lens.fov * Math.PI / 360)
      u.uTan.value = [tan * aspect, tan]
      // The cut runs through the lens: from everywhere it is one line of light through every wedge.
      across.copy(lens.position).addScaledVector(y, -.2).cross(along).normalize()
      deep.crossVectors(along, across)
      home.copy(basis.makeBasis(along, across, deep)).transpose()
      // The rock stands on its base, the glass on its tip: the same frame, turned through the middle.
      u.uBody.value.forEach((m, i) => { m.setFromMatrix4(turn.makeRotationY(t.turn[i])).multiplyScalar(i ? -1 : 1) })
      t.pieces.forEach((p, i) => {
        turn.makeRotationFromEuler(new Euler(...p.tip)).premultiply(basis).multiply(home)
        u.uTurn.value[i].setFromMatrix4(turn)
        u.uShift.value[i].set(0, 0, 0).addScaledVector(along, p.shift[0]).addScaledVector(across, p.shift[1]).addScaledVector(deep, p.shift[2])
      })
      t.rings.forEach((r, i) => u.uRing.value[i].set(...r.at, r.age, r.force))
      for (const [to, from] of [[u.uTime, time], [u.uHot, t.hot * +v.glow], [u.uGap, t.gap], [u.uFlow, t.flow], [u.uSuck, t.suck], [u.uBlast, t.blast], [u.uStorm, t.storm], [u.uTick, t.hat], [u.uThin, t.thin], [u.uPart, t.tear], [u.uRush, t.rush]] as const) to.value = from
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const o of [paint, cast, stage]) for (const m of o.children) {
          m.material.dispose()
          m.geometry.dispose()
        }
        for (const o of [noise, stone, veins, world, sharp]) o.dispose()
      })
    },
  }
}
