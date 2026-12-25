precision highp float;
in vec4 vDrop;
out vec4 frag;
void main() {
  vec2 p=gl_PointCoord-.5;
#ifdef DUST
  p.x+=p.y*(vDrop.w-.5);
  float shape=length(p*vec2(.84+.39*vDrop.z,1.));
  frag=vec4(vDrop.x,.003,.002,vDrop.y*(1.-smoothstep(.17,.51,shape)));
#else
  vec2 axis=vec2(cos(vDrop.x),sin(vDrop.x));
  p=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
  float trail=exp2(-p.x*p.x*(1150.-615.*vDrop.z)-p.y*p.y*13.);
  frag=vec4(mix(.22,1.3,vDrop.z),.005,.005,vDrop.y*trail*(1.+vDrop.w*p.y));
#endif
}
