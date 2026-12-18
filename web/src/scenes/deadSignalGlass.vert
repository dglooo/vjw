#version 300 es
// One pane. Adjacent triangles share the same jittered ends before impact.
precision highp float;
uniform vec2 uRes;
uniform float uFlight;
out vec2 pane;
out vec3 edge;
flat out vec3 fracture;
flat out vec3 normal;
flat out vec2 noiseId;
flat out float phase;
const float tau=6.2831853;
const vec2 origin=vec2(-.321,-.104);
float hash(float f){
  vec3 p=fract(f*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec2 vertex(float i,float j){
  if(j<.5)return vec2(0.);
  float k=mod(i,28.);
  float a=(k+.78*hash(k+41.)+.32*(hash(k+32.*j)-.5))*tau/28.;
  float r=.008*pow(1.96,j-1.)*(.76+.5*hash(j*100.+k));
  return r*vec2(cos(a),sin(a));
}
float split(float i){
  float k=mod(i,28.);
  if(k==16.||k==11.)return 1.;
  if(k<5.||k>24.)return .2+.41*hash(k+3.);
  return .06+.79*pow(hash(k+5.),2.7);
}
void main(){
  int id=gl_VertexID/3;
  int v=gl_VertexID%3;
  bool upper=id%2==1;
  float ray=float(id/2%28), row=float(id/56);
  vec2 a=vertex(ray,row+1.),b=vertex(ray+1.,row),c=upper?vertex(ray+1.,row+1.):vertex(ray,row);
  vec2 center=(a+b+c)/3.;
  edge=v==0?vec3(1,0,0):v==1?vec3(0,1,0):vec3(0,0,1);
  pane=v==0?a:v==1?b:c;
  float crosscut=.27*pow(hash(ray+171.*(upper?row+1.:row)),3.);
  fracture=upper?vec3(split(ray+1.),crosscut,.07):vec3(crosscut,split(ray),.07);
  float index=float(id);
  noiseId=vec2(hash(index+12.),hash(index+961.));
  phase=max(0.,uFlight-.047*length(center)-.06*noiseId.x);
  vec3 point=vec3(pane-center,0.);
  normal=vec3(0,0,1);
  mat2 x=turn(phase*(noiseId.x-.5)*16.);
  mat2 y=turn(phase*(noiseId.y-.5)*19.);
  mat2 roll=turn(phase*(hash(index+17.)-.5)*7.);
  point.zy=x*point.zy; normal.zy=x*normal.zy;
  point.zx=y*point.zx; normal.zx=y*normal.zx;
  point.xy=roll*point.xy; normal.xy=roll*normal.xy;
  vec2 impulse=vec2(cos(index),sin(index))*(.21+.56*hash(index+29.));
  point.xy+=center+origin+phase*(impulse+center*.65);
  point.y-=phase*phase*.56;
  float z=1.-point.z-phase*(.92+1.87*hash(index+77.));
  gl_Position=vec4(point.xy*vec2(uRes.y/uRes.x,1.)*2.,.04,z);
}
