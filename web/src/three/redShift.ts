// VeeJay Wizard · Red Shift on the shared Three.js r187 (MIT) renderer.
import {
  BackSide, BufferGeometry, DataTexture, ExternalTexture, FrontSide, GLSL3, Group, LinearFilter,
  Mesh, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Vector3, Vector4,
} from 'three'
import { tesseractPose } from '../scenes/blackBoxTesseract'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { frame, mill, place, type Pose } from './redShift/mill'
import part from './redShift/part.vert?raw'
import steel from './redShift/steel.frag?raw'
import glass from './redShift/glass.frag?raw'
import flecks from './redShift/flecks.vert?raw'
import air from './redShift/air.frag?raw'

interface Feed { video: WebGLTexture, xf: number[] }
const rest = { uOpen: 0, uSpark: 0, uDrift: 0, uStroke: 0, uWidth: 1, uDust: 1, uCrop: 1 }
const state = [...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']
export function redStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(32,1,.05,15)
  const target = fit(null,16,16,1)
  const video = new ExternalTexture(), xf = new Vector4()
  const noise = new DataTexture(noiseBytes(256,1733),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true

  const core = new Group()
  const shared: Record<string,{ value: unknown }> = {
    uCore: { value: core.position }, uNoise: { value: noise },
    uVideo: { value: video }, uXf: { value: xf }, uScale: { value: 0 },
    ...Object.fromEntries(Object.entries(rest).map(([name,value]) => [name,{ value }])),
  }
  function material(vertexShader: string, fragmentShader: string, uniforms = {}, options = {}) {
    return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader,
      uniforms: { ...shared,...uniforms }, ...options })
  }
  const pose = tesseractPose(true)(0,0,0,1,1)
  const plates = Array.from({ length: 16 },(_,i) => {
    const extent = new Vector3().fromArray(pose.uExtent,3*i)
    const rest = new Vector3().fromArray(pose.uRest,3*i)
    return new Mesh(mill(extent,i),material(part,steel,{ uExtent: { value: extent }, uRest: { value: rest } }))
  })

  // Back faces first, then the little box, then each successive entrance pane.
  const shells = [.205,.324,.443,pose.uExtent[48]].map(h => mill(new Vector3(h,h,h),16))
  const panes = [3,2,1,0,1,2,3].map((k,i) => {
    const pane = new Mesh(shells[k],material(part,glass,{ uLayer: { value: k }, uBack: { value: i < 3 } },
      { transparent: true, side: i < 3 ? BackSide : FrontSide }))
    pane.renderOrder = i+1
    core.add(pane)
    return pane
  })
  const background = new Mesh(new PlaneGeometry(2,2),material(flecks,air,{},
    { defines: { CHAMBER: 1 }, depthWrite: false }))
  background.frustumCulled = false
  background.renderOrder = -1
  const points = new BufferGeometry()
  points.setDrawRange(0,tile ? 550 : 4900)
  const dust = new Points(points,material(flecks,air,{}, { transparent: true, depthWrite: false }))
  dust.frustumCulled = false
  dust.renderOrder = 8
  scene.add(background,...plates,core,dust)

  function draw(w: number,h: number,p: Pose,inputs: typeof rest,feed: Feed | null) {
    frame(camera,w,h,p.uView,inputs.uOpen)
    plates.forEach((mesh,i) => place(mesh,p,i))
    place(core,p,16)
    video.sourceTexture = feed?.video ?? null
    if (feed) xf.fromArray(feed.xf)
    else xf.set(0,0,0,0)
    panes.forEach((mesh,i) => { mesh.visible = !feed || i === panes.length-1 })
    for (const [name,value] of Object.entries(inputs)) shared[name].value = value
    shared.uScale.value = Math.min(h,w*.93)*p.uView[1]
    dust.visible = inputs.uDust > 0
    gl.bindVertexArray(null)
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }
  return {
    warm() { guard('upload',() => draw(16,16,pose,rest,null)) },
    render(w: number,h: number,p: Pose,inputs: typeof rest,feed: Feed | null) {
      return guard('render',() => draw(w,h,p,inputs,feed),
        target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose',() => {
        for (const mesh of [...plates,background,dust]) {
          mesh.geometry.dispose()
          mesh.material.dispose()
        }
        for (const pane of panes) pane.material.dispose()
        for (const shell of shells) shell.dispose()
        video.sourceTexture = null
        for (const item of [video,noise,target]) item.dispose()
      })
    },
  }
}
