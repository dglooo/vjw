// НАТЯЖЕНИЕ · Three.js r187 (MIT). Threads as loaded cords on the GPU, forged rings, cords of fibres at the lens, lint and sparks.
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor,
  OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import lensFrag from '../quicksilver/lens.frag?raw'
import bakeFrag from '../floe/bake.frag?raw'
import { BUNDLES, HOOKS, NODES, ROWS, strings } from './rig'
import type { Take } from './score'
import { shoot, tall } from './shots'
import spaceGlsl from './space.glsl?raw'
import simFrag from './sim.frag?raw'
import threadVert from './thread.vert?raw'
import threadFrag from './thread.frag?raw'
import cordVert from './cord.vert?raw'
import bitVert from './bit.vert?raw'
import ringVert from './ring.vert?raw'
import ringFrag from './ring.frag?raw'
import backFrag from './back.frag?raw'
import closeFrag from './close.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string) => src.replace(/((precision high\w+ \w+;\n)+)/, (m: string) => m + spaceGlsl)
const TICK = 1 / 480 // s, one step of the cords
const RIVETS = 44

export function strainStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), GRAIN = tile ? 256 : 1024
  const target = (w: number, h: number, more = {}) => new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...more })
  const cords = () => new WebGLRenderTarget(NODES, ROWS, { count: 2, type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false })
  let now = cords(), next = cords()
  const grain = new WebGLRenderTarget(GRAIN, GRAIN, { depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: tile ? 1 : 4 })
  const steel = target(16, 16, { depthBuffer: true }), soft = target(16, 16), sharp = target(16, 16), close = target(16, 16, { depthBuffer: true }), veil = target(16, 16)
  const rows = new DataTexture(new Float32Array(ROWS * 12), 3, ROWS, RGBAFormat, FloatType)

  const val = <T>(value: T) => ({ value })
  const u = {
    uGrain: val(grain.texture), uSharp: val(steel.texture), uSoft: val(soft.texture), uSteel: val(steel.texture), uClose: val(close.texture), uRow: val(rows), uPos: val(now.textures[0]), uVel: val(now.textures[1]),
    uRes: val([16, 16] as readonly number[]), uEyeAt: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]), uFocus: val([5, 0]),
    uRing: val(new Float32Array(HOOKS * 4)), uTurn: val(new Float32Array(HOOKS * 4)), uTear: val(new Float32Array(BUNDLES * 4)), uHit: val(new Float32Array(BUNDLES * 4)), uPush: val(new Float32Array(BUNDLES * 3)), uWarm: val(new Float32Array(BUNDLES * 4)),
    uTwang: val([-1, -1, -1, 0]), uStep: val(0), uFresh: val(0), uFirst: val(0), uFall: val(0), uAir: val([0, 0, 0, 0] as number[]), uDrag: val(1), uShutter: val(.02), uDark: val(1), uWave: val([-1, 9, 0]), uBlast: val([0, 0, 0, 9, 0, 0, 0, 9]),
    uPick: val(-1), uShown: val(0), uWound: val(new Float32Array(24)), uFrom: val(0), uHot: val([0, 0, 0, 0] as readonly number[]), uWide: val(10),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, depthTest: false, depthWrite: false } as const, solid = { ...flat, depthTest: true, depthWrite: true, side: DoubleSide } as const
  const over = { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide } as const
  const mesh = (geometry: InstanceType<typeof BufferGeometry>, more: object, order = 0) => {
    const m = new Mesh(geometry, new RawShaderMaterial(more))
    m.frustumCulled = false
    m.renderOrder = order
    return m
  }
  const pass = (fragment: string, more = {}) => new Scene().add(mesh(quad, { ...flat, ...more, vertexShader: quadVert, fragmentShader: fragment }))
  const bake = pass(bakeFrag), sim = pass(chunk(simFrag)), lens = pass(lensFrag), print = pass(lensFrag, { defines: { MERGE: 1 } }), smear = pass(closeFrag)
  const lay = pass('precision highp float;uniform sampler2D uSoft;uniform vec2 uRes;layout(location=0) out vec4 outColor;void main(){outColor=texture(uSoft,gl_FragCoord.xy/uRes);}', { ...over, uniforms: { ...u, uSoft: val(veil.texture) } })

  const geometry = (at: number[], normal: number[] | undefined, order: number[]) => {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
    if (normal) g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
    g.setIndex(order)
    g.instanceCount = 0
    return g
  }
  const ribbon = (parts: number) => {
    const at: number[] = [], order: number[] = []
    for (let i = 0; i <= parts; i++) {
      at.push(i / parts, -1, 0, i / parts, 1, 0)
      if (i < parts) order.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2)
    }
    return geometry(at, undefined, order)
  }
  const grid = (us: number, vs: number, f: (u: number, v: number) => readonly [number, number, number, number, number, number]) => {
    const at: number[] = [], normal: number[] = [], order: number[] = []
    for (let i = 0; i <= us; i++) for (let j = 0; j <= vs; j++) {
      const p = f(i / us, j / vs), k = i * (vs + 1) + j
      at.push(p[0], p[1], p[2])
      normal.push(p[3], p[4], p[5])
      if (i < us && j < vs) order.push(k, k + 1, k + vs + 1, k + 1, k + vs + 2, k + vs + 1)
    }
    return geometry(at, normal, order)
  }
  // The section of the band: four faces and four chamfers.
  const A = .165, B = .08, C = .016, edge: readonly (readonly [number, number, number, number])[] = [
    [-A + C, B, 0, 1], [A - C, B, 0, 1], [A - C, B, .7, .7], [A, B - C, .7, .7], [A, B - C, 1, 0], [A, -B + C, 1, 0], [A, -B + C, .7, -.7], [A - C, -B, .7, -.7],
    [A - C, -B, 0, -1], [-A + C, -B, 0, -1], [-A + C, -B, -.7, -.7], [-A, -B + C, -.7, -.7], [-A, -B + C, -1, 0], [-A, B - C, -1, 0], [-A, B - C, -.7, .7], [-A + C, B, -.7, .7], [-A + C, B, 0, 1],
  ]
  const band = grid(tile ? 64 : 224, edge.length - 1, (s, t) => { const [a, b, x, y] = edge[Math.round(t * (edge.length - 1))]; return [s * 2 * Math.PI, a, b, x, y, 0] })
  const rivet = grid(tile ? 8 : 16, tile ? 3 : 6, (s, t) => { const a = s * 2 * Math.PI, b = t * Math.PI / 2, c = Math.cos(b), k = Math.sin(b); return [c * Math.cos(a), c * Math.sin(a), k * .62, c * Math.cos(a) * .8, c * Math.sin(a) * .8, k + .05] })
  const threads = ribbon(2 * (NODES - 1)), fibres = ribbon(tile ? 24 : 90), lint = ribbon(14), sparks = ribbon(6), EACH = tile ? 90 : 340, LINT = tile ? 60 : 800, SPARKS = tile ? 40 : 430

  const iron = new Scene().add(mesh(quad, { ...solid, vertexShader: quadVert, fragmentShader: chunk(backFrag) }))
  const metal = [mesh(band, { ...solid, vertexShader: chunk(ringVert), fragmentShader: chunk(ringFrag) }, 1), mesh(rivet, { ...solid, defines: { RIVETS }, vertexShader: chunk(ringVert), fragmentShader: chunk(ringFrag) }, 1)]
  iron.add(...metal)
  const lone = new Scene().add(...metal.map(m => { const o = new Mesh(m.geometry, m.material); o.frustumCulled = false; return o }))
  const strung = new Scene().add(
    mesh(threads, { ...flat, ...over, vertexShader: chunk(threadVert), fragmentShader: threadFrag }, 0),
    mesh(fibres, { ...flat, ...over, defines: { EACH }, vertexShader: chunk(cordVert), fragmentShader: threadFrag }, 1),
    mesh(lint, { ...flat, ...over, vertexShader: chunk(bitVert), fragmentShader: threadFrag }, 2),
    mesh(sparks, { ...flat, ...over, defines: { SPARK: 1 }, vertexShader: chunk(bitVert), fragmentShader: threadFrag }, 3),
  )
  const go = (to: typeof steel, scene: typeof bake, size: readonly number[]) => {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  let baked = false, seed = -1, bound = 0
  function advance(time: number, most: number) {
    const n = Math.min(most, Math.ceil(time / TICK - 1e-6))
    for (let i = 0; i < n; i++) {
      u.uStep.value = Math.min(TICK, time / n)
      u.uFirst.value = +(i === 0)
      step()
    }
  }
  function step() {
    u.uPos.value = now.textures[0]
    u.uVel.value = now.textures[1]
    go(next, sim, [NODES, ROWS])
    ;[now, next] = [next, now]
    u.uPos.value = now.textures[0]
    u.uVel.value = now.textures[1]
  }
  function move(t: Take) {
    const { spot } = t
    if (t.seed !== seed) {
      seed = t.seed
      const s = strings(spot.rings, spot.bundles, spot.cords, tile ? .3 : 1)
      rows.image.data!.set(s.rows)
      rows.needsUpdate = true
      threads.instanceCount = s.threads
      u.uFrom.value = s.threads
      fibres.instanceCount = spot.cords.length * EACH
      bound = spot.rings.reduce((m, r, i) => m | (r.far || i === spot.close ? 0 : 1 << i), 0)
      band.instanceCount = spot.rings.length
      rivet.instanceCount = spot.rings.length * RIVETS * 2
      u.uFresh.value = 1
      step()
      u.uFresh.value = 0
    }
    advance(t.step + t.pre, t.pre ? 300 : 40)
  }
  function draw(w: number, h: number, near: number, wide: number) {
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const, third = [Math.ceil(w / 3), Math.ceil(h / 3)] as const
    steel.setSize(w, h)
    sharp.setSize(w, h)
    soft.setSize(...half)
    u.uPick.value = -1
    u.uShown.value = bound
    go(steel, iron, [w, h])
    const [focus, far] = u.uFocus.value
    u.uFocus.value = [focus, far * .5]
    go(soft, lens, half)
    u.uFocus.value = [focus, far]
    go(sharp, print, [w, h])
    R.autoClear = false
    go(sharp, strung, [w, h])
    R.autoClear = true
    if (near >= 0) {
      close.setSize(...third)
      veil.setSize(...third)
      u.uPick.value = near
      const many = [band.instanceCount, rivet.instanceCount]
      band.instanceCount = 1
      rivet.instanceCount = 2 * RIVETS
      go(close, lone, third)
      ;[band.instanceCount, rivet.instanceCount] = many
      u.uWide.value = wide * third[1] / 1080
      go(veil, smear, third)
      R.autoClear = false
      go(sharp, lay, [w, h])
      R.autoClear = true
    }
    return texture(sharp)
  }

  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() {
      guard('upload', () => {
        gl.bindVertexArray(null)
        go(grain, bake, [GRAIN, GRAIN])
        baked = true
        u.uFresh.value = 1
        step()
        u.uFresh.value = 0
        for (const g of [threads, fibres, lint, sparks, band, rivet]) g.instanceCount = 1
        draw(16, 16, 0, 1)
      })
    },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>) {
      const s = shoot(t.setup, t.u, t.orbit * +v.orbit, t.limit), aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360)
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .006 * t.jolt, c = Math.cos(roll), k = Math.sin(roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(...s.eye)
      u.uFocus.value = [s.focus, s.blur * h / 1080]
      for (const [to, from] of [[u.uRing, t.rings], [u.uTurn, t.turns], [u.uTear, t.tear], [u.uHit, t.hit], [u.uPush, t.push], [u.uWarm, t.warm]] as const) to.value.set(from)
      // The ring at the lens goes with it, nearly.
      if (t.spot.close >= 0) {
        const from = shoot(t.setup, 0, 0).eye
        for (let i = 0; i < 3; i++) u.uRing.value[4 * t.spot.close + i] += .9 * (s.eye[i] - from[i])
      }
      u.uTwang.value = t.twang
      t.spot.cords.forEach((c, i) => u.uWound.value.set([c.hurt, c.wide ?? .2, t.parted, 0], 4 * i))
      u.uFall.value = t.fall
      u.uDrag.value = t.air
      u.uShutter.value = t.shutter
      u.uDark.value = t.spot.far ?? 1
      u.uWave.value = t.wave
      u.uBlast.value = t.blast
      u.uHot.value = [...t.from, .22 * t.spark]
      u.uAir.value = [t.sim, t.spark, t.gust, .34 + .66 * +v.fibres * Math.min(1, .35 + t.spit)]
      return guard('render', () => {
        gl.bindVertexArray(null)
        if (!baked) go(grain, bake, [GRAIN, GRAIN])
        baked = true
        move(t)
        lint.instanceCount = Math.round(LINT * +v.fibres)
        sparks.instanceCount = SPARKS
        return draw(w, h, t.spot.close, 20)
      }, steel.width === w && steel.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [bake, sim, lens, print, smear, lay, iron, strung]) for (const o of s.children) o.material.dispose()
        for (const o of [quad, band, rivet, threads, fibres, lint, sparks, grain, steel, soft, sharp, close, veil, now, next, rows]) o.dispose()
      })
    },
  }
}
