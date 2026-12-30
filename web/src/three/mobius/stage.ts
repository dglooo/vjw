import {
  AdditiveBlending, BufferGeometry, DataTexture, Float32BufferAttribute, Points, DoubleSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Vector3,
} from 'three'
import { noiseBytes } from '../../scenes/echo'
import { smooth } from '../../scenes/flight'
import { MODEL_SPIKE } from '../../scenes/model'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from '../host'
import { frame,lap } from './line'
import { land } from './land'
import { needles } from './needles'
import { scree } from './scree'
import shale from './shale.vert?raw'
import { pines } from './pines'
import rock from './rock.vert?raw'
import skin from './rock.frag?raw'
import common from './common.glsl?raw'
import fall from './fall.vert?raw'
import mote from './fall.frag?raw'
import air from './mist.vert?raw'
import fog from './mist.frag?raw'
import distance from './distance.frag?raw'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const state=[...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']
function mist() {
  const g=new InstancedBufferGeometry().copy(new PlaneGeometry(2,2))
  let seed=107317
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const pos:number[]=[], zone:number[]=[]
  for(let i=0;i<390;i++) {
    const s=2*lap*(i+rnd())/390-14
    if(s<2 || s>2*lap-35) continue
    const small=s>lap-25 && s<lap+224
    const {at}=frame(s)
    const x=i%4 ? -5.4+rnd()*2 : 1+rnd()*3
    const h=small?1.9:1.7+5.4*rnd()
    const p=at(x,h)
    pos.push(p.x,p.y,p.z,(4.3+5.7*rnd())*(small?.52:1))
    zone.push(s,60*rnd(),small?.245:s>173 && s<236?.117:s>89 && s<175?.334:.261,0)
  }
  // Low cloud light behind the walker, then through the hanging forest.
  for(let i=0;i<74;i++) {
    const s=i<53?82+i*1.86:4+rnd()*14
    const p=frame(s).at(i<53?-4.7-rnd()*2.7:-2.9+rnd()*2,i<53?6+7*rnd():.6+2*rnd())
    pos.push(p.x,p.y,p.z,(i<53?9:3)+3*rnd())
    zone.push(s,60*rnd(),i<53?.164:.113,0)
  }
  for(let i=0;i<37;i++){
    const s=-4+rnd()*15
    const p=frame(s).at(-7.5-4.2*rnd(),2+9*rnd())
    pos.push(p.x,p.y,p.z,4.71+3.62*rnd())
    zone.push(s,60*rnd(),.17,0)
  }
  g.setAttribute('plume',new InstancedBufferAttribute(new Float32Array(pos),4))
  g.setAttribute('zone',new InstancedBufferAttribute(new Float32Array(zone),4))
  g.instanceCount=pos.length/4
  return g
}

function litter(tile:boolean){
  const g=new BufferGeometry()
  const pos:number[]=[], normal:number[]=[], station:number[]=[]
  let seed=115391
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<(tile?1800:11600);i++){
    const s=rnd()*2*lap-10
    const {at,n}=frame(s)
    const p=at((rnd()-.5)*12,1.5)
    pos.push(p.x,p.y,p.z)
    normal.push(n.x,n.y,n.z)
    station.push(s)
  }
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setAttribute('station',new Float32BufferAttribute(station,1))
  return g
}

