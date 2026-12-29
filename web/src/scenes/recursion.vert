
layout(location=0) in vec3 origin;
layout(location=1) in vec3 axisU;
layout(location=2) in vec3 axisV;
layout(location=3) in float surface;
uniform vec2 uRes;
uniform float uClock, uFlow, uKick, uBass, uSnare, uHats, uOpen, uTravel;
uniform bool uShard;
out vec2 uv;
out vec3 pos;
flat out vec3 normal;
flat out vec2 span;
flat out float kind;
flat out float seed;

mat2 rot(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 bez(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  vec3 ab=mix(a,b,t), bc=mix(b,c,t), cd=mix(c,d,t);
  return mix(mix(ab,bc,t),mix(bc,cd,t),t);
}
vec3 current(float t, float travel) {
  const vec3 a=vec3(-4.445,.399,4.);
  const vec3 b=vec3(-1.617,-.449,-.970);
  const vec3 c=vec3(-.564,-.624,-2.03);
  const vec3 d=vec3(-.275,-.484,-.50);
  if(t<1.6) return bez(a,vec3(-3.68,.10,2.17),vec3(-2.63,-.24,.38),b,t/1.6);
  if(t<2.6) return bez(b,vec3(-.966,-.53,-1.75),vec3(-.778,-.615,-2.04),c,t-1.6);
  if(t<3.9) return bez(c,vec3(-.149,-.67,-2.01),vec3(-.305,-.574,-1.),d,(t-2.6)/1.3);
  float z=(exp(.73*(t-3.9))-1.)*1.3-.5;
  float phase=.63*z-.72*uClock;
  vec2 p=mix(d.xy,vec2(-.01,-.27),smoothstep(-1.,2.8,z));
  p+=smoothstep(-.5,4.,z)*(.12+.07*uBass+.25*uOpen)*vec2(sin(phase),cos(phase*.91));
  return vec3(p,z+travel*smoothstep(-.5,.13,z));
}

void main() {
  int tri=gl_VertexID%6;
  uv=vec2(tri==1||tri==4||tri==5,tri==2||tri==3||tri==5);
  float a=uClock, idle=1.-uOpen;
  float travel=uTravel*uOpen;
  vec3 eye=mix(vec3(.331+.016*sin(.73*a)-.027*uKick,-.35+.019*sin(a),-3.35+.023*sin(a*.47)+.048*uKick),
               vec3(.18*sin(.82*a),.13*cos(.66*a),.49+uTravel),uOpen);
  if(!uShard) {
    pos=origin+axisU*uv.x+axisV*uv.y;
    span=vec2(length(axisU),length(axisV));
    normal=normalize(cross(axisU,axisV));
    normal*=sign(dot(eye-pos,normal));
    // Repeat the finish across each camera wrap. Only the distant halls stretch.
    vec3 key = vec3(origin.xy,mod(origin.z+.001,2.4));
    seed=fract(sin(dot(floor(key*25.),vec3(18.32,44.7,11.31)))*127.47);
    float farRun=max(pos.z-travel-7.,0.);
    pos.z+=farRun*farRun*.057;
    kind=surface;
  } else {
    uint id=uint(gl_InstanceID)*13u;
    seed=hash(id+1u);
    float t=mod(hash(id)*9.9+.82*uFlow,9.9);
    vec3 p=current(t, travel);
    float flight=smoothstep(3.7,5.5,t);
    float spread=(.009+.056*pow(hash(id+2u),2.8)+.014*uSnare+.015*uBass)*(.65+.55*smoothstep(.25,3.,t));
    float wave=1.7*t-2.4*uFlow;
    p.xy+=spread*vec2(sin(wave),cos(1.3*wave))*(.26+.33*uBass);
    p+=(vec3(hash(id+3u),hash(id+4u),hash(id+5u))-.5)*spread*(2.6+.9*flight+uHats);
    float r=(.0012+.0138*pow(hash(id+6u),7.5))*(.37+smoothstep(1.3,2.64,t)*.58)*(1.+flight*(.18+.61*uOpen));
    r*=smoothstep(0.,.30,t)*(1.-smoothstep(9.4,9.9,t));
    float spin=6.28*hash(id+7u)+uFlow*(2.8*hash(id+8u)-1.)+.45*uSnare;
    float pitch=6.28*hash(id+9u)+.6*a;
    vec3 x=vec3(cos(spin),sin(spin),0.);
    vec3 y=vec3(-sin(spin)*cos(pitch),cos(spin)*cos(pitch),sin(pitch));
    vec3 z=cross(x,y);
    int face=gl_VertexID/6;
    vec3 u=face==0?x:face==1?y:z;
    vec3 v=face==0?y:face==1?z:x;
    normal=cross(u,v);
    normal*=sign(dot(normal,eye-p));
    pos=p+r*(normal+u*(2.*uv.x-1.)+v*(2.*uv.y-1.));
    kind=7.;
    span=vec2(2.*r);
  }
  vec3 p=pos-eye;
  float yaw=.265*idle, tilt=-.06*idle;
  p.xz=rot(yaw)*p.xz;
  p.yz=rot(tilt)*p.yz;
  float roll=-.32+.016*sin(.89*a)+uOpen*(.62*sin(.75*a)+.17*sin(1.73*a));
  vec2 axis=vec2(tan(yaw)/cos(tilt),tan(tilt));
  float f=1.055-.39*uOpen;
  vec2 vanishing=mix(vec2(.32,-.16),vec2(.075*cos(.82*a),-.047*sin(.66*a)),uOpen);
  vec2 clip=f*rot(roll)*(p.xy+p.z*axis)+vanishing*p.z;
  gl_Position=vec4(2.*clip*vec2(uRes.y/uRes.x,1.),.99998*p.z-.055,p.z);
}
