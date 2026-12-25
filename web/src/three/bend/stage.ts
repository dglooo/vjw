// ИЗЛОМ · Three.js r187 (MIT). Original procedural staging of the approved
// composition in scratchpad/crimson-forest-25/REFERENCES.md §21.
import {
  AdditiveBlending, BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter,
  Mesh, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { ripple, solo, type Pose } from './wave'
import { hill, lens, line } from './hill'
import { figure } from './figure'
import bark from './hill.frag?raw'
import timber from './hill.vert?raw'
import skin from './figure.frag?raw'
import dress from './figure.vert?raw'
import water from './rain.frag?raw'
import drift from './rain.vert?raw'

const state = [...RENDER_LIST,'VERTEX_ARRAY_BINDING']

const air = `
precision highp float;
uniform sampler2D uNoise;
uniform vec2 uRes;
uniform float uFlow,uFog;
out vec4 frag;
void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 p=uv*vec2(1.,.61);
  vec4 cloud=texture(uNoise,.024*p+vec2(-.00027,.00014)*uFlow);
  vec4 smoke=texture(uNoise,.061*p+.008*cloud.gb+vec2(.00036,0.)*uFlow);
  vec4 mist=texture(uNoise,.235*p+.006*smoke.ar);
  float sky=.91+.105*uv.x-.08*uv.y;
  float haze=.17*cloud.b+.094*smoke.g+.051*mist.r;
  frag=vec4(sky+uFog*(haze-.167),0.,0.,1.);
}`

export function bendStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture }=three(gl,MODEL_SPIKE)
  const scene=new Scene(), camera=new PerspectiveCamera(35,16/9,.1,80)
  const target=fit(null,16,16,1), wave=ripple()
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.minFilter=noise.magFilter=LinearFilter
  noise.needsUpdate=true
  const uRes={value:[16,16]}
  const floats=['uClock','uFlow','uFlutter','uPressure','uStroke','uSnare','uFog']
  const levels=Object.fromEntries(floats.map(k=>[k,{value:0}]))
  const uniforms={...levels,uRes,uNoise:{value:noise}}
  const common={glslVersion:GLSL3,side:DoubleSide,uniforms}
  const body=figure(tile)
  const dancers=line.map(({x,y,d,yaw},i)=>{
    const rig=solo(i), uBody={value:0}
    const mat=new RawShaderMaterial({
      ...common,vertexShader:dress,fragmentShader:skin,
      uniforms:{ ...uniforms, uBody, uLead:{value:i}, uBones:{value:rig.bones} },
    })
    const mesh=new Mesh(body,mat)
    mesh.rotation.y=yaw+.053*Math.cos(i*3.36)
    mesh.position.set(x,y,-d)
    mesh.frustumCulled=false
    scene.add(mesh)
    return { rig,mat,uBody }
  })
  const {g,roots}=hill(tile)
  const arches=new Float32Array(8)
  const grove=new Mesh(g,new RawShaderMaterial({
    ...common,vertexShader:timber,fragmentShader:bark,
    uniforms:{ ...uniforms, uRoots:{value:roots}, uArches:{value:arches} },
  }))
  const sky=new Mesh(new PlaneGeometry(2,2),new RawShaderMaterial({
    ...common,vertexShader:'in vec3 position; void main(){gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:air,depthWrite:false,
  }))
  sky.renderOrder=2
  const drops=new BufferGeometry()
  drops.setDrawRange(0,tile?1100:25300)
  const rain=new Points(drops,new RawShaderMaterial({
    ...common,vertexShader:drift,fragmentShader:water,
    transparent:true,premultipliedAlpha:true,blending:AdditiveBlending,depthWrite:false,
  }))
  const objects=[grove,sky,rain]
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
    warm() { guard('upload',()=>draw(16,16)) },
    render(w:number,h:number,p:Pose,v:Readonly<Record<string,Value>>,bpm:number,release:boolean) {
      const t=p.uClock
      const { amount, beat }=wave(t,p.uOpen,bpm,+v.wave,release)
      camera.aspect=w/h
      camera.fov=360/Math.PI*Math.atan(.5*941/lens*Math.max(1,1.67/camera.aspect))
      const x=.052*Math.sin(.46*t)+.02*Math.sin(.35*p.uFlow)
      camera.position.set(x*+v.orbit,.012*Math.sin(.71*t)*+v.orbit,
        (.069*Math.sin(.353*t)+.079*p.uWake)*+v.orbit)
      camera.updateProjectionMatrix()
      const levelsNow=[t,p.uFlow,p.uFlutter,p.uPressure,+v.stroke,+v.snare,+v.fog]
      for(let i=0;i<floats.length;i++) levels[floats[i]].value=levelsNow[i]
      for(const [i,{rig,uBody}] of dancers.entries()) {
        uBody.value=amount[i]*+v.bow
        rig.update(p,beat,uBody.value,+v.stroke,+v.snare)
      }
      for(let i=0;i<arches.length;i++) {
        const swing=Math.sin(Math.PI*.25*(beat-2)-i*.67)
        const arc=.963+.057*swing+.025*p.uPressure*+v.stroke
        arches[i]=amount[i+5]*+v.arch*arc
      }
      return guard('render',()=>draw(w,h),target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',()=>{
        for(const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        body.dispose()
        for(const {mat} of dancers) mat.dispose()
        target.dispose()
        noise.dispose()
      })
    },
  }
}
