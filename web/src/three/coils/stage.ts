// КОЛЬЦА · Three.js r187 (MIT). Original ImageGen plate from the artist's
// selection, scratchpad/dark-forest-25/08-coils.png (REFERENCES.md §8, 2026-12-25).
import {
  AdditiveBlending, BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter, Matrix4,
  Mesh, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { lens, python, surface, trunks } from './anatomy'
import { dew, frame, stalk, type Pose } from './motion'
import plateUrl from './08-coils.png'
import scales from './skin.vert?raw'
import skin from './skin.frag?raw'
import woods from './grove.frag?raw'
import pool from './pool.frag?raw'
import fall from './dew.vert?raw'
import pollen from './dew.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']
const fixed = `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position;
out vec3 vPoint;
void main() {
  vPoint = position;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

export async function loadCoils() {
  const image = new Image()
  image.src = plateUrl
  await image.decode()
  return (gl: WebGL2RenderingContext, tile: boolean) => coilsStage(gl,tile,image)
}

function coilsStage(gl: WebGL2RenderingContext, tile: boolean, image: HTMLImageElement) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(44,16/9,22,8500)
  const target = fit(null,16,16,1), reflection = fit(null,8,8,1)
  const plate = new Texture(image)
  plate.flipY = false
  plate.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true

  const skull = new Matrix4(), rain = dew()
  const uRes = { value: [16,16] }, uStrokes = { value: new Float32Array(4).fill(2) }
  const floats = ['uClock','uFlow','uOpen','uWake','uWave','uFlutter','uPressure','uStroke','uSnare']
  const levels = Object.fromEntries(floats.map(k => [k, { value: 0 }]))
  const uniforms = {
    ...levels, uStrokes, uRes, uDrops: { value: rain.drops }, uSkull: { value: skull },
    uTips: { value: rain.tips },
    uPlate: { value: plate }, uNoise: { value: noise }, uReflection: { value: reflection.texture },
  }
  const common = { glslVersion: GLSL3, side: DoubleSide, uniforms }
  const snake = new Mesh(python(tile),
    new RawShaderMaterial({ ...common, vertexShader: scales, fragmentShader: skin }))
  snake.layers.enable(1)
  const bark = new RawShaderMaterial({ ...common, vertexShader: fixed, fragmentShader: woods })
  const distance = 6100
  const backdrop = new Mesh(new PlaneGeometry(1712*distance/lens,981*distance/lens).translate(0,0,-distance),bark)
  const trees = new Mesh(trunks(tile),bark)
  const water = new Mesh(new PlaneGeometry(2450,1540).rotateX(-Math.PI/2).translate(0,surface,-1120),
    new RawShaderMaterial({
      ...common, vertexShader: fixed, fragmentShader: pool, transparent: true, depthWrite: false,
    }))
  const particles = new BufferGeometry()
  particles.setDrawRange(0,tile ? 201 : 2456)
  const air = new Points(particles, new RawShaderMaterial({
    ...common, vertexShader: fall, fragmentShader: pollen, transparent: true,
    blending: AdditiveBlending, premultipliedAlpha: true, depthWrite: false,
  }))
  air.renderOrder = 1
  const objects = [backdrop,trees,snake,water,air]
  for (const o of objects) o.frustumCulled = false
  scene.add(...objects)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    uRes.value[0] = w
    uRes.value[1] = h
    target.setSize(w,h)
    reflection.setSize(Math.max(1,w>>2),Math.max(1,h>>2))
    const height = camera.position.y
    camera.position.y = 2*surface-height
    camera.layers.set(1)
    R.setRenderTarget(reflection)
    R.render(scene,camera)
    camera.position.y = height
    camera.layers.set(0)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }

  return {
    warm() {
      guard('upload', () => draw(16,16))
    },
    render(w: number, h: number, pose: Pose, v: Readonly<Record<string, Value>>) {
      frame(camera,w/h,pose.uClock,+v.orbit)
      stalk(skull,pose,+v.stroke)
      rain.update(skull,pose)
      const { uStrokes: ages, ...motion } = pose
      uStrokes.value = ages
      const inputs = { ...motion, uStroke: +v.stroke, uSnare: +v.snare }
      for (const [name,x] of Object.entries(inputs)) levels[name].value = x
      return guard('render', () => draw(w,h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const o of objects) o.geometry.dispose()
        for (const o of [snake,trees,water,air]) o.material.dispose()
        plate.dispose()
        noise.dispose()
        reflection.dispose()
        target.dispose()
      })
    },
  }
}
