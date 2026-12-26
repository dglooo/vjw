// ЛЕС СМОТРИТ · Three.js r187 (MIT), unmodified original ImageGen study
// scratchpad/crimson-forest-25/REFERENCES.md §23, 2026-12-25.
import {
  BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter, Mesh, PerspectiveCamera,
  Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../../fx/types'
import type { MusicFrame } from '../../scenes/musicTail'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { distance, forest, roots, stream } from './grove'
import { dolly, track, type Pose } from './track'
import url from './23-profile.png'
import vertex from './grove.vert?raw'
import wood from './wood.frag?raw'
import mist from './distance.frag?raw'
import water from './stream.frag?raw'
import fall from './rain.vert?raw'
import bead from './rain.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']

export async function loadForestProfile() {
  const image = new Image()
  image.src = url
  await image.decode()
  return (gl: WebGL2RenderingContext, tile: boolean) => stage(gl,tile,image)
}

function stage(gl: WebGL2RenderingContext, tile: boolean, image: HTMLImageElement) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(28,16/9,23,10500)
  const target = fit(null,16,16,1), reflection = fit(null,8,8,1)
  const plate = new Texture(image)
  plate.flipY = false
  plate.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true

  const uMirror = { value: 1 }, uRes = { value: [16,16] }
  const uStrokes = { value: new Float32Array(4).fill(2) }
  const floats = ['uClock','uFlow','uFlutter','uPressure','uStroke','uRain','uFog','uSnare']
  const levels = Object.fromEntries(floats.map(k => [k,{ value: 0 }]))
  const uniforms = {
    ...levels, uRes, uStrokes, uMirror,
    uPlate: { value: plate }, uNoise: { value: noise }, uReflection: { value: reflection.texture },
  }
  const common = { glslVersion: GLSL3, side: DoubleSide, vertexShader: vertex, uniforms }
  const sky = new Mesh(distance(tile),new RawShaderMaterial({ ...common, fragmentShader: mist }))
  const bark = new RawShaderMaterial({ ...common, fragmentShader: wood })
  const pines = new Mesh(forest(tile),bark), mud = new Mesh(roots(tile),bark)
  const pool = new Mesh(stream(tile),new RawShaderMaterial({ ...common, fragmentShader: water }))
  const drops = new BufferGeometry()
  drops.setDrawRange(0,tile ? 520 : 9380)
  const rain = new Points(drops,new RawShaderMaterial({
    ...common, vertexShader: fall, fragmentShader: bead, transparent: true, depthWrite: false,
  }))
  const objects = [pines,mud,sky,pool,rain]
  objects.forEach((o,i) => {
    o.frustumCulled = false
    o.renderOrder = i
    scene.add(o)
  })
  for (const o of [pines,mud,sky]) o.layers.enable(1)
  const progress = dolly()

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    uRes.value[0] = w
    uRes.value[1] = h
    target.setSize(w,h)
    const scale = tile ? .5 : .75
    reflection.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
    camera.layers.set(1)
    uMirror.value = -1
    R.setRenderTarget(reflection)
    R.render(scene,camera)
    camera.layers.set(0)
    uMirror.value = 1
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }

  return {
    warm() { guard('upload', () => draw(16,16)) },
    render(w: number, h: number, p: Pose, v: Readonly<Record<string, Value>>, time: number, music: MusicFrame) {
      const phase = progress(time,music.now,p.uOpen,+v.slideSeconds,+v.cycleSeconds,+v.reveal,music.manualDrop)
      track(camera,w/h,phase,+v.orbit,p)
      const { uClock, uFlow, uPressure, uFlutter } = p
      uStrokes.value = p.uStrokes
      const inputs = {
        uClock, uFlow, uPressure, uFlutter, uStroke: +v.stroke, uRain: +v.rain, uFog: +v.fog, uSnare: +v.snare,
      }
      for (const [name,x] of Object.entries(inputs)) levels[name].value = x
      return guard('render',() => draw(w,h),target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',() => {
        for (const o of objects) o.geometry.dispose()
        for (const o of [pines,sky,pool,rain]) o.material.dispose()
        noise.dispose()
        plate.dispose()
        reflection.dispose()
        target.dispose()
      })
    },
  }
}