export function mobiusStage(gl:WebGL2RenderingContext,tile:boolean) {
  const { R,guard,texture }=three(gl,MODEL_SPIKE)
  const scene=new Scene(), camera=new PerspectiveCamera(48.69,16/9,.09,290)
  const target=fit(null,16,16,1), turn=fit(null,16,16,1)
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.minFilter=noise.magFilter=LinearFilter
  noise.needsUpdate=true
  const mask=needles()
  const uniforms:Record<string,{value:unknown}>={uMask:{value:mask},uNoise:{value:noise},uLap:{value:lap}}
  const material=(vertexShader:string,frag:string,transparent=false)=>new RawShaderMaterial({
    glslVersion:GLSL3,side:DoubleSide,uniforms,vertexShader,fragmentShader:common+frag,transparent,
    ...(transparent?{blending:AdditiveBlending,depthWrite:false,forceSinglePass:true}:{}),
  })
  const fir=material('#define FIR\n'+rock,skin)
  const objects=[
    new Mesh(land(tile),material(rock,skin)),
    new Mesh(scree(tile),material(shale,skin)),
    new Mesh(pines(tile,true),fir),new Mesh(pines(tile),fir),
    new Mesh(new PlaneGeometry(2,2),material(
      'in vec3 position;void main(){gl_Position=vec4(position.xy,1.,1.);}',distance)),
    new Mesh(mist(),material(air,fog,true)),
    new Points(litter(tile),material(fall,mote,true)),
  ]
  for(const o of objects) o.frustumCulled=false
  scene.add(...objects)
  function view(rt:typeof target,w:number,h:number,p:Pose,force:number,snare:number,s:number,a:number) {
    gl.bindVertexArray(null)
    const t=p.uClock
    const here=frame(s), next=frame(s+8)
    camera.aspect=w/h
    const height=Math.max(941,1539/camera.aspect)
    const angle=360/Math.PI*Math.atan(.5*height/1001)
    camera.fov=angle+(65.69-angle)*a
    camera.updateProjectionMatrix()
    camera.position.set(.57*Math.sin(t*.47),.19*Math.sin(t*.72),.67*Math.cos(t*.38))
    const bank=.143*Math.sin(.116*s)+.121*Math.sin(.071*s)
    const x=-.35+.27*Math.sin(.19*s)
    camera.position.lerp(here.at(x,3.13+.086*Math.sin(2*t)),a)
    camera.up.set(0,1,0).lerp(here.n.addScaledVector(here.r,bank),a).normalize()
    const dir=next.at(0,3.45).sub(camera.position).normalize()
    camera.lookAt(new Vector3(0,0,-1).lerp(dir,a).add(camera.position))
    const values={uRes:[w,h],
      uClock:t,uFlow:p.uFlow,uOpen:a,uStroke:force,uBass:p.uPressure*force,
      uSnare:snare,uFlutter:p.uFlutter,uStrokes:p.uStrokes,uTravel:s*a,
    }
    for(const [key,v] of Object.entries(values)) (uniforms[key]??={value:0}).value=v
    rt.setSize(w,h)
    R.setRenderTarget(rt)
    R.render(scene,camera)
    return texture(rt)
  }
  // On release, match the vanishing point to the approach before pulling
  // back. Otherwise a long flight could take the return straight through rock.
  function draw(w:number,h:number,p:Pose,force:number,snare:number) {
    const s=p.uWave*23-13,a=p.uOpen
    const uFlight=s>-5?smooth((a-.48)/.49):0
    const ride=a+(1-a)*smooth((s+5)/7)
    if(uFlight===1) return {src:view(target,w,h,p,force,snare,s,ride)}
    const src=view(target,w,h,p,force,snare,Math.min(-5,s),a)
    if(!uFlight) return {src}
    const uRide=view(turn,Math.ceil(w*.67),Math.ceil(h*.67),p,force,snare,s,ride)
    return {src,uRide,uFlight}
  }
  return {
    warm(){ guard('upload',()=>draw(16,16,{
      uClock:0,uFlow:0,uOpen:0,uPressure:0,uFlutter:0,uStrokes:new Float32Array(4),uWave:0,uWake:0,
    },1,0)) },
    render(w:number,h:number,p:Pose,force:number,snare:number) {
      return guard('render',()=>draw(w,h,p,force,snare),target.width===w && target.height===h && p.uOpen%1===0 ? state : undefined)
    },
    dispose(){
      guard('dispose',()=>{
        for(const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        target.dispose()
        turn.dispose()
        noise.dispose()
        mask.dispose()
      })
    },
  }
}
