precision highp float;
in vec4 vRain;
out vec4 frag;
void main(){
  vec2 p=gl_PointCoord-.5;
  p.x=(p.x+p.y*vRain.y)/vRain.x;
  float trail=exp(-10.*dot(p,p));
  trail+=.72*(1.-vRain.w)*exp(-19.*p.x*p.x-143.*(p.y-.24)*(p.y-.24));
  frag=vec4(vRain.z*trail,0.,0.,0.);
}
