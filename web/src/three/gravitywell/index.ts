import {
  DataTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter,
  Mesh, PerspectiveCamera, RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from '../host'
import { structure } from './structure'
import { rubble } from './rubble'
import { descent } from './descent'
import { people } from './people'
import vertexShader from './concrete.vert?raw'
import fragmentShader from './concrete.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING','blendEquation','BLEND']
type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>

export function gravitywellStage(gl:WebGL2RenderingContext) {
  const { R,guard,texture }=three(gl,MODEL_SPIKE)
  const scene=new Scene(), camera=new PerspectiveCamera(80,16/9,.1,75)
  const target=fit(null,16,16,4)
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.magFilter=LinearFilter
  noise.minFilter=LinearMipmapLinearFilter
  noise.generateMipmaps=noise.needsUpdate=true
  const uClock={value:0},uFall={value:0},uHat={value:0},uSnare={value:0}
  const frame=descent(),uOpen={value:0},uStride={value:0}
  const uniforms={uOpen,uStride,uNoise:{value:noise},uClock,uFall,uHat,uSnare}
  const shaft=new Mesh(structure(),new RawShaderMaterial({glslVersion:GLSL3,vertexShader,fragmentShader,uniforms}))
  const {mesh:stones,update}=rubble()
  const objects=[shaft,stones,...people(uClock,uStride)]
  scene.add(...objects)
  function draw(w:number,h:number) {
    gl.bindVertexArray(null)
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }
  return {
    warm(){ guard('upload',()=>draw(16,16)) },
    render(w:number,h:number,p:Pose,strength:number,snare:number) {
      const t=uClock.value=p.uClock, open=p.uOpen
      const {distance,stride,roll,kick}=frame(p,strength)
      uOpen.value=open
      uStride.value=stride
      uSnare.value=snare*strength
      uHat.value=p.uFlutter*strength
      uFall.value=distance
      camera.position.set(.34*Math.sin(.46*t)-1.61*open, .26*Math.sin(.53*t), -.52*Math.sin(.45*p.uFlow)-.156*kick-.35*open)
      camera.rotation.z=roll
      camera.aspect=w/h
      camera.updateProjectionMatrix()
      update(t,distance,open,kick,uSnare.value)
      return guard('render',()=>draw(w,h),target.width===w && target.height===h ? state : undefined)
    },
    dispose(){
      guard('dispose',()=>{
        for(const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        stones.dispose()
        target.dispose()
        noise.dispose()
      })
    },
  }
}
