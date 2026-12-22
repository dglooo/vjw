#version 300 es
precision highp float;
precision highp int;
uniform int uPart;
uniform float uOpen;
uniform sampler2D uPlate;
in vec2 vUV;
in vec3 vWorld;
in vec4 vDetail;
out vec4 color;

const vec2 hub = vec2(836.,470.5);
const vec3 eye = vec3(0.,0.,690.);
vec3 material() { return texture(uPlate,.5+.5*vUV/hub).rgb; }
float bell(float x) { return exp(-x*x); }

vec3 water() {
  float spine = 1.-smoothstep(296.,319.,abs(vUV.x));
  spine *= smoothstep(.0,16.,hub.y-abs(vUV.y));
  vec3 sea = vec3(.002,.004,.013)+vec3(.004,.007,.024)*bell(length(vUV)/733.);
  return mix(sea,material(),spine);
}

vec4 lamella() {
  vec3 c = material();
  vec3 n = normalize(cross(dFdy(vWorld),dFdx(vWorld)));
  vec3 view = normalize(eye-vWorld);
  float lip = 1.-vDetail.z;
  float slope = pow(1.-clamp(dot(view,n),0.,1.),3.);
  // Backlight is uncovered as the fold opens. Recesses stay wine-red
  // and the moving wet edges reflect the cooler light from above.
  float closed = (1.-uOpen)*vDetail.w;
  float cover = closed*(.24+.45*vDetail.z);
  vec3 skin = c*(1.-cover*vec3(1.,.8,.56));
  skin += vec3(.062,.068,.18)*slope*(.21+.79*lip);
  skin += vec3(.015,.011,.042)*lip*lip*vDetail.w;
  vec2 edge = hub-abs(vUV);
  float alpha = smoothstep(0.,9.+closed*64.,edge.x)*smoothstep(0.,16.+closed*16.,edge.y);
  return vec4(skin,alpha);
}

vec4 fringe() {
  float f = vDetail.x;
  float fade = (1.-smoothstep(.17,1.,f))*(1.-abs(vDetail.y));
  vec3 tint = mix(vec3(.53,.02,.23),vec3(.97,.12,.48),vDetail.z);
  tint += vec3(.28,.43,.67)*bell((f-.55-.23*vDetail.w)*22.);
  return vec4(tint,fade*(.21+.63*vDetail.w)*(1.-uOpen));
}

vec3 driver() {
  vec3 c = material();
  float r = vDetail.z;
  vec3 n = normalize(cross(dFdy(vWorld),dFdx(vWorld)));
  vec3 v = normalize(eye-vWorld);
  vec3 key = normalize(vec3(-45.,-620.,386.)-vWorld);
  float gloss = max(0.,dot(n,normalize(key+v)));
  float cap = 1.-smoothstep(94.,101.,r);
  float rubber = smoothstep(264.,272.,r);
  float shine = .082*cap*pow(gloss,24.)+.073*rubber*pow(gloss,11.);
  float yarn = pow(gloss,5.)*(1.-cap)*(1.-rubber);
  float shadow = (1.-smoothstep(-18.,17.,vWorld.z))*bell((r-252.)/23.);
  vec3 reflection = vec3(.84,.87,1.)*(shine+.045*yarn);
  return (c+reflection*vDetail.w)*(1.-.37*shadow-.14*bell((r-99.)/4.));
}

vec4 droplet() {
  vec2 q = gl_PointCoord*2.-1.;
  float r = length(q);
  float bead = smoothstep(2.,6.,vDetail.x);
  float rim = bell((r-.78)*6.);
  float highlight = bell(length(q+vec2(.29,.60))*4.);
  vec3 tint = mix(vec3(.29,.56,1.),vec3(1.,.24,.62),vDetail.y);
  vec3 waterline = mix(vec3(.29,.41,.74),vec3(1.,.075,.46),smoothstep(-.37,.48,q.y));
  vec3 glass = vec3(.037,.011,.073)+waterline*rim+highlight;
  float alpha = (1.-smoothstep(.64,1.,r))*vDetail.z;
  return vec4(mix(tint,glass,bead),alpha);
}

void main() {
  if (uPart==0) color = vec4(water(),1.);
  else if (uPart==1) color = lamella();
  else if (uPart==2) color = vec4(driver(),1.);
  else if (uPart==4) color = fringe();
  else color = droplet();
}
