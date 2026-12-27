#version 300 es
precision highp float;
uniform vec2 uRes;
uniform int uPart;
uniform float uSteps, uTwist, uDetail;
uniform float uOpen, uClock, uFlow, uPressure, uFlutter, uRed, uSnare, uReese;
uniform vec4 uStrokes;
uniform float uBands[32];

out vec3 vWorld, vNormal;
out vec2 vUv;
flat out float vId;
flat out vec2 vFocus;

const float PI = 3.14159265;
const float lens = 2650.;
const vec2 centre = vec2(836.,470.5);

// Cross sections of the loop in the hero view, clockwise. The inner lip pinches
// into the incident beam. The crest turns under and continues along the back.
const vec3 lip[] = vec3[](
  vec3(210,341,174),vec3(248,369,200),vec3(348,444,189),vec3(522,543,136),
  vec3(700,366,74),vec3(851,271,24),vec3(930,254,-82),vec3(1031,319,-162),
  vec3(1123,395,-182),vec3(1193,470,-148),vec3(1208,458,-86),vec3(1192,484,-7),
  vec3(1163,524,35),vec3(1115,560,90),vec3(1058,583,141),vec3(970,597,196),
  vec3(850,602,242),vec3(705,569,265),vec3(453,469,277),vec3(274,377,235)
);
const vec3 crest[] = vec3[](
  vec3(122,322,123),vec3(207,66,179),vec3(490,26,154),vec3(755,110,71),
  vec3(895,160,-8),vec3(980,190,-76),vec3(1085,180,-146),vec3(1174,250,-161),
  vec3(1265,307,-127),vec3(1351,361,-74),vec3(1391,423,-17),vec3(1395,494,58),
  vec3(1383,566,138),vec3(1348,635,207),vec3(1284,698,268),vec3(1179,731,337),
  vec3(1046,773,398),vec3(862,862,438),vec3(470,961,455),vec3(70,682,352)
);
const vec3 back[] = vec3[](
  vec3(155,323,-31),vec3(332,94,-113),vec3(566,115,-197),vec3(732,23,-282),
  vec3(849,56,-321),vec3(932,115,-351),vec3(1074,166,-352),vec3(1215,250,-318),
  vec3(1321,316,-290),vec3(1396,366,-249),vec3(1433,437,-182),vec3(1441,516,-125),
  vec3(1431,608,-62),vec3(1389,694,-26),vec3(1316,774,39),vec3(1212,859,58),
  vec3(1062,886,123),vec3(789,923,177),vec3(353,953,202),vec3(106,689,156)
);

vec3 spline(vec3 a, vec3 b, vec3 c, vec3 d, float f) {
  return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));
}

mat2 rot(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}

vec3 world(vec3 p) {
  p.xy = (p.xy-centre)*(1.-p.z/lens);
  p.xz = rot(.085*sin(.56*uClock)+.13*uPressure*uTwist*sin(.86*uFlow))*p.xz;
  p.yz = rot(.065*sin(.84*uClock)-.125*uPressure*uTwist)*p.yz;
  p.xy = rot(.036*sin(.52*uFlow)+uOpen*.081*sin(.87*uClock))*p.xy;
  return p;
}

vec2 screen(vec3 p) { return p.xy/(1.-p.z/lens)+centre; }

float hash(float n) {
  float x = fract((n+17.7)*.1031);
  x *= x+33.33;
  return fract(x*(x+x));
}

