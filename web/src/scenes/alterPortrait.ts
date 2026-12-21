import { ARTICULATE } from './faceKit'

// Alter Ego · VeeJay Wizard. Pose the mirrored halves of each ICT head,
// including the eyelids, in the same space as the corneas and lashes.
export const PROJECTION = `
uniform vec2 uRes;
uniform float uTurn,uTime,uBass,uHats;
uniform vec4 uPose[6];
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
out float tone,cover;
flat out float right;
${PROJECTION}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
${ARTICULATE}
// Project the chin past the labiomental fold. Give the jaw an angle behind
// the hollow of the cheek, and carry the brow into a receding forehead.
void sculptProfile(inout vec3 p,inout vec3 n,vec3 q){
  float front=smoothstep(.35,.76,q.z);
  float chin=front*bell((q.y+1.116)/.161);
  float mouth=front*bell((q.y+.804)/.152)*bell(q.x/.306);
  float jaw=bell((q.y+.909+.215*q.z)/.157)*bell((q.z-.21)/.41)*smoothstep(.22,.53,q.x);
  float cheek=bell((q.y+.364)/.137)*bell((q.x-.496)/.213)*front;
  float hollow=bell((q.y+.646)/.183)*bell((q.z-.437)/.24)*smoothstep(.39,.61,q.x);
  float brow=bell((q.y-.022)/.087)*front;
  p.z+=.102*chin-.068*mouth+.042*cheek+.037*brow-.109*front*smoothstep(.092,.598,q.y);
  p.y-=.24*(q.y+.803)*mouth+.073*jaw;
  p.x+=.061*jaw-.064*hollow;
  n.y+=.31*jaw+4.4*(q.y+1.116)*chin-2.9*(q.y+.646)*hollow+3.6*(q.y+.364)*cheek;
  n.z-=2.5*(q.z-.437)*hollow;
}
void main(){
  int side=uPart==1 ? 1 : gl_InstanceID/2;
  right=float(side);
  float mirror=gl_InstanceID%2==0 ? -1. : 1.;
  float turn=right*uTurn;
  vec4 a=uPose[side*3], b=uPose[side*3+1], muscles=uPose[side*3+2];
  cover=1.;
  float sex=mix(-.86,.89,right), bone=mix(.93,-.08,right);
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
    if(side==0) sculptProfile(p,n,model);
    // Lift at the corners, let the lower lip and chin follow the jaw.
    float mouth=bell((model.y+.79)/.164)*smoothstep(.39,.75,model.z);
    float jaw=(1.-smoothstep(-.86,-.764,model.y))*smoothstep(-.24,.64,model.z);
    float smile=mouth*bell((model.x-.227)/.096);
    p.y+=smile*(.014+.026*turn)*(1.-.89*muscles.z)-jaw*(.051*a.z+.009*uBass);
    p.x*=1.+mouth*.026*turn;
    p.z+=mouth*right*.018;
    if(any(greaterThan(muscles,vec4(0.)))){
      // The same muscle groups as The Choir, with less travel in close-up.
      vec3 rest=p;
      float lip=0., grin=smoothstep(.34,1.,muscles.y);
      articulate(p,n,model,mirror,norm.y,muscles*vec4(.61,.73-.12*grin,.53,.46),cover,lip);
      // Keep the cheek lift, but let the nostril and lower lip travel less in depth.
      float front=smoothstep(.45,.77,model.z);
      float press=front*smoothstep(.0,.36,muscles.z);
      float nostril=bell((model.y+.533)/.114)*bell((model.x-.147)/.141);
      p.yz=mix(p.yz,rest.yz,.71*press*nostril);
      float lipRoll=press*bell((model.y+.879)/.184)*(1.-smoothstep(.03,.65,muscles.x));
      p.z=mix(p.z,rest.z,mix(.62,.44,right)*lipRoll);
      p.z-=.041*(1.-right)*grin*front*bell((model.y+.741)/.081)*bell(model.x/.216);
      cover=mix(1.,cover,smoothstep(.0,.09,max(muscles.x,muscles.z)));
      cover*=1.-.83*press*lip*bell((model.y+.805+.31*model.x*model.x)/.012);
      tone+=.056*lip*muscles.z;
    }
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
  vec2 uv=center+mix(.432,.531,right)*p.xy;
  gl_Position=vec4(project(uv),-.48*p.z,1.);
}`
