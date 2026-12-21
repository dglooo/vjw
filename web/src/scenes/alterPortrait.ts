// Alter Ego · VeeJay Wizard. Pose the mirrored halves of each ICT head,
// including the eyelids, in the same space as the corneas and lashes.
export const PROJECTION = `
uniform vec2 uRes;
uniform float uTurn,uTime,uBass,uHats;
uniform vec4 uPose[4];
vec2 project(vec2 p) { return 2.*p*min(uRes.y/.886,uRes.x/1.42)/uRes; }
vec2 anchor(float right) {
  float dx=mix(-.167*uTurn,-.23*uTurn*uTurn,right);
  return vec2(mix(-.477,.52,right)+dx+(1.-2.*right)*.006*uBass,.128);
}
float bell(float x) { return exp(-x*x); }`

export const PORTRAIT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in float ao;
layout(location=3) in vec3 fem;
layout(location=4) in vec3 femN;
layout(location=5) in vec3 strong;
layout(location=6) in vec3 strongN;
layout(location=7) in vec3 blink;
uniform int uPart;
uniform vec4 uQuant;
out vec3 model,normal;
out float tone;
flat out float right;
${PROJECTION}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  int side=uPart==1 ? 1 : gl_InstanceID/2;
  right=float(side);
  float mirror=gl_InstanceID%2==0 ? -1. : 1.;
  float turn=right*uTurn;
  vec4 a=uPose[side*2], b=uPose[side*2+1];
  float sex=mix(-.73,.89,right), bone=mix(.45,-.08,right);
  vec3 eye=vec3(.31002,-.12998,.59996)
    -vec3(.03181,.02145,.00754)*sex-vec3(.00273,-.00006,.00846)*bone;
  float opened=smoothstep(.52,.94,turn)*clamp(.847+.08*b.y+.022*sin(2.1*uTime),.78,1.);
  float closed=1.-opened;
  vec3 p,n;
  int i=gl_VertexID, k=i%6;
  vec2 corner=vec2(k==1||k==2||k==4?1.:0., k==2||k==4||k==5?1.:0.);
  if(uPart==1){
    vec2 uv=vec2(i/6%24,i/144)+corner;
    vec2 angle=3.141593*(uv/vec2(24.,16.)-.5);
    n=vec3(sin(angle.x)*cos(angle.y),sin(angle.y),cos(angle.x)*cos(angle.y));
    p=eye-vec3(0.,0.,.008+.02*closed)+n*(.131-.0105*sex);
    model=n*vec3(mirror,1.,1.);
    tone=opened;
  }else if(uPart==2){
    // Tapered lash ribbons root on the upper lid along its measured blink arc.
    float j=float(i/30), t=(float(i/6%5)+corner.y)/5.;
    float s=(j/67.-.5)*1.92;
    float seed=fract(sin(j*39.71)*3721.);
    float len=(.54+.46*seed)*(1.-.6*s*s)*(.89+.38*s);
    vec3 down=vec3(.327+.149*s,-.181+.032*s*s,.747-.068*s*s-.022*s);
    vec3 up=vec3(.299+.128*s,-.10-.045*s*s,.712-.049*s*s-.026*s);
    up=mix(vec3(.291+.13*s,-.193+.032*s*s,.72-.063*s*s-.024*s),up,opened);
    p=mix(down,up,right);
    p+=len*t*vec3(.024+.037*s+.008*sin(j),-.029+.052*opened+.029*t,.116-.029*t);
    p.x+=(corner.x-.5)*.006*(1.-t);
    model=vec3(t,seed,opened);
    n=vec3(0.,0.,1.);
    tone=1.;
  }else{
    model=pos*uQuant.x;
    p=model+fem*(uQuant.y*sex)+strong*(uQuant.z*bone)+blink*(uQuant.w*1.27*closed);
    n=norm+2.*(femN*sex+strongN*bone);
    tone=ao;
    // Lift at the corners, let the lower lip and chin follow the jaw.
    float mouth=bell((model.y+.79)/.164)*smoothstep(.39,.75,model.z);
    float jaw=(1.-smoothstep(-.86,-.764,model.y))*smoothstep(-.24,.64,model.z);
    float smile=mouth*bell((model.x-.227)/.096);
    p.y+=smile*(.014+.026*turn+.022*b.x)-jaw*(.051*a.z+.009*uBass);
    p.x*=1.+mouth*(.045*b.x+.026*turn);
    p.z+=mouth*right*.018;
  }
  p.x*=mirror;
  n.x*=mirror;
  float yaw=(2.*right-1.)*mix(1.48+.159*a.x,.063*a.x,turn);
  float pitch=.129+.057*a.y+.018*uBass+.012*sin(1.78*uTime+right)-.039*turn;
  mat2 swivel=rot(yaw), nod=rot(pitch), roll=rot(.022*b.z+.009*sin(.73*uTime+right));
  p.yz=nod*p.yz;
  n.yz=nod*n.yz;
  p.xz=swivel*p.xz;
  n.xz=swivel*n.xz;
  p.xy=roll*p.xy;
  n.xy=roll*n.xy;
  normal=n;
  vec2 center=anchor(right)+vec2(.011*b.z,.175+.034*b.w-.025*turn);
  vec2 uv=center+mix(.438,.531,right)*p.xy;
  gl_Position=vec4(project(uv),-.48*p.z,1.);
}`
