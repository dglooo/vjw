precision highp float;
in vec3 vN,vP;
flat in float vKind,vStep;
uniform sampler2D uNoise;
out vec4 frag;

void main() {
  vec3 N=normalize(vN);
  vec2 p=vP.xy;
  float rim=max(0.,1.-abs(N.z));
  vec3 red=vec3(1.,.056,.104), blue=vec3(.145,.483,1.);
  vec3 tint=mix(red,blue,smoothstep(764.,987.,p.x));
  vec4 grain=texture(uNoise,p/256.);
#ifdef EXPOSURE
  frag=vec4(vKind==2.?.55:1.,rim,0.,1.);
#else
  vec2 uv=p+vP.z*vec2(.54,.19);
  float d=texture(uNoise,uv/vec2(790.,3650.)).r;
  float g=.44*grain.b+.56*d;
  float cloth=smoothstep(.65,.89,g);
  float light=vKind==1.?cloth*.24*(rim+.03)+.078*pow(rim,4.):0.;
  if(vKind==3.) {
    float thread=texture(uNoise,(uv+vP.z*vec2(.86,.19))/vec2(3600.,660.)).g;
    light=.015*thread+pow(thread,5.)*(.044+.21*rim);
  }
  frag=vec4(tint*light+vec3(.004,.003,.006),1.);
#endif
}
