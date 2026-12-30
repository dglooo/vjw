in vec3 vSpore;
void main(){
  vec2 q=gl_PointCoord-.5;
  float a=vSpore.y;
  float twig=abs(dot(q,vec2(sin(a),cos(a))));
  float v=(1.-smoothstep(.0,.135,twig))*(1.-smoothstep(.19,.49,length(q)));
  frag=vec4((tint(vSpore.x)+.34)*v*vSpore.z,1.);
}
