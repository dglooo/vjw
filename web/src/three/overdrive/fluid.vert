precision highp float;
precision highp int;
in vec3 position, normal;
in vec2 uv;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec4 uTime, uBeat;
uniform float uDrive, uPart;
out vec3 P, N;
const float tau=6.2831853;
float hash(float p){
  p=fract(p*.1031);
  p*=p+33.33;
  p*=p+p;
  return fract(p);
}
vec3 origin, path, kink, radial, tangent;
float width, phase, cap;
vec3 spine(float t){
  return origin+t*(path+(1.-t)*kink);
}
vec3 skin(float t, float a){
  float e=1.-t;
  float swell=.86+.075*sin(t*14.-phase)+.045*sin(t*31.+phase);
  float w=width*(.96*pow(max(0.,e),5.)+.112*e+.016)*swell;
  w+=cap*sqrt(max(0.,1.-pow(min(1.,abs(t-.95)*20.),2.)));
  float crease=sin(3.*a+4.*t+phase)+.54*sin(5.*a-11.*t+phase);
  w*=1.+(.067+.058*e)*crease;
  float stretch=1.+.9*e*e;
  return spine(t)+(sin(a)*tangent*stretch+cos(a)*radial)*w;
}
void main(){
  if(uPart>7.5){
    float a=atan(position.x,position.z);
    float standing=smoothstep(-.2,.45,cos(a));
    float wave=a*19.+uTime.y*2.;
    float ripples=a*41.-uTime.y*1.5;
    float q=.009*sin(wave)+.005*sin(ripples);
    P=position;
    P.y+=q+standing*(.023*uTime.z+.018*uBeat.x+.14*uDrive)-.116*(1.-standing);
    vec3 slope=vec3(cos(a),0.,-sin(a))*(.233*cos(wave)+.28*cos(ripples));
    N=normalize(normal-normal.y*slope);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    return;
  }
  float id=float(gl_InstanceID);
  float idx=mod(id,68.), seed=idx+2.;
  float x=hash(seed), y=hash(seed+72.), z=hash(seed+173.);
  float a=(idx+.54*x)*tau/68.;
  radial=vec3(sin(a),0.,cos(a));
  tangent=vec3(radial.z,0.,-radial.x);
  float nearSide=smoothstep(-.08,.54,radial.z);
  float open=uTime.z;
  // Thin satellite threads break away between the larger jets.
  float strand=mod(idx,3.)==0.?1.:.23+.39*z;
  float drive=uBeat.x;
  phase=x*tau+uTime.y*(1.41+.71*z);
  float depth=nearSide*(.67+.48*y+.13*sin(phase))*(.72+.34*x);
  float power=.126+.281*open+.113*drive+.06*uTime.w;
  float lift=power*strand*depth;
  origin=radial*(.744+.01*sin(phase)) + vec3(0.,-.024+uDrive*.14,0.);
  float lean=1.04*(z-.45)+.17*sin(phase);
  path=vec3(0.,.03+lift,0.)+lift*(radial*(.67*x-.22+.33*max(0.,-radial.x))+tangent*lean);
  kink=lift*(tangent*(.37*sin(phase)+uBeat.y*.27*cos(a*5.))+.17*radial*cos(phase));
  width=(.045+.047*strand)*(.79+.38*y)*nearSide;
  cap=.028*strand*depth*(.58+.42*open)*(.43+.57*pow(.5+.5*cos(phase*1.74),2.));
  if(uPart<6.5){
    float t=uv.y;
    float s=uv.x*tau;
    P=skin(t,s);
    vec3 dx=skin(t,s+.017)-skin(t,s-.017);
    vec3 dy=skin(t+.002,s)-skin(t-.002,s);
    N=nearSide>0.?normalize(cross(dx,dy)):radial;
  }else{
    float k=hash(id+119.), b=hash(id+449.), h=hash(id+361.);
    float t=fract(k+uTime.y*(.18+.31*h));
    float flight=sin(t*3.14159);
    vec3 spray=radial*(b-.39)+tangent*(h-.5);
    vec3 v=.72*path+spray*(.82+.26*uBeat.z)+vec3(0.,.27+.49*k,0.);
    float r=(.0014+.016*pow(b,4.))*(.54+.51*open+.32*uBeat.w);
    r*=smoothstep(0.,.14,flight)*(.35+.65*nearSide);
    P=spine(.98)+v*t*(.55+.66*open+.15*drive);
    P.y-=.92*t*t*(.55+.66*open);
    P+=r*position;
    N=normal;
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
