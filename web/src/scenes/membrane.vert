#version 300 es
precision highp float;
// МЕМБРАНА · VeeJay Wizard. Rest coordinates in texels, y down. Sculpt and rotate in y up.
uniform vec2 uGrid;
uniform vec3 uHead;
uniform float uAspect, uOpen, uDrive, uTime, uPhase, uBass, uKick;
uniform highp sampler2D uWeave;
out vec2 vUV;
out vec3 vNormal, vRestNormal;

const vec2 span = vec2(1672.,941.);
const vec2 pivot = vec2(782.,331.);
const vec2 up = vec2(1.,-1.);

float dome(vec2 delta, vec2 width) {
  vec2 d = delta/width;
  return exp2(-dot(d,d));
}

// The forehead and jaw emerge from a continuous sheet. The cast faces
// slightly left with the chin lifted, so the two sockets are asymmetric.
float sculpt(vec2 p) {
  vec2 f = (p-vec2(789.,309.))/vec2(343.,411.);
  float r2 = dot(f,f);
  float z = 213.*exp2(-1.36*r2*r2);
  z += 45.*dome(p-vec2(722.,42.),vec2(254.,171.));
  vec2 eye = p.x < 750. ? p-vec2(568.,226.) : p-vec2(933.,155.);
  eye.y += .16*eye.x;
  float lid = 1.-smoothstep(110.,173.,abs(eye.x));
  z -= lid*56.*dome(eye,vec2(106.,70.));
  z += lid*26.*dome(eye-vec2(0.,28.),vec2(84.,30.));
  z += lid*31.*dome(eye+vec2(0.,80.-.002*eye.x*eye.x),vec2(104.,37.));
  z += 83.*dome(p-vec2(523.,371.),vec2(121.,100.));
  z += 81.*dome(p-vec2(1018.,303.),vec2(139.,111.));
  vec2 nose = p-vec2(689.,268.);
  z += 87.*dome(vec2(nose.x+.28*nose.y,nose.y),vec2(58.,142.));
  z += 71.*dome(nose,vec2(74.,61.));
  z += 31.*dome(p-vec2(774.,332.),vec2(50.,42.));
  vec2 mouth = p-vec2(737.,462.);
  mouth.y += .14*mouth.x-.0017*mouth.x*mouth.x;
  z += 47.*dome(mouth,vec2(169.,125.));
  z += 38.*dome(mouth+vec2(7.,26.),vec2(123.,29.));
  z += 44.*dome(mouth-vec2(0.,34.),vec2(107.,30.));
  z += 108.*dome(p-vec2(745.,651.),vec2(165.,96.));
  return z;
}

mat2 turn(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c,s,-s,c);
}

// Bilinear height has sharp changes of slope at the mip texels. A cubic
// B-spline keeps the relief smooth while the fragment still sees every thread.
float fold(vec2 uv) {
  vec2 size = vec2(textureSize(uWeave,4));
  vec2 p = uv*size-.5, t = fract(p), u = 1.-t;
  vec2 a = u*u*u/6., d = t*t*t/6.;
  vec2 left = a+(4.-6.*t*t+3.*t*t*t)/6.;
  vec2 lo = (floor(p)+.5-a/left)/size;
  vec2 hi = (floor(p)+1.5+d/(1.-left))/size;
  return mix(mix(textureLod(uWeave,hi,4.).g,textureLod(uWeave,vec2(lo.x,hi.y),4.).g,left.x),
             mix(textureLod(uWeave,vec2(hi.x,lo.y),4.).g,textureLod(uWeave,lo,4.).g,left.x),left.y);
}

struct Cloth { vec3 rest; vec3 live; };

Cloth sheet(vec2 p) {
  vec2 xy = (p-pivot)*up;
  float contact = 1.-smoothstep(.85,1.63,length(xy/vec2(345.,430.)));
  float side = p.x < pivot.x ? -1. : 1.;
  vec2 cheek = side < 0. ? vec2(491.,358.) : vec2(1079.,296.);
  vec2 ray = (p-cheek)*up;
  float loose = smoothstep(-76.,125.,side*ray.x+.19*length(vec2(ray.y,24.)));
  float ridge = fold(p/span)-.24;
  vec3 rest = vec3(xy,sculpt(p)+loose*47.*ridge);
  vec3 q = rest;
  q.xz = turn(-uHead.x*contact)*q.xz;
  q.yz = turn(-uHead.y*contact)*q.yz;
  q.xy = turn(uHead.z*contact)*q.xy;

  // A travelling crest lifts the fabric. Tangential motion leads height by
  // a quarter-cycle, pulling the next fold tight as the previous one sinks.
  float r = length(vec3(ray*vec2(1.,.76),20.));
  float age = uPhase-r/337.;
  float phase = 6.2831853*age;
  float drive = uOpen*smoothstep(-.12,.24,age)*(.57+.55*uBass);
  float wave = sin(phase)+.22*sin(2.*phase-.55);
  float hum = sin(.022*r-.008*ray.y-2.24*uTime);
  float flutter = sin(.041*r+.012*ray.y-9.*uTime);
  float weight = loose*uDrive;
  q.z += weight*(40.*drive*wave+(4.+6.*uBass)*hum+13.*uKick*flutter);
  q.xy += weight*(ray/length(vec3(ray,56.)))*(14.*drive*cos(phase)+3.6*uKick*flutter);
  q.y += weight*(.38*ridge+.36)*(9.*drive*wave+4.*hum+4.5*uKick*flutter);
  // Anchor the cloth to all four edges, allowing it to bend in depth there.
  vec2 free = 1.-smoothstep(vec2(.69,.61),vec2(1.),abs(2.*p/span-1.));
  q.xy = mix(xy,q.xy,free);
  return Cloth(rest,q);
}

void main() {
  vUV = vec2(gl_VertexID/2,gl_InstanceID+gl_VertexID%2)/uGrid;
  vec2 p = vUV*span;
  Cloth a = sheet(p), b = sheet(p+vec2(4.,0.)), c = sheet(p+vec2(0.,4.));
  vRestNormal = normalize(cross(c.rest-a.rest,b.rest-a.rest));
  vNormal = normalize(cross(c.live-a.live,b.live-a.live));
  vec2 plane = a.live.xy+(pivot-.5*span)*up;
  vec2 view = vec2(uAspect,1.)*min(span.x/uAspect,span.y);
  gl_Position = vec4(2.*plane/view,-a.live.z/650.,1.);
}
