#version 300 es
precision highp float;
precision highp int;
uniform int uPart;
uniform float uSteps, uLanes, uClock, uSub, uReese, uMid, uFork, uTraffic, uPower;
uniform vec4 uKicks, uSnares;

out vec3 vRoad;
out vec3 vTrain;
flat out float vLane;
vec2 normal;

// The third coordinate is the distance from the centreline to the outside rail.
vec3 curve(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  vec3 m = mix(b,c,t);
  vec3 p = mix(mix(a,b,t),m,t), q = mix(m,mix(c,d,t),t);
  vec2 axis = q.xy-p.xy;
  normal = vec2(-axis.y,axis.x)/max(.001,length(axis));
  return mix(p,q,t);
}

vec3 approach(vec2 low, vec2 turn, float t) {
  return curve(vec3(low+vec2(4,111),79),vec3(low+vec2(-246,100),88),
               vec3(turn+vec2(0,230),102),vec3(turn,94),t);
}

vec3 path(float t, float spread) {
  float a = uClock;
  vec2 low = vec2(646.+31.*sin(.83*a)+82.*(uReese-.4)-27.*uSub,
                  621.+26.*cos(.74*a)+50.*(uMid-.4));
  vec2 high = vec2(1010.+42.*cos(.51*a)+66.*(uMid-.46),
                   301.+20.*sin(.97*a)-63.*(uSub-.5)+34.*(uReese-.4));
  vec2 turn = vec2(122.+16.*sin(1.12*a)+34.*(.4-uSub),
                   424.+24.*sin(.66*a)-62.*(uReese-.52));
  if (uPart == 0) {
    vec2 crest = vec2(460.+48.*cos(.71*a)-54.*(uMid-.5),
                      157.+14.*sin(.82*a)+44.*(.45-uSub));
    vec2 crossAt = high+vec2(18,31);
    float h = t*4.;
    if (h<1.) return approach(low,turn,h);
    if (h<2.) return curve(vec3(turn,94),vec3(turn-vec2(0,182),88),
        vec3(crest-vec2(196,12),67),vec3(crest,64),h-1.);
    if (h<3.) return curve(vec3(crest,64),vec3(crest+vec2(246,15),59),
        vec3(crossAt-vec2(191,76),38),vec3(crossAt,39),h-2.);
    return curve(vec3(crossAt,39),vec3(crossAt+vec2(329,131),40),
        vec3(1530,366.+81.*uMid,63),vec3(1840,550.+78.*uSub,85),h-3.);
  }
  if (uPart == 1) {
    return curve(vec3(high,4),vec3(high+vec2(273,113.-80.*uFork),10),
        vec3(1570.-110.*uFork,265.-92.*uFork,27),vec3(1800,-160,63),t);
  }
  if (uPart == 2) {
    float h = t*3.;
    if (h<1.) return curve(vec3(873,1160,260),vec3(801,955,203),
        vec3(low+vec2(-42,187),131),vec3(low,99),h);
    if (h<2.) return curve(vec3(low,99),vec3(low+vec2(39,-173),75),
        vec3(high-vec2(169,-84),44),vec3(high,42),h-1.);
    return curve(vec3(high,42),vec3(high+vec2(187,-93),39),
        vec3(1394.+98.*uReese,72,53),vec3(1541,-165,82),h-2.);
  }
  // Start tangent to the inside of the moving hairpin and vault the low bridge.
  vec3 root = approach(low,turn,.78);
  vec2 start = root.xy+normal*root.z*spread;
  vec2 bank = low+vec2(-176.+84.*uFork,175.);
  if (t<.5) return curve(vec3(start,1),vec3(start+vec2(-normal.y,normal.x)*111.,6),
      vec3(bank-vec2(11,206),16),vec3(bank,22),2.*t);
  return curve(vec3(bank,22),vec3(bank+vec2(8,150),26),
      vec3(bank+vec2(-135,213),54),vec3(bank+vec2(-219,350),73),2.*t-1.);
}

float nearestTrain(float t, vec4 trains) {
  vec4 d = abs(t-trains);
  return min(min(d.x,d.y),min(d.z,d.w));
}

void main() {
  float t = float(gl_VertexID/2)/uSteps;
  bool exitLane = uPart==1 || uPart==3;
  float progress = uPart==2 ? (t-.126)*1.28 : t;
  float delta = nearestTrain(progress,exitLane ? uSnares : uKicks);
  float hit = min(1.,uPower*(1.-smoothstep(.013,.103,delta)));
  float spread = .76+.26*uTraffic+.105*uSub;
  vec3 p = path(t,spread);
  float radius = p.z*spread*(1.+.13*hit);
  float pitch = 2.*radius/(uLanes-1.);
  float lane = float(gl_InstanceID)-.5*(uLanes-1.);
  float side = float(gl_VertexID%2)-.5;
  // Adjacent cells share vertices. The outside ones include a black shoulder.
  float offset = (lane+side)*pitch;
  if (abs(lane+side)>.5*(uLanes-1.)) offset = sign(offset)*(radius+20.);
  float across = offset-lane*pitch;
  float edge = abs(lane)>.5*(uLanes-2.) ? sign(lane)*across : -1.;
  float span = uPart==0 ? 2460. : uPart==1 ? 954. : uPart==2 ? 1670. : 762.;
  vRoad = vec3(across,edge,t*span);
  float apex = uPart==0 ? 1.-smoothstep(.045,.211,abs(t-.256)) : 0.;
  float branch = uPart==3 ? smoothstep(.0,.15,t)*uFork : 1.;
  vTrain = vec3(hit,apex,branch);
  vLane = float(12*uPart+gl_InstanceID);
  vec2 uv = (p.xy+normal*offset)/vec2(1672,941);
  gl_Position = vec4(2.*uv.x-1.,1.-2.*uv.y,0.,1.);
}
