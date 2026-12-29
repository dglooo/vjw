import { CylinderGeometry, Mesh, SphereGeometry, Vector3, GLSL3, CustomBlending, MinEquation, DoubleSide, RawShaderMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function people(clock: {value:number}, stride:{value:number}) {
  const pieces = []
  const ball=(x:number,y:number,z:number,w:number,h:number,l:number)=>
    new SphereGeometry(1,16,10).scale(w,h,l).translate(x,y,z)
  const coat=(y:number,h:number,top:number,hem:number)=>
    new CylinderGeometry(top,hem,h,18).scale(1,1,.65).translate(0,y,0)
  pieces.push(ball(0,1.705,.043,.109,.142,.123), ball(0,1.68,.128,.073,.069,.057),
    coat(1.567,.162,.084,.097), coat(1.519,.092,.163,.172), ball(0,1.422,0,.267,.118,.148),
    coat(1.239,.402,.255,.19), coat(.785,.571,.186,.319))
  for (const k of [-1,1]) {
    pieces.push(
      new CylinderGeometry(.085,.064,.35,12).rotateZ(k*.147).translate(k*.245,1.26,0),
      new CylinderGeometry(.069,.054,.289,12).rotateZ(k*.118).translate(k*.287,.963,.013),
      ball(.304*k,.785,.022,.044,.089,.052),
      new CylinderGeometry(.108,.079,.46,12).translate(.108*k,.674,0),
      new CylinderGeometry(.084,.066,.42,12).translate(.111*k,.278,0),
      ball(.113*k,.072,.062,.076,.072,.159))
  }
  const geometry=mergeGeometries(pieces)
  const shadow={value:new Vector3()}
  const material=new RawShaderMaterial({
    uniforms:{clock,shadow,stride,walking:{value:false},ink:{value:new Vector3(.003,.004,.005)}},glslVersion:GLSL3,side:DoubleSide,
    vertexShader:`
      uniform mat4 modelViewMatrix,projectionMatrix;
      uniform float clock, stride;
      uniform bool walking;
      uniform vec3 shadow;
      in vec3 position;
      void main(){
        vec3 p=position;
        float k=sign(p.x);
        float phase=mod(stride+step(0.,k),2.);
        float swing=clamp(phase-1.,0.,1.);
        float lift=sin(swing*3.14159);
        // The supporting foot follows one tread. The free foot clears
        // the next riser and lands on the returning flight.
        float stepZ=.51*(.5-phase+2.*smoothstep(0.,1.,swing));
        if(walking){
          float leg=1.-smoothstep(.13,.76,p.y);
          p.z+=stepZ*leg;
          p.y+=(.195*lift-.337255*stepZ)*leg;
          if(abs(p.x)>.21 && p.y<1.55)
            p.z-=.64*stepZ*(1.55-p.y);
          p.y+=.024*cos(6.283*stride)*smoothstep(.2,.93,p.y);
        } else {
          p.z+=k*.21*(1.-smoothstep(.08,.74,p.y));
        }
        p.x+=.019*sin(clock)*p.y;
        p.z+=.03*cos(1.15*clock)*p.y;
        if(shadow.y<-.5){
          p.xz+=shadow.xz*p.y;
          p.y=walking?.081-.337255*p.z:0.;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:'precision highp float; uniform vec3 ink;out vec4 frag;void main(){frag=vec4(ink,1.);}',
  })
  function pair(x:number,y:number,z:number,angle:number,turn:number,sx:number,sz:number,ink:number[]){
    const coat=angle===0?material.clone():material
    coat.uniforms.clock=clock
    coat.uniforms.stride=stride
    coat.uniforms.walking.value=angle===0
    const figure=new Mesh(geometry,coat)
    figure.position.set(x,y,z)
    figure.rotation.set(0,turn,angle,'ZXY')
    const pool=figure.clone()
    pool.material=coat.clone()
    pool.material.uniforms.clock=clock
    pool.material.uniforms.stride=stride
    pool.material.uniforms.shadow.value.set(sx,-1,sz)
    pool.material.uniforms.ink.value.fromArray(ink)
    pool.material.blending=CustomBlending
    pool.material.blendEquation=MinEquation
    pool.material.transparent=true
    pool.material.depthWrite=false
    pool.translateY(.005)
    pool.frustumCulled=false
    return [figure,pool]
  }
  return [
    ...pair(2.05,-4,-8.325,0,0,-.32,1.38,[.103,.054,.043]),
    ...pair(-8,.14,-9.09,-Math.PI*.5,1.42,-.68,1.29,[.012,.168,.15]),
    ...pair(.89,7.34,-11.78,Math.PI,.26,-1.64,-.05,[.227,.085,.03]),
  ]
}
