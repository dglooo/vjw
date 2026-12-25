// ЗА КРОМКОЙ · Three.js r187 (MIT). A stationary perspective view with
// one instanced draw per crown size. Only the close boughs are out of focus.
import {
  DoubleSide, GLSL3, Mesh, PerspectiveCamera, RawShaderMaterial, Scene, WebGLRenderTarget,
} from 'three'
import { MODEL_SPIKE } from '../scenes/model'
import { RENDER_LIST, three } from './host'
import { ridgeWood } from './ridgeWood'
import vertexShader from './ridgeline.vert?raw'
import fragmentShader from './ridgeline.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK']

export function ridgeStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(2*Math.atan(.5)*180/Math.PI, 1, .4, 540)
  const wood = new Scene(), lens = new Scene()
  const { trees, ground, close } = ridgeWood(tile)
  const uWind = { value: 0 }, uClock = { value: 0 }
  const material = (defines: Record<string, number>) => new RawShaderMaterial({
    defines, vertexShader, fragmentShader, uniforms: { uWind, uClock }, glslVersion: GLSL3, side: DoubleSide,
  })
  const bark = material({ SPRUCE: 1 }), soil = material({}), shade = material({ CLOSE: 1 })
  const forest = new WebGLRenderTarget(16,16)
  const needles = new WebGLRenderTarget(16,16)
  wood.add(new Mesh(ground, soil), ...trees.map(g => new Mesh(g,bark)))
  lens.add(new Mesh(close, shade))
  for (const o of [...wood.children,...lens.children]) o.frustumCulled = false

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    camera.aspect = w/h
    camera.updateProjectionMatrix()
    forest.setSize(w,h)
    needles.setSize(Math.ceil(w*.5),Math.ceil(h*.5))
    R.setRenderTarget(forest)
    R.render(wood,camera)
    R.setRenderTarget(needles)
    R.render(lens,camera)
    return { uForest: texture(forest), uBoughs: texture(needles) }
  }

  return {
    warm() {
      guard('upload', () => draw(16,16))
    },
    render(w: number, h: number, clock: number, wind: number) {
      uWind.value = wind
      uClock.value = clock
      return guard('render', () => draw(w,h), forest.width === w && forest.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const g of [...trees,ground,close]) g.dispose()
        for (const m of [bark,soil,shade]) m.dispose()
        forest.dispose()
        needles.dispose()
      })
    },
  }
}