// One half-pleat spans adjacent mountain/valley creases. The delayed compression
// front travels outwards on both sides, even if the next kick arrives first.
vec3 fold(int index, float v, out vec3 tangent) {
  float n = float(index%160);
  float t = n*.125;
  int i = int(t);
  int a = (i+19)%20, c = (i+1)%20, d = (i+2)%20;
  float f = fract(t);
  vec3 p = spline(lip[a],lip[i],lip[c],lip[d],f);
  vec3 q = spline(crest[a],crest[i],crest[c],crest[d],f);
  vec3 r = spline(back[a],back[i],back[c],back[d],f);

  float angle = PI+t*PI*.1;
  float side = smoothstep(-.65,.85,cos(angle));
  float seed = hash(floor(.5*n));
  float band = uBands[int(n*.2)]*uDetail;
  float distance0 = abs(t-1.5)*.1;
  vec4 k = (uStrokes*1.42-min(distance0,2.-distance0))*13.;
  vec4 trail = k-1.62;
  float kick = dot(exp2(-k*k)-.59*exp2(-trail*trail),vec4(1.));
  float torque = uTwist*uPressure;
  float sweep = sin(3.*angle-1.28*uFlow);
  float pulse = .11*torque*sweep+.066*kick;

  float theta = angle+.075*sin(2.*angle-uFlow)+.048*sweep;
  vec2 dir = vec2(cos(theta),sin(theta));
  vec2 pole = vec2(355.,464.);
  vec2 rim = vec2(842.,466.)+vec2(748.,429.)*dir;
  rim.y += 43.*sin(3.*angle+uFlow);
  p = mix(p,vec3(pole+vec2(142.,74.)*dir,185.+78.*sin(angle+uFlow)),uOpen);
  q = mix(q,vec3(rim,68.+209.*sin(theta*2.-.81*uFlow)),uOpen);
  r = mix(r,vec3(rim+vec2(82.,76.)*dir,q.z-265.),uOpen);

  float valley = float(index&1);
  float ridge = (.036+.041*seed+.029*band)*valley;
  float flex = .046*sweep+pulse+(.035+.087*band)*(seed-.35)
    +.058*band*sin(5.*angle-uRed);
  vec3 offset = vec3(14.*sin(angle*2.+.78*uFlow),17.*sin(3.*angle-.81*uFlow),0.);
  p += offset+vec3(0.,16.*kick-26.*torque*sweep,-23.*valley);
  q += offset+(q-p)*(flex-ridge);
  q.z += 85.*sweep+torque*119.*cos(2.*angle-uFlow)-valley*(79.-39.*side);
  q.xy += vec2(1.,-.4)*cos(3.*angle-uFlow)*(.07*torque+.036)*length(q-p);
  r += offset+(r-p)*(.61*flex-ridge);
  r.z -= 41.*valley;
  if (uPart==1) { p=q; q=r; }
  vec3 bow = vec3(7.*sweep,5.*sin(4.*angle-uFlow),22.+7.*seed);
  p = world(p);
  q = world(q);
  tangent = q-p + bow*(4.-8.*v);
  return mix(p,q,v)+4.*v*(1.-v)*bow;
}

vec3 silk(float t, float edge) {
  float id = vId-2.5;
  float x = 878.+1470.*t;
  float swell = smoothstep(.055,.54,t);
  float phase = (11.3+.75*id)*t-.84*uFlow+id*.78;
  float y = 203.+.043*(x-982.)+swell*(77.*id+79.*sin(phase)+27.*cos(phase*1.78+id));
  y += uOpen*(207.+swell*(49.*id-141.*sin(phase*.76)));
  y += (edge-.5)*(.18+swell)*(116.+72.*sin(phase+id+.51*uFlow));
  float z = -211.+swell*(131.*cos(phase+edge*1.3)+85.*sin(id*1.5+phase*.5));
  return world(vec3(x,y,z));
}

void main() {
  int id = gl_InstanceID;
  float t = float(gl_VertexID/2)/uSteps;
  float edge = float(gl_VertexID&1);
  vId = float(id);
  vec3 focus = world(mix(vec3(259,360,199),vec3(267,464,185),uOpen)
    +vec3(-12.*sin(.64*uClock),10.*sin(.66*uClock),0.));
  vFocus = screen(focus);
  vUv = vec2(edge,t);
  vNormal = vec3(0,0,1);
  if (uPart==0) {
    vWorld = silk(t,edge);
    vec3 du = silk(t,1.)-silk(t,0.);
    vec3 dv = silk(t+.002,edge)-vWorld;
    vNormal = normalize(cross(du,dv));
  } else if (uPart<=2) {
    vec3 da,db;
    vec3 a = fold(id,t,da), b = fold(id+1,t,db);
    vWorld = mix(a,b,edge);
    vNormal = normalize(cross(b-a,mix(da,db,edge)));
    vUv.x = float((id+gl_VertexID)&1);
  } else {
    vec2 delta;
    if (uPart==3) {
      delta = vec2(mix(-1700.,164.,t),(edge-.5)*248.);
      delta.y += delta.x*.222;
      vUv = delta;
    } else {
      float s = (vId-6.)/6.;
      float angle = -.119+.296*s+.034*sin(.84*uClock+vId);
      angle += uOpen*(.16+s*(.61+.085*sin(uFlow+2.*s)));
      float dist = mix(780.,1700.,uOpen)*t;
      float width = 13.+dist*(.047+.011*sin(vId*37.));
      float y = width*(edge*2.-1.);
      vUv = vec2(y/width,t);
      float bend = t*(.32+uOpen)*(.094*sin(5.*t+vId*1.6+uFlow)+.031*uReese);
      delta = rot(angle+bend)*vec2(dist,y);
    }
    vWorld = vec3(vFocus+delta-centre,0.);
  }
  float scale = clamp(sqrt((uRes.x/uRes.y)*.5625),.63,1.32);
  float w = 1.-vWorld.z/lens;
  vec2 xy = vWorld.xy*vec2(1./scale,-1.)/centre;
  gl_Position = vec4(xy,0.,w);
}
