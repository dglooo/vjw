// ВЫШЕ КРОН · Three.js r187 (MIT). Art by VeeJay Wizard / ImageGen,
// the unmodified, artist-approved 14-canopy study from the night walk.
import {
  BufferGeometry, DataTexture, DoubleSide, ExternalTexture, GLSL3, LinearFilter, Mesh,
  PerspectiveCamera, Points, RawShaderMaterial, RepeatWrapping, Scene, Texture, Vector4,
} from 'three'
import type { Value } from '../fx/types'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import type { Pose } from './bison/gait'
import clouds from './bison/cloud.glsl?raw'
import { bend, giant } from './canopy/giant'
import { grove, walk } from './canopy/grove'
import source from './canopy/14-canopy.png?url'
import bodyVertex from './canopy/giant.vert?raw'
import bodyFragment from './canopy/giant.frag?raw'
import oakVertex from './canopy/grove.vert?raw'
import oakFragment from './canopy/grove.frag?raw'
import windVertex from './canopy/wind.vert?raw'
import windFragment from './canopy/wind.frag?raw'

interface Portrait { xf: number[], video: WebGLTexture, mask: WebGLTexture }
let study: HTMLImageElement
export async function decodeCanopy() {
  study = new Image()
  study.src = source
  await study.decode()
}

const state = [...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D','unit3.TEXTURE_2D']
export function canopyStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl,MODEL_SPIKE)
  const camera = new PerspectiveCamera(32,1,10,12000), scene = new Scene()
  const target = fit(null,16,16,1)
  const art = new Texture(study)
  art.flipY = false
  art.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true
  const video = new ExternalTexture(), mask = new ExternalTexture(), xf = new Vector4()
  const uniforms: Record<string,{value: unknown}> = {
    uArt: { value: art }, uNoise: { value: noise },
    uCamera: { value: video }, uMask: { value: mask }, uFit: { value: xf },
  }
  function material(vertexShader: string, fragmentShader: string, defines = {}, transparent = false, depthWrite = true) {
    return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms,
      defines, transparent, depthWrite, side: DoubleSide, forceSinglePass: true })
  }
  const wood = (name: Parameters<typeof grove>[0]) => new Mesh(grove(name,tile),
    material(oakVertex,clouds+oakFragment,{ [name.toUpperCase()]: 1 },name!=='sky'))
  const air = (count: number) => {
    const g = new BufferGeometry()
    g.setDrawRange(0,count)
    return g
  }
  const wind = (defines = {}) => material(windVertex,clouds+windFragment,defines,true,false)
  const layers = [
    new Mesh(giant(tile),material(bodyVertex,bodyFragment,{},true)),
    wood('sky'), wood('wood'),
    // The translucent edge of a root must blend over the fog, not cut a
    // triangle out of it with its opaque depth buffer.
    new Points(air(tile ? 18 : 39),wind({ FOG: 1 })),
    wood('oak'), wood('roots'), wood('silk'),
    new Mesh(air(72*(tile ? 34 : 176)),wind({ LEAF: 1 })),
    new Points(air(tile ? 136 : 2120),wind()),
  ]
  layers.forEach((layer,i) => {
    layer.renderOrder = i
    layer.frustumCulled = false
    scene.add(layer)
  })

  function draw(w: number,h: number,p: Pose,v: Readonly<Record<string,Value>>,portrait: Portrait | null) {
    const { head,body,grip,gust } = bend(p,+v.stroke)
    walk(camera,w/h,p,+v.orbit)

    video.sourceTexture = portrait?.video ?? null
    mask.sourceTexture = portrait?.mask ?? null
    if (portrait) xf.fromArray(portrait.xf)
    else xf.set(0,0,0,0)
    const inputs = {
      ...p, uHead: head, uBody: body, uGrip: grip, uGust: gust, uSnare: +v.snare,
      uWind: +v.stroke, uHeight: h, uPortrait: portrait ? +v.portrait*(.39+.61*p.uOpen) : 0,
    }
    for (const [k,value] of Object.entries(inputs)) (uniforms[k] ??= { value }).value = value
    gl.bindVertexArray(null)
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }
  return {
    warm() {
      guard('upload', () => draw(16,16,{ uClock: 0, uOpen: 0, uWake: 0, uFlow: 0, uWave: 0,
        uPressure: 0,uFlutter: 0,uStrokes: new Float32Array(4).fill(2) }, { orbit: 1,stroke: 1,snare: 0 },null))
    },
    render(w: number,h: number,p: Pose,v: Readonly<Record<string,Value>>,portrait: Portrait | null) {
      return guard('render',() => draw(w,h,p,v,portrait),
        target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',() => {
        for (const layer of layers) {
          layer.geometry.dispose()
          layer.material.dispose()
        }
        video.sourceTexture = mask.sourceTexture = null
        for (const resource of [video,mask,art,noise,target]) resource.dispose()
      })
    },
  }
}
