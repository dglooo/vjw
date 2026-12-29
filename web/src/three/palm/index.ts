// НА ЛАДОНИ · Three r187 (MIT). The approved ImageGen study supplies the
// rock albedo. The landscape, silhouettes and joint motion are 3D.
import {
  BufferGeometry, DataTexture, DoubleSide, GLSL3, IcosahedronGeometry, InstancedBufferGeometry,
  LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../../fx/types'
import type { MusicFrame } from '../../scenes/musicTail'
import { noiseBytes } from '../../scenes/echo'
import { smooth } from '../../scenes/flight'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { type Pose, ascent, distance } from '../bison/gait'
import clouds from '../bison/cloud.glsl?raw'
import { basalt, knuckle, endJoint } from './basalt'
import { grove } from './grove'
import { trail } from './trail'
import falls from './falls.glsl?raw'
import pebble from './pebble.vert?raw'
import facet from './pebble.frag?raw'
import scree from './scree.vert?raw'
import shards from './scree.frag?raw'
import cascade from './cascade.vert?raw'
import water from './cascade.frag?raw'
import trees from './fir.vert?raw'
import fir from './fir.frag?raw'
import mist from './mist.frag?raw'
import source from './stone.png?url'
import lift from './lift.glsl?raw'
import stone from './stone.frag?raw'
import sky from './sky.frag?raw'

const terrain=lift+`
in vec3 position,normal,skin;
in vec2 uv;
out vec2 vUv;
out vec3 vPos,vN;
void main() {
    vPos=lift(position,skin);
    float angle=tilt(1.-uRise);
    if(skin.x>.5) angle+=bend(skin.x,1.-uRise)*(skin.y+.71*skin.z);
    vN=vec3(turn(angle)*normal.xy,normal.z);
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vPos,1.);
}`
const valley=`
precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
in vec3 position;
out vec2 vUv;
void main() {
    vUv=vec2(836.,470.5)+position.xy*vec2(1.,-1.)/(1.-position.z/2600.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

let study: HTMLImageElement
export async function decodePalm() {
  study=new Image()
  study.src=source
  await study.decode()
}

const state=[...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']
export function palmStage(gl: WebGL2RenderingContext,tile: boolean) {
  const { R, guard, texture }=three(gl,MODEL_SPIKE)
  const camera=new PerspectiveCamera(32,1,10,12000), scene=new Scene()
  const target=fit(null,16,16,1)
  const art=new Texture(study)
  art.flipY=false
  art.needsUpdate=true
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.magFilter=noise.minFilter=LinearFilter
  noise.needsUpdate=true
  const uniforms: Record<string,{ value: unknown }> = {
    uArt:{ value:art }, uNoise:{ value:noise },
    uKnuckle:{ value:knuckle }, uEnd:{ value:endJoint },
  }
  const material=(vertexShader:string, fragmentShader:string, transparent=false) =>
    new RawShaderMaterial({glslVersion:GLSL3,vertexShader,fragmentShader,uniforms,
      transparent,side:DoubleSide,depthWrite:!transparent,forceSinglePass:true})
  const progress=ascent(), trace=trail()
  const rock=new InstancedBufferGeometry().copy(new IcosahedronGeometry(1))
  rock.instanceCount=tile?64:248
  const dust=new BufferGeometry()
  dust.setDrawRange(0,tile?5700:29000)
  const air=(z:number,frag:string,blend=true) =>
    new Mesh(new PlaneGeometry(12000,6600).translate(0,0,z),material(valley,clouds+frag,blend))
  const layers=[
    new Mesh(basalt(tile),material(terrain,clouds+stone)),
    new Mesh(grove(tile),material(lift+trees,clouds+fir)),
    new Mesh(rock,material(lift+falls+pebble,facet)),
    air(-2600,sky,false),
    air(-534,mist),
    new Mesh(new PlaneGeometry(2,1,tile?16:39,tile?38:91),material(lift+falls+cascade,clouds+water,true)),
    new Points(dust,material(lift+falls+scree,shards,true)),
    air(570,'\n#define NEAR\n'+mist),
  ]
  layers.forEach((layer,i)=>{
    layer.renderOrder=i
    layer.frustumCulled=false
    scene.add(layer)
  })

  function draw(w:number,h:number,p:Pose,force:number,snare=0,reset=false) {
    camera.aspect=w/h
    const height=976*Math.max(1,1.59/camera.aspect)
    camera.fov=360/Math.PI*Math.atan(.5*height/distance)
    camera.updateProjectionMatrix()
    const t=p.uClock,rise=smooth(p.uWake)
    camera.position.set(49*Math.sin(.31*t)+17*Math.sin(.54*p.uFlow),
      24*Math.sin(.33*t),distance-16*Math.sin(.447*t)+51*(1-rise))
    camera.lookAt(0,0,0)
    const inputs={
      ...trace(t,rise,reset),uStrokes:p.uStrokes,uForce:force,uSnare:snare*force,
      uHeight:h,uClock:t,uRise:rise,uFlow:p.uFlow,uWind:p.uFlutter*force,
      uBass:p.uPressure*force,uSlip:Math.exp(-8*Math.min(...p.uStrokes))*force,
    }
    for(const [k,value] of Object.entries(inputs)) (uniforms[k]??={ value }).value=value
    gl.bindVertexArray(null)
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }
  return {
    warm() {
      guard('upload',()=>draw(16,16,{uClock:0,uOpen:0,uWake:0,uFlow:0,uWave:0,
        uPressure:0,uFlutter:0,uStrokes:new Float32Array(4).fill(2)},1))
    },
    render(w:number,h:number,p:Pose,v:Readonly<Record<string, Value>>,time:number,music:MusicFrame) {
      const pose={...p,uWake:progress(time,music.now,p.uOpen,+v.riseSeconds,+v.reveal,music.manualDrop)}
      return guard('render',()=>draw(w,h,pose,+v.stroke,+v.snare,music.manualDrop?.reset),
        target.width===w && target.height===h?state:undefined)
    },
    dispose() {
      guard('dispose',()=>{
        for(const layer of layers) {
          layer.geometry.dispose()
          layer.material.dispose()
        }
        art.dispose()
        noise.dispose()
        target.dispose()
      })
    },
  }
}
