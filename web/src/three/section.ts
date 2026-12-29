// СРЕЗ · Three.js r187 (MIT) on the shared host. One instanced draw for the slabs, one for dust and sparks.
import {
  BufferAttribute, CustomBlending, DataTexture, DoubleSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  OneFactor, OneMinusSrcColorFactor, PerspectiveCamera, RawShaderMaterial, RepeatWrapping, Scene, Vector3, Vector4,
} from 'three'
import { noiseBytes } from '../scenes/echo'
import { smooth } from '../scenes/flight'
import { MODEL_SPIKE } from '../scenes/model'
import { SLABS, THICK, THIRD, type sectionMotion } from '../scenes/sectionMotion'
import { fit, RENDER_LIST, three } from './host'
import vertexShader from './section.vert?raw'
import fragmentShader from './section.frag?raw'
import dustVertex from './sectionDust.vert?raw'
import dustFragment from './sectionDust.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
// The carved lines smear along their way for this part of a frame. It is the look of film, and it keeps bright
// lines that sweep past the lens from strobing.
const SHUTTER = .4
type Pose = ReturnType<ReturnType<typeof sectionMotion>>

// Twelve corners (every side and every cut-off corner), six rings from cut centre to cut centre.
function slab() {
  const position: number[] = [], normal: number[] = []
  const face = (i: number, tilt: number, part: number, ...ring: [number, number][]) => {
    for (const [corner, level] of ring) {
      position.push(corner % 12, level, 0)
      normal.push((i + 1) % 12, tilt, part)
    }
  }
  for (let i = 0; i < 12; i++) {
    const j = i + 1
    face(i, 1, 0, [i, 0], [i, 1], [j, 1])
    for (const [top, tilt, part] of [[1, .5, 1], [2, 0, 2], [3, -.5, 3]]) {
      face(i, tilt, part, [i, top], [i, top + 1], [j, top + 1], [i, top], [j, top + 1], [j, top])
    }
    face(i, -1, 4, [i, 5], [j, 4], [i, 4])
  }
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  geometry.instanceCount = SLABS
  return geometry
}

const DUST = 2200, SPARKS = 60 // sparks per hat, four hats alive at once

function air() {
  let seed = 301226
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3))
  geometry.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: 4 * (DUST + 4 * SPARKS) }, (_, i) =>
    i % 4 === 3 && i >= 4 * DUST ? -1 - (i >> 2) % 4 : rand()), 4))
  geometry.instanceCount = DUST + 4 * SPARKS
  return geometry
}

export function sectionStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(56, 16 / 9, .06, 60)
  const target = fit(null, 16, 16, 4)
  target.texture.generateMipmaps = true
  target.texture.minFilter = LinearMipmapLinearFilter
  const noise = new DataTexture(noiseBytes(512, 301226), 512, 512)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.anisotropy = 8
  noise.generateMipmaps = noise.needsUpdate = true
  const solid = new Vector4(THICK / 2, .021, 0, 2 / (SLABS * THICK)), fire = new Vector4()
  const lamps = [new Vector3(), new Vector3(), new Vector3()], eye = new Vector3(), look = new Vector3()
  // One frame ago: the pose, which slab led the queue, and the camera.
  const last = { place: new Float32Array(4 * SLABS), lean: new Float32Array(4 * SLABS), head: NaN, view: new Matrix4() }
  const air_ = new Vector4(), sparks = Array.from({ length: 4 }, () => new Vector4(9))
  const uniforms = {
    uNoise: { value: noise }, uSolid: { value: solid }, uFire: { value: fire }, uLamps: { value: lamps },
    uTime: { value: 0 }, uMate: { value: 1 }, uRings: { value: 0 }, uAir: { value: air_ }, uSpark: { value: sparks },
    uPlace: { value: new Float32Array(4 * SLABS) },
    uForm: { value: new Float32Array(4 * SLABS) }, uLean: { value: new Float32Array(4 * SLABS) },
    uPlaceWas: { value: new Float32Array(4 * SLABS) }, uLeanWas: { value: new Float32Array(4 * SLABS) },
    uViewWas: { value: new Matrix4() }, uShutter: { value: new Vector3() },
  }
  const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms })
  const stack = new Mesh(slab(), material)
  const dust = new Mesh(air(), new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: dustVertex, fragmentShader: dustFragment, uniforms,
    // Screen, not plain addition: the target holds compressed light and must stay below 1 where sparks overlap.
    transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcColorFactor, depthWrite: false, side: DoubleSide,
  }))
  stack.frustumCulled = dust.frustumCulled = false
  scene.add(stack, dust)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, pose: Pose) {
      const { eye: e, look: l, roll, fov } = pose.view
      const aspect = w / h
      camera.fov = fov
      camera.aspect = aspect
      // A tall stage gets the block as a tower with its near end below, a wide one lays it along the frame.
      const tall = smooth((1.3 - aspect) / .6), wide = smooth((aspect - 1.9) / 1.1), turn = roll - 2.15 * tall - .5 * wide
      camera.zoom = Math.min(1 + .25 * wide, aspect / (1.5 - .45 * tall))
      camera.up.set(Math.sin(turn), Math.cos(turn), 0)
      camera.position.copy(eye.fromArray(e))
      camera.lookAt(look.fromArray(l))
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      lamps[0].set(4.2, 5.4, -10).applyMatrix4(camera.matrixWorld)
      lamps[1].set(-6.5, .8, -5).applyMatrix4(camera.matrixWorld)
      lamps[2].set(9.5, 9.5, -3.2).applyMatrix4(camera.matrixWorld)
      solid.z = 2 * Math.tan(fov * Math.PI / 360) / (h * camera.zoom)
      // On the open stair the faces fill the frame: there the bass thickens the lines less and the stone stays black.
      fire.set(1 + (1.7 - 1.1 * pose.open) * pose.low, 1 + 1.6 * pose.flash + 1.5 * pose.press, pose.flash, pose.shut)
      uniforms.uRings.value = pose.low * (1 - .35 * pose.open)
      uniforms.uTime.value = pose.clock
      air_.set(e[2], pose.travel, pose.clock, h)
      sparks.forEach((bank, i) => bank.set(pose.uHats[i], pose.hatSeeds[i], pose.hatForce[i], 0))
      uniforms.uMate.value = pose.mate
      uniforms.uPlace.value = pose.uPlace
      uniforms.uForm.value = pose.uForm
      uniforms.uLean.value = pose.uLean
      const head = Math.floor(pose.flight), was = uniforms.uPlaceWas.value, leant = uniforms.uLeanWas.value
      for (let i = 0; i < 4 * SLABS; i++) {
        const j = i + 4 * (head - last.head), known = j >= 0 && j < 4 * SLABS
        was[i] = known ? last.place[j] : pose.uPlace[i]
        leant[i] = known ? last.lean[j] : pose.uLean[i]
        // A slab may be renamed by its own symmetry between two frames; that is not a movement.
        if (i % 4 === 3) was[i] += THIRD * Math.round((pose.uPlace[i] - was[i]) / THIRD)
      }
      uniforms.uViewWas.value.copy(last.view)
      last.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      if (Number.isNaN(last.head)) uniforms.uViewWas.value.copy(last.view)
      last.place.set(pose.uPlace)
      last.lean.set(pose.uLean)
      last.head = head
      uniforms.uShutter.value.set(w / 2, h / 2, SHUTTER)
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const mesh of [stack, dust]) {
          mesh.geometry.dispose()
          mesh.material.dispose()
        }
        noise.dispose()
        target.dispose()
      })
    },
  }
}
