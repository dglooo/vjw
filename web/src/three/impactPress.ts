// ПРЕСС · Original grooved plates on the shared Three.js r187 (MIT) host.
import {
  DataTexture, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, RawShaderMaterial,
  RepeatWrapping, Scene, Vector2, Vector4,
} from 'three'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import type { pelagiaMotion } from '../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from './host'
import vertexShader from './impactPress.vert?raw'
import fragmentShader from './impactPress.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']

function plates(first: number, count: number, rings: number) {
  const face = Array.from({ length: rings + 1 }, (_, i) => .994 * i / rings)
  const profile = [
    ...face.map(r => new Vector2(r, -.005)),
    new Vector2(.998, -.0037), new Vector2(1, 0), new Vector2(.998, .0037),
    ...face.reverse().map(r => new Vector2(r, .005)),
  ]
  const geometry = new InstancedBufferGeometry().copy(new LatheGeometry(profile, 256))
  geometry.setAttribute('plate', new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => first + i), 1))
  geometry.instanceCount = count
  return geometry
}

export function impactPressStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(2 * Math.atan(1 / 4.7) * 180 / Math.PI, 16 / 9, .2, 12)
  camera.position.z = 4.7
  const target = fit(null, 16, 16, 4)
  target.resolveDepthBuffer = false
  target.texture.generateMipmaps = true
  target.texture.minFilter = LinearMipmapLinearFilter
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const phase = new Vector4(), rhythm = new Vector4(), strokes = new Vector4(2, 2, 2, 2)
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader,
    uniforms: {
      uPhase: { value: phase }, uRhythm: { value: rhythm },
      uStrokes: { value: strokes }, uNoise: { value: noise },
    },
  })

  // Only the two buckling faces need interior subdivisions.
  const centre = plates(0, 2, 36), outer = plates(2, 18, 1)
  for (const geometry of [centre, outer]) {
    const stack = new Mesh(geometry, material)
    stack.frustumCulled = false
    scene.add(stack)
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, pose: ReturnType<ReturnType<typeof pelagiaMotion>>, stroke: number, snare: number) {
      phase.set(pose.uClock, pose.uFlow, pose.uOpen, pose.uWave)
      rhythm.set(stroke, pose.uPressure, pose.uFlutter, snare)
      strokes.fromArray(pose.uStrokes)
      camera.aspect = w / h
      camera.zoom = Math.min(1, camera.aspect / 1.4)
      camera.updateProjectionMatrix()
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        centre.dispose()
        outer.dispose()
        noise.dispose()
        material.dispose()
        target.dispose()
      })
    },
  }
}
