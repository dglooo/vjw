// Three.js r187 (MIT), loaded only by native/pelagia-three.
import {
  BufferGeometry, DataTexture, DoubleSide, GLSL3, InstancedBufferGeometry,
  LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import type { Value } from '../fx/types'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import type { pelagiaMotion } from '../scenes/pelagiaMotion'
import glass from '../scenes/pelagia.frag?raw'
import common from '../scenes/pelagia.glsl?raw'
import skin from './pelagia.vert?raw'
import { fit, RENDER_LIST, three } from './host'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>

// Orbit about the animal. Decentre the lens so the train has room on the left
// without swinging the oral arms across the optical axis on a dolly.
export function frameBell(camera: InstanceType<typeof PerspectiveCamera>, w: number, h: number,
  { uClock: t, uOpen: open, uWake: wake }: Pick<Pose, 'uClock' | 'uOpen' | 'uWake'>, orbit: number) {
  const a = w / h, fit = Math.max(1, 1.48 / a)
  const yaw = orbit * (.17 * Math.sin(.41 * t + .7) - .43 * open + .12 * Math.sin(.74 * t) * wake)
  const pitch = -.315 - orbit * (.33 * open + .061 * Math.cos(.57 * t))
  const d = (4.53 - .19 * open * orbit + .095 * Math.sin(t * .64) * orbit) * fit
  camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d)
  camera.lookAt(0, 0, 0)
  camera.rotateZ(.25 - orbit * (.096 * open + .065 * Math.sin(.43 * t)))
  const x = Math.min(.19, .25 / a, .5 - 1.32 / (d * .545 * a))
  camera.setViewOffset(w, h, -w * x, h * (.016 + .018 * Math.sin(.79 * t) * orbit), w, h)
}

export function jellyfish(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(32, 1, .1, 22)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true

  const floats = ['uClock', 'uFlow', 'uOpen', 'uWake', 'uWave', 'uFlutter', 'uPressure', 'uStroke', 'uTide', 'uSnare']
  const levels = Object.fromEntries(floats.map(k => [k, { value: 0 }]))
  const uRes = { value: [16, 16] }, uStrokes = { value: new Float32Array(4).fill(2) }
  const segments = tile ? 64 : 142
  const shared = { ...levels, uRes, uStrokes, uNoise: { value: noise }, uSegments: { value: segments } }
  // RawShaderMaterial supplies its own #version line.
  const head = common.slice(common.indexOf('\n') + 1)
  const resources = new Set<{ dispose(): void }>([noise])
  function add(part: number, geometry: InstanceType<typeof BufferGeometry>, points = false) {
    const material = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: head + skin, fragmentShader: head + glass,
      uniforms: { ...shared, uPart: { value: part } }, transparent: true,
      premultipliedAlpha: true, side: DoubleSide, forceSinglePass: true,
      depthWrite: part === 5, // Translucent lobes inside the bell accumulate like stained glass.
    })
    const o = points ? new Points(geometry, material) : new Mesh(geometry, material)
    o.renderOrder = scene.children.length
    o.frustumCulled = false // Vertex displacement leaves the unit grid's bounding sphere.
    scene.add(o)
    resources.add(material)
    resources.add(geometry)
  }
  function grid(u: number, v: number, count = 1) {
    const g = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1, u, v))
    g.instanceCount = count
    return g
  }
  function points(part: number, n: number) {
    // gl_VertexID generates positions. A finite range also works without a position buffer.
    const g = new BufferGeometry()
    g.setDrawRange(0, n)
    add(part, g, true)
    return (amount: number) => g.setDrawRange(0, Math.round(n * amount))
  }

  const dome = tile ? grid(112, 30) : grid(280, 52)
  add(0, new PlaneGeometry(2, 2))
  const dust = points(1, tile ? 900 : 16600)
  add(2, dome)
  add(3, tile ? grid(112, 16) : grid(264, 24))
  add(7, tile ? grid(18, 12, 6) : grid(38, 22, 7))
  add(5, tile ? grid(86, 9, 5) : grid(268, 18, 5))
  add(4, grid(segments, 1, tile ? 60 : 164))
  points(6, (tile ? 9 : 27) * 228)
  add(8, dome)
  const bokeh = points(9, tile ? 24 : 164)

  let target: ReturnType<typeof fit> | null = null
  function render(w: number, h: number) {
    target = fit(target, w, h, 1)
    uRes.value[0] = w
    uRes.value[1] = h
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      camera.position.z = 4.5
      guard('upload', () => render(16, 16))
    },
    render(w: number, h: number, pose: Pose, v: Readonly<Record<string, Value>>) {
      frameBell(camera, w, h, pose, +v.orbit)
      const { uStrokes: ages, ...motion } = pose
      uStrokes.value = ages
      dust(+v.dust)
      bokeh(+v.dust)
      const inputs = { ...motion, uStroke: +v.stroke, uTide: +v.tide, uSnare: +v.snare }
      for (const [name, x] of Object.entries(inputs)) levels[name].value = x
      return guard('render', () => render(w, h), target?.width === w && target?.height === h ? RENDER_LIST : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const r of resources) r.dispose()
        target?.dispose()
      })
    },
  }
}
