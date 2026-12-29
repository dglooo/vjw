precision highp float;
in vec2 vDrop;
out vec4 frag;
void main(){
  vec2 p=gl_PointCoord-.5;
  p.x*=mix(4.,1.,vDrop.y);
  float a=1.-smoothstep(.09,.5,length(p));
  frag=vec4(a*vDrop.x,0.,0.,1.);
}
