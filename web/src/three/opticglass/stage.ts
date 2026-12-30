// СТЕКЛО · Three.js r187 (MIT). One picture traced through solid glass, the light of the bodies on the floor, a lens.
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, GLSL3, HalfFloatType, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh, OneFactor, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import lensFrag from '../quicksilver/lens.frag?raw'
import { CUTS, MOST, within } from './bodies'
import type { Take } from './score'
import { shoot, tall } from './shots'
import glassGlsl from './glass.glsl?raw'
import lightGlsl from './light.glsl?raw'
import traceFrag from './trace.frag?raw'
import bakeFrag from './bake.frag?raw'
import causticVert from './caustic.vert?raw'
import causticFrag from './caustic.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 3 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, ...parts: string[]) => src.replace(/((precision high\w+ \w+;\n)+)/, (m: string) => m + parts.join(''))

const MOST_PIXELS = 2.6e6
const foldFrag = `precision highp float;uniform sampler2D uWide;uniform vec2 uRes;layout(location=0) out vec4 outColor;
void main(){vec2 p=gl_FragCoord.xy,d=vec2(.13,.38);outColor=vec4(0.);for(int i=0;i<4;i++){outColor+=.25*min(textureLod(uWide,(p+d)/uRes,0.),vec4(24.));d=vec2(-d.y,d.x);}}`

