// РУСЛО · procedural alpine forest and suspended current, Three.js r187 (MIT).
import {
  BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter, Mesh, PerspectiveCamera,
  PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Vector3, Vector4,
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

const state = [...RENDER_LIST,'VERTEX_ARRAY_BINDING','unit1.TEXTURE_2D']
const wood = `
precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
in vec3 position,normal;
in float kind;
out vec3 vP,vN;
flat out int vKind;
void main() {
  vP=position;
  vN=normal;
  vKind=int(kind);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

export function riverStage(gl:WebGL2RenderingContext,tile:boolean) {
  const {R,guard,texture}=three(gl,MODEL_SPIKE)
  const scene=new Scene(), camera=new PerspectiveCamera(53.13,16/9,.1,190)
  const target=fit(null,16,16,1)
  const noise=new DataTexture(noiseBytes(),256,256)
  noise.wrapS=noise.wrapT=RepeatWrapping
  noise.magFilter=noise.minFilter=LinearFilter
  noise.needsUpdate=true
  const flow=new Vector4(0,0,0,0), beat=new Vector4(0,0,0,0)
  const path=channel(), height={value:16}
  const pulses=kickFronts()
  const uniforms={
    uHeight:height,uNoise:{value:noise},uChannel:{value:path},uFlow:{value:flow},
    uBeat:{value:beat},uPulses:{value:pulses.positions},
    uStems:{value:stems.map(({centre:p,radius})=>new Vector3(p.x,p.z,radius))},
  }
  const common={glslVersion:GLSL3,side:DoubleSide,uniforms}
  const grove=new Mesh(pines(tile),new RawShaderMaterial({
    ...common,vertexShader:wood,fragmentShader:bark,
  }))
  const sheet=new Mesh(new PlaneGeometry(1,2,tile?180:655,tile?24:92),new RawShaderMaterial({
    ...common,vertexShader:current,fragmentShader:water,
  }))
  const drops=new BufferGeometry()
  drops.setDrawRange(0,tile?8500:84000)
  const spray=new Points(drops,new RawShaderMaterial({
    ...common,vertexShader:current,fragmentShader:foam,defines:{SPRAY:1},
    transparent:true,depthWrite:false,forceSinglePass:true,
  }))
  const objects=[grove,sheet,spray]
  sheet.renderOrder=-1
  for(const o of objects) o.frustumCulled=false
  scene.add(...objects)

  function draw(w:number,h:number) {
    gl.bindVertexArray(null)
    height.value=h
    camera.position.set(.077*Math.sin(.38*flow.x),.034*Math.sin(.51*flow.x),.116*Math.sin(.29*flow.x))
    camera.rotation.x=pitch
    camera.aspect=w/h
    camera.zoom=Math.min(1,camera.aspect*9/16)
    camera.updateProjectionMatrix()
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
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
        noise.dispose()
        path.dispose()
        target.dispose()
      })
    },
  }
}
