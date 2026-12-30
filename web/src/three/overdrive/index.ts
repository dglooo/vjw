// ПЕРЕГРУЗ · coordinates in frame radii, +Y through the diaphragm.
import {
  DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  LatheGeometry, LinearMipmapLinearFilter, Mesh, PerspectiveCamera,
  PlaneGeometry, RawShaderMaterial, Scene, SphereGeometry, Vector2,
} from 'three'
import { MODEL_SPIKE } from '../../scenes/model'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from '../host'
import { crown } from './crown'
import { stroke } from './stroke'
import body from './body.vert?raw'
import fluid from './fluid.vert?raw'
import finish from './finish.frag?raw'
import lacquer from './lacquer.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const curve = (n: number, point: (t: number) => number[]) => Array.from({ length: n + 1 }, (_, i) => point(i / n))

export function overdriveStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const target = fit(null, 16, 16, tile ? 1 : 4)
  target.resolveDepthBuffer = false
  target.texture.generateMipmaps = true
  target.texture.minFilter = LinearMipmapLinearFilter
  const scene = new Scene(), camera = new PerspectiveCamera(17.4, 16 / 9, .1, 9)
  const time = { value: [0, 0, 0, 0] }, beat = { value: [0, 0, 0, 0] }, drive = { value: 0 }
  function part(geometry: InstanceType<typeof PlaneGeometry>, kind: number, count = 1) {
    const wet = kind >= 6
    const material = new RawShaderMaterial({
      glslVersion: GLSL3, side: DoubleSide, vertexShader: wet ? fluid : body, fragmentShader: wet ? lacquer : finish,
      uniforms: { uPart: { value: kind }, uTime: time, uBeat: beat, uDrive: drive },
    })
    const geo = count > 1 ? new InstancedBufferGeometry().copy(geometry) : geometry
    if (count > 1) geo.instanceCount = count
    const mesh = new Mesh(geo, material)
    mesh.frustumCulled = false
    scene.add(mesh)
    return geo
  }
  function turn(kind: number, profile: number[][], count = 1) {
    const points = profile.reverse().map(([r, y]) => new Vector2(r, y))
    part(new LatheGeometry(points, count > 1 ? 60 : tile ? 160 : 448), kind, count)
  }
  turn(0, [...curve(44, t => [.249 * Math.sin(t * 1.48), -.223 + .128 * Math.cos(t * 1.48)]),
    [.249, -.215], [.251, -.218], [.254, -.22], [.258, -.226]])
  turn(1, curve(44, t => [.25 + .48 * t, -.225 + t * (.141 + .062 * t)]))
  turn(2, [
    [.724, -.035], [.737, -.008],
    ...curve(24, t => [.788 - .05 * Math.cos(t * Math.PI), -.013 + .055 * Math.sin(t * Math.PI)]),
    [.843, -.032], [.847, -.032], ...curve(16, t => [.867 - .018 * Math.cos(t * Math.PI), -.011 + .03 * Math.sin(t * Math.PI)]),
    [.886, -.031],
  ])
  turn(3, [[.717, -.04], [.73, -.012], [.738, -.01], [.755, -.037], [.833, -.037], [.84, -.002], [.853, -.002], [.859, -.021], [.884, -.021], [.889, -.003], [.894, .0015], [.9, .0015], [.906, -.015]])
  turn(4, [
    [.901,-.075], [.901,-.006], [.902,0], [.904,.002], [.907,.0025], [.91,.0025],
    [.988,.0025], [.992,.002], [.996,0], [.998,-.004], [.998,-.012], [.998,-.064],
    [.997,-.069], [.989,-.073], [.988,-.077], [.991,-.083], [.991,-.093], [.985,-.1], [.94,-.11], [.92,-.36],
  ])
  turn(5, [[0,.003], [.017,.003], [.019,.012], [.021,.014], [.027,.013], [.032,.009],
    [.034,.004], [.037,.003], [.04,.003], [.041,.004], [.042,.001]], 12)
  turn(8, curve(32, t => [.734 - .03 * Math.cos(t * Math.PI), -.02 + .067 * Math.sin(t * Math.PI)]))
  const liquid = crown()
  const jets = part(new PlaneGeometry(1, 1, tile ? 12 : 28, tile ? 24 : 48), 6, liquid.roots.length / 4)
  const beads = part(new SphereGeometry(1, tile ? 8 : 20, tile ? 6 : 14), 7, liquid.drops.length / 4)
  beads.instanceCount = 0
  const stream = (data: Float32Array) => new InstancedBufferAttribute(data, 4).setUsage(DynamicDrawUsage)
  jets.setAttribute('base', stream(liquid.roots))
  jets.setAttribute('flight', stream(liquid.tips))
  jets.setAttribute('bow', stream(liquid.bows))
  beads.setAttribute('base', stream(liquid.drops))
  beads.setAttribute('flight', stream(liquid.velocity))
  const streams = [jets.attributes.base, jets.attributes.flight, jets.attributes.bow, beads.attributes.base, beads.attributes.flight]

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    const [clock,, open] = time.value
    const angle = .963 + .023 * Math.sin(.37 * clock) + .019 * open
    const range = 3.245 + .047 * Math.sin(.43 * clock) + .047 * open
    camera.position.set(0, range * Math.cos(angle) - .147, range * Math.sin(angle))
    camera.lookAt(0, -.147, 0)
    camera.rotateZ(.27 + .048 * Math.sin(clock * .24))
    camera.aspect = w / h
    camera.zoom = Math.min(1, camera.aspect * .83)
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = -.219 * camera.zoom
    camera.projectionMatrix.elements[9] = -.121 + .01 * open
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, pose: Pose, force: number, mid: number, snare: number) {
      const { uClock, uFlow, uOpen, uPressure, uFlutter, uStrokes } = pose
      const { cone, plume } = stroke(uStrokes, uPressure, force)
      drive.value = cone
      time.value = [uClock, uFlow, uOpen, uPressure * force]
      beat.value = [plume, mid * force, snare * force, uFlutter * force]
      beads.instanceCount = liquid.update(time.value, beat.value)
      for (const stream of streams) stream.needsUpdate = true
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const mesh of scene.children) {
          mesh.geometry.dispose()
          mesh.material.dispose()
        }
        target.dispose()
      })
    },
  }
}
