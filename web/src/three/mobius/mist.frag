in vec2 vUv;
flat in vec4 vZone;
void main(){
  float edge=1.-dot(vUv,vUv);
  if(edge<=0.) discard;
  vec2 q=vUv*1.7+vZone.y;
  vec4 a=noiseAt(q+vec2(.17*uFlow,.24*uClock));
  vec4 b=noiseAt(q*2.8+a.rg*1.52-.16*uFlow);
  vec4 c=noiseAt(q*6.5+b.ga*1.77);
  float haze=noiseAt(q*15.+c.br*1.39+.17*uClock).g;
  float density=smoothstep(.0,.85,edge-1.+.64*a.g+.55*b.a+.27*c.b+.116*haze);
  float f=density*density*edge*vZone.z*smoothstep(2.,17.,vZone.w);
  f*=1.-.53*uOpen;
  frag=vec4(f*(tint(vZone.x)+vec3(.041,.017,.023)),1.);
}
