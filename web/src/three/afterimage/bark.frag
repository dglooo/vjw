in vec3 vP,vS;
out vec4 frag;
vec4 field(vec2 p) {
  vec2 f=fract(p);
  return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
void main() {
  vec2 p=vP.xy;
  float s=vS.x;
  float w=vS.y;
  vec4 cloud=field(vec2(.012,.018)*p);
  vec4 lump=field(vec2(.038,.083)*p+cloud.gb);
  vec4 flake=field(vec2(.093,.31)*p+lump.br);
  vec4 grain=field(vec2(.47,.74)*p+.8*flake.br);
  float flint=.25*lump.g+.36*flake.a+.22*grain.g+.17*cloud.b;
  float nick=(lump.r-.5)*.13+(flake.g-.5)*.094+(grain.b-.5)*.04;
  float f=s+nick;
  float edge=1.-abs(f);
  if(edge<0.) discard;
  float side=sign(836.-p.x);
  float near=step(34.,w);
  float shine=pow(max(0.,1.-edge),mix(2.,5.,near));
  float hold=1.-.83*step(0.,-side*f);
  float rim=hold*shine*2.5*smoothstep(.29,.8,flint);
  float dots=pow(max(0.,flake.b-.29),3.)*grain.r;
  float spec=(rim+dots*.21)*(.31+cloud.r*1.38);
  spec*=mix(.44,1.,smoothstep(657.,719.,vS.z))*(1.-near*.57);
  vec3 tint=p.x<836.?vec3(1.,.107,.134):vec3(.13,.482,1.);
  float silver=.13+.61*pow(cloud.b,3.)+.33*near;
  vec3 col=vec3(.008,.005,.011)+spec*mix(tint,vec3(.92,.91,1.),silver);
  float haze=exp2(-.000018*pow(abs(p.y-430.),2.));
  col+=(1.-near)*haze*(.017+.069*lump.r)*tint;
  float fade=smoothstep(vS.z-136.,vS.z-9.,p.y);
  vec2 world=p-vec2(sin(.63*uMotion.x)*vP.z*.023,0.);
  frag=vec4(mix(col,forest(world),fade),0.);
}
