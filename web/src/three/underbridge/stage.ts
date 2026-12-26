// ПОД МОСТОМ · Three.js r187 (MIT), approved ImageGen artwork from
// scratchpad/woodwalk-25/REFERENCES.md §12, 2026-12-25.
import {
  AdditiveBlending, BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter,
  Mesh, PerspectiveCamera, Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../../fx/types'
import type { Sync } from '../../audio/sync'
import { visibleReturn, type MusicFrame } from '../../scenes/musicTail'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from '../host'
import { terrain, track } from './valley'
import { mirrored, rise, stranger } from './stranger'
import { twoStep } from './dance'
import { marker } from './marker'
import plateUrl from './12-mirror-wide.png'
import waves from './waves.glsl?raw'
import valley from './valley.vert?raw'
import stone from './valley.frag?raw'
import cloth from './marker.vert?raw'
import silk from './marker.frag?raw'
import figure from './cloak.vert?raw'
import wool from './cloak.frag?raw'
import drift from './air.vert?raw'
import vapor from './air.frag?raw'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']

export async function loadUnderbridge() {
  const image = new Image()
  image.src = plateUrl
  await image.decode()
  return (gl: WebGL2RenderingContext, tile: boolean) => stage(gl,tile,image)
}

function stage(gl: WebGL2RenderingContext, tile: boolean, image: HTMLImageElement) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const scene = new Scene(), virtual = new Scene(), camera = new PerspectiveCamera(44,16/9,22,9300)
  const target = fit(null,16,16,1), reflection = fit(null,8,8,1)
  const plate = new Texture(image)
  plate.flipY = false
  plate.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true
  const uRes = { value: [16,16] }, uStrokes = { value: new Float32Array(4).fill(2) }
  const floats = ['uClock','uFlow','uOpen','uWake','uWave','uFlutter','uPressure','uStroke','uSnare','uFog']
  const levels = Object.fromEntries(floats.map(k => [k,{ value: 0 }]))
  const dance = twoStep(), bank = dance.uniforms(false)
  const uniforms = {
    uShelf: bank.uDance, uSoles: { value: dance.soles },
    ...levels, uRes, uStrokes,
    uPlate: { value: plate }, uNoise: { value: noise }, uReflection: { value: reflection.texture },
  }
  const common = { glslVersion: GLSL3, side: DoubleSide, uniforms }
  const woods = new Mesh(terrain(tile),new RawShaderMaterial({
    ...common, vertexShader: waves+valley, fragmentShader: waves+stone,
  }))
  const staff = new Mesh(marker(), new RawShaderMaterial({
    ...common, vertexShader: cloth, fragmentShader: silk,
  }))
  const body = stranger(tile)
  const woolMaterial = (mirror: number, rig = dance) => new RawShaderMaterial({
    ...common, vertexShader: figure, fragmentShader: wool,
    uniforms: { ...uniforms, ...(mirror ? rig.uniforms(true) : bank), uMirror: { value: mirror } },
  })
  const shadows = woolMaterial(1)
  const cast = mirrored(shadows,body)
  const pair = [-1,1].map((side,i) => {
    const rig = twoStep(side), material = woolMaterial(1,rig)
    cast[i*2].material = material
    return { rig, material }
  })
  virtual.add(...cast)
  const traveller = new Mesh(body,woolMaterial(0))
  const returning = visibleReturn()
  rise(traveller,0,0)
  const particles = new BufferGeometry()
  particles.setDrawRange(0,tile ? 184 : 1472)
  const air = new Points(particles,new RawShaderMaterial({
    ...common, vertexShader: drift, fragmentShader: vapor, transparent: true,
    blending: AdditiveBlending, premultipliedAlpha: true, depthWrite: false,
  }))
  const objects = [woods,staff,traveller,air]
  for (const o of objects) o.frustumCulled = false
  scene.add(...objects)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    uRes.value[0] = w
    uRes.value[1] = h
    target.setSize(w,h)
    reflection.setSize(Math.ceil(.75*w),Math.ceil(.75*h))
    R.setRenderTarget(reflection)
    R.render(virtual,camera)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }

  return {
    warm() { guard('upload', () => draw(16,16)) },
    render(w: number, h: number, pose: Pose, v: Readonly<Record<string, Value>>, sync: Sync, music: MusicFrame) {
      track(camera,w/h,pose.uClock,pose.uWake,+v.orbit)
      dance.update(sync,music,pose,v)
      for (const { rig } of pair) rig.update(sync,music,pose,v)
      const raised = rise(traveller,pose.uClock,pose.uWake,bank.uDance.value,+v.reveal)
      returning(music.manualDrop,raised)
      if (bank.uDance.value>0) {
        traveller.updateMatrix()
        dance.contact(traveller.matrix)
      }
      const { uStrokes: ages, ...motion } = pose
      uStrokes.value = ages
      const inputs = { ...motion, uStroke: +v.stroke, uSnare: +v.snare, uFog: +v.fog }
      for (const [name,x] of Object.entries(inputs)) levels[name].value = x
      return guard('render', () => draw(w,h),target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        shadows.dispose()
        for (const { material } of pair) material.dispose()
        plate.dispose()
        noise.dispose()
        reflection.dispose()
        target.dispose()
      })
    },
  }
}
