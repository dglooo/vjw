// НАБАТ · Three.js r187 (MIT)
import {
  BufferGeometry, DataTexture, GLSL3, Group, LatheGeometry, LinearFilter, Mesh, PerspectiveCamera,
  PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, TorusGeometry, Vector2, Vector3,
} from 'three'
import type { Value } from '../fx/types'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import type { pelagiaMotion } from '../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from './host'
import vertexShader from './toll.vert?raw'
import fragmentShader from './toll.frag?raw'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const pivot = 2.18

// A single continuous meridian. The return inside the lip is visible from water level.
function casting(segments: number) {
  const contour = [[.02, 1.86], [.63, 1.7], [.87, 1.3], [1.01, .73], [1.25, .27],
    [1.503, .042], [1.516, .012], [1.531, .002], [1.622, 0], [1.646, .007], [1.65, .019],
    [1.622, .08], [1.557, .181]]
  function band(r: number, y: number, slope: number) {
    for (let i = -1; i <= 1; i++) {
      for (const [dy, relief] of [[-.016, 0], [-.008, .012], [-.002, .015], [.004, .014], [.01, .003]]) {
        const h = i * .034 + dy
        contour.push([r - h * slope + relief, y + h])
      }
    }
  }
  band(1.495, .25, 1)
  contour.push([1.37, .38], [1.306, .465], [1.235, .575])
  band(1.184, .67, .50)
  contour.push([1.109, .84], [1.044, 1.024], [.983, 1.225])
  band(.938, 1.39, .265)
  contour.push([.899, 1.53], [.876, 1.597], [.841, 1.668], [.779, 1.75], [.7, 1.82],
    [.585, 1.895], [.489, 1.94], [.366, 1.98], [.21, 2.01], [.001, 2.02])
  return new LatheGeometry(contour.map(([r, y]) => new Vector2(r, y)), segments)
}

// Pivot at the yoke. The asymmetric load lifts the near side of the mouth.
export function rock(yoke: InstanceType<typeof Group>, pose: Pose, swing: number) {
  const { uOpen: open, uClock: t, uFlow: flow, uPressure: bass, uStrokes: ages } = pose
  const age = Math.min(...ages)
  const impulse = Math.sin(age * 19) * Math.exp(-6 * age)
  const arc = swing * ((.009 + .022*bass) * Math.sin(1.45*flow) + .085*open*Math.sin(2.34*t)
    + .013*impulse)
  yoke.rotation.set(-.084 + swing * (.015*open*Math.cos(2.34*t) + .006*impulse),
    .012*Math.sin(.43*t) + .42*arc, arc, 'ZXY')
  // The loaded chains pull the mouth up at the extremes of its arc.
  yoke.position.set(0, pivot + .328 + .027*bass + .018*swing*impulse + 1.48*arc*arc, -.184)
}

export function belfry(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(45, 1, .04, 30)
  camera.position.set(0, .1, 4.2)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true
  const levels = Object.fromEntries(['uClock', 'uFlow', 'uOpen', 'uWake', 'uWave', 'uFlutter',
    'uPressure', 'uTide', 'uSnare', 'uScale', 'uFocus'].map(name => [name, { value: 0 }]))
  const uRes = { value: [16, 16] }, uStrokes = { value: new Float32Array(4).fill(2) }
  const shared = { ...levels, uStrokes, uRes, uNoise: { value: noise } }
  const resources = new Set<{ dispose(): void }>([noise])
  function material(part: number) {
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: { ...shared, uPart: { value: part } },
      transparent: part === 3, depthWrite: part < 2,
    })
    resources.add(mat)
    return mat
  }
  const yoke = new Group()
  scene.add(yoke)
  const body = new Mesh(casting(tile ? 104 : 320), material(0))
  body.position.y = -pivot
  yoke.add(body)
  const iron = material(1)
  const link = new TorusGeometry(.069, .029, tile ? 8 : 14, 36)
  // The stepped socket sits in the shoulder. Its pin passes through the eye of the bottom link.
  const socket = new LatheGeometry([[.133, -.31], [.128, -.166], [.104, -.116], [.092, -.096],
    [.09, -.072], [.082, -.066], [.038, -.066], [.033, -.059], [.033, .06], [.064, .063],
    [.069, .068], [.069, .097], [.059, .104], [.042, .104], [.034, .097], [.001, .097]]
    .map(([r, y]) => new Vector2(r, y)), 24).rotateX(Math.PI/2)
  function ring(x: number, y: number, z: number, yaw: number, width: number, height: number, lean = 0) {
    const obj = new Mesh(link, iron)
    obj.position.set(x, y - pivot, z)
    obj.rotation.set(0, yaw, lean, 'ZYX')
    obj.scale.set(width, height, 1)
    yoke.add(obj)
  }
  for (const sign of [-1, 1]) {
    ring(.183*sign, 2.074, .31, .22*sign, 2.35, 1.64)
    const pin = new Mesh(socket, iron)
    pin.position.set(.862*sign, 1.585 - pivot, .439)
    pin.rotation.y = .445*sign
    yoke.add(pin)
    for (let i = 0; i < 5; i++) {
      ring(sign*(.862 - i*.04), 1.585 + i*.176, .439, sign*(i%2 ? -1.09 : .42), 1, 1.54, sign*.22)
    }
  }
  ring(0, 2.113, .36, 1.32, 1.32, 1.76)
  ring(0, 2.315, .361, -.16, 1.05, 1.64)
  const hall = new Mesh(new PlaneGeometry(2, 2), material(2))
  hall.renderOrder = 1
  hall.frustumCulled = false
  scene.add(hall)
  const seeds = new BufferGeometry()
  seeds.setDrawRange(0, tile ? 540 : 2100)
  const motes = new Points(seeds, material(3))
  motes.frustumCulled = false
  scene.add(motes)
  for (const mesh of [body, hall, motes]) resources.add(mesh.geometry)
  resources.add(link)
  resources.add(socket)

  const focus = new Vector3()
  let target: ReturnType<typeof fit> | null = null
  function render(w: number, h: number) {
    gl.bindVertexArray(null)
    target = fit(target, w, h, 1)
    uRes.value[0] = w
    uRes.value[1] = h
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      levels.uScale.value = 1
      guard('upload', () => render(16, 16))
    },
    render(w: number, h: number, pose: Pose, v: Readonly<Record<string, Value>>) {
      const uScale = Math.min(1, w / h / 1.345)
      camera.fov = 360 / Math.PI * Math.atan(.5 / (1.2*uScale))
      camera.setViewOffset(w, h, 0, -.25*uScale*h, w, h)
      rock(yoke, pose, +v.swing)
      yoke.updateMatrix()
      focus.set(.017, -pivot, -1.51).applyMatrix4(yoke.matrix)
      const uFocus = 1.2 * focus.x / (4.2 - focus.z)
      const { uStrokes: ages, ...motion } = pose
      uStrokes.value = ages
      const inputs = { ...motion, uScale, uFocus, uTide: +v.tide, uSnare: +v.snare }
      for (const [name, x] of Object.entries(inputs)) levels[name].value = x
      return guard('render', () => render(w, h), target?.width === w && target?.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const resource of resources) resource.dispose()
        target?.dispose()
      })
    },
  }
}
