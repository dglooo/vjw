import {
  DoubleSide, GLSL3, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, Scene, Vector4,
} from 'three'
import type { Density } from '../../scenes/density'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { skate } from './motion'
import vertexShader from './skin.vert?raw'
import finish from './lacquer.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const shadow = `
precision highp float;
in vec3 p;
in float chart;
out vec4 frag;
void main() { if(chart<.13) discard; frag=vec4(.5+.08*p.z); }`

export function hypnosisStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new OrthographicCamera()
  const target = fit(null, 16, 16, 1)
  const n = tile ? 320 : 1280
  const depth = fit(null, n, n, 1)
  const flow = new Vector4(), ride = new Vector4()
  const uniforms = { flow: { value: flow }, ride: { value: ride }, shade: { value: depth.texture } }
  const common = { glslVersion: GLSL3, side: DoubleSide, vertexShader, uniforms }
  const coat = new RawShaderMaterial({ ...common, fragmentShader: finish })
  const cast = new RawShaderMaterial({ ...common, defines: { CAST: 1 }, fragmentShader: shadow })
  const parts = [[360, 336], [400, 20], [360, 20], [96, 64]].map(([u, v], id) => {
    const geometry = new PlaneGeometry(1, 1, tile ? u / 2 : u, tile ? v / 2 : v)
    geometry.translate(0, 0, id)
    const mesh = new Mesh(geometry, coat)
    mesh.frustumCulled = false
    scene.add(mesh)
    return geometry
  })
  const advance = skate()

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    ride.w = w / h
    target.setSize(w, h)
    scene.overrideMaterial = cast
    R.setRenderTarget(depth)
    R.render(scene, camera)
    scene.overrideMaterial = null
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, m: Density, dt: number, rate: number, force: number) {
      const a = advance(m, dt, rate, force)
      flow.set(a.time, a.spin, a.tension, a.snap)
      ride.set(a.x, a.hop, a.hats, w / h)
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const g of parts) g.dispose()
        cast.dispose()
        coat.dispose()
        target.dispose()
        depth.dispose()
      })
    },
  }
}
