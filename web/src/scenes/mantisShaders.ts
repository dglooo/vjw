// Original VeeJay Wizard shaders. Reflection uses the same projection with the
// vertex height flipped. Sample the reflected colour only on the wet deck.
const VIEW = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform mat3 uCam;
uniform vec3 uEye;
uniform vec2 uRes;
uniform float uLens, uFlip, uTime;
uniform sampler2D uGrain;
const float PI = 3.141593;
const vec3 COLD = vec3(.41,.78,.94);
const vec3 SUN = vec3(1.,.32,.048);
const vec3 FOIL = vec3(.38,1.,.87);
vec4 project(vec3 p) {
  p.y *= uFlip;
  vec3 q = (uEye-p)*uCam;
  return vec4(-uLens*q.xy*vec2(uRes.y/uRes.x,1.),q.z*1.004-.18,q.z);
}
vec2 noise2(vec2 p){return texture(uGrain,p/256.).rg;}
float grain(vec2 p){return noise2(p).x;}
float sq(float x){return x*x;}
`

// Twelve rails run lengthwise. A bevel uses two extra rings at both ends.
// The hook and the lens share the billet's topology but cut different profiles.
export const SWEEP = VIEW+`
layout(location=0) in vec4 start;
layout(location=1) in vec4 span;
layout(location=2) in vec4 axisX;
layout(location=3) in vec4 axisZ;
out vec3 world, local, normal;
flat out vec2 spec;
void main(){
  float t = float(gl_VertexID/12)/12.;
  float a = (float(gl_VertexID%12)+.5)*(PI/6.);
  bool lens = start.w==2., blade = start.w==3.;
  vec2 circ=vec2(cos(a),sin(a));
  vec2 shape=circ;
  float end = min(t,1.-t);
  float r = smoothstep(0.,.112,end);
  if(!lens){
    if(blade) shape.y*=1.-.83*abs(circ.x);
    if(start.w==0.) shape=clamp(circ*1.32,-1.,1.);
    t=clamp((t-.143)*1.4,0.,1.);
    t=mix(t,t<.5?0.:1.,.041*(1.-smoothstep(.17,.26,end)));
  }else{
    t=.5-.5*cos(t*PI);
    r=sin(PI*float(gl_VertexID/12)/12.);
  }
  float w=mix(1.,axisX.w,t);
  float bend=axisZ.w*sin(t*PI);
  vec2 q=shape*w*r;
  if(axisX.w>1.5) q.y=shape.y*r;
  world=start.xyz+span.xyz*t+axisX.xyz*q.x+axisZ.xyz*q.y+normalize(axisX.xyz)*bend;
  normal=normalize(axisX.xyz)*circ.x*r+normalize(axisZ.xyz)*circ.y*r;
  if(lens) normal+=normalize(span.xyz)*(2.*t-1.)*.61;
  local=vec3(shape*r,t);
  spec=vec2(start.w,span.w);
  gl_Position=project(world);
}
`

export const ALLOY = VIEW+`
in vec3 world, local, normal;
flat in vec2 spec;
out vec4 color;
vec3 cards(vec3 r,float rough){
  float k=rough*.72+.028;
  float strip=abs(r.y-.52+.15*r.x);
  float top=exp(-sq(strip/(k+.043)))*smoothstep(-.5,.64,r.z);
  float rim=exp(-sq((abs(r.x)-.8)/(k+.065)))*(1.-smoothstep(-.1,.6,r.z));
  float roof=exp(-sq((r.y-.952)/(k+.037)));
  float door=exp(-sq((r.y+.082)/(k+.022)))*smoothstep(.1,.8,r.z);
  float back=max(-r.z,0.);
  return vec3(.006,.011,.014)
    + COLD*(.019*max(r.y,0.)+(1.53*top+rim*2.01+roof*.96+.73*sq(sq(back))+.19*door)/(1.+rough*6.))
    + vec3(1.,.37,.087)*exp(-sq((r.x-.921)/(k+.053)))*.94;
}

