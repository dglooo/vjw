// ШОВ · original procedural scene. Three.js r187 (MIT).
import {
  AdditiveBlending, BufferGeometry, DataTexture, DoubleSide,
  GLSL3, LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial,
  RepeatWrapping, Scene,
} from 'three'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from '../host'
import { forest, frame } from './forest'
import { cordage } from './cordage'
import wood from './wood.vert?raw'
import surface from './wood.frag?raw'
import stitch from './stitch.vert?raw'
import fibre from './stitch.frag?raw'
import shower from './shower.vert?raw'
import spray from './shower.frag?raw'
import air from './mist.glsl?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>

export function sutureStage(gl:WebGL2RenderingContext, tile:boolean) {
  const { R,guard,texture }=three(gl,MODEL_SPIKE)
  const scene=new Scene(), camera=new PerspectiveCamera(49,16/9,.1,85)
  const target=fit(null,16,16,tile ? 1 : 4)
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.minFilter=noise.magFilter=LinearFilter
  noise.needsUpdate=true
  const uRes={value:[16,16]}, uStrokes={value:new Float32Array(4)}
  const floats=['uClock','uFlow','uOpen','uPressure','uFlutter','uStroke','uSnare','uWave']
  const levels=Object.fromEntries(floats.map(k=>[k,{value:0}]))
  const uniforms={...levels,uRes,uStrokes,uNoise:{value:noise}}
  const common={glslVersion:GLSL3,side:DoubleSide,uniforms}
  const trees=new Mesh(forest(tile),new RawShaderMaterial({
    ...common,vertexShader:wood,fragmentShader:air+surface,
  }))
  const ropes=new Mesh(cordage(tile),new RawShaderMaterial({
    ...common,vertexShader:stitch,fragmentShader:fibre,
  }))
  const sky=new Mesh(new PlaneGeometry(2,2),new RawShaderMaterial({
    ...common,vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:air+'void main(){frag=vec4(mist(),0.,0.,1.);}',depthWrite:false,
  }))
  sky.renderOrder=1
  const drops=new BufferGeometry()
  drops.setDrawRange(0,tile ? 3000 : 28500)
  const rain=new Points(drops,new RawShaderMaterial({
    ...common,vertexShader:shower,fragmentShader:spray,
    transparent:true,premultipliedAlpha:true,blending:AdditiveBlending,depthWrite:false,
  }))

  const objects=[trees,ropes,sky,rain]
  for(const o of objects) o.frustumCulled=false
  scene.add(...objects)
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
    warm(){ guard('upload',()=>draw(16,16)) },
    render(w:number,h:number,p:Pose,strength:number,snare:number) {
      const t=p.uClock
      frame(camera,w/h,t,p.uOpen)
      uStrokes.value=p.uStrokes
      const values=[t,p.uFlow,p.uOpen,p.uPressure,p.uFlutter,strength,snare,p.uWave]
      for(let i=0;i<floats.length;i++) levels[floats[i]].value=values[i]
      return guard('render',()=>draw(w,h),target.width===w && target.height===h ? state : undefined)
    },
    dispose(){
      guard('dispose',()=>{
        for(const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        target.dispose()
        noise.dispose()
      })
    },
  }
}