export function opticStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), WEAR = tile ? 256 : 1024, POOL = tile ? 192 : 1024, NET = tile ? 24 : 72
  const target = (w: number, h: number, more = {}) => new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...more })
  const wear = new WebGLRenderTarget(WEAR, WEAR, { depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const pool = target(POOL, POOL), sharp = target(16, 16), soft = target(16, 16), done = target(16, 16), wide = target(16, 16)

  const val = <T>(value: T) => ({ value })
  const u = {
    uWear: val(wear.texture), uFloor: val(pool.texture), uSharp: val(sharp.texture), uSoft: val(soft.texture), uWide: val(wide.texture),
    uRes: val([16, 16] as readonly number[]), uEyeAt: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]), uFocus: val([5, 0]), uWithin: val(-1), uAlone: val(1),
    uCount: val(0), uBall: val(new Float32Array(MOST * 4)), uTurn: val(new Float32Array(MOST * 4)), uForm: val(new Float32Array(MOST * 4)), uHeart: val(new Float32Array(MOST * 4)), uMark: val(new Float32Array(MOST * 4)), uWork: val(new Float32Array(MOST * 4)),
    uSeam: val(new Float32Array(MOST)), uRush: val(new Float32Array(MOST)), uPrint: val(new Float32Array(20)), uCut: val(new Float32Array(MOST * CUTS * 4)), uBubble: val(new Float32Array(40)),
    uWall: val([0, 1, -3.5, 9] as readonly number[]), uLamp: val([0, 3, 5, 1] as readonly number[]), uField: val([0, 1, 7, 6] as readonly number[]), uGlass: val([1, 1, .03, .6] as readonly number[]), uSun: val(new Vector3(0, -1, 0)), uShiver: val(0), uPour: val(1), uGlint: val(1), uSwirl: val([0, 0, 0, -1] as readonly number[]), uThread: val([0, 0, 0] as readonly number[]), uDust: val([0, 0] as readonly number[]), uEye: val([0, 1.35, 0, 0] as readonly number[]), uGobo: val([0, 1, 0, 0] as readonly number[]), uGlow: val([1, .42, .1, .5] as readonly number[]),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, depthTest: false, depthWrite: false } as const
  const mesh = (geometry: InstanceType<typeof BufferGeometry>, more: object) => {
    const m = new Mesh(geometry, new RawShaderMaterial(more))
    m.frustumCulled = false
    return m
  }
  const pass = (fragment: string, more = {}) => new Scene().add(mesh(quad, { ...flat, ...more, vertexShader: quadVert, fragmentShader: fragment }))
  const bake = pass(bakeFrag), trace = pass(chunk(traceFrag, glassGlsl, lightGlsl)), fold = pass(foldFrag), lens = pass(lensFrag), print = pass(lensFrag, { defines: { MERGE: 1 } })
  const net = new InstancedBufferGeometry(), at: number[] = [], order: number[] = []
  for (let i = 0; i <= NET; i++) for (let j = 0; j <= NET; j++) {
    const k = i * (NET + 1) + j
    at.push(i / NET * 2 - 1, j / NET * 2 - 1, 0)
    if (i < NET && j < NET) order.push(k, k + 1, k + NET + 1, k + 1, k + NET + 2, k + NET + 1)
  }
  net.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  net.setIndex(order)
  net.instanceCount = 1
  const caustics = new Scene().add(mesh(net, { ...flat, side: 2, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, vertexShader: chunk(causticVert, glassGlsl), fragmentShader: causticFrag }))
  const go = (to: typeof sharp, scene: typeof bake, size: readonly number[]) => {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  let baked = false
  function draw(w: number, h: number) {
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const, [focus, blur] = u.uFocus.value
    if (!baked) go(wear, bake, [WEAR, WEAR])
    baked = true
    go(pool, caustics, [POOL, POOL])
    // Rays that part at an edge need more than one per pixel.
    const k = Math.max(1, Math.min(1.35, Math.sqrt(MOST_PIXELS / w / h))), big = [Math.round(w * k), Math.round(h * k)] as const
    sharp.setSize(w, h)
    wide.setSize(...big)
    go(wide, trace, big)
    go(sharp, fold, [w, h])
    if (blur <= 0) return texture(sharp)
    soft.setSize(...half)
    done.setSize(w, h)
    u.uFocus.value = [focus, blur * .5]
    go(soft, lens, half)
    u.uFocus.value = [focus, blur]
    go(done, print, [w, h])
    return texture(done)
  }

  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() {
      guard('upload', () => {
        gl.bindVertexArray(null)
        u.uFocus.value = [5, 1]
        draw(16, 16)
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
      u.uCount.value = t.count
      net.instanceCount = t.row.length
      for (const [to, from] of [[u.uBall, t.ball], [u.uTurn, t.turn], [u.uForm, t.form], [u.uHeart, t.heart], [u.uMark, t.mark], [u.uWork, t.work], [u.uSeam, t.seam], [u.uRush, t.rush], [u.uPrint, t.print], [u.uCut, t.cuts], [u.uBubble, t.bubble]] as const) to.value.set(from)
      u.uWithin.value = within(s.eye, t.row, t.place.bodies, t.ball, t.turn)
      u.uAlone.value = t.place.through ? 0 : 1
      u.uWall.value = [t.wall, ...t.place.wall]
      u.uLamp.value = t.lamp
      u.uGlass.value = [t.amber, +v.wear, .014, t.bare]
      u.uSun.value.set(...t.place.sun).normalize()
      u.uShiver.value = t.shiver
      u.uPour.value = t.pour
      const curl = t.place.bodies.findIndex(b => b.swirl)
      u.uSwirl.value = [...(t.place.bodies[curl]?.swirl ?? [0, 0, 0]), curl]
      u.uThread.value = [.35 * t.sim, 40 * t.shiver, t.place.bodies.length > 5 ? 1.4 : 0]
      u.uDust.value = [t.sim, t.dust * +v.wear]
      u.uEye.value = [t.creep, 1.35, t.ringed, t.eye]
      u.uGobo.value = t.place.gobo ?? [0, 1, 0, 0]
      u.uField.value = t.place.field ?? [0, 1, 7, 6]
      u.uGlow.value = t.place.gobo ? [1, .5, .2, 2 * t.glow] : [1, .35, .06, t.glow]
      return guard('render', () => {
        gl.bindVertexArray(null)
        return draw(w, h)
      }, sharp.width === w && sharp.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [bake, trace, fold, lens, print, caustics]) for (const o of s.children) o.material.dispose()
        for (const o of [quad, net, wear, pool, wide, sharp, soft, done]) o.dispose()
      })
    },
  }
}
