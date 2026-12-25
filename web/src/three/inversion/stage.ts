// ИЗНАНКА · Three.js r187 (MIT). Materials from the unmodified ImageGen
// study in scratchpad/crimson-forest-25/REFERENCES.md §22, 2026-12-25.
import {
  BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter, Mesh,
  PerspectiveCamera, Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import type { MusicFrame } from '../../scenes/musicTail'
import { fit, RENDER_LIST, three } from '../host'
import { dancer, lens, passage, track, type Pose } from './motion'
import { figure } from './figure'
import { pines, terrain, trunk } from './ravine'
import plateUrl from './22-inversion.png'
import body from './figure.vert?raw'
import cloth from './figure.frag?raw'
import rock from './terrain.vert?raw'
import land from './terrain.frag?raw'
import boughs from './pine.vert?raw'
import needles from './pine.frag?raw'
import gravity from './weather.vert?raw'
import streak from './weather.frag?raw'

const state = [...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']

export async function loadInversion() {
  const image = new Image()
  image.src = plateUrl
  await image.decode()
  return (gl: WebGL2RenderingContext, tile: boolean) => stage(gl,tile,image)
}

function stage(gl: WebGL2RenderingContext, tile: boolean, image: HTMLImageElement) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(28,16/9,35,10800)
  camera.position.z = lens
  const target = fit(null,16,16,1)
  const plate = new Texture(image)
  plate.flipY = false
  plate.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true

  const uRes = { value: [16,16] }, uStrokes = { value: new Float32Array(4).fill(2) }
  const names = ['uClock','uFlow','uPressure','uWind','uFlutter','uTurn','uRoll',
    'uRain','uWater','uFog','uSnare','uStroke']
  const values = Object.fromEntries(names.map(k=>[k,{ value: 0 }]))
  const uniforms = { ...values, uRes, uStrokes, uPlate: { value: plate }, uNoise: { value: noise } }
  const common = { glslVersion: GLSL3, side: DoubleSide, uniforms }
  const ground = { ...common, vertexShader: rock, fragmentShader: land }
  const progress = passage()
  const pair = [1,-1].map(bank=>{
    const rig = dancer(bank<0)
    const person = new Mesh(figure(bank<0,tile),new RawShaderMaterial({
      ...common, vertexShader: body, fragmentShader: cloth,
      uniforms: { ...uniforms, uBank: { value: bank }, uBones: { value: rig.bones } },
    }))
    const shelf = new Mesh(terrain(bank,tile),new RawShaderMaterial({ ...ground,defines:{ CLIFF:1 } }))
    scene.add(person,shelf)
    return rig
  })
  const oldPine = new Mesh(trunk(),new RawShaderMaterial({ ...ground,defines:{ TRUNK:1 } }))
  const conifers = new Mesh(pines(tile),new RawShaderMaterial({
    ...common,vertexShader:boughs,fragmentShader:needles,
  }))
  const sky = new Mesh(terrain(0,tile),new RawShaderMaterial(ground))
  scene.add(oldPine,conifers,sky)
  for (const dust of [true,false]) {
    const particles = new BufferGeometry()
    particles.setDrawRange(0,tile ? 540 : dust ? 5740 : 9400)
    scene.add(new Points(particles,new RawShaderMaterial({
      ...common,vertexShader:gravity,fragmentShader:streak,defines:dust ? { DUST:1 } : {},
      transparent:true,depthWrite:false,forceSinglePass:true,
    })))
  }
  for (const [i,o] of scene.children.entries()) {
    o.frustumCulled=false
    o.renderOrder=i
  }

  function draw(w:number,h:number) {
    gl.bindVertexArray(null)
    uRes.value[0]=w
    uRes.value[1]=h
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }
  return {
    warm() { guard('upload',()=>draw(16,16)) },
    render(w:number,h:number,p:Pose,v:Readonly<Record<string,Value>>,time:number,music:MusicFrame) {
      const {reach, roll, rain} = progress(time,music,p,+v.rollSeconds,+v.reveal)
      const { uClock, uFlow, uFlutter, uPressure }=p
      const stroke=+v.stroke
      const kick=Math.exp(-Math.min(...p.uStrokes)*6.7)
      const moving=Math.sin(roll*Math.PI)
      const inputs={
        uClock,uFlow,uFlutter,uPressure,uStroke:stroke,uRain:+v.rain,uWater:rain,
        uWind:stroke*(.33*kick+.82*uPressure),uRoll:Math.PI*roll,uTurn:moving,
        uFog:+v.fog,uSnare:+v.snare,
      }
      for (const [name,x] of Object.entries(inputs)) values[name].value=x
      uStrokes.value=p.uStrokes
      for (const rig of pair) rig.update(p,reach,stroke)
      track(camera,w/h,p,reach,roll,+v.orbit)
      return guard('render',()=>draw(w,h),target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',()=>{
        for (const o of scene.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        noise.dispose()
        plate.dispose()
        target.dispose()
      })
    },
  }
}
