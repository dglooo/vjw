// С ДРУГОЙ СТОРОНЫ · Three.js r187 (MIT). Approved ImageGen texture,
// scratchpad/woodwalk-25/15-return.png (REFERENCES.md §15, 2026-12-25).
import {
  AdditiveBlending, BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter, Mesh,
  PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { actor } from './actor'
import { floor, gesture, track, type Pose } from './motion'
import plateUrl from './15-return.png'
import move from './actor.vert?raw'
import surface from './actor.frag?raw'
import terrain from './woods.vert?raw'
import forest from './woods.frag?raw'
import rain from './rain.vert?raw'
import streak from './rain.frag?raw'

const state = [...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']

export async function loadFarSide() {
  const image = new Image()
  image.src = plateUrl
  await image.decode()
  return (gl: WebGL2RenderingContext, tile: boolean) => stage(gl,tile,image)
}

function stage(gl: WebGL2RenderingContext, tile: boolean, image: HTMLImageElement) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(40,16/9,32,7500)
  const target = fit(null,16,16,1)
  const shadow = fit(null,tile ? 128 : 640,tile ? 96 : 448,1)
  const plate = new Texture(image)
  plate.flipY = false
  plate.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true
  const uCast = { value: 0 }, uRes = { value: [16,16] }, uSun = { value: [-.26,.53] }
  const keys = ['uClock','uFlow','uSwing','uStep','uWind','uForce','uFlutter','uSnare','uRain','uHaze']
  const values = Object.fromEntries(keys.map(name => [name,{value:0}]))
  const uniforms = { ...values,uCast,uRes,uSun,uPlate:{value:plate},uNoise:{value:noise},uShadow:{value:shadow.texture} }
  const common = { glslVersion: GLSL3, side: DoubleSide, uniforms }
  const pose = actor(scene,new RawShaderMaterial({ ...common,vertexShader:move,fragmentShader:surface }))
  const planes = [
    new PlaneGeometry(860,1000).translate(846,466,0),
    new PlaneGeometry(2850,1220,128,48).translate(836,470,0),
    new PlaneGeometry(3500,3580).rotateX(-Math.PI/2).translate(0,floor,-950),
  ]
  for (const [value,geometry] of planes.entries()) {
    const mesh = new Mesh(geometry,new RawShaderMaterial({
      ...common,vertexShader:terrain,fragmentShader:forest,uniforms:{...uniforms,uLayer:{value}},
    }))
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  const drops = new BufferGeometry()
  drops.setDrawRange(0,tile ? 400 : 6980)
  const rainMesh = new Points(drops,new RawShaderMaterial({
    ...common,vertexShader:rain,fragmentShader:streak,transparent:true,
    depthWrite:false,premultipliedAlpha:true,blending:AdditiveBlending,
  }))
  rainMesh.frustumCulled = false
  scene.add(rainMesh)

  function draw(w: number, h: number, g: ReturnType<typeof gesture>, orbit: number) {
    gl.bindVertexArray(null)
    target.setSize(w,h)
    uRes.value[0] = w
    uRes.value[1] = h
    track(camera,w/h,g,orbit)
    uSun.value[0] = -.265+.39*g.shadow+.013*Math.sin(g.flow)
    uSun.value[1] = .52-.214*g.swing
    uCast.value = 1
    camera.layers.set(1)
    pose(g,true)
    R.setRenderTarget(shadow)
    R.render(scene,camera)
    uCast.value = 0
    camera.layers.set(0)
    pose(g,false)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }

  return {
    warm() {
      const idle = gesture({ uOpen:0,uClock:0,uFlow:0,uWake:0,uPressure:0,
        uWave:0,uFlutter:0,uStrokes:new Float32Array(4).fill(2) },1,0)
      guard('upload',() => draw(16,16,idle,1))
    },
    render(w: number, h: number, p: Pose, v: Readonly<Record<string,Value>>) {
      const g = gesture(p,+v.stroke,+v.snare)
      const inputs = { uClock:g.t,uFlow:g.flow,uWind:g.wind,uSwing:g.swing,uStep:g.step,uForce:g.force,
        uFlutter:p.uFlutter,uSnare:+v.snare,uRain:+v.rain,uHaze:+v.haze }
      for (const [key,x] of Object.entries(inputs)) values[key].value = x
      return guard('render',() => draw(w,h,g,+v.orbit),target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',() => {
        const materials = new Set<InstanceType<typeof RawShaderMaterial>>()
        for (const o of scene.children) {
          o.geometry.dispose()
          materials.add(o.material)
        }
        for (const m of materials) m.dispose()
        shadow.dispose()
        target.dispose()
        noise.dispose()
        plate.dispose()
      })
    },
  }
}
