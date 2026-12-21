#version 300 es
precision highp float;
uniform sampler2D uAtlas;
uniform float uOpen, uFlare, uWind, uBass, uStroke;
uniform highp int uPart;
in vec2 vUV;
out vec4 color;

float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float bell(float x) { return exp(-x*x); }
const vec3 acid = vec3(.97,1.,.025);
const vec3 steel = vec3(.86,.91,1.);

vec3 speaker(vec2 p) {
  float r = length(p);
  vec2 n = p/max(.0001,r);
  float a = atan(n.y,n.x+.00001);
  float g = grain(floor(p*260.))-.5;
  float travel = .6*uStroke+.4*uBass;
  float low = max(0.,dot(n,vec2(-.42,.907)));
  float key = max(0.,dot(n,vec2(-.21,-.978)));
  float cap = .303+.043*travel;
  float lip = .848+.009*travel;
  float rib = .5+.5*cos((r-cap)*188.+.9*g);
  float paper = .023+.026*rib+.023*g;
  paper += (.14+.37*rib)*low*low*bell((r-.665)*8.);
  paper += .09*key*key*bell((r-.71)*22.);
  paper *= .45+.55*smoothstep(cap,cap+.24,r);
  float roll = .025+.086*bell((r-lip)*23.)+.016*g;
  roll += (.13+.60*key*key+.23*low)*bell((r-lip)*74.);
  roll += .24*bell((r-.788)*175.)*low;
  float frame = .034+.029*g+.04*sin(18.*a);
  frame += (.14+.34*key+.39*low)*bell((r-.935)*123.);
  frame += .31*low*bell((r-.986)*166.);
  vec2 rivet = vec2(r-.961,(fract(a*2.54648+.5)-.5)*.39);
  frame = mix(frame,.015+.22*bell(200.*length(rivet+vec2(.004,.005))),
              1.-smoothstep(.011,.019,length(rivet)));
  vec2 h = (p-vec2(-.104,-.134+.026*travel))/cap;
  float dome = .025+(.56+.26*g)*exp(-3.4*dot(h,h))+.06*g;
  dome += .24*exp(-23.*dot(h,h)) + .16*key*bell((r-cap)*144.);
  float metal = mix(dome,paper,smoothstep(cap-.006,cap+.006,r));
  metal = mix(metal,roll,smoothstep(.769,.782,r));
  metal = mix(metal,frame,smoothstep(.922,.932,r));
  float accent = .6*bell((r-.995)*90.)*(.67+g)*(.45+.55*low);
  return steel*max(.01,metal)*(1.+.22*uFlare)+acid*accent;
}

void main() {
  if (uPart==3) {
    color = vec4(speaker(vUV),smoothstep(.35,.7,uOpen));
    return;
  }
  bool body = uPart==2;
  float boundary = mix(566.,535.,smoothstep(131.,218.,vUV.y));
  vec4 t = texture(uAtlas,vUV/vec2(1774.,887.));
  if (body!=(vUV.x<boundary) || t.a<.005) discard;
  if (uPart==1) {
    float radius = length(vUV-vec2(1062.,305.));
    float cover = smoothstep(37.,78.,radius)*(1.-smoothstep(112.,155.,radius));
    vec3 scales = texture(uAtlas,(vUV-vec2(229.,11.))/vec2(1774.,887.)).rgb;
    t.rgb = mix(t.rgb,scales*vec3(.83,.84,.95),.93*cover*(1.-smoothstep(.03,.72,uOpen)));
  }
  float yellow = smoothstep(.045,.42,min(t.r,t.g)-t.b);
  vec3 ink = mix(t.rgb,t.g*steel,.52*(1.-yellow));
  vec2 root = body ? vec2(285.,122.) : vec2(575.,262.);
  float dist = length(vUV-root);
  float run = fract(.0016*dist-uWind);
  float trail = bell((run-.55)*13.);
  float ring = length((vUV-vec2(1062.,364.))*vec2(.82,1.));
  float socket = body ? 0. : smoothstep(.52,.95,uOpen)*bell((ring-199.)*.019);
  float pigment = (.64+.38*uOpen+trail*.51+socket*.44)*(1.+.34*uFlare);
  if (!body && uPart==0) pigment *= mix(.17,1.,uOpen);
  ink = mix(ink,acid*(max(t.r,t.g)*pigment),yellow);
  ink += acid*socket*(.12+.27*grain(floor(vUV)))*(.24+t.r);
  color = vec4(ink,t.a);
}
