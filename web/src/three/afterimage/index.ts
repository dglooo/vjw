import {
  AdditiveBlending, BufferGeometry, DataTexture, InstancedBufferGeometry, DoubleSide, FloatType, GLSL3, LinearFilter,
  Mesh, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping,
  RGBAFormat, Scene, Vector2, Vector4, WebGLRenderTarget,
} from 'three'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import type { Density } from '../../scenes/density'
import { fit, RENDER_LIST, three } from '../host'
import { bones, dance, layers } from './motion'
import { costume } from './costume'
import { barkVertex, grove } from './grove'
import bark from './bark.frag?raw'
import skin from './dress.frag?raw'
import exposure from './exposure.glsl?raw'
import garment from './dress.vert?raw'
import thread from './ribbon.vert?raw'
import spray from './spray.vert?raw'
import shade from './shade.vert?raw'
import streak from './shade.frag?raw'

const dress=exposure+'\n'+garment
const state=[...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']
const mist=`
precision highp float;
uniform vec4 uMotion;
uniform sampler2D uNoise;
vec3 forest(vec2 p) {
  vec4 smoke=texture(uNoise,(p+vec2(54.*uMotion.x,0.))/39834.);
  vec4 cloud=texture(uNoise,(p+64.*smoke.rg)/15460.);
  vec4 grain=texture(uNoise,p/511.);
  float haze=.12+.61*cloud.r+.64*smoke.a+.28*grain.b;
  vec2 q=(p-vec2(836.,418.))/vec2(438.,262.);
  float light=exp2(-1.34*q.y*q.y-.8*q.x*q.x);
  vec3 tint=mix(vec3(1.,.024,.066),vec3(.03,.29,1.),smoothstep(759.,985.,p.x));
  float halo=exp2(-.000035*pow(abs(p.y-509.),2.));
  return vec3(.009,.006,.014)+haze*tint*(light*.44+.031*halo);
}`
const sky=mist+`
in vec2 vP;
out vec4 frag;
void main(){frag=vec4(forest(vP),0.);}`

export function afterimageStage(gl:WebGL2RenderingContext,tile:boolean) {
  const {R,guard,texture}=three(gl,MODEL_SPIKE)
  const scene=new Scene(), camera=new PerspectiveCamera()
  const target=fit(null,16,16,tile?1:4)
  const rig=dance()
  const poses=new DataTexture(rig.poses,bones,2*layers+1,RGBAFormat,FloatType)
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.magFilter=noise.minFilter=LinearFilter
  noise.needsUpdate=true
  const size=new Vector2(), motion=new Vector4(0,0,0,0), beat=new Vector4(0,0,0,0)
  const pixel={value:1}
  const uniforms={
    uSize:{value:size},uMotion:{value:motion},uBeat:{value:beat},uPixel:pixel,
    uPose:{value:poses},uNoise:{value:noise},uFeet:{value:rig.feet},
  }
  const common={glslVersion:GLSL3,side:DoubleSide,uniforms}
  const additive={transparent:true,premultipliedAlpha:true,depthWrite:false,forceSinglePass:true,blending:AdditiveBlending}
  const air=new Mesh(new PlaneGeometry(2,2),new RawShaderMaterial({...common,
    vertexShader:`in vec3 position; out vec2 vP; uniform vec2 uSize;
      void main() {
        vP=vec2(836.,470.5)+position.xy*uSize*vec2(.5,-.5);
        gl_Position=vec4(position.xy,.995,1.);
      }`,fragmentShader:sky,
  }))
  const trees=new Mesh(grove(),new RawShaderMaterial({
    ...common,vertexShader:barkVertex,fragmentShader:mist+'\n'+bark,
  }))
  const figure=new Mesh(costume(false,tile),new RawShaderMaterial({
    ...common,vertexShader:dress,fragmentShader:skin,
  }))
  // Resolve each time sample to a closed silhouette before exposure. A
  // translucent surface alone would show the concealed far shoulder and jaw.
  const proofs=new Scene(), atlas=new WebGLRenderTarget(tile?768:2048,tile?432:1152)
  const mask=new Mesh(costume(true),new RawShaderMaterial({
    ...common,vertexShader:dress,fragmentShader:skin,defines:{EXPOSURE:1,COUNT:layers},
  }))
  mask.frustumCulled=false
  proofs.add(mask)
  const planes=new InstancedBufferGeometry().copy(new PlaneGeometry(1,1,92,12))
  planes.instanceCount=12
  const trails=new Mesh(planes,new RawShaderMaterial({
    ...common,...additive,vertexShader:exposure+'\n'+shade,fragmentShader:streak,
    uniforms:{...uniforms,uAtlas:{value:atlas.texture}},
  }))
  const fibers=new InstancedBufferGeometry(), indices:number[]=[]
  const segs=tile?43:127
  for(let i=0;i<segs*2;i+=2) indices.push(i,i+1,i+2,i+1,i+2,i+3)
  fibers.setIndex(indices)
  fibers.instanceCount=tile?88:348
  const ribbons=new Mesh(fibers,new RawShaderMaterial({
    ...common,...additive,vertexShader:exposure+'\n'+thread,defines:{COUNT:layers,SEGS:segs},
    fragmentShader:`precision highp float; in vec3 vCol; out vec4 frag;
      void main(){frag=vec4(vCol,0.);}`,
  }))
  const drops=new BufferGeometry()
  drops.setDrawRange(0,tile?3800:41500)
  const sparks=new Points(drops,new RawShaderMaterial({
    ...common,...additive,vertexShader:spray,
    fragmentShader:`precision highp float; in vec3 vCol; out vec4 frag;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        frag=vec4(vCol*(1.-smoothstep(.08,1.,dot(p,p))),0.);
      }`,
  }))
  const objects=[air,trees,figure,trails,ribbons,sparks]
  for(const obj of objects) obj.frustumCulled=false
  scene.add(...objects)
  function draw(w:number,h:number) {
    gl.bindVertexArray(null)
    const dy=Math.max(941,1520*h/w)
    size.set(dy*w/h,dy)
    pixel.value=h/dy
    poses.needsUpdate=true
    target.setSize(w,h)
    R.setRenderTarget(atlas)
    R.render(proofs,camera)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return {uSrc:texture(target),uTime:motion.y,uSize:[size.x,size.y],uFeet:rig.feet}
  }
  return {
    warm() { guard('upload',()=>draw(16,16)) },
    render(w:number,h:number,m:Density,dt:number,force:number) {
      const p=rig.advance(m,dt,force)
      motion.set(p.clock,p.wind,p.bass,0)
      beat.set(p.kick,p.snare,p.hats,0)
      return guard('render',()=>draw(w,h),target.width===w && target.height===h?state:undefined)
    },
    dispose() {
      guard('dispose',()=>{
        for(const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        atlas.dispose()
        mask.geometry.dispose()
        mask.material.dispose()
        noise.dispose()
        poses.dispose()
        target.dispose()
      })
    },
  }
}
