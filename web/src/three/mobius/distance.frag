uniform vec2 uRes;
uniform float uTravel;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 q=uv*vec2(7.,4.);
  vec4 a=noiseAt(q*.76+uFlow*.16);
  vec4 b=noiseAt(q*2.65+a.rg*1.52-.16*uFlow);
  vec4 c=noiseAt(q*7.5+b.ga*1.77);
  float grain=.39*a.g+.16*b.a+.11*c.b;
  float light=exp2(-8.*pow(abs(uv.x-.5),2.)-4.*pow(abs(uv.y-.57),2.));
  float h=smoothstep(.31,.96,uOpen)*(.07+.23*light+grain);
  frag=vec4(h*tint(uTravel+17.),1.);
}
