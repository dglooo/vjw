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
uniform float uAspect, uTravel, uAge, uStroke, uWind, uKick, uSnare, uBarrel, uLens;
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
  float edge=exp(-19.*abs(m-.115))*smoothstep(.08,.21,h);
  c+=edge*(ICE*.16*exp(-2.*h)+vec3(1.,.21,.065)*1.72*exp(-6.*a));
  c+=vec3(1.,.27,.084)*exp(-157.*abs(a-.094))*(.72+.6*m);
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
  // Push up a bow wave along the submerged shoulders.
  vec2 wake=pos.xz-uOrca.xz;
  vec2 axis=vec2(.84,-.55);
  vec2 across=vec2(.55,.84);
  float band=dot(wake,across), along=dot(wake,axis);
  float ridge=abs(band)-1.14;
  float lift=.28*exp(-3.*ridge*ridge-.19*along*along)
    *(1.-smoothstep(1.72,3.24,abs(uOrca.y)));
  pos.y+=lift;
  slope-=lift*(6.*ridge*sign(band)*across+.38*along*axis);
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
  float contact=1.-smoothstep(1.72,3.24,abs(uOrca.y));
  float band=dot(wake,vec2(.55,.84))+.32*eddy.x;
  float along=dot(wake,vec2(.84,-.55));
  float trail=abs(abs(band)-1.14-.29*max(.0,along));
  float white=(1.-smoothstep(.06,.95,trail))*smoothstep(-3.8,-1.6,along)
    *(1.-smoothstep(1.,9.,along))*contact;
  white+=exp(-.49*length(wake))*smoothstep(.0,.54,uAge)*(1.-smoothstep(2.,6.,uAge))*2.5;
  float shadow=exp(-.087*along*along-.66*band*band);
  float mirror=exp(-4.*abs(wake.x+.45*chop.x)+.57*min(.0,wake.y))*(1.-smoothstep(-.3,.12,wake.y));
  c*=1.-contact*(.53*shadow+.36*mirror);
  float crestFoam=smoothstep(.53,1.,t)*smoothstep(.08,.39,uBarrel)+.66*smoothstep(.32,1.2,pos.y)*(1.-smoothstep(.0,.33,t));
  float froth=.22*length(slope)+.62*crestFoam+.46*white;
  float pattern=adv.y*.26+eddy.x*.44+fine.y*.36+grain.x*.29+noise2(q*36.).y*.22;
  float lace=smoothstep(.36,.6,pattern+froth);
  c+=mix(vec3(.017,.29,.49),vec3(.53,1.27,1.62),smoothstep(.0,.64,pattern+lip))*lace;
  // Fine backlit filaments follow the curl through the translucent lip.
  float thread=exp(-21.*abs(eddy.y+.41*adv.x+.28*fine.y+.16*grain.y));
  c+=vec3(.21,1.23,1.84)*lip*lip*(.33+.66*adv.x+.74*thread);
  c+=ICE*(.12+.63*thread)*smoothstep(.13,.81,crestFoam+pattern)*smoothstep(.09,.44,t);
  c=mix(c,haze(view),smoothstep(18.,123.,pos.z));
  color=vec4(c,1.);
}`

// Six closed cross-section lofts: body, dorsal, paired flippers and horizontal flukes.
// Rest coordinates stay attached to the skin as the delayed tail stroke propagates.
const ANATOMY = `
mat2 rot(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 body(float u,float angle){
  float x=-4.86+9.46*u;
  float snout=1.-smoothstep(.0,.145,u);
  float r=sqrt(max(.0,4.*u*(1.-u)))*(1.75-.99*u)/(.77+.72*u);
  float y=.105*sin(TAU*u)-.28*snout+r*cos(angle)*(1.-.28*snout);
  float z=r*.86*sin(angle);
  // Recess the mouth and eye into the cheek, just under the melon.
  if(x< -3.38){
    float lip=y+.30-.102*(x+4.83)*(x+4.83);
    vec2 eye=vec2(x+3.78,y+.015)*vec2(5.,8.);
    z*=1.-.062*exp(-dot(eye,eye))-.084*exp(-120.*lip*lip)*(1.-smoothstep(-4.36,-3.68,x));
  }
  return vec3(x,y,z);
}
vec3 swim(vec3 p,float t){
  float air=1.-smoothstep(10.,12.,t);
  float tail=smoothstep(-1.,5.,p.x);
  float bank=smoothstep(.0,3.6,t)-smoothstep(3.8,7.7,t);
  float twist=smoothstep(5.1,7.9,t);
  p.yz=rot(air*(-.08-.34*bank+.46*twist+.81*bank*tail))*p.yz;
  p.y+=tail*(.59*sin(1.18*(t+uStroke)-.68*p.x)+air*.47*sin(t+uStroke-4.))
    -.032*p.x*p.x*air;
  p.xy=rot(air*(-.63+.13*t)*smoothstep(.0,.83,t))*p.xy;
  p.xz=rot(mix(-.58,.07+1.38*smoothstep(4.6,8.1,t),smoothstep(.0,2.8,t)*air))*p.xz;
  return p+uOrca;
}
`
const WHALE = VIEW+ANATOMY+`
out vec3 pos;
out vec3 normal;
out vec3 skin;
flat out int part;
vec3 form(float u,float angle){
  if(part==0) return body(u,angle);
  float c=cos(angle),s=sin(angle);
  float tip=sqrt(max(.0,1.-u*u));
  float side=part%2==0?-1.:1.;
  if(part==1){
    float width=(1.07-.92*u)*tip;
    return vec3(-.47+.66*u-.28*sin(u*3.8)+width*c,.88+2.56*u,.34*s*width);
  }
  if(part<=3){
    float width=tip*(.42+.31*sin(2.86*u));
    float sweep=.35*sin(.81*(min(uAge,10.)+uStroke)-.66*side)*u*u;
    return vec3(-2.52+.52*u+1.11*u*u+width*c+sweep,
      -.33-1.56*u+.18*s*tip-.22*sweep,side*(.41+2.51*u-.72*u*u+.18*s*tip));
  }
  float width=tip*(.72-.36*u);
  return vec3(4.21+.94*u*u+width*c+.22*exp(-u*15.),
    (.19-.13*u)*s*tip+.27*u*u-.21*width*c,side*1.92*u);
}
void main(){
  part=gl_InstanceID/64;
  float u=.5-.5*cos(float(gl_VertexID/2)*TAU/192.);
  float a=TAU*float(gl_InstanceID%64+gl_VertexID%2)/64.;
  skin=form(u,a);
  float t=min(uAge,12.);
  pos=swim(skin,t);
  u=clamp(u,.0005,.9995);
  vec3 dx=swim(form(u+.0004,a),t)-swim(form(u-.0004,a),t);
  vec3 da=swim(form(u,a+.01),t)-swim(form(u,a-.01),t);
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
  vec2 uv=skin.xy+skin.z*vec2(.28,.79);
  vec2 film=noise2(uv*vec2(22.,6.)+(min(uAge,10.)+uStroke)*vec2(.0,1.6));
  vec2 beads=noise2(uv*vec2(107.,71.)+.63*film);
  float wet=smoothstep(-1.8,1.,uOrca.y)*(1.-smoothstep(5.,9.,uAge));
  float bead=wet*smoothstep(.29,.49,beads.y+.23*film.x);
  n=normalize(n+vec3(film.x,beads.x,film.y)*(.019+.068*wet+.26*bead));
  vec3 r=reflect(view,n);
  float rim=clamp(1.+dot(n,view),0.,1.);
  float x=skin.x,y=skin.y;
  float white=0.,saddle=0.;
  float lip=y+.30-.102*(x+4.83)*(x+4.83);
  if(part==0){
    float dx=x+3.01;
    float mark=oval(vec2(dx,y-.316-.245*dx+.117*dx*dx),vec2(.614,.194-.051*clamp(dx,-1.,1.)));
    float back=x-1.54;
    float blaze=oval(vec2(back,y+.395+.17*back+.17*back*back),vec2(1.24,.178+.086*clamp(back,-1.,1.)));
    float jaw=-.32-.77*smoothstep(-4.18,-2.49,x)+.89*smoothstep(-1.4,4.1,x);
    jaw=mix(jaw,y-lip-.022,1.-smoothstep(-4.33,-3.99,x));
    white=max(max(mark,blaze),1.-smoothstep(jaw-.033,jaw+.033,y));
    saddle=oval(vec2(x-.78+.24*y,y-.93-.49*(x-.56)),vec2(.67,.49))*smoothstep(.33,.97,y);
  }else if(part>=4) white=.21*smoothstep(.15,.79,-n.y);

  // Reflected storm light above, scattered blue water light below.
  float cold=max(.0,dot(n,vec3(-.52,.81,-.27)));
  float bounce=max(.0,-n.y);
  float cloud=clouds(r.xz*6.+uv*.26);
  vec3 light=vec3(.048,.082,.125)+vec3(.65,.94,1.)*cold+vec3(.032,.213,.32)*bounce;
  light+=vec3(.62,.16,.083)*max(.0,dot(n,MOON));
  vec3 c=light*mix(.046+.036*film.y,.98+.085*beads.x,max(white,.31*saddle));
  float fresnel=.056+.77*pow(rim,3.);
  float sheen=max(.0,dot(r,normalize(vec3(-.5,.84,-.24))));
  float horizon=exp(-15.*abs(r.y-.16-.37*cloud));
  float sky=smoothstep(.04,.98,r.y)*(.72+cloud);
  c+=ICE*fresnel*(.24+1.32*horizon+2.6*sky);
  c+=vec3(.79,.92,1.)*(.28*pow(sheen,23.)+1.12*pow(sheen,186.)+bead*(.14+.85*cold));
  c+=vec3(.019,.23,.32)*bounce*bounce*(.37+cloud);
  c+=vec3(1.,.19,.072)*fresnel*(.92*pow(max(.0,dot(r,MOON)),9.)
    +5.2*pow(max(.0,dot(r,MOON)),92.));

  if(part==0){
    float root=length(vec2(x+2.14,y+.83)*vec2(.97,1.34));
    c*=.28+.72*smoothstep(.47,1.16,root);
    float corner=1.-smoothstep(-3.99,-3.61,x);
    c*=1.-.94*(1.-smoothstep(.011,.038,abs(lip)))*corner;
    c+=ICE*.18*(1.-smoothstep(.0,.033,abs(lip+.058)))*corner;
    vec2 eye=vec2(x+3.78,y+.015);
    c*=1.-.68*oval(eye,vec2(.164,.095));
    c=mix(c,vec3(.001,.003,.008),oval(eye,vec2(.085,.052)));
    c+=ICE*1.72*oval(eye+vec2(.027,-.017),vec2(.022,.012));
  }else if(part==2 || part==3) c*=.28+.72*smoothstep(.88,1.75,-skin.y);
  else if(part>=4) c*=.53+.47*smoothstep(.11,1.62,abs(skin.z));
  c=mix(c,vec3(.026,.26,.37),.55*exp(-4.*abs(pos.y)));
  color=vec4(c,1.);
}`

const DROPS = VIEW+BREAKER+ANATOMY+`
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
  float fade=1.,stretch=1.;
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
  }else if(b>.825 && uAge<9.6){
    // Groups of droplets peel from the same patch, then fall behind the roll.
    float group=floor(c*248.);
    float angle=TAU*rnd(group+5.71);
    float dt=1.3*fract(d+.77*(uAge+uStroke));
    float t=max(.0,uAge-dt);
    vec3 source=body(.02+.91*rnd(group+2.53),angle);
    source.yz*=1.025;
    p=swim(source,t)+dt*vec3(.57+.27*source.x,-.31-2.76*dt,.63+1.04*source.z);
    fade=smoothstep(.41,1.44,t)*(1.-smoothstep(4.7,9.6,uAge))*(1.-smoothstep(.66,1.3,dt));
    size*=(.42+.37*a)*smoothstep(.0,.048,dt);
    stretch=1.12+2.*dt;
  }else{
    float dt=uAge*.42-.41*d;
    p=vec3(1.3+(a-.5)*(5.+5.*dt),dt*(3.+8.*c-5.4*dt),10.+(b-.87)*29.*(1.+dt)-uAge);
    fade=smoothstep(.0,.1,dt)*(1.-smoothstep(3.,6.,uAge));
    size*=1.47;
    if(d<.19){size*=7.;fade*=.17;}
  }
  if(d>.9 && stretch==1.){size*=3.8;fade*=.13;}
  gl_Position=project(p);
  uv=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  gl_Position.xy+=uv*vec2(.75/uAspect,stretch)*size;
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
    const advance = flight(15) // splash and camera pitch settle three beats after the jump
    const cue = riptideCue()
    let manual = false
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
        const hand = f.manualDrop
        const launch = cue(f.dt, +v.fold, +v.buoyancy, +v.swell, +v.soar, manual || hand?.reset || hand?.action === 'start')
        const pose = advance(f.dt, f.sync.bpm, f.sync.beat, launch, +v.spray, +v.fold, hand)
        const { beat, age, wind, fold, stroke } = pose
        manual = pose.manual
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
          uAspect: w / h, uTravel: beat * 8, uAge: age, uStroke: stroke, uWind: wind, uKick: v.swell, uSnare: v.flutter,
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
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 194, 6 * 64)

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
