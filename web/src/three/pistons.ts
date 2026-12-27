// ПОРШНИ · Three.js r187 (MIT). A single indexed draw for the caps and their shafts.
import {
  BoxGeometry, DataTexture, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { pistonField, type Pose } from './pistonField'
import vertexShader from './pistons.vert?raw'
import fragmentShader from './pistons.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']

export function pistonsStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(40, 16 / 9, .1, 42)
  const target = fit(null, 16, 16, 1)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const uSheen = { value: 0 }
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: { uNoise: { value: noise }, uSheen },
  })

  const cap = new RoundedBoxGeometry(.966, .137, .966, 1, .018).translate(0, -.0685, 0)
  const shaft = new BoxGeometry(.84, 1, .84).translate(0, -1.5, 0).toNonIndexed()
  const unit = mergeVertices(mergeGeometries([cap, shaft]).deleteAttribute('uv'))
  const geometry = new InstancedBufferGeometry().copy(unit)
  const field = pistonField()
  const cells = new InstancedBufferAttribute(field.cells, 4).setUsage(DynamicDrawUsage)
  const gaps = new InstancedBufferAttribute(field.gaps, 4).setUsage(DynamicDrawUsage)
  geometry.setAttribute('cell', cells)
  geometry.setAttribute('gaps', gaps)
  geometry.instanceCount = field.count
  const pistons = new Mesh(geometry, material)
  pistons.frustumCulled = false
  scene.add(pistons)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      camera.position.z = 5
      guard('upload', () => draw(16, 16))
    },
    render(w: number, h: number, pose: Pose, stroke: number, snare: number) {
      const lift = field.update(pose, stroke, snare)
      cells.needsUpdate = gaps.needsUpdate = true
      const { uClock: t, uOpen: open } = pose
      uSheen.value = .62 * t + .68 * pose.uFlutter * stroke
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const yaw = .46 + .09 * Math.sin(.51 * t) - .24 * open
      const pitch = .32 + .13 * open + .025 * Math.sin(.63 * t)
      const d = (5.58 + 2.34 * open + .24 * Math.sin(.71 * t)) * Math.max(1, 1.34 / camera.aspect)
      const x = .48 + .29 * Math.sin(.73 * t), y = lift - .37 + .43 * open
      camera.position.set(x + d * Math.cos(pitch) * Math.sin(yaw), y + d * Math.sin(pitch), d * Math.cos(pitch) * Math.cos(yaw))
      camera.lookAt(x, y, 0)
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        noise.dispose()
        geometry.dispose()
        material.dispose()
        target.dispose()
      })
    },
  }
}