void main(){
  vec3 v = normalize(uEye*vec3(1.,uFlip,1.)-world);
  vec3 flatN=normalize(cross(dFdx(world),dFdy(world)));
  if(dot(flatN,v)<0.) flatN=-flatN;
  vec3 n=normalize(mix(flatN,normal,spec.x==2.?.94:spec.x==1.?.65:.19));
  float grazing=1.-abs(dot(n,v));
  // Keep the galleries matte, even at a grazing angle in the mirror pass.
  if(spec.y>=6.){
    vec2 p=world.xy+.58*world.z;
    float m=grain(p*4.)*.56+grain(p*33.)*.29+grain(p*153.)*.15;
    vec3 c=vec3(.012,.019,.034)*m*(.58+.62*n.y+.79*sq(grazing));
    if(spec.y==7.){
      float warning=step(.54,fract(1.72*world.y+abs(world.x)*1.53));
      c+=vec3(.16,.052,.007)*m*warning*smoothstep(.37,.47,world.y)*(1.-smoothstep(.9,1.02,world.y));
    }
    if(spec.y==8.) c=SUN*.56;
    if(spec.y==9.) c=COLD*.57;
    if(spec.y==10.) c*=.43+.83*sq(n.x);
    color=vec4(c+COLD*.0016*max(1.-world.z,0.),1.);
    return;
  }
  vec2 uv=vec2(local.x+.47*local.y,local.z);
  float scratches=grain(uv*vec2(92,6)+uv.y*9.);
  float abrasion=grain(uv*vec2(3,24));
  float rough=clamp(.055+abrasion*.18+.4*(scratches-.5),.026,.45);
  float edge=smoothstep(.68,.95,abs(local.x));
  float wear=smoothstep(.54,.82,scratches)*(.46+.53*edge);
  vec3 shell=mix(vec3(.117,.54,.46),vec3(.36,.26,.72),smoothstep(.18,.79,grazing));
  vec3 f0=spec.y==0.?vec3(.074,.112,.15):spec.y==1.?shell
         :spec.y==2.?vec3(.77,.85,.91):vec3(.93,.364,.085);
  if(spec.x==3.) f0=mix(f0,vec3(.93,.97,1.),edge);
  vec3 c=cards(reflect(-v,n),rough)*(f0+wear*.26+sq(sq(grazing))*.35);
  c+=(.026+wear*.048+edge*.11+.22*max(0.,dot(n,vec3(-.47,.73,.46))))*f0;
  if(spec.x==3.) c+=FOIL*edge*(.38+.49*wear);
  if(spec.y==4.) c=SUN*2.8;
  if(spec.y==5.){
    // Staggered compound lenses under one curved, recessed strip of amber glass.
    vec2 p=vec2(local.x*4.5,local.z*19.);
    vec2 pixel=fwidth(p);
    p.x+=.5*mod(floor(p.y),2.);
    vec2 q=abs(fract(p)-.5);
    float facet=max(q.x,dot(q,vec2(.5,.866)));
    float cell=1.-smoothstep(.31,.49,facet);
    float aa=1.-smoothstep(.32,.85,max(pixel.x,pixel.y));
    float ommatidia=mix(.56,cell,aa);
    float slit=exp(-sq(local.x*3.8)-sq((local.z-.52)*2.34));
    c=vec3(.13,.007,.002)+vec3(1.,.078,.009)*(.21+ommatidia)*sq(1.-grazing);
    c+=SUN*slit*(.86+4.8*ommatidia);
    c+=vec3(2.4,1.74,1.37)*pow(max(dot(n,normalize(v+vec3(-.4,.7,.28))),0.),68.);
  }
  if(spec.y<=3.){
    float orange=max(0.,dot(n,vec3(.82,.2,-.51)));
    float cyan=max(0.,dot(n,vec3(-.63,.53,-.57)));
    c+=(.15+sq(grazing))*(.21+f0)*(1.36*orange*SUN+2.12*cyan*FOIL);
    if(spec.x==3.){
      float cut=abs(local.x+.018*(scratches-.5));
      c*=.32+.68*smoothstep(.085,.18,cut);
      c+=FOIL*.46*exp(-sq(26.*(cut-.146)));
    }
  }
  c*=.31+.69*smoothstep(0.,.5,world.y);
  c+=COLD*.005*max(1.-world.z,0.);
  color=vec4(c,1.);
}`

// A blast door at the far end, interrupted by load-bearing ribs and smoke.
export const HALL=VIEW+`
uniform sampler2D uMirror;
out vec4 color;
float seam(vec2 p){
  vec2 w=max(fwidth(p),vec2(.0001));
  vec2 s=smoothstep(vec2(.002),w+.004,abs(fract(p+.5)-.5));
  return .34+.66*min(s.x,s.y);
}
vec3 room(vec3 eye,vec3 d){
  const vec3 wall = vec3(7.4,9.,-7.8);
  vec3 t=(vec3(sign(d.x)*wall.x,wall.yz)-eye)/d;
  float far=min(min(t.x,d.z<0.?t.z:99.),d.y>0.?t.y:99.);
  vec3 p=eye+d*far;
  vec2 q=vec2(far==t.x?p.z:p.x, far==t.y?p.z:p.y);
  float dirt=.16+.42*grain(q*1.11)+.37*grain(q*15.)+.32*grain(q*59.);
  dirt*=seam(q/2.9);
  vec3 c=vec3(.017,.026,.032)*dirt;
  vec2 ring=p.xy-vec2(0,4.27);
  float r=length(ring);
  float a=atan(ring.y,ring.x);
  if(far==t.z){
    c*=.37+smoothstep(2.69,4.2,r);
    c+=COLD*dirt*(.29*exp(-sq((r-3.04)*8.))+.49*exp(-sq((r-3.49)*5.)));
    c*=.62+.38*smoothstep(.013,.051,abs(sin(a*16.)));

    c+=COLD*(2.55*exp(-sq((r-3.28)*25.))+.14*exp(-sq((r-3.28)*2.1)))*smoothstep(.04,.14,abs(sin(a*8.)));
    c+=vec3(1.,.22,.055)*exp(-sq((abs(p.x)-5.3)*17.))*step(p.y,1.4);
  }
  float fog=0.;
  for(int i=0;i<6;i++){
    float z=7.5-3.*float(i);
    float h=(z-eye.z)/d.z;
    vec2 u=eye.xy+h*d.xy;
    float x=abs(u.x);
    float border=max(x-.36*min(7.4-u.y,0.),u.y-.81);
    if(h<=0.||h>=far)continue;
    float off=abs(border-6.);
    float rib=1.-smoothstep(6.06,6.14,border);
    c=mix(vec3(.004,.008,.012)+COLD*.14*exp(-sq(off*27.)),c,rib);
    c+=COLD*.084*exp(-sq((border-6.38)*7.));
    float bar=abs(x-5.58);
    float window=exp(-sq(bar*17.))*smoothstep(2.2,2.3,u.y)*(1.-smoothstep(5.4,5.48,u.y));
    float slit=exp(-sq((u.y-6.51)*18.))*smoothstep(2.5,2.6,x)*(1.-smoothstep(4.7,4.8,x));
    c+=COLD*(window*2.7+slit*4.1);
    float shaft=exp(-sq((x-.48*u.y-.22)*.94))*smoothstep(.5,5.9,u.y);
    fog+=shaft*.065;
    c+=COLD*(exp(-sq(bar*1.8)-sq((u.y-3.85)*.56))*.16+.05*exp(-sq(off*2.)));
  }
  vec2 smokeUV=(eye.xy+d.xy*min(far,12.))*.74+vec2(.12*uTime,0.);
  float smoke=.36+.79*grain(smokeUV)+.39*grain(smokeUV*3.);
  c+=vec3(.32,.55,1.)*smoke*(1.6*fog+.062*exp(-sq((p.y-1.)*.56))+.13*exp(-sq((r-3.3)*.5)));
  return c*.23;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 ray=normalize(uCam*vec3((2.*uv-1.)*vec2(uRes.x/uRes.y,1.),-uLens));
  vec3 eye=uEye;
  if(uFlip<0.){eye.y*=-1.;ray.y*=-1.;}
  if(uFlip<0.||ray.y>=0.||-eye.y/ray.y>=(eye.z+7.8)/-ray.z){
    color=vec4(room(eye,ray),1.);
    return;
  }
  vec2 p=(eye-ray*(eye.y/ray.y)).xz;
  vec2 delta=noise2(p*vec2(2.5,14.))-.5;
  float dirt=grain(p*3.)*.61+grain(p*42.)*.39;
  float puddle=smoothstep(.29,.56,grain(p*.81)*.55+dirt*.45);
  vec2 warp=delta*vec2(.019,.064)+vec2(.001,.022)*(grain(p*95.)-.5);
  vec3 c=texture(uMirror,uv+warp*(1.-.69*puddle)).rgb;
  c*=.103+.38*puddle;
  float rail=abs(abs(p.x)-2.65);
  float rim=exp(-sq((rail-.15)*89.));
  c*=.32+.68*smoothstep(.10,.16,rail);
  c+=COLD*(rim*.36+exp(-sq((rail-.094)*65.))*.13)*dirt;
  c+=vec3(1.,.31,.046)*exp(-sq(rail*32.))*step(.78,fract(p.y*.61))*.85;
  c+=COLD*(.009+.033*dirt);
  c*=seam(p*vec2(.38,.74))*(.69+.61*dirt);
  vec2 feet=vec2(abs(p.x),p.y);
  float shadow=exp(-sq(2.3*(feet.x-3.44))-sq(1.58*(feet.y-.94)));
  shadow+=exp(-sq(1.77*(feet.x-3.94))-sq(1.54*(feet.y+5.1)));
  c*=1.-.79*shadow;
  c*=1.-.68*exp(-sq(p.x*.44)-sq((p.y+.5)*.5));
  color=vec4(c,1.);
}`
export const MOTES=VIEW+`
uniform float uAge,uSide,uSnare;
out vec4 tint;
out vec2 uv;
float hash(float t){return fract(sin(t*19.573+814.6)*8731.5);}
void main(){
  float i=float(gl_InstanceID);
  vec3 rnd=vec3(hash(i),hash(i+43.287),hash(i+.63));
  vec3 w=vec3(hash(i+.811),hash(i+12.31),hash(i+.182));
  uv=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  if(i<380.){
    float birth=1.+rnd.z*.57;
    float t=(uAge-birth)*.343;
    float life=.11+w.y*.49;
    if(t<0.||t>life){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 p=vec3(uSide*(2.51-2.97*smoothstep(.6,1.62,birth)),.022,4.77);
    vec3 v=vec3(uSide*(w.z*12.-8.),.45+6.2*sq(w.x),(rnd.y-.36)*10.);
    p+=v*t;
    p.y-=9.*t*t;
    v.y-=18.*t;
    p.y=abs(p.y);
    vec4 head=project(p);
    vec4 tail=project(p-v*(.006+.019*rnd.x+.009*uSnare));
    vec2 path=(head.xy/head.w-tail.xy/tail.w)*uRes;
    vec2 perp=normalize(vec2(-path.y,path.x));
    head.xy+=head.w*(path*(uv.x-1.)*.5+perp*uv.y*(1.11+1.44*rnd.y))/uRes;
    gl_Position=head;
    tint=vec4(vec3(9.,1.26+2.21*rnd.y,.13),1.-smoothstep(life*.39,life,t));
  }else{
    vec3 p=rnd*vec3(13.,7.,15.)-vec3(6.5,0.,6.);
    p+=.35*sin(w*6.28+uTime*.61);
    gl_Position=project(p);
    gl_Position.xy+=uv*(.005+.021*w.y)*vec2(uRes.y/uRes.x,1.);
    tint=vec4(COLD,.15+.53*w.z);
  }
}`

export const TRAIL=VIEW+`
in vec4 tint;
in vec2 uv;
out vec4 color;
void main(){color=vec4(tint.rgb,tint.a*(1.-smoothstep(.0,1.,dot(uv,uv))));}
`

export const FINISH=VIEW+`
uniform sampler2D uSrc;
uniform float uHDR;
out vec4 color;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 c=texture(uSrc,uv).rgb;
  c*=1.-1.53*dot(uv-.5,uv-.5);
  if(uHDR<.5)c=pow(max(c/(.65+c),vec3(0.)),vec3(.67));
  color=vec4(c,1.);
}`
