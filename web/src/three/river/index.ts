// РУСЛО · procedural alpine forest and suspended current, Three.js r187 (MIT).
import {
  BufferGeometry, CylinderGeometry, DataTexture, DoubleSide, FramebufferTexture, GLSL3,
  HalfFloatType, InstancedMesh, LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry,
  Points, RawShaderMaterial, RepeatWrapping, Scene, Vector4,
} from 'three'
import type { Density } from '../../scenes/density'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { channel, kickFronts, pitch, stems } from './course'
import { pines } from './pines'
import bark from './pines.frag?raw'
import current from './current.vert?raw'
import water from './current.frag?raw'
import foam from './spray.frag?raw'
import jets from './jets.frag?raw'

const state = [...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']
const wood = `
precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
in vec3 position,normal;
in float kind,grain;
out vec3 vP,vN;
out float vBark;
flat out int vKind;
void main() {
  vP=position;
  vN=normal;
  vBark=grain;
  vKind=int(kind);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

function snapshot(w:number,h:number) {
  const pixels=new FramebufferTexture(w,h)
  pixels.type=HalfFloatType
  pixels.magFilter=pixels.minFilter=LinearFilter
  return pixels
}

export function riverStage(gl:WebGL2RenderingContext,tile:boolean) {
  const {R,guard,texture}=three(gl,MODEL_SPIKE)
  const forest=new Scene(), scene=new Scene(), camera=new PerspectiveCamera(53.13,16/9,.1,190)
  const target=fit(null,16,16,1)
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.magFilter=noise.minFilter=LinearFilter
  noise.needsUpdate=true
  const flow=new Vector4(0,0,0,0), beat=new Vector4(0,0,0,0)
  const path=channel(), height={value:16}
  const pulses=kickFronts()
  const view={value:snapshot(16,16)}
  const uniforms={
    uHeight:height,uNoise:{value:noise},uChannel:{value:path},uFlow:{value:flow},
    uBeat:{value:beat},uPulses:{value:pulses.positions},
    uStems:{value:stems.map(({centre:p,radius})=>new Vector4(p.x,p.y,p.z,radius))},
    uForest:view,
  }
  const common={glslVersion:GLSL3,side:DoubleSide,uniforms}
  const grove=new Mesh(pines(tile),new RawShaderMaterial({
    ...common,vertexShader:wood,fragmentShader:bark,
  }))
  const sheet=new Mesh(new PlaneGeometry(1,2,tile?180:655,tile?24:92),new RawShaderMaterial({
    ...common,vertexShader:current,fragmentShader:water,
  }))
  const streams=new InstancedMesh(new CylinderGeometry(1,1,1,9,104,true),new RawShaderMaterial({
    ...common,vertexShader:current,fragmentShader:jets,defines:{JET:1},
  }),8)
  const drops=new BufferGeometry()
  drops.setDrawRange(0,tile?10900:131072)
  const spray=new Points(drops,new RawShaderMaterial({
    ...common,vertexShader:current,fragmentShader:foam,defines:{SPRAY:1},
    transparent:true,depthWrite:false,forceSinglePass:true,
  }))
  const objects=[grove,sheet,spray,streams]
  for(const o of objects) o.frustumCulled=false
  forest.add(grove)
  scene.add(sheet,spray,streams)

  function draw(w:number,h:number) {
    gl.bindVertexArray(null)
    height.value=h
    camera.position.set(.077*Math.sin(.38*flow.x),.034*Math.sin(.51*flow.x),.116*Math.sin(.29*flow.x))
    camera.rotation.x=pitch
    camera.aspect=w/h
    camera.zoom=Math.min(1,camera.aspect*9/16)
    camera.updateProjectionMatrix()
    if(target.width!==w || target.height!==h) {
      target.setSize(w,h)
      view.value.dispose()
      view.value=snapshot(w,h)
    }
    R.setRenderTarget(target)
    R.render(forest,camera)
    // Refract the live forest, retaining the original depth for the immersed trunks.
    R.copyFramebufferToTexture(view.value)
    const clear=R.autoClear
    try {
      R.autoClear=false
      R.render(scene,camera)
    } finally {
      R.autoClear=clear
    }
    return texture(target)
  }
  return {
    warm() { guard('upload',()=>draw(16,16)) },
    render(w:number,h:number,m:Density,dt:number,force:number) {
      pulses.advance(m.kick,dt,m.reset)
      const time=flow.x+dt*(.52+force*(.69*m.sub+.52*m.density+.59*m.reese))
      flow.set(time,force*m.sub,force*m.reese,force*m.mid)
      beat.set(force,force*m.snare,force*m.hats,force*m.density)
      return guard('render',()=>draw(w,h),target.width===w && target.height===h?state:undefined)
    },
    dispose() {
      guard('dispose',()=>{
        for(const o of objects) {
          o.geometry.dispose()
          o.material.dispose()
        }
        streams.dispose()
        view.value.dispose()
        noise.dispose()
        path.dispose()
        target.dispose()
      })
    },
  }
}
