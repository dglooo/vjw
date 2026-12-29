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
  float age=abs(vStep);
  float peak=pow(max(0.,cos(6.283185*age*3.)),7.);
  float w=(.015+.108*peak)*(.24+5.6*pow(rim,3.9));
  float broken=texture(uNoise,p/vec2(4200.,1900.)+vStep).r;
  w*=(.59+.8*grain.g)*(.16+1.48*broken)*(1.-.73*age);
  if(vKind>=2.) w*=.79;
  w*=1.-smoothstep(369.,649.,p.y);
  tint=vStep<0.?red:blue;
  frag=vec4(w*(tint+.27*w),0.);
#else
  vec2 uv=p+vP.z*vec2(.54,.19);
  float d=texture(uNoise,uv/vec2(790.,3650.)).r;
  float g=.44*grain.b+.56*d;
  float cloth=smoothstep(.65,.89,g);
  float sheen=vKind==1.?cloth*.12*(rim+.014):0.;
  float light=pow(rim,3.)*(.17+.44*g)+sheen;
  if(vKind>=2.) light*=.23;
  frag=vec4(tint*light+vec3(.004,.003,.006),1.);
#endif
}
