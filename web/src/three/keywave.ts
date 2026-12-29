// ХОД · Instanced cap and sleeve, following the ПОРШНИ draw path.
import {
  DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  PerspectiveCamera, RawShaderMaterial, Scene,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Density } from '../scenes/density'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { keyboard } from './keywaveField'
import fragmentShader from './keywave.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const vertexShader = `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
in vec3 position, normal;
in vec4 pose, gaps;
out vec3 vLocal, vWorld, vNormal;
flat out vec4 vGaps;
flat out float vRed, vShaft, vTilt;

void main() {
  vGaps = gaps;
  vTilt = pose.w;
  vShaft = float(position.y < -.2);
  vRed = float(pose.x == 0. && pose.z == 0.);
  vLocal = position;
  vLocal.y += .16 * vShaft;
  float c = cos(pose.w), s = sin(pose.w);
  mat2 rot = mat2(c,s,-s,c);
  vNormal = normal;
  vNormal.yz = rot * normal.yz;
  vWorld = vLocal;
  vWorld.xz *= 1. + 1.68 * vRed;
  vWorld.yz = rot * vWorld.yz;
  vWorld += pose.xyz;
  // Enlarge just the first row in the foreground, as on a forced-perspective set.
  if (pose.z > 5.5) {
    vWorld.x *= 1.83;
    vWorld.z = 4.9 + 1.41 * (vWorld.z - 5.5);
  } else if (pose.z > 2.5) {
    vWorld.z = 2.5 + .8 * (vWorld.z - 2.5);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
}`

export function keywaveStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(52.2, 16 / 9, .1, 80)
  camera.position.set(0, 4.7, 11.55)
  camera.rotation.x = -.284
  const target = fit(null, 16, 16, tile ? 1 : 4)
  const cap = new RoundedBoxGeometry(.964, .18, .964, tile ? 1 : 2, .086).translate(0, -.09, 0)
  const shaft = new RoundedBoxGeometry(.954, 1.8, .954, 1, .084).translate(0, -1.2, 0)
  const unit = mergeVertices(mergeGeometries([cap, shaft]).deleteAttribute('uv'))
  const geometry = new InstancedBufferGeometry().copy(unit)
  const field = keyboard()
  const pose = new InstancedBufferAttribute(field.pose, 4).setUsage(DynamicDrawUsage)
  const gaps = new InstancedBufferAttribute(field.gaps, 4).setUsage(DynamicDrawUsage)
  geometry.setAttribute('pose', pose)
  geometry.setAttribute('gaps', gaps)
  geometry.instanceCount = field.count
  const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader })
  const keys = new Mesh(geometry, material)
  keys.frustumCulled = false
  scene.add(keys)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    camera.aspect = w / h
    camera.zoom = Math.min(1, camera.aspect * .9)
    camera.updateProjectionMatrix()
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, m: Density, dt: number, force: number) {
      field.update(m, dt, force)
      pose.needsUpdate = gaps.needsUpdate = true
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        geometry.dispose()
        material.dispose()
        target.dispose()
      })
    },
  }
}
