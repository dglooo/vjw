// Riptide. +Z down the barrel, Y up. The water, swimmer and spray share a moving origin.
// Original VeeJay Wizard meshes and shading. Only geometry responds to the audio inputs.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms, type AttachmentOptions } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { firstLightBind, flight, smooth } from './flight'
import { riptideCue } from './riptideCue'

const VIEW = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform float uAspect, uTravel, uAge, uWind, uKick, uSnare, uBarrel, uLens;
uniform vec3 uEye, uOrca;
uniform mat3 uCam;
uniform sampler2D uGrain;
uniform vec2 uRes;
const float TAU=6.2831853;
const vec3 MOON=vec3(.196,.165,.9667);
const vec3 RED=vec3(1.,.049,.013);
const vec3 ICE=vec3(.29,.82,1.);
vec4 project(vec3 p) {
  vec3 q=(p-uEye)*uCam;
  return vec4(uLens*q.xy/vec2(uAspect,1.),q.z*1.00038-.14,q.z);
}
vec2 noise2(vec2 p) { return texture(uGrain,p/256.).rg-.5; }
`
const LIGHT = `
out vec4 color;
float clouds(vec2 p){
  p += 1.8*noise2(.7*p);
  return .55*noise2(p).x+.26*noise2(2.3*p).y+.14*noise2(5.2*p).x+.07*noise2(11.3*p).y+.04*noise2(24.*p).x;
}
vec3 haze(vec3 d){
  return vec3(.024,.076,.18)+ICE*.54*exp(-9.*abs(d.y))+RED*.86*exp(-6.*length(d-MOON));
}
`
const SKY = VIEW+LIGHT+`
void main() {
  vec2 s=gl_FragCoord.xy/uRes*2.-1.;
  vec3 d=normalize(uCam*vec3(s*vec2(uAspect,1.),uLens));
  float a=length(d-MOON);
  float h=max(0.,d.y);
  vec2 p=d.xz/(.18+h)*vec2(3.,5.)+.88*vec2(sin(uTravel*TAU/192.),0.);
  float m=clouds(p)+.35*clouds(p*.48+31.);
  float storm=smoothstep(.022,.52,h+m*.64);
  vec3 c=mix(haze(d),vec3(.001,.004,.021),storm);
  c+=ICE*exp(-8.*abs(m+.17)-3.*h)*(.4+.73*smoothstep(-.2,.6,-d.x));
  c+=RED*(.52*exp(-5.*a)+1.2*exp(-16.*abs(a-.09)));
  float sun=1.-smoothstep(.092,.095,a);
  c=mix(c,vec3(.12,.002,.003)+RED*4.8*smoothstep(.059,.096,a+.022*(d.y-MOON.y)),sun);
  c+=vec3(8.,1.8,.46)*exp(-344.*abs(.091-a))*smoothstep(.14,.26,2.*MOON.y-d.y);
  c=mix(c,vec3(.002,.008,.027),smoothstep(.07,.38,m)*smoothstep(.025,.14,h)*.96);
  c+=RED*.24*exp(-48.*abs(d.y-.084)-3.*a);
  color=vec4(c,1.);
}`

// The breaker is a rolled continuation of the trough. Its lip can hang back over the eye.
const BREAKER = `
vec3 barrel(float t,float z) {
  float a=(z+uTravel)*TAU/192.;
  float close=uBarrel*(.72+.19*sin(5.*a)+.09*cos(9.*a));
  float r=4.5+.53*sin(4.*a);
  float curl=t*(1.12+3.48*close+.17*cos(12.*a));
  float lip=smoothstep(.4,1.,t)*smoothstep(.055,.41,close);
  vec2 n=textureLod(uGrain,vec2(t*7.,a*256./TAU)/256.,0.).rg-.5;
  return vec3(-1.8-r*sin(curl)+lip*n.x*.88,
      r*(1.-cos(curl))*(.54+close*.68)+lip*(.72*sin(13.*a)+1.36*n.y),z);
}
`
const SEA = VIEW+BREAKER+`
out vec3 pos;
out vec3 st;
out vec2 slope;
out vec3 crossSection;
void main() {
  float u=float(gl_VertexID/2)/128.-1.;
  float v=float(gl_InstanceID+gl_VertexID%2)/200.;
  float z=.086+13.*v/(1.067-v);
  float t=max(-u,0.);
  float x=-1.8+max(u,0.)*(18.+z*2.3)*(.38+.62*u);
  pos=u<0.?barrel(t,z):vec3(x,0.,z);
  vec2 p=vec2(u<0.?-1.8-17.*t:x,z+uTravel);
  vec4 kx=vec4(.41,1.23,-1.84,.96);
  vec4 kz=vec4(18.,-32.,49.,79.)*TAU/192.;
  vec4 wave=p.x*kx+p.y*kz+vec4(-6.,8.,-9.,-11.)*TAU*uTravel/192.;
  vec4 amp=vec4(.235,.098,.062,.028)*(.83+.4*uKick);
  vec2 loop=vec2(sin(p.y*TAU/192.),cos(p.y*TAU/192.));
  vec2 sway=textureLod(uGrain,(vec2(.36*p.x,0.)+19.*loop)/256.,0.).rg-.5;
  wave+=sway.xyxy*2.5;
  slope=vec2(dot(kx,amp*cos(wave)),dot(kz,amp*cos(wave)));
  float side=smoothstep(2.,8.,x);
  float surge=dot(amp,sin(wave));
  float shelf=.91+.91*sin(wave.y*.5);
  pos.y+=surge*(1.+side*3.)+side*shelf;
  slope=slope*(1.+side*3.)+side*.455*cos(wave.y*.5)*vec2(kx.y,kz.y);
  slope.x+=(3.*surge+shelf)*side*(1.-side);
  if(u<0.){
    vec3 du=barrel(t-.0078,z)-barrel(t+.0078,z);
    du.y+=.2652*slope.x;
    vec3 dz=barrel(t,z+.08)-barrel(t,z-.08);
    dz.y+=.16*slope.y;
    crossSection=normalize(cross(dz,du));
  }else crossSection=normalize(vec3(-slope.x,1.,-slope.y));
  pos.x-=.24*cos(wave.x);
  st=vec3(p,t);
  gl_Position=project(pos);
}`
const WATER = VIEW+LIGHT+`
in vec3 pos;
in vec3 st;
in vec2 slope;
in vec3 crossSection;
void main(){
  vec2 p=st.xy;
  float t=st.z;
  float lip=smoothstep(.61,.99,t)*smoothstep(.08,.48,uBarrel);
  vec2 flow=vec2(sin(uTravel*TAU/96.),cos(uTravel*TAU/96.));
  p.x+=1.9*flow.x*lip;
  vec2 loop=vec2(sin(p.y*TAU/192.),cos(p.y*TAU/192.));
  vec2 adv=noise2(vec2(.36*p.x,0.)+10.2*loop+flow*.28);
  vec2 eddy=noise2(p*vec2(.91,4./3.)+.82*adv+flow*.53);
  vec2 q=p*(vec2(1.,2.)-vec2(.59,.0)*t)+.24*eddy;
  vec2 fine=noise2(q*vec2(2.4,4.)+flow);
  vec2 grain=noise2(q*vec2(9.,12.)-flow);
  vec2 chop=.27*adv+.31*eddy+.32*fine+.24*grain;
  vec3 n=normalize(crossSection);
  if(dot(n,pos-uEye)>.0)n=-n;
  vec3 tangent=normalize(vec3(n.y,-n.x,0.));
  n=normalize(n+tangent*chop.x+cross(tangent,n)*chop.y);
  vec3 view=normalize(pos-uEye);
  vec3 r=reflect(view,n);
  float F=pow(clamp(1.+dot(view,n),0.,1.),4.);
  float crest=smoothstep(.55,7.3,pos.y)+.15*adv.y+.13*eddy.y;
  vec3 body=vec3(.001,.012,.029)+vec3(.002,.40,.55)*pow(max(0.,crest),2.);
  vec3 c=body+vec3(.009,.065,.14)*(.18+.82*abs(r.y));

  float glitter=max(dot(r,normalize(vec3(-.32,.23,.91))),0.);
  float blood=max(dot(r,MOON),0.);
  c+=ICE*(.35*pow(glitter,18.)+4.8*pow(glitter,430.)+.43*F*exp(-3.*abs(r.y)));
  c+=RED*(.21*pow(blood,20.)+3.8*pow(blood,186.));
  c+=RED*exp(-21.*abs(view.x-MOON.x+.29*chop.x))*(.072+.36*F);
  vec2 wake=pos.xz-uOrca.xz;
  float trail=abs(abs(wake.x)-.17*wake.y-.85);
  float white=(1.-smoothstep(.04,1.46,trail))*smoothstep(-1.8,.0,wake.y)
    *(1.-smoothstep(1.,14.,wake.y))*(1.-smoothstep(1.8,4.,abs(uOrca.y)));
  white+=exp(-.49*length(wake))*smoothstep(.0,.54,uAge)*(1.-smoothstep(2.,6.,uAge))*2.5;
  float crestFoam=smoothstep(.53,1.,t)*smoothstep(.08,.39,uBarrel)+.66*smoothstep(.32,1.2,pos.y)*(1.-smoothstep(.0,.33,t));
  float froth=.22*length(slope)+.62*crestFoam+.46*white;
  float pattern=adv.y*.26+eddy.x*.44+fine.y*.36+grain.x*.29+noise2(q*36.).y*.22;
  float lace=smoothstep(.36,.6,pattern+froth);
  c+=mix(vec3(.017,.29,.49),vec3(.53,1.27,1.62),smoothstep(.0,.64,pattern+lip))*lace;
  c+=vec3(.21,1.23,1.84)*lip*lip*(.5+adv.x);
  c=mix(c,haze(view),smoothstep(18.,123.,pos.z));
  color=vec4(c,1.);
}`

// Six closed cross-section lofts: body, dorsal, paired flippers and horizontal flukes.
// Rest coordinates stay attached to the skin as the delayed tail stroke propagates.
const WHALE = VIEW+`
out vec3 pos;
out vec3 normal;
out vec3 skin;
flat out int part;
mat2 rot(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 form(float u,float angle){
  float c=cos(angle),s=sin(angle);
  float tip=sqrt(max(.0,1.-u*u));
  float side=part%2==0?-1.:1.;
  if(part==0){
    float r=sqrt(max(0.,4.*u*(1.-u)))*1.80*(1.-.77*u+.063*smoothstep(.38,.84,u))/(.68+.99*u);
    float jaw=1.-smoothstep(.0,.18,u);
    float neck=.14*sin(TAU*u)-.16*jaw;
    return vec3(-4.86+9.46*u,neck+r*c*(1.-.145*jaw),r*.862*s);
  }
  if(part==1){
    float width=(.76-.63*u)*tip;
    return vec3(-.58+.84*u-.22*sin(u*3.3)+width*c,.91+2.54*u,.28*s*width);
  }
  if(part<=3){
    float width=tip*(.39+.34*sin(2.8*u));
    return vec3(-2.48+1.24*u+.27*u*u+width*c,
      -.27-1.76*u+.14*u*u+.16*s*tip,side*(.39+2.12*u-.54*u*u-.24*s*tip));
  }
  float width=tip*(.56-.13*u);
  return vec3(4.19+.9*u*u+width*c+.21*exp(-u*15.),
    .15*s*tip+.17*u*u,side*1.73*u);
}
vec3 swim(vec3 p){
  float t=min(uAge,12.);
  float air=1.-smoothstep(10.,12.,t);
  float tail=smoothstep(-1.,5.,p.x);
  float lean=smoothstep(.0,3.3,t)-smoothstep(4.1,8.7,t);
  p.yz=rot(air*(-.056-.4*lean+.18*smoothstep(5.4,8.,t)+.65*lean*smoothstep(1.9,4.,p.x)))*p.yz;
  p.y+=tail*(.62*sin(.94*t-.69*p.x)+.46*air*sin(t-4.))
    -.028*p.x*p.x*air;
  p.xy=rot(air*(-.53+.111*t)*smoothstep(.0,.81,t))*p.xy;
  p.xz=rot(mix(-.58,.07+1.38*smoothstep(4.6,8.1,t),smoothstep(.0,2.8,t)*air))*p.xz;
  return p+uOrca;
}
void main(){
  part=gl_InstanceID/64;
  float u=.5-.5*cos(float(gl_VertexID/2)*TAU/256.);
  float a=TAU*float(gl_InstanceID%64+gl_VertexID%2)/64.;
  skin=form(u,a);
  pos=swim(skin);
  u=clamp(u,.0005,.9995);
  vec3 dx=swim(form(u+.0004,a))-swim(form(u-.0004,a));
  vec3 da=swim(form(u,a+.01))-swim(form(u,a-.01));
  normal=normalize(cross(dx,da));
  gl_Position=project(pos);
}`
const SKIN = VIEW+LIGHT+`
in vec3 pos;
in vec3 normal;
in vec3 skin;
flat in int part;
float oval(vec2 p,vec2 size){
  float d=length(p/size);
  float aa=max(.013,fwidth(d));
  return 1.-smoothstep(1.-aa,1.+aa,d);
}
void main(){
  vec3 view=normalize(pos-uEye);
  vec3 n=normalize(normal);
  if(dot(n,view)>0.) n=-n;
  vec3 r=reflect(view,n);
  float rim=clamp(1.+dot(n,view),0.,1.);
  float x=skin.x,y=skin.y;
  float white=0.,saddle=0.;

  if(part==0){
    float dx=x+3.07;
    float mark=oval(vec2(dx,y-.399-.25*dx+.092*dx*dx),vec2(.704,max(.13,.246-.053*dx)));
    float flank=oval(vec2(x-1.04,y+.44-.27*(x-1.)+.078*(x-1.)*(x-1.)),vec2(1.26,.26));
    float jaw=-.37-.54*smoothstep(-3.62,-2.42,x)+.75*smoothstep(-1.5,4.2,x);
    white=max(max(mark,flank),1.-smoothstep(jaw-.025,jaw+.025,y));
    float line=y+.297-.077*pow(max(.0,x+4.83),2.);
    white=max(white,(1.-smoothstep(.0,.012,line+.034))*(1.-smoothstep(-4.33,-3.99,x)));
    saddle=oval(vec2(x-.51+.46*y,y-.66),vec2(.47,.6))*smoothstep(.08,.92,y);
  }else if(part>3) white=(.12+.16*smoothstep(.13,.84,-n.y));
  float lit=dot(n,normalize(vec3(-.61,.87,.22)));
  vec3 c=mix(vec3(.001,.003,.008),vec3(.019,.043,.087),max(lit,0.));
  c=mix(c,vec3(.12,.19,.24),saddle*.87);
  c=mix(c,vec3(.91,1.13,1.2)*(.43+.38*lit+.64*pow(max(.0,-n.z),3.)),white);
  c+=ICE*(.24*pow(rim,2.6)+2.1*pow(rim,8.));
  c+=vec3(.018,.31,.49)*pow(max(.0,-n.y),5.)*.41;
  vec2 droplets=noise2(skin.xy*vec2(39.,19.)+skin.z*16.);
  float sheen=max(0.,dot(r,normalize(vec3(-.61,.72,-.15)))+.062*droplets.x);
  c+=ICE*(.46*pow(sheen,28.)+1.13*pow(sheen,137.));
  float pool=clouds(r.xz*7.+skin.xy*.31);
  c+=ICE*exp(-12.*abs(r.y-.21-.23*pool))*(.087+.57*rim);
  c+=ICE*pow(max(.0,r.y),6.)*(.21+pool*.36);
  c+=vec3(.51,1.,1.17)*pow(rim,3.4)*smoothstep(.15,.67,n.y+pool*.23)*1.88;
  c+=ICE*.076*smoothstep(.27,.56,droplets.x)*smoothstep(-.14,.74,n.y);
  if(part==0){
    float root=length((skin.xy-vec2(-1.86,-.78))*vec2(.84,1.));
    c*=.42+.58*smoothstep(.31,1.1,root);
    float mouth=skin.y+.297-.077*pow(max(.0,x+4.83),2.);
    c*=1.-.94*(1.-smoothstep(.011,.033,abs(mouth)))*(1.-smoothstep(-3.85,-3.49,x));
  }
  if(part==2 || part==3) c*=.17+.73*smoothstep(.74,1.74,-skin.y);
  if(part>=4) c*=.15+.61*smoothstep(.13,1.73,abs(skin.z));
  c+=RED*pow(max(.0,dot(r,MOON)),36.)*1.4;
  if(part==0) c=mix(c,vec3(.013,.055,.073),smoothstep(3.14,4.35,x));
  if(part==0){
    vec2 eye=vec2(x+3.79,y+.011);
    c=mix(c,vec3(.001,.001,.002),oval(eye,vec2(.098,.066)));
    c+=ICE*1.8*oval(eye+vec2(.028,-.017),vec2(.023,.012));
  }
  color=vec4(c,1.);
}`

const DROPS = VIEW+BREAKER+`
out vec2 uv;
out vec4 tint;
float rnd(float x) { return fract(4516.81*sin(x)); }
void main(){
  float i=float(gl_InstanceID);
  float a=rnd(i*.3), b=rnd(i+.66), c=rnd(i+4.82), d=rnd(i+9.3);
  float z=mod(48.*c-uTravel+2.,48.)-2.;
  float arc=fract(uWind/TAU*3.+d);
  float size=.009+.042*a*a;
  vec3 p;
  float fade=1.;
  if(b<.155){
    float dt=uAge-8.9-d*2.2;
    p=vec3((a-.5)*(7.+3.*d),-.3+dt*(4.3+13.*c-5.8*dt),2.+b*58.-dt*2.);
    fade=smoothstep(.0,.36,dt)*(1.-smoothstep(12.8,14.6,uAge));
    size*=1.8;
  }else if(b<.34){
    p=barrel(1.,z)+vec3(arc*(a-.28)*5.,arc*(6.*c-11.*arc),d);
    size*=1.6;
  }else if(b<.57){
    p=vec3((a-.5)*17.,- .24+arc*(6.+3.*uSnare-8.*arc)*b,z);
  }else if(b<.74){
    p=vec3(uOrca.x+(a-.5)*(2.+arc*5.),arc*(4.-5.*arc)*(1.+uSnare),uOrca.z+4.*c-1.);
    fade=1.-smoothstep(1.37,2.81,abs(uOrca.y));
  }else{
    float dt=uAge*.42-.41*d;
    p=vec3(1.3+(a-.5)*(5.+5.*dt),dt*(3.+8.*c-5.4*dt),10.+(b-.87)*29.*(1.+dt)-uAge);
    fade=smoothstep(.0,.1,dt)*(1.-smoothstep(3.,6.,uAge));
    size*=1.47;
    if(d<.19){size*=7.;fade*=.17;}
  }
  if(d>.9){size*=5.;fade*=.15;}
  gl_Position=project(p);
  uv=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  gl_Position.xy+=uv*vec2(.75/uAspect,1.)*size;
  tint=vec4(mix(ICE,vec3(1.82,2.5,3.),d),fade*smoothstep(.0,.24,p.y)*smoothstep(.6,2.5,p.z)*(1.-smoothstep(13.,31.,p.z)));
}`
const SPRAY = VIEW+`
in vec2 uv;
in vec4 tint;
out vec4 color;
void main(){ color=vec4(tint.rgb,tint.a*(1.-smoothstep(.0,1.,dot(uv,uv)))); }
`
const FINISH = VIEW+`
uniform sampler2D uSrc;
uniform float uHDR;
out vec4 color;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 c=texture(uSrc,uv).rgb;
  c*=1.-1.09*dot(uv-.5,uv-.5);
  if(uHDR<.5)c=pow(max(c/(.62+c),vec3(.0)),vec3(.66));
  color=vec4(c,1.);
}`

export const riptide: NativeDef = {
  id: 'native/riptide', name: 'Riptide', kind: 'generator', category: 'liquid',
  tags: ['ocean', '3d', 'orca'], credit: 'VeeJay Wizard',
  inputs: Object.keys(firstLightBind).map(name => ({ name, type: 'float', min: 0, max: 1, default: 0 })),
  bind: firstLightBind,
  create(gl, size) {
    const advance = flight()
    const cue = riptideCue()
    const sky = fullscreenProgram(SKY), finish = fullscreenProgram(FINISH)
    const orca = program(WHALE, SKIN), sea = program(SEA, WATER), drops = program(DROPS, SPRAY)
    const bloom = createBloom(gl)
    const fmt: AttachmentOptions = gl.getExtension('EXT_color_buffer_float')
      ? { internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }
      : { format: gl.RGBA, type: gl.UNSIGNED_BYTE }
    const attachments = [fmt, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)

    let seed = 37
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const grain = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR })
    const vao = gl.createVertexArray()
    return {
      draw(f, v) {
        const launch = cue(f.dt, +v.fold, +v.buoyancy, +v.swell, +v.soar)
        const { beat, age, wind, fold } = advance(f.dt, f.sync.bpm, f.sync.beat, launch, +v.spray, +v.fold)
        const { sin, cos, PI } = Math
        const phase = PI * beat / 6
        const air = 1 - smooth((age - 10.7) / 2)
        const fin = smooth((age - 12) / 4) * (1 - smooth((age - 19) / 5))
        const x = (2 - .49 * age + 2.49 * smooth((age - 6.5) / 2.5)) * air + (2 - 3 * fin) * (1 - air)
        const y = -1.68 + .212 * age * (11.64 - age) * air - 3 * (1 - air) * (1 - smooth((age - 13) / 4))
        const z = (10 - .7 * age - .29 * Math.max(age - 4, 0) ** 2) * air + (10 - 4 * fin) * (1 - air)
        const lift = smooth(age / 2.7) * (1 - smooth((age - 9.35) / 3.42))
        const yaw = .121 * cos(phase + 1.1) * (1 - lift) - .064 * lift * smooth((age - 4) / 3)
        const pitch = .123 + (.435 + .78 * smooth((age - 4) / 4.7)) * lift - .094 * smooth((age - 9) / 3) * (1 - smooth((age - 12) / 3))
        const roll = (.089 + .12 * +v.buoyancy) * sin(phase) + .32 * lift * smooth((age - 5) / 3)
        const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll)
        const w = f.width, h = f.height
        const u = {
          uAspect: w / h, uTravel: beat * 8, uAge: age, uWind: wind, uKick: v.swell, uSnare: v.flutter,
          uLens: 1.64 * Math.min(1, w / h * .68), uRes: [w, h], uGrain: grain, uOrca: [x, y, z],
          uEye: [.86 * sin(phase) * (1 - lift), .94 + .14 * sin(phase * 3) - .22 * fold, 0],
          uBarrel: (.69 + .31 * fold) * (1 - .84 * lift),
          uCam: [cr*cy-sr*sy*sp, sr*cp, -cr*sy-sr*cy*sp, -sr*cy-cr*sy*sp, cr*cp, sr*sy-cr*cy*sp, sy*cp, sp, cy*cp],
        }
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        if (scene.width !== w || scene.height !== h) resizeFramebufferInfo(gl, scene, attachments, w, h)
        bindFramebufferInfo(gl, scene)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        sky(u)
        gl.enable(gl.DEPTH_TEST)
        gl.bindVertexArray(vao)
        gl.useProgram(sea.program)
        setUniforms(sea, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 514, 200)
        gl.useProgram(orca.program)
        setUniforms(orca, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 258, 6 * 64)

        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
        gl.depthMask(false)
        gl.useProgram(drops.program)
        setUniforms(drops, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, size ? 1400 : 10800)
        gl.depthMask(true)
        gl.disable(gl.BLEND)
        gl.disable(gl.DEPTH_TEST)
        gl.bindVertexArray(null)
        const image = f.hdr ? scene.attachments[0] : bloom.apply(scene.attachments[0], w, h, .095)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, w, h)
        finish({ uSrc: image, uRes: [w, h], uHDR: f.hdr ? 1 : 0 })
      },
      dispose() {
        gl.deleteFramebuffer(scene.framebuffer)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteRenderbuffer(scene.attachments[1])
        gl.deleteVertexArray(vao)
        gl.deleteTexture(grain)
        bloom.dispose()
      },
    }
  },
}
