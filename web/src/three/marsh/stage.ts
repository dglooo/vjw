// ТОПЬ · Three.js r187 (MIT). Original, unmodified ImageGen projection
// from scratchpad/crimson-forest-25/REFERENCES.md §19, 2026-12-25.
import {
  AdditiveBlending, BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter,
  Mesh, PerspectiveCamera, Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../../fx/types'
import type { MusicFrame } from '../../scenes/musicTail'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { ascent } from '../bison/gait'
import { bank, bearing, eye, lens, pool, portrait, reeds, woods, type Pose } from './terrain'
import plateUrl from './19-marsh.png'
import vertex from './scene.vert?raw'
import skin from './skin.frag?raw'
import pines from './woods.frag?raw'
import water from './pool.frag?raw'
import fern from './bank.frag?raw'
import gust from './rain.vert?raw'
import glint from './rain.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']

export async function loadMarsh() {
  const image = new Image()
  image.src = plateUrl
  await image.decode()
  return (gl: WebGL2RenderingContext, tile: boolean) => stage(gl,tile,image)
}

function stage(gl: WebGL2RenderingContext, tile: boolean, image: HTMLImageElement) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(23,16/9,28,9700)
  const target = fit(null,16,16,1), reflection = fit(null,8,8,1)
  const plate = new Texture(image)
  plate.flipY = false
  plate.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true

  const uMirror = { value: 1 }, uRes = { value: [16,16] }
  const uStrokes = { value: new Float32Array(4).fill(2) }
  const floats = ['uClock','uFlow','uFlutter','uPressure','uStroke','uRain','uFog','uSnare','uRunoff','uWide']
  const levels = Object.fromEntries(floats.map(k => [k,{ value: 0 }]))
  const uniforms = {
    ...levels, uRes, uStrokes, uMirror,
    uPlate: { value: plate }, uNoise: { value: noise }, uReflection: { value: reflection.texture },
  }
  const common = { glslVersion: GLSL3, side: DoubleSide, vertexShader: vertex, uniforms }
  const head = new Mesh(portrait(tile),new RawShaderMaterial({ ...common, fragmentShader: skin }))
  const forest = new Mesh(woods(tile),new RawShaderMaterial({ ...common, fragmentShader: pines }))
  const bog = new Mesh(pool(tile),new RawShaderMaterial({ ...common, fragmentShader: water }))
  const grass = new Mesh(reeds(tile),new RawShaderMaterial({
    ...common, fragmentShader: fern, defines: { RUSHES: 1 },
  }))
  const moss = new Mesh(bank(),new RawShaderMaterial({
    ...common, fragmentShader: fern, transparent: true, depthWrite: false, forceSinglePass: true,
  }))
  const particles = new BufferGeometry()
  particles.setDrawRange(0,tile ? 430 : 6200)
  const rain = new Points(particles,new RawShaderMaterial({
    ...common, vertexShader: gust, fragmentShader: glint, transparent: true,
    blending: AdditiveBlending, premultipliedAlpha: true, depthWrite: false,
  }))
  const objects = [head,forest,bog,grass,moss,rain]
  objects.forEach((o,i) => {
    o.frustumCulled = false
    o.renderOrder = i
    scene.add(o)
  })
  const progress = ascent()
  head.matrixAutoUpdate = false
  head.layers.enable(1)
  forest.layers.enable(1)
  camera.position.y = eye

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    uRes.value[0] = w
    uRes.value[1] = h
    target.setSize(w,h)
    const scale = tile ? .5 : .74
    reflection.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
    // Reflect actual world geometry about y=0 before shading the wet surface.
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
      const phase = progress(time,music.now,p.uOpen,+v.riseSeconds,+v.reveal,music.manualDrop)
      const { uClock, uFlow, uFlutter, uPressure } = p
      head.matrix.copy(bearing(p,phase))
      head.matrixWorldNeedsUpdate = true
      uStrokes.value = p.uStrokes
      const inputs = {
        uClock, uFlow, uFlutter, uPressure, uStroke: +v.stroke, uRain: +v.rain, uFog: +v.fog, uSnare: +v.snare,
        uRunoff: p.uOpen*(.19+.88*Math.sin(Math.PI*phase)),
        uWide: Math.min(1,Math.max(0,5*w/h-9)),
      }
      for (const [name,x] of Object.entries(inputs)) levels[name].value = x

      const travel = +v.orbit
      camera.aspect = w/h
      const height = Math.max(803,Math.min(932,1672/camera.aspect),1440/camera.aspect)
      camera.fov = 360/Math.PI*Math.atan(.5*height/lens)
      camera.updateProjectionMatrix()
      camera.projectionMatrix.elements[9] = Math.max(0,924/height-1)
      camera.position.set(
        travel*(8*Math.sin(.277*uClock)+2*Math.sin(.471*uFlow)),
        eye+travel*(1.8*Math.sin(.51*uClock)-1.3*uPressure),
        travel*(9*Math.sin(.254*uClock)-7*phase),
      )
      camera.lookAt(0,eye,-3500)
      return guard('render',() => draw(w,h),target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',() => {
        for (const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        plate.dispose()
        noise.dispose()
        reflection.dispose()
        target.dispose()
      })
    },
  }
}
