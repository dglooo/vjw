// Alter Ego · VeeJay Wizard. Silver point rows and violet comb lines on one 3D loft.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { cam, camPts, pts, video } from '../camera/camera'
import * as users from '../camera/users'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { alterEgoBind, alterTurn } from './alterEgoMotion'
import { bust } from './echoSkinBust'
import { echoMotion, facePose } from './echoSkinMotion'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { HASH } from './points'

const PROJECTION = `
uniform vec2 uRes;
uniform float uTurn,uTime,uBass,uHats;
uniform vec4 uPose[4];
vec2 project(vec2 p) { return 2.*p*min(uRes.y/.886,uRes.x/1.42)/uRes; }
vec2 anchor(float right) {
  float dx=mix(.144*uTurn,-.303*uTurn*uTurn,right);
  return vec2((right*2.-1.)*(.585+dx-.009*uBass),.128);
}
float bell(float x) { return exp(-x*x); }`

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 pos;
layout(location=1) in vec4 norm;
out vec3 model,normal;
out float tone;
flat out float right;
${PROJECTION}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  int side=min(gl_InstanceID,1);
  right=float(side);
  float hand=1.-2.*right, turn=right*uTurn;
  float mirror=gl_InstanceID==2 ? -1. : 1.;
  vec4 a=uPose[side*2], b=uPose[side*2+1];
  float yaw=mix(.126+.12*a.x,1.570796+.052*a.x,turn);
  float tilt=(.07*a.y+.011*sin(uTime*1.8+right)+.023*uBass)*(1.-.66*turn);
  mat2 swivel=rot(yaw), nod=rot(tilt);
  model=pos.xyz;
  vec3 p=pos.xyz, n=normalize(norm.xyz);
  tone=norm.w;
  float face=smoothstep(.1,.31,p.x);
  float chin=face*(1.-smoothstep(-.31,-.246,p.y));
  p.y-=chin*(.033*a.z+.012*uBass);
  p.z*=1.+face*.1*b.x*bell((p.y+.25)/.06);
  p.x-=.057*bell((p.y+.56)/.088);
  p.y-=.082*(1.-smoothstep(-.7,-.47,p.y));
  p.z*=mirror;
  n.z*=mirror;
  p.xz=swivel*p.xz;
  n.xz=swivel*n.xz;
  p.xy=nod*p.xy;
  n.xy=nod*n.xy;
  normal=n;
  vec2 center=anchor(right)+vec2(.012*b.z,.036*b.w);
  vec2 uv=center+vec2(hand,1.)*p.xy;
  gl_Position=vec4(project(uv),-.63*p.z,1.);
}`

const FS = `#version 300 es
precision highp float;
in vec3 model,normal;
in float tone;
flat in float right;
uniform float uTurn,uTime,uSpark;
out vec4 color;
float bell(float x){return exp(-x*x);}
float random(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
// Grains stay fixed in surface space. At a grazing angle integrate the rows.
float grains(vec2 q) {
  vec2 i=floor(q);
  float h=random(i);
  vec2 v=fract(q)-.5+.48*(vec2(h,random(i+71.))-.5);
  float aa=min(1.,.55*length(fwidth(q)));
  float r=length(v);
  float dotInk=1.-smoothstep(.156-.34*aa,.22+.42*aa,r);
  return .018+mix(dotInk*(.19+2.8*h*h),.21,smoothstep(.42,1.,aa));
}
float hair(float q){
  float aa=fwidth(q);
  float ridge=1.-smoothstep(.0,.18+min(.23,aa*.32),abs(fract(q)-.5));
  return mix(ridge,.215,smoothstep(.25,.78,aa));
}
// The almond opens over a shaded globe and reveals radial iris fibres.
vec3 eye(vec2 q,vec3 skin){
  float x=q.x/.094, y=q.y-.014*x;
  float open=smoothstep(.59,.96,uTurn);
  float lid=(1.-x*x)*open;
  float d=max(y-.036*lid,-y-.027*lid);
  float rim=bell(d/.003)*smoothstep(0.,.32,lid);
  vec2 v=vec2(q.x,y+.014*x)/.031;
  float r=length(v);
  float a=atan(v.y,v.x+.00001);
  float rays=.74+.18*sin(49.*a+9.*r)+.22*cos(83.*a-r*4.)+.13*sin(157.*a);
  float iris=(.26+1.27*bell((r-.59)/.265))*rays*smoothstep(.29,.4,r)*(1.-smoothstep(.81,1.,r));
  vec3 sclera=vec3(.24,.17,.38)*bell(x*1.68)*(1.-smoothstep(-.023,.002,d));
  vec3 pupil=mix(sclera,vec3(.017,.009,.037),1.-smoothstep(.9,1.1,r));
  vec3 glass=pupil+vec3(.83,.66,1.78)*iris*(1.-.7*smoothstep(.16,.95,v.y));
  glass+=vec3(3.2)*bell(length(v-vec2(.09,.21))/.119);
  glass+=vec3(.65,.46,.91)*bell(length(v+vec2(.46,.5))/.074);
  return mix(skin+rim*vec3(.29,.14,.54),glass,open*(1.-smoothstep(-.001,.001,d)));
}
void main(){
  if(right>.5 && model.z<0.) discard;
  vec3 n=normalize(normal);
  float x=model.x, y=model.y, a=abs(model.z);
  float front=smoothstep(.016,.23,x);
  float cheek=bell((a-.202)/.09)*bell((y+.085)/.079)*front;
  float brow=bell((y-.091-.024*bell((a-.19)/.085))/.032)*front;
  float eyeY=y-.011-.14*(a-.15)-.011*pow(abs((a-.15)/.09),2.);
  float socket=bell(eyeY/.058)*bell((a-.15)/.106)*front;
  float mouth=bell((y+.252)/.061)*bell(a/.13)*front;
  float edge=pow(1.-clamp(n.z,0.,1.),3.);
  float key=max(dot(n,normalize(vec3(.63,.86,.19))),0.);
  float spec=pow(max(dot(n,normalize(vec3(.59,.69,.57))),0.),13.);
  float light=(.108+.68*key+1.74*spec+1.35*edge+.41*brow+.23*cheek);
  light*=max(.0,tone)*(1.-.48*socket);
  light*=.38+.62*smoothstep(-.56,-.391,y);
  light*=.73+.27*front;
  // A concha hollow and two nested folds in the profile.
  vec2 ear=vec2((x+.088+.18*y)/.081,(y+.048)/.123);
  float helix=length(ear*vec2(1.-.22*ear.y,1.));
  float fold=bell((helix-.9)/.078)+.56*bell((length(ear+vec2(.18,.09))-.61)/.064);
  light=mix(light,light*.15+fold*.98,1.-smoothstep(.88,1.16,helix));
  float arc=a+.62*(.4-x);
  float flow=y+.31*x-.033*sin(8.*x+3.*y)+.09*cheek-.029*brow;
  flow+=.041*socket+.015*mouth-.032*bell((x-.44)/.066)*bell((y+.095)/.084);
  float phase=21.*arc+12.*y-.79*uTime;
  flow+=.005*sin(phase)+.002*sin(3.1*phase+.47*uTime);
  vec3 rgb;
  if(right<.5){
    vec2 grain=vec2((x-.59*a+.027*sin(16.*y+4.*x))*164.,flow*153.);
    float glint=grains(grain)+.37*grains(grain*1.51+38.41);
    rgb=vec3(.81,.85,1.)*light*glint*(1.46+.64*uSpark);
  }else{
    float comb=flow-.12*arc;
    comb+=.012*sin(36.*comb+7.*x+.31*uTime)+.0012*sin(221.*flow-11.*x);
    float fine=hair(274.*comb)+.57*hair(424.*comb+.53*sin(phase));
    float sheen=.29+.71*pow(.5+.5*sin(91.*comb+3.*sin(phase*.34)),2.);
    float weave=.063+.34*hair(86.*comb)+fine*(.43+1.24*sheen);
    float ink=light*weave*(1.18+.49*uSpark);
    vec3 violet=mix(vec3(.342,.111,.73),vec3(.824,.657,1.21),smoothstep(.25,1.82,ink));
    rgb=ink*violet;
    if(front>.87 && abs(a-.15)<.102 && abs(y-.011)<.069)
      rgb=eye(vec2(a-.15,y-.011),rgb);
  }
  color=vec4(rgb,1.);
}`

const TRAIL_VS = `#version 300 es
precision highp float;
${HASH}
${PROJECTION}
uniform float uSpark;
out vec3 ink;
void main(){
  uint id=uint(gl_InstanceID);
  float r=hash(id), k=hash(id+431u), h=hash(id+1216u);
  float u=float(gl_VertexID)/59.;
  float fan=floor(r*11.)/11.;
  float w=fan+.047*(k-.5);
  float phase=fan*44.+h*.46;
  float stream=uTime*1.72+phase;
  float spread=.37*uTurn+.16*uBass;
  float wave=sin(6.*u-stream)*(.047+.047*uTurn)+.011*sin(16.*u-stream*1.25);
  float bend=sin(phase)*spread+.29*(fan-.38)+.055*uHats;
  vec2 p=anchor(1.)+vec2(mix(.05,.2,uTurn)+u*(1.08-.25*r),w*.85-.52+wave+u*bend);
  p.y+=.048*sin(phase+u*12.-stream*.46)*u+.12*u*(k-.5);
  float gleam=.18+.82*bell((fract(u*.94-.21*uTime+h)-.5)/.084);
  ink=vec3(.33,.131,.63)*(.17+.91*pow(h,4.))*gleam;
  ink*=(1.+.61*uSpark)*(1.-smoothstep(.49,1.,u))*min(1.,uRes.y/870.);
  gl_Position=vec4(project(p),.91,1.);
}`

const DUST_VS = `#version 300 es
precision highp float;
${HASH}
${PROJECTION}
uniform float uSpark;
out vec3 ink;
void main(){
  uint id=uint(gl_VertexID);
  float h=hash(id),r=hash(id+1216u),k=hash(id+13u);
  float u=fract(k+(.091+.091*h)*uTime+.65*uTurn);
  float drift=.031*sin(6.*u+2.*uTime+71.*r);
  vec2 p=anchor(0.)+vec2(.281+u*(.41+.29*uTurn),r-.65+drift+.029*uHats*h);
  gl_Position=vec4(project(p),.038,1.);
  ink=vec3(.72,.79,1.3)*(.03+1.6*pow(h,7.))*sin(3.14159*u)*(1.+uSpark);
  gl_PointSize=max(1.4,uRes.y/480.*(1.+h));
}`

const FX_FS = `#version 300 es
precision highp float;
in vec3 ink;
out vec4 color;
void main(){color=vec4(ink,1.);}`

// Echo Skin stores an open half-loft with additional disconnected lash and ear
// points. Mirror the positive half across the nose for a seamless frontal view.
const meshes = new Map<boolean,{ data: Float32Array, index: Uint16Array }>()
function surface(tile: boolean){
  const cached = meshes.get(tile)
  if (cached) return cached
  const data = bust(tile), cols = tile ? 40 : 122
  let rows = 0
  while (data[rows*cols*8+3] === 0) rows++
  const index = new Uint16Array((rows-1)*(cols-1)*6)
  let j=0
  for (let i=0; i<rows*cols; i++) {
    // Remove the every-fourth-meridian accent from the original point cloud.
    if (!tile) data[8*i+7] /= (i%cols+1)%4 === 0 ? 1.64 : .78
    if ((i+1)%cols && i<(rows-1)*cols) {
      index.set([i,i+1,i+cols,i+cols,i+1,i+cols+1],j)
      j+=6
    }
  }
  const mesh = { data, index }
  meshes.set(tile, mesh)
  return mesh
}

const STATE = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'DEPTH_TEST', 'RENDERBUFFER_BINDING']

export const alterEgo: NativeDef = {
  id: 'native/alter-ego', name: 'Alter Ego', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['camera','face','portrait','particles','3d'],
  inputs: [
    { name: 'rate', label: 'turn speed', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'hold', label: 'hold (beats)', type: 'float', min: 8, max: 16, default: 12 },
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'follow', label: 'face response', type: 'float', min: 0, max: 1, default: 1 },
    ...Object.keys(alterEgoBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
  ],
  bind: alterEgoBind, flash: ['snare'],
  create(gl, size) {
    const face = program(VS,FS), trails = program(TRAIL_VS,FX_FS), dust = program(DUST_VS,FX_FS)
    const composite = fullscreenProgram(COMPOSITE_FS), linear = fullscreenProgram(LINEAR_FS)
    const light = renderTarget(true), bloom = createBloom(gl)
    const depth = gl.createRenderbuffer()
    const motion = echoMotion(), turn = alterTurn()
    const release = users.usePoints(size ? 0 : users.FACE)
    const { data,index } = surface(!!size)
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(), triangles = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
    for (let i=0; i<2; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,null)
    let spark=0, width=0, height=0
    return {
      draw(f,v) {
        const picture = !size && cam.live && cam.video && cam.w>0 && cam.h>0
        const lock = picture && !!(users.need() & users.FACE) && !camPts.error && pts.face.last > -Infinity
        const follow = lock ? pts.face.on * +v.follow : 0
        const pose = follow ? facePose(pts.face.pts, cam.w/cam.h, cam.xf[0]<0, pts.mouth).pose : undefined
        const source = picture ? (video.srcObject as MediaStream | null)?.id ?? video.src : null
        const time = f.layerTime ?? f.time
        const { live,echo } = motion(time,f.sync.bpm,0,source,pose,follow,f.fxRate,f.time)
        const reveal = turn(time,f.sync.bpm,+v.drop,+v.rate,+v.hold,+v.reveal)
        spark = heatStep(spark,+v.snare,f.maskDt ?? f.dt)
        const keep = glState(gl,STATE), out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        const w=f.width, h=f.height
        const uniforms = {
          uRes:[w,h], uTime:f.time, uPose:[...live,...echo],
          uBass:v.bass, uHats:v.hats, uSpark:spark, uTurn:reveal,
        }
        light.fit(w,h)
        bindFramebufferInfo(gl,light)
        if (width!==w || height!==h) {
          gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
          gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
          width=w
          height=h
        }
        gl.clearColor(0,0,0,1)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(vao)
        gl.enable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        gl.useProgram(face.program)
        setUniforms(face,uniforms)
        gl.drawElementsInstanced(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0,3)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE,gl.ONE)
        gl.useProgram(trails.program)
        setUniforms(trails,uniforms)
        gl.drawArraysInstanced(gl.LINE_STRIP,0,60,size ? 152 : 1056)
        gl.useProgram(dust.program)
        setUniforms(dust,uniforms)
        gl.drawArrays(gl.POINTS,0,size ? 48 : 380)
        gl.bindVertexArray(null)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        const src = f.hdr || size ? light.attachments[0] : bloom.apply(light.attachments[0],w,h,.67)
        gl.bindFramebuffer(gl.FRAMEBUFFER,out)
        gl.viewport(0,0,w,h)
        ;(f.hdr ? linear : composite)({ uSrc:src, uRes:[w,h] })
        restore(gl,keep)
      },
      dispose(){
        release()
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteBuffer(triangles)
        gl.deleteRenderbuffer(depth)
        gl.deleteTexture(light.attachments[0])
        gl.deleteFramebuffer(light.framebuffer)
        bloom.dispose()
      },
    }
  },
}
