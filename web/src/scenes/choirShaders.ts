// The Choir · original shaders for the project's MIT ICT FaceKit mesh.
// Each pair of instances mirrors the same half. Eyeballs share the skin transform
// and depth buffer, so it is the animated lids that define the aperture.
export const CHOIR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float ao;
layout(location=3) in vec3 shape;
layout(location=4) in vec3 shapeN;
layout(location=5) in vec3 bone;
layout(location=6) in vec3 boneN;
layout(location=7) in vec3 blink;
uniform vec4 uQuant;
uniform float uAspect, uPhase, uBass, uHats, uLift, uEyes;
uniform vec3 uHead;
uniform vec4 uMuscles; // jaw, smile, bass face, pucker
uniform bool uSphere;
out vec3 vLocal, vNormal, vSocket;
out float vAo, vLip;
flat out float vSeed;
mat2 rot(float a) {
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}
// Bind to the neutral half-mesh so every singer moves the same tissue.
void articulate(inout vec3 p, inout vec3 n, vec3 q, float mirror){
  if(q.y>.31) return;
  float smile=uMuscles.y, press=uMuscles.z, purse=uMuscles.w;
  float skew=-mirror*smoothstep(0.,.224,q.x);
  float front=smoothstep(.39,.73,q.z);
  float seam=q.y+.805+.31*q.x*q.x;
  if(q.y<-.39){
    // The lips have separate inner rims. Use their opposing normals at the fold.
    float lower=1.-smoothstep(-.006,.006,seam-.012*normal.y);
    float jaw=mix(1.-smoothstep(-1.03,-.57,q.y),lower,(1.-smoothstep(.124,.249,q.x))*front);
    mat2 hinge=rot(.26*uMuscles.x*jaw*smoothstep(-.36,.32,q.z));
    vec2 joint=vec2(-.28,-.065);
    p.yz=joint+hinge*(p.yz-joint);
    n.yz=hinge*n.yz;
    float lips=front*(1.-smoothstep(.06,.30,abs(seam)))*(1.-smoothstep(.223,.47,q.x));
    float side=smoothstep(.015,.218,q.x);
    float lift=lips*smile;
    p.x+=q.x*lips*(.425*smile-.39*purse);
    p.y+=lift*(.012+.137*side)+.16*seam*lips*purse;
    p.z+=lips*(.105*purse-.068*side*smile);
    n.xy=rot(.63*lift*smoothstep(0.,.12,q.x))*n.xy;
    // Roll the broad lower lip over the upper lip, then carry the chin with it.
    float squeeze=press*(1.-.86*smoothstep(.09,.88,uMuscles.x));
    float clampLip=squeeze*lips;
    // Carry the low corner across the jaw so the skin stays continuous.
    float cant=squeeze*front*(1.-smoothstep(.215,.516,q.x))*(1.-smoothstep(.035,.475,abs(seam)));
    float chin=squeeze*front*(1.-smoothstep(.073,.32,q.x))*(1.-smoothstep(-.318,-.105,seam));
    p.x+=clampLip*(.19*q.x+.041*mirror);
    p.y+=clampLip*(.085-.13*seam)+cant*(.136*skew-.107*side)+.11*chin;
    p.z+=clampLip*(.19*(1.-smoothstep(-.10,.024,seam))-.012)+.122*chin;
    n.xy=rot(clampLip*(-.35-.56*mirror)*smoothstep(0.,.108,q.x))*n.xy;
    n.yz=rot(-.24*clampLip*lower)*n.yz;
    // Occlude the inside of the actual mouth and polish just the outer lip.
    float arch=q.z+1.85*q.x*q.x;
    float rim=1.-smoothstep(.173,.246,q.x);
    vAo*=1.-rim*(1.-smoothstep(.856,.902,arch))*smoothstep(-.98,-.87,q.y)*smoothstep(.03,.35,q.z);
    vLip=rim*(1.-smoothstep(.045,.125,abs(seam)))*smoothstep(.883,.921,arch);
  }
  if(front>0.){
    vec2 cheek=(q.xy-vec2(.377,-.465))/vec2(.215,.236);
    float rise=front*smile*exp(-dot(cheek,cheek));
    p.yz+=vec2(.084,.072)*rise;
    n.xy+=.56*cheek*rise;
    // The folded cheek lifts the adjacent nostril more than the opposite one.
    vec2 fold=(q.xy-vec2(.238,-.486))/vec2(.184,.174);
    float curl=front*press*(.72+.55*skew)*exp(-dot(fold,fold));
    float bridge=front*press*(1.-smoothstep(.035,.222,q.x))*(1.-smoothstep(.01,.185,abs(q.y+.462)));
    p.yz+=vec2(.127,.089)*curl+vec2(.063,-.019)*bridge;
    n.xy+=.91*vec2(fold.x*smoothstep(0.,.104,q.x),fold.y)*curl;
    vec2 brow=(q.xy-vec2(.176,.073))/vec2(.205,.112);
    float knit=front*press*(.115+.178*skew)*exp(-dot(brow,brow))*smoothstep(-.092,.024,q.y);
    p.x-=.047*knit*smoothstep(0.,.142,q.x);
    p.yz+=vec2(-.106,.066)*knit;
    n.xy+=knit*vec2(.62*brow.x*smoothstep(0.,.1,q.x),1.1*brow.y);
  }
}
void main(){
  int id=gl_InstanceID/2;
  float mirror=float(2*(gl_InstanceID%2)-1);
  float col=float(id%5)-2., row=float(id/5);
  float seed=float(id)+1.;
  vSeed=seed;
  float fem=.94*sin(seed*2.367), strong=.9*cos(seed*1.47);
  float closed=1.-uEyes;
  vec3 eye=vec3(.31002,-.12998,.59996)
    -vec3(.03181,.02145,.00754)*fem-vec3(.00273,-.00006,.00846)*strong;
  vec3 p, n;
  vLip=0.;
  if(uSphere){
    int i=gl_VertexID, k=i%6;
    // 16 x 10 quads. Only the front hemisphere can be seen.
    vec2 uv=vec2(i/6%16,i/96)+vec2(k==1||k==2||k==4?1.:0., k==2||k==4||k==5?1.:0.);
    vec2 a=3.141593*(uv/vec2(16.,10.)-.5);
    n=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
    p=eye-vec3(0.,0.,.008+.02*closed)+n*(.131-.0105*fem);
    vLocal=p;
    vAo=1.;
  }else{
    p=position*uQuant.x+shape*(uQuant.y*fem)+bone*(uQuant.z*strong)
      +blink*(uQuant.w*1.3*closed);
    n=normal+2.*(shapeN*fem+boneN*strong);
    vAo=ao;
    // Roll the cut up behind the chin, away from the profile.
    float jaw=-1.29+.55*(1.-smoothstep(-.68,.61,p.z));
    p.y=max(jaw,p.y);
    vLocal=p; // Anchor the stone grain to the moving skin.
    articulate(p,n,position*uQuant.x,mirror);
  }
  vSocket=p-eye;
  p.x*=mirror;
  n.x*=mirror;
  // Leave space for the lips of the singer above each crown.
  if(p.y>.12) p.y=.12+.89*(p.y-.12);
  float broad=1.105+.053*sin(seed*3.59);
  p.x*=broad;
  n.x/=broad;
  // One orientation for all twenty singers, including the exposed eyes.
  mat2 turn=rot(-uHead.x), nod=rot(-.17-uHead.y), roll=rot(uHead.z);
  p.xz=turn*p.xz; n.xz=turn*n.xz;
  p.yz=nod*p.yz; n.yz=nod*n.yz;
  p.xy=roll*p.xy; n.xy=roll*n.xy;
  vNormal=n;
  float wave=uPhase-.82*col-.5*row;
  vec2 centre=vec2(col*.2,.408+.010*uLift-row*.246);
  float scale=(.122+.0045*row)*min(1.11,uAspect/1.63);
  scale*=1.+.04*uBass+.022*uHats*cos(wave);
  vec2 screen=centre+scale*p.xy/vec2(uAspect,1.);
  gl_Position=vec4(2.*screen,.66-.44*row-.18*p.z,1.);
}`

export const CHOIR_FS = `#version 300 es
precision highp float;
in vec3 vLocal, vNormal, vSocket;
in float vAo, vLip;
flat in float vSeed;
uniform bool uSphere, uTile;
uniform float uEyes;
out vec4 color;
float hash(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  vec3 x=vec3(1,0,0), y=x.zxy, z=x.yzx;
  return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
    mix(mix(hash(i+z),hash(i+z+x),f.x),mix(hash(i+z+y),hash(i+x+y+z),f.x),f.y),f.z);
}
float lobe(vec3 n, vec3 h, float gloss){
  return pow(max(0.,dot(n,normalize(h))),gloss);
}
void main(){
  vec3 n=normalize(vNormal);
  if(uSphere){
    float bulb=uEyes*(.94+.16*max(0.,n.z));
    color=vec4(bulb*vec3(1.,.996,.975),1.);
    return;
  }
  vec3 p=vLocal;
  float polish=1.;
  if(!uTile){
    vec3 q=p+vSeed;
    float cloud=noise(8.*q);
    float grit=noise(39.*q)-.5;
    float pore=noise(118.*q)-.5;
    polish=.8+.42*cloud+.37*grit+.42*pore;
    n=normalize(n+.065*vec3(grit,pore,cloud-.5));
  }
  // Soft overhead box and narrow vertical reflections on the temples.
  float sky=max(0.,dot(n,vec3(-.35,.79,.48)));
  float key=.26*lobe(n,vec3(-.26,.68,1.),12.)+.44*lobe(n,vec3(-.26,.68,1.),78.);
  float strip=.79*lobe(n,vec3(-.88,.52,.23),33.)+.46*lobe(n,vec3(.87,.42,.19),47.);
  float bounce=.115*lobe(n,vec3(.67,.12,1.),18.)+.08*lobe(n,vec3(-.22,-.55,1.),18.);
  float edge=pow(1.-clamp(n.z,0.,1.),3.)*smoothstep(-.4,.88,n.y);
  float socket=dot(vSocket*vec3(4.,6.4,3.3),vSocket*vec3(4.,6.4,3.3));
  float shade=.014+.142*sky+.14*edge+key+strip+bounce+.24*vLip*lobe(n,vec3(.12,.33,1.),9.);
  shade*=polish*(.065+.935*vAo)*(.54+.46*smoothstep(-1.24,-.17,p.y));
  shade*=1.-.45*exp(-socket);
  shade*=1.15-.38*smoothstep(.12,.69,p.y);
  vec3 stone=shade*vec3(.91,.95,1.);
  stone+=uEyes*.25*exp(-1.75*socket)*vec3(.98,.98,1.);
  color=vec4(stone,1.);
}`
