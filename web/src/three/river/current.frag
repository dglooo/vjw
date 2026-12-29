precision highp float;
uniform vec3 cameraPosition;
uniform sampler2D uNoise;
uniform vec4 uFlow,uBeat;
in vec3 vP;
in vec4 vWater;
out vec4 frag;

vec4 field(vec2 p) {
  vec2 f=fract(p);
  return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
void main() {
  float t=uFlow.x, s=vWater.x, w=vWater.y, wake=vWater.z;
  float split=uBeat.y, busy=uBeat.w;
  vec3 eye=normalize(cameraPosition-vP);
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
  float rim=1.-clamp(abs(dot(n,eye)),0.,1.);
  vec2 uv=vec2(s+.377*t,w);
  vec4 swell=field(vec2(2.66,2.73)*uv+vec2(.17*t,.09*t));
  uv.y+=.089*sin(3.6*s+1.7*t+2.*w)+.15*(swell.b-.5);
  uv.y+=.34*w*wake;
  uv.x+=.092*swell.r+.16*wake;
  vec4 curl=field(vec2(6.2,14.)*uv+1.18*swell.ab-vec2(.21*t,0.));
  vec2 p=uv*vec2(11.,41.)+1.21*curl.rg;
  vec4 rill=field(p);
  vec4 ripple=field(p*2.6+1.93*rill.br+vec2(.63*t,.17*t));
  vec4 grain=field(p*6.9+2.22*ripple.ra);
  float slope=.22*swell.a+.25*curl.b+.243*rill.r+.19*ripple.g+.097*grain.b;
  float strand=abs(.62*rill.a+.24*ripple.r+.14*grain.g-.49);
  float fleck=exp2(-38.*strand);
  float crest=abs(w+.077*(rill.a-.5)+.112*(curl.r-.5));
  float lace=smoothstep(.83,1.,crest);
  float roll=abs(w+.64-.133*sin(5.18*s+t*2.17)-.13*(rill.g-.5));
  float breaking=exp2(-12.*roll)*(.17+.63*curl.r+.37*split);
  float eddy=wake*(.79+.29*sin(33.*wake+2.*t));
  float surf=max(lace,max(breaking,eddy))+.174*rim;
  float frost=.4*ripple.r+.36*grain.b+.24*rill.b;
  float foam=smoothstep(.89,1.42,.72*surf+frost+.165*fleck);
  float white=foam*(.34+.66*grain.g)+.63*surf*fleck;
  white+=.68*smoothstep(.638,.838,slope+.092*rim)*(.31+1.13*surf);
  white+=.41*eddy*smoothstep(.29,.63,frost);
  float ink=smoothstep(.316,.74,slope);
  float deep=.81*ink*ink+.23*ripple.b*(.16+rim);
  vec3 water=vec3(.003,.038,.145)+vec3(.019,.243,.627)*deep;
  water+=vec3(.076,.263,.47)*(.23+.88*ink)*surf;
  water+=vec3(.067,.256,.4)*fleck*(.31+.29*busy+.19*vWater.w);
  vec3 silver=vec3(.793,.914,1.);
  water+=silver*white;
  float fog=smoothstep(8.9,13.,s);
  frag=vec4(mix(water,vec3(.011,.205,.48),fog),1.);
}
