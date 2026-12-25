// Технокуб · Three.js r187 (MIT) on the shared WebGL2 context.
import {
  AdditiveBlending, BufferGeometry, DoubleSide, GLSL3, LineSegments, Mesh,
  PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, Scene,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { machinery } from './hardware'
import { frameCube } from './camera'
import light from './light.glsl?raw'
import machined from './steel.vert?raw'
import steel from './steel.frag?raw'
import lattice from './lattice.vert?raw'
import diodes from './lattice.frag?raw'
import plane from './laser.vert?raw'
import laser from './laser.frag?raw'

type Pose = { clock: number, flow: number, open: number, spark: number }
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
export function technoStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const camera = new PerspectiveCamera(42,1,.25,14), scene = new Scene()
  const target = fit(null,16,16,1)
  const limit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    ...gl.getParameter(gl.MAX_VIEWPORT_DIMS))
  const names = ['uClock','uFlow','uOpen','uSpark','uLens','uBass','uKick','uHats','uHaze','uLaser','uSlice','uRadius']
  const uniforms = Object.fromEntries(names.map(key => [key,{ value: 0 }]))
  const metal = new RawShaderMaterial({ glslVersion: GLSL3, uniforms, vertexShader: machined, fragmentShader: light+steel })
  const { parts,rotors,move } = machinery(metal)
  const glow = {
    glslVersion: GLSL3, transparent: true, depthWrite: false,
    blending: AdditiveBlending, premultipliedAlpha: true,
  }
  const beam = new Mesh(new PlaneGeometry(10,10),new RawShaderMaterial({
    ...glow, uniforms, vertexShader: plane, fragmentShader: light+laser,
    side: DoubleSide, forceSinglePass: true,
  }))
  const layers = [17*17*24,17*17*13,92*18*3,tile ? 340 : 2470].map((n,i) => {
    const g = new BufferGeometry()
    g.setDrawRange(0,n)
    const material = new RawShaderMaterial({
      ...glow, uniforms: { ...uniforms,uRole: { value: i },uHub: { value: rotors[0].position } },
      vertexShader: light+lattice, fragmentShader: diodes,
    })
    return i===0 ? new LineSegments(g,material) : new Points(g,material)
  })
  const objects = [...parts,beam,...layers]
  for (const o of objects) o.frustumCulled = false
  scene.add(...objects)

  function draw(w: number, h: number, { clock,flow,open,spark }: Pose, v: Readonly<Record<string,Value>>) {
    const focal = frameCube(camera,w/h,clock,open,+v.orbit)
    move(clock,flow,open,+v.bass,+v.kick)
    const inputs = {
      uClock: clock, uFlow: flow, uOpen: open, uSpark: spark, uLens: h*focal,
      uSlice: .49*Math.sin(.72*flow+.26*clock), uBass: +v.bass, uKick: +v.kick,
      uHats: +v.hats, uHaze: +v.haze, uLaser: +v.laser, uRadius: rotors[0].scale.x,
    }
    for (const [key,value] of Object.entries(inputs)) uniforms[key].value = value
    beam.visible = open>0 && +v.laser>0
    gl.bindVertexArray(null)
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
    const { render, memory, programs } = R.info
    MODEL_SPIKE.info = {
      calls: render.calls, triangles: render.triangles,
      textures: memory.textures, geometries: memory.geometries, programs: programs.length,
    }
    return texture(target)
  }

  return {
    warm() {
      guard('upload', () => draw(16,16,{ clock: 0,flow: 0,open: 1,spark: 0 },
        { bass: 0, kick: 0, hats: 0, laser: 1, haze: 1, orbit: 1 }))
    },
    render(w: number, h: number, p: Pose, v: Readonly<Record<string,Value>>) {
      // Let bloom's linear combine resolve the fine steel edges at output size.
      const scale = tile ? 1 : Math.max(1,Math.min(1.25,Math.min(2400,limit)/w,Math.min(1350,limit)/h))
      w = Math.round(w*scale)
      h = Math.round(h*scale)
      return guard('render', () => draw(w,h,p,v),target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',() => {
        for (const o of parts) o.dispose()
        for (const g of new Set(objects.map(o => o.geometry))) g.dispose()
        for (const m of new Set(objects.map(o => o.material))) m.dispose()
        target.dispose()
      })
    },
  }
}
