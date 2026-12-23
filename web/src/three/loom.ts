// Three.js r187 (MIT). Separate instances share only the guarded host.
import {
  BoxGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, GLSL3,
  InstancedBufferGeometry, Mesh, Path, PerspectiveCamera, PlaneGeometry,
  RawShaderMaterial, Scene, Shape,
} from 'three'
import type { Value } from '../fx/types'
import { MODEL_SPIKE } from '../scenes/model'
import type { pelagiaMotion } from '../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from './host'
import vertexShader from './loom.vert?raw'
import fragmentShader from './loom.frag?raw'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const renderState = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']

export function frameLoom(camera: InstanceType<typeof PerspectiveCamera>, w: number, h: number,
  { uClock: t, uOpen: open, uWake: wake }: Pick<Pose, 'uClock' | 'uOpen' | 'uWake'>, orbit: number) {
  camera.aspect = w / h
  camera.fov = 2 * Math.atan(.427 * Math.max(1, 1.59 / camera.aspect)) * 180 / Math.PI
  camera.position.set(orbit * (.098 * Math.sin(.54 * t) + open * .10),
    orbit * (.045 * Math.sin(.78 * t) - .04 * wake), orbit * (.065 * Math.sin(.49 * t) - .25 * open))
  camera.lookAt(0, 0, -3.9)
  camera.rotateZ(orbit * (.019 * Math.sin(.4 * t) + .052 * wake * Math.cos(.85 * t)))
  camera.updateProjectionMatrix()
}

// Two pierced eyes and an elongated central opening. The thread can slip
// behind the lip, come through the eye and turn over the rounded edge.
function heddle() {
  const plate = new Shape()
  plate.moveTo(-.007, 1.28)
  for (const sign of [-1, 1]) {
    const point = (x: number, y: number) => plate.lineTo(sign * x, -sign * y)
    point(.009, .87)
    point(.043, .58)
    point(.045, .52)
    point(.035, .43)
    point(.034, -.43)
    point(.045, -.52)
    point(.043, -.58)
    point(.009, -.88)
    point(.007, sign < 0 ? -2.4 : -1.28)
    const eye = new Path()
    eye.absellipse(0, .53 * sign, .029, .036, 0, Math.PI * 2, true)
    plate.holes.push(eye)
    if (sign < 0) plate.lineTo(.007, -2.4)
  }
  plate.closePath()
  const slot = new Path()
  slot.absellipse(0, .415, .021, .026, 0, Math.PI, false)
  slot.absellipse(0, -.415, .021, .026, Math.PI, Math.PI * 2, false)
  slot.closePath()
  plate.holes.push(slot)
  return new ExtrudeGeometry(plate, { depth: .009, bevelSegments: 2, bevelThickness: .005,
    bevelSize: .004, curveSegments: 8 }).translate(0, 0, -.0045)
}

export function weave(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(46, 1, .04, 35)
  const floats = ['uClock', 'uFlow', 'uOpen', 'uWake', 'uWave', 'uFlutter', 'uPressure', 'uStroke', 'uTide', 'uSnare']
  const levels = Object.fromEntries(floats.map(k => [k, { value: 0 }]))
  const uHeight = { value: 16 }, uStrokes = { value: new Float32Array(4).fill(2) }
  const ends = tile ? 176 : 512
  const shared = { ...levels, uStrokes, uHeight, uEnds: { value: ends } }
  const resources = new Set<{ dispose(): void }>()
  const blades = 34
  function add(part: number, base: InstanceType<typeof PlaneGeometry>, count = blades) {
    const geometry = new InstancedBufferGeometry().copy(base)
    geometry.instanceCount = count
    const material = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader,
      uniforms: { ...shared, uPart: { value: part } },
      side: DoubleSide, forceSinglePass: true, transparent: part >= 4 && part <= 7,
      depthWrite: part !== 6,
    })
    const obj = new Mesh(geometry, material)
    obj.frustumCulled = false
    // Draw the warp before the translucent edge so it continues under the silk.
    obj.renderOrder = part === 6 ? 3 : part
    scene.add(obj)
    resources.add(material)
    resources.add(geometry)
  }
  add(0, heddle())
  add(1, new BoxGeometry(.17, .17, .23))
  add(2, new CylinderGeometry(.031, .031, .065, 18).rotateZ(Math.PI / 2))
  add(3, new BoxGeometry(.28, .21, 18.5), 1)
  const grid = (u: number, v = 1) => new PlaneGeometry(1, 1, u, v)
  add(4, grid(tile ? 32 : 66, tile ? 36 : 120), 1) // underside
  add(5, grid(tile ? 36 : 92), ends) // silk tapes
  add(6, grid(24), blades * 10) // warp through the reed
  add(7, grid(tile ? 28 : 82), tile ? 48 : 137) // flyaway ends
  add(8, new CylinderGeometry(.033, .033, .07, 16)) // guide collars

  let target: ReturnType<typeof fit> | null = null
  function render(w: number, h: number) {
    gl.bindVertexArray(null)
    target = fit(target, w, h, 1)
    uHeight.value = h
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      guard('upload', () => render(16, 16))
    },
    render(w: number, h: number, pose: Pose, v: Readonly<Record<string, Value>>) {
      frameLoom(camera, w, h, pose, +v.orbit)
      const { uStrokes: ages, ...motion } = pose
      uStrokes.value = ages
      const inputs = { ...motion, uStroke: +v.stroke, uTide: +v.tide, uSnare: +v.snare }
      for (const [name, x] of Object.entries(inputs)) levels[name].value = x
      return guard('render', () => render(w, h), target?.width === w && target?.height === h ? renderState : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const resource of resources) resource.dispose()
        target?.dispose()
      })
    },
  }
}
