// Three.js r187 (MIT). A single batched forest, depth-tested ash, then
// an atmospheric pass that also reflects the frame in the flooded trail.
import {
  AdditiveBlending, BufferGeometry, DataTexture, GLSL3, LinearFilter, Mesh,
  PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import type { Value } from '../fx/types'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import type { pelagiaMotion } from '../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from './host'
import { thicketWood, eye, tilt } from './thicketWood'
import wood from './thicket.vert?raw'
import bark from './thicket.frag?raw'
import flood from './thicketFlood.frag?raw'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const renderState = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']

export function frameThicket(camera: InstanceType<typeof PerspectiveCamera>, w: number, h: number,
  { uClock: t, uOpen, uWake, uPressure }: Pick<Pose, 'uClock' | 'uOpen' | 'uWake' | 'uPressure'>, orbit: number) {
  camera.aspect = w / h
  camera.fov = 2 * Math.atan(.56 * Math.max(1, 1.54 / camera.aspect)) * 180 / Math.PI
  const entry = .72*uOpen + .28*uWake
  const x = orbit * (.21 + .23*Math.sin(.49*t) - .56*(1-entry))
  const z = orbit * (.86*(1-entry) + .112*Math.sin(.79*t) - .11*uPressure)
  camera.position.set(x, eye + orbit*.024*Math.sin(1.09*t), z)
  camera.rotation.set(tilt + .006*orbit*Math.sin(.61*t), Math.atan(x/(12+z)), 0, 'YXZ')
  camera.updateProjectionMatrix()
}

const ashVertex = `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uClock, uFlow, uFlutter, uSnare;
uniform vec2 uRes;
out float vWeight;
void main() {
  float i = float(gl_VertexID);
  vec4 h = fract(i * vec4(.1031, .11369, .13787, .1099));
  h += dot(h, h.wzxy + 19.19);
  h = fract((h.xyzw + h.zwxy) * h.ywzx);
  float d = 1.6 + 28.*h.z*h.z;
  float wind = .73*uFlow + h.x*41.;
  float drift = sin(wind) + .18*sin(3.*wind) + .33*uFlutter*sin(i) + .23*uSnare;
  float fall = fract(h.y - uClock*(.29+.32*h.w)/d);
  vec3 p = vec3((h.x-.5)*2.72*d + .56*drift, d*1.6*fall, -d);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  float size = uRes.y*(.0009 + .009/d)*(.58 + h.w*h.w);
  gl_PointSize = clamp(size, 1., 13.);
  vWeight = smoothstep(0.,.16,fall)*smoothstep(0.,.1,1.-fall)
    * min(size,1.) * (.11 + .71*h.w*h.w) / (1. + .045*d);
}`
const ashFragment = `
precision highp float;
in float vWeight;
out vec4 frag;
void main() {
  vec2 q = gl_PointCoord-.5;
  frag = vec4(vWeight * exp(-15.*dot(q,q)), 0., 0., 0.);
}`

export function thicketStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const forest = new Scene(), air = new Scene(), camera = new PerspectiveCamera(58, 1, .15, 250)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true
  const trees = fit(null, 16, 16, 1), target = fit(null, 16, 16, 1)
  const uRes = { value: [16, 16] }, uStrokes = { value: new Float32Array(4).fill(2) }
  const floats = ['uClock', 'uFlow', 'uOpen', 'uWake', 'uWave', 'uFlutter', 'uPressure', 'uStroke', 'uSnare']
  const levels = Object.fromEntries(floats.map(k => [k, { value: 0 }]))
  const uniforms = { ...levels, uStrokes, uRes, uNoise: { value: noise } }
  const woodMesh = new Mesh(thicketWood(tile), new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: wood, fragmentShader: bark, uniforms,
  }))
  const specks = new BufferGeometry()
  specks.setDrawRange(0, tile ? 360 : 3120)
  const ash = new Points(specks, new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: ashVertex, fragmentShader: ashFragment, uniforms,
    transparent: true, premultipliedAlpha: true, blending: AdditiveBlending, depthWrite: false,
  }))
  const mist = new Mesh(new PlaneGeometry(2,2), new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: 'in vec3 position; void main(){gl_Position=vec4(position,1.);}',
    fragmentShader: flood, uniforms: { ...uniforms, uForest: { value: trees.texture } },
    depthWrite: false, depthTest: false,
  }))
  woodMesh.frustumCulled = ash.frustumCulled = mist.frustumCulled = false
  forest.add(woodMesh, ash)
  air.add(mist)

  function render(w: number, h: number) {
    gl.bindVertexArray(null)
    uRes.value[0] = w
    uRes.value[1] = h
    trees.setSize(w,h)
    target.setSize(w,h)
    R.setRenderTarget(trees)
    R.render(forest, camera)
    R.setRenderTarget(target)
    R.render(air, camera)
    return texture(target)
  }
  return {
    warm() {
      guard('upload', () => render(16, 16))
    },
    render(w: number, h: number, pose: Pose, v: Readonly<Record<string, Value>>) {
      frameThicket(camera, w, h, pose, +v.orbit)
      const { uStrokes: ages, ...motion } = pose
      uStrokes.value = ages
      const inputs = { ...motion, uStroke: +v.stroke, uSnare: +v.snare }
      for (const [name, x] of Object.entries(inputs)) levels[name].value = x
      return guard('render', () => render(w,h), target.width === w && target.height === h ? renderState : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const o of [woodMesh, ash, mist]) {
          o.geometry.dispose()
          o.material.dispose()
        }
        noise.dispose()
        trees.dispose()
        target.dispose()
      })
    },
  }
}
