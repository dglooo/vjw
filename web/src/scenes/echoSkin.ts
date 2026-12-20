// Echo Skin · VeeJay Wizard. A pair of meridian scans sharing one bust.
// Only the flash-gated snare and drop can light extra particles.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { cam, camPts, pts, video } from '../camera/camera'
import * as users from '../camera/users'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { bust } from './echoSkinBust'
import { echoMotion, echoSkinBind, facePose } from './echoSkinMotion'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { HASH } from './points'

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 pos;
layout(location=1) in vec4 norm;
uniform vec2 uRes;
uniform vec4 uPose[4],uCrop;
uniform sampler2D uCam;
uniform float uTime,uAspect,uPicture,uMirror,uBass,uSpark,uSurge,uSwap,uTile;
uniform float uTravel,uZoom,uSpace,uSize;
uniform int uCount;
out vec3 ink;
${HASH}
mat2 rot(float a) { float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
float bell(float x) { return exp(-x*x); }
vec3 tint(float cool,float front) {
  vec3 fire=mix(vec3(1.,.135,.002),vec3(1.,.27,.072),front);
  vec3 ice=mix(vec3(.085,.26,1.),vec3(.82,.48,1.),smoothstep(.05,.76,front));
  return mix(fire,ice,cool);
}
// The right echo leans down. The live model raises its chin into the gap.
vec2 place(vec3 p, vec3 n, int side, float neck, out vec3 normal) {
  vec4 a=uPose[side*2], b=uPose[side*2+1];
  float e=float(side), s=1.-2.*e;
  float turn=.2+.24*a.x;
  float tilt=mix(.305,-.172,e)+a.y*.16;
  float joint=mix(1.,smoothstep(-.89,-.18,p.y),neck);
  mat2 yaw=rot(turn), nod=rot(tilt*joint);
  p.xz=yaw*p.xz;
  p.xy=nod*p.xy;
  n.xz=yaw*n.xz;
  n.xy=nod*n.xy;
  normal=n;
  float scale=mix(.53,.605,e);
  p.y*=mix(.932,1.,neck);
  vec2 center=vec2(-.44*uSpace+.036*b.z,.034+.111*e+.038*b.w);
  return vec2(s,1.)*(center + scale*p.xy*(1.+.086*p.z));
}
void main() {
  int side=gl_InstanceID;
  float e=float(side), s=1.-2.*e, cool=mix(e,1.-e,uSwap);
  uint id=uint(gl_VertexID+side*112393);
  float h=hash(id), r=hash(id+17173u), k=hash(id+33761u), t=uTime;
  vec4 pose=uPose[2*side], face=uPose[2*side+1];
  float px=max(.66,min(uRes.x/1672.,uRes.y/941.));
  vec2 uv;
  vec3 n;
  if(gl_VertexID<uCount) {
    vec3 p=pos.xyz;
    float neck=1.-smoothstep(-.69,-.325,p.y);
    float front=smoothstep(-.54,.445,p.x);
    vec3 normal=normalize(norm.xyz);
    float jaw=smoothstep(.12,.39,p.x)*(1.-smoothstep(-.28,-.247,p.y));
    p.y-=jaw*(.084*pose.z+.032*pose.w);
    p.z*=1.+.22*face.x*bell((p.y+.252)/.066)*front;
    p.y+=.014*face.y*bell((p.y-.036)/.027)*front;
    float crown=smoothstep(.33,.56,p.y);
    float shoulder=neck*bell((p.y+.756)/.089);
    float rim=crown+.46*shoulder;
    float wave=sin(19.*p.y+11.*p.z+3.*p.x-5.*t);
    p+=normal*(.0035*wave+uBass*(.016+.022*wave)+.013*uSurge*sin(p.x*33.+t*7.));
    // Keep some grains suspended above the surface, the rest on their curves.
    float spark=step(.955,h)*uSpark;
    float dust=pow(r,12.);
    p+=vec3(h-.5,k-.5,r-.5)*(.0025+.025*rim+.011*dust);
    p+=normal*(.043*rim*dust+spark*(.074+.14*r));
    uv=place(p,normal,side,neck,n);
    float visible=smoothstep(-.15,.12,n.z);
    float lit=max(0.,dot(n,normalize(vec3(.46,1.,.15))));
    float facing=max(n.z,0.);
    float grazing=pow(1.-min(facing,1.),2.);
    float cheek=bell((p.y+.069)/.055)*bell((p.x-.266)/.12);
    float light=.76+.94*lit+.36*grazing+.68*cheek+rim*(1.7+1.6*lit);
    light*=1.-.32*bell((p.y+.44)/.067)*(1.-facing);
    light+=.9*bell((p.x-.39)/.113)*bell((p.y+.151)/.193);
    if(uPicture>0. && pos.w==0.) {
      // Project the current video onto the curved face in the two-iris basis.
      vec2 q=vec2(uMirror*pos.z,.025-pos.y)/.306;
      vec2 c=uCrop.xy+q.x*uCrop.zw+q.y*vec2(-uCrop.w/uAspect,uCrop.z*uAspect);
      float luma=dot(textureLod(uCam,clamp(c,0.,1.),0.).rgb,vec3(.25,.65,.1));
      light*=1.+uPicture*(luma-.55)*.65*front;
    }
    float grain=.58+1.26*r+.71*pow(h,8.);
    float waveColor=smoothstep(.38*(1.-front),1.-.38*front,uSwap);
    ink=tint(mix(e,1.-e,waveColor),front)*visible*norm.w*grain*light;
    ink+=visible*spark*vec3(3.,1.6,1.2);
    gl_PointSize=max(1.3,px*(2.35+1.44*k+rim*1.48+spark*1.9));
  } else {
    // Twin strands peel off the ears, meet at the lips and cross the gap.
    float u=fract(h+uTravel);
    float bundle=floor(k*3.);
    float spread=.006+.086*uSurge;
    float curl=u*12.+t*2.2+bundle*.75;
    float edge=sin(3.14159*u);
    vec2 from=place(vec3(.466,-.243-.033*pose.z,.04),vec3(1.),side,0.,n);
    vec2 to=place(vec3(.466,-.243-.033*uPose[2-2*side].z,.04),vec3(1.),1-side,0.,n);
    if(r<.38){
      vec2 ear=place(vec3(-.09,-.03,.38),vec3(1.),side,0.,n);
      uv=mix(from,ear,u);
      cool=1.-cool;
      uv.y+=edge*(.019*sin(8.*u+t)+spread*.36*cos(curl));
    } else {
      uv=mix(from,to,u);
      uv.y+=edge*(.023*sin(9.*u+e*3.14+t)+.065*s*uSurge+spread*sin(curl)*(.5+.38*k));
    }
    float fog=hash(id+81u);
    vec2 jitter=vec2(hash(id+33u),hash(id+15u))-.5;
    uv+=jitter*(.006+pow(fog,6.)*(.043+.23*uSurge));
    float seed=hash(id+777u);
    float power=1.-smoothstep(.018+.46*uSurge,.044+.46*uSurge,seed);
    ink=tint(cool,.93)*power*(.54+2.35*fog);
    gl_PointSize=px*(2.06+1.94*k+1.4*uSpark);
    if(seed>.993) {
      uv=vec2(1.91,.98)*jitter+.03*vec2(sin(h+t),cos(k+t*.46));
      gl_PointSize=px*(3.+41.*pow(h,5.));
      ink=tint(cool,.35)*(.04+.53*pow(r,8.));
    }
  }
  gl_PointSize=max(1.3,gl_PointSize*uSize);
  ink*=mix(1.,.43,uTile);
  vec2 scale=min(uRes.y,uRes.x/1.64)/uRes;
  gl_Position=vec4(2.*uv*scale*uZoom,0.,1.);
}`
const FS = `#version 300 es
precision highp float;
in vec3 ink;
out vec4 color;
void main() {
  vec2 d=gl_PointCoord*2.-1.;
  float alpha=max(0.,1.-dot(d,d));
  color=vec4(ink*alpha*alpha,1.);
}`

const STATE = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING']
const meshes = new Map<boolean, Float32Array>()

export const echoSkin: NativeDef = {
  id: 'native/echo-skin', name: 'Echo Skin', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['camera', 'face', 'portrait', 'particles', '3d'],
  inputs: [
    { name: 'zoom', type: 'float', min: .7, max: 1.35, default: 1 },
    { name: 'spacing', type: 'float', min: .85, max: 1.4, default: 1 },
    { name: 'grain', label: 'point size', type: 'float', bindable: false, min: .66, max: 1.4, default: 1 },
    { name: 'follow', label: 'face response', type: 'float', min: 0, max: 1, default: 1 },
    ...Object.keys(echoSkinBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
  ],
  bind: echoSkinBind, flash: ['snare', 'drop'],
  create(gl, size) {
    const points = program(VS, FS)
    const composite = fullscreenProgram(COMPOSITE_FS), linear = fullscreenProgram(LINEAR_FS)
    const light = renderTarget(true), bloom = createBloom(gl)
    const motion = echoMotion()
    const release = users.usePoints(size ? 0 : users.FACE)
    if (!meshes.has(!!size)) meshes.set(!!size, bust(!!size))
    const data = meshes.get(!!size)!
    const vao = gl.createVertexArray(), buffer = gl.createBuffer()
    const count = data.length / 8, total = count + (size ? 480 : 7600)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, total*32, gl.STATIC_DRAW)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i*16)
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    let spark = 0
    return {
      draw(f, v) {
        const picture = !size && cam.live && cam.video && cam.w > 0 && cam.h > 0
        const aspect = picture ? cam.w / cam.h : 1
        const mirror = cam.xf[0] < 0
        const tracking = picture && !!(users.need() & users.FACE) && !camPts.error
        const lock = tracking && pts.face.last > -Infinity
        const follow = lock ? pts.face.on * +v.follow : 0
        const tracked = follow > 0 ? facePose(pts.face.pts, aspect, mirror, pts.mouth) : undefined
        const source = picture ? Number(tracking) + ((video.srcObject as MediaStream | null)?.id ?? video.src) : null
        const { live, echo, surge, swap, travel } = motion(f.layerTime ?? f.time, f.sync.bpm, +v.drop, source, tracked?.pose, follow, f.fxRate, f.time)
        spark = heatStep(spark, +v.snare, f.maskDt ?? f.dt)
        const keep = glState(gl, STATE)
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        const w = f.width, h = f.height
        light.fit(w, h)
        bindFramebufferInfo(gl, light)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.bindVertexArray(vao)
        gl.useProgram(points.program)
        setUniforms(points, {
          uRes: [w,h], uTime: f.time, uPose: [...live, ...echo], uBass: v.bass, uSurge: surge, uSwap: swap,
          uTravel: travel, uSpace: v.spacing, uSize: v.grain, uZoom: v.zoom,
          uSpark: spark, uTile: size ? 1 : 0, uCount: count, uPicture: picture ? 1 : 0, uCam: cam.tex,
          uCrop: tracked?.crop ?? [.5,.435,.2/aspect,0], uMirror: mirror ? -1 : 1, uAspect: aspect,
        })
        gl.drawArraysInstanced(gl.POINTS, 0, total, 2)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        const src = f.hdr || size ? light.attachments[0] : bloom.apply(light.attachments[0], w, h, .81)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, w, h)
        ;(f.hdr ? linear : composite)({ uSrc: src, uRes: [w,h] })
        restore(gl, keep)
      },
      dispose() {
        release()
        gl.deleteBuffer(buffer)
        gl.deleteVertexArray(vao)
        gl.deleteTexture(light.attachments[0])
        gl.deleteFramebuffer(light.framebuffer)
        bloom.dispose()
      },
    }
  },
}
