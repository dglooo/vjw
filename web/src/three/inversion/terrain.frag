precision highp float;
uniform sampler2D uPlate,uNoise;
uniform float uClock,uFlow,uFog,uFlutter,uTurn,uPressure;
in vec2 vFilm;
in vec3 vPoint;
out vec4 frag;

float source(vec2 p) {
  return texture(uPlate,p/vec2(1672.,941.)).r;
}

float veil(vec2 p) {
  vec2 q=p*vec2(.000035,.000081)-vec2(.0026*uFlow,.00037*uClock);
  vec2 lo=texture(uNoise,q).rg;
  float hi=texture(uNoise,3.16*q+lo*.005).b;
  return dot(lo,vec2(.56,.28))+.16*hi;
}

#ifdef CLIFF
void main() {
  vec2 p=vFilm;
  float edge=max(abs(p.y-470.)-470.,abs(p.x-836.)-835.);
  vec2 first=vec2(1671.,940.)-abs(abs(p)-vec2(1671.,940.));
  float c=source(first);
  if (edge > -15.) {
    // Beyond the photograph, interleave two seams of real stone and roots.
    // Keep both texture coordinates varying even at the widest roll.
    vec2 soil=p.y>470. ? p : vec2(1632.,940.)-p;
    vec2 fault=(texture(uNoise,p*.000063).rg-.5)*47.;
    vec2 q=soil+fault+vec2(.32*soil.y,.061*soil.x);
    vec2 seam=vec2(48.+abs(mod(q.x,1300.)-650.),936.-abs(mod(q.y,158.)-79.));
    vec2 cut=vec2(542.-abs(mod(q.x*.86-.37*q.y,960.)-480.),931.-abs(mod(q.y*.67+.39*q.x,213.)-106.5));
    if (p.y<470.) {
      seam=vec2(1632.,940.)-seam;
      cut=vec2(1632.,940.)-cut;
    }
    float vein=mix(source(seam),source(cut),smoothstep(-9.,8.,fault.y));
    c=mix(c,vein,smoothstep(-15.,42.,edge));
    c*=1.-.53*smoothstep(21.,530.,edge);
  }
  float wet=pow(texture(uNoise,p*.00088+vec2(0.,.002*uFlow)).g,4.);
  c*=.93+.69*wet*(.64+uFlutter);
  frag=vec4(c,.004,.005,1.);
}
#elif defined(TRUNK)
void main() {
  vec2 p=vFilm;
  float red=source(vec2(abs(p.x),abs(p.y)));
  float branch=smoothstep(143.,172.,p.x)+1.-smoothstep(23.,44.,p.x);
  if (branch>.0 && red>mix(.6,.27,branch)) discard;
  frag=vec4(min(.43,red),.002,.004,1.);
}
#else
// Behind each body the ravine continues into a different stand of pines.
// The near trees and exposed edges of the banks are drawn separately.
float fill(vec2 p) {
  float arm=155.*(1.-smoothstep(500.,575.,p.y));
  return smoothstep(348.,393.,p.x)*smoothstep(385.,449.,p.y)
    *(1.-smoothstep(723.,755.,p.x-arm));
}

void main() {
  vec2 p=vFilm;
  float beyond=max(abs(p.x-836.)-831.,abs(p.y-470.)-464.);
  float offset=max(0.,beyond);
  vec2 sky=vec2(1671.,940.)-abs(abs(p)-vec2(1671.,940.));
  sky.y=clamp(mix(p.y,sky.y,.69),0.,940.);
  sky.x=max(sky.x,169.+abs(sky.x-169.));
  float mist=veil(p);
  float col=source(sky);
  float m=max(fill(sky),fill(vec2(1632.,940.)-sky));
  float glow=exp(-pow(abs((p.y-467.)/393.),2.));
  float flank=smoothstep(430.,1310.,abs(p.x-816.));
  float plain=(.38+.65*glow)*(1.-.5*flank);
  col=mix(col,plain,m);
  // Keep the two moving streams clear of the study's static airborne soil.
  vec2 line=p.x<816. ? vec2(390.,283.) : vec2(1450.,585.);
  float w=p.x<816. ? .195 : .071;
  float dust=abs(p.y-line.y-w*(p.x-line.x));
  float lift=1.-smoothstep(18.,47.,dust);
  col=mix(col,max(col,.84*plain),lift*.91);
  col=mix(col,plain*.41,smoothstep(0.,405.,offset));
  float trough=smoothstep(0.,345.,abs(p.y-470.));
  float gust=.51+uTurn*.44+uPressure*.25;
  float drift=exp(-pow(abs((p.y-454.+174.*sin(.005*p.x+.24*uFlow))/179.),2.));
  col+=uFog*(.35*(mist-.49)*(.65*trough+gust*drift)+.06*drift*mist);
  col*=1.-.62*smoothstep(87.,583.,beyond);
  float grain=texture(uNoise,p*.00391).g-.5;
  frag=vec4(max(.015,col+grain*.026)*1.15,.003,.006,1.);
}
#endif
