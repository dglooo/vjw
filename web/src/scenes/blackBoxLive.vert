#version 300 es
precision highp float;
uniform vec4 uRest[45], uExtent[45], uFlight[45];
uniform vec2 uRes;
uniform float uClock, uOpen, uOrbit, uPulse;
out vec3 vLocal, vN, vWorld, vNormal, vRay;
flat out vec3 vFace, vRest, vHalf;
flat out int vCore;

mat3 turn(vec3 a) {
  vec3 c = cos(a), s = sin(a);
  return mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.) *
         mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y) *
         mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);
}

// A five-by-five patch per face. Two rings on each edge follow the
// common rounded corner, with continuous normals at the face boundaries.
void main() {
  int i = gl_InstanceID;
  int f = gl_VertexID / 150, k = gl_VertexID % 6, quad = (gl_VertexID / 6) % 25;
  vec3 n = f < 2 ? vec3(1,0,0) : f < 4 ? vec3(0,1,0) : vec3(0,0,1);
  vec3 u = n.zxy, v = n.yzx;
  if (f % 2 == 1) { n = -n; u = -u; }
  vFace = n;
  vCore = i == 44 ? 1 : 0;
  vHalf = uExtent[i].xyz;
  vRest = uRest[i].xyz;
  vec2 grid = vec2(quad%5,quad/5) + vec2(k==1||k==2||k==4 ? 1.:0., k==2||k>=4 ? 1.:0.);
  float radius = vCore == 1 ? .012 : .009;
  vec3 inset = vHalf - radius;
  vec2 uv = grid - 2.5;
  vec3 offset = sign(uv.x)*u + sign(uv.y)*v;
  vec2 arc = sign(uv) * (abs(uv)-.5)*.5;
  vN = normalize(n + arc.x*u + arc.y*v);
  vLocal = (n + offset)*inset + radius*vN;

  float seed = uRest[i].w, t = uClock;
  float e = smoothstep(0.,1.,uOpen);
  float phase = clamp((uOpen-uExtent[i].w)/(1.-uExtent[i].w),0.,1.);
  float p = smoothstep(0.,.86,phase);
  float recoil = smoothstep(.33,.72,phase) * (1.-smoothstep(.72,1.,phase));
  float hover = .02*sin(1.27*t);
  float yaw = .7854 + uOrbit*.209*sin(.57*t);
  vec3 center = turn(vec3(0.,yaw,0.))*vRest + vec3(0.,hover,0.);
  vec3 angle = vec3(0.,yaw,0.);
  if (vCore == 1) {
    center += vec3(.024,.007,.077*uPulse);
    angle += vec3(.021*sin(t),.06*sin(.9*t),.047*sin(t*.82));
  } else {
    float weight = uFlight[i].w;
    vec3 end = uFlight[i].xyz;
    end.xy *= 1. + .048*sin(.97*t+seed) + .057*uPulse;
    end.z += .146*sin(.64*t+seed) + .17*uPulse*(1.-weight);
    center = mix(center, end, p + .102*recoil);
    angle += p * vec3(.81*sin(seed+.5),1.19*cos(2.32*seed),.63*sin(1.8*seed));
    angle += p * vec3(.32*sin(t*.8+seed),.33*sin(t*.66+seed),.16*cos(t+seed));
    angle.z += (.32*recoil + .127*p*uPulse)*cos(2.*seed);
  }
  mat3 basis = turn(angle);
  vWorld = center + basis*vLocal;
  vNormal = basis*vN;
  float pitch = .13 + .085*e + .014*sin(.47*t);
  vec3 eye = mix(5.32,3.94,e) * vec3(0.,-sin(pitch),cos(pitch));
  vRay = vWorld - eye;
  float z = dot(vRay.yz,vec2(sin(pitch),-cos(pitch)));
  vec2 uvw = vec2(vRay.x,dot(vRay.yz,vec2(cos(pitch),sin(pitch)))) * mix(1.698,2.09,e);
  uvw.y -= .035*z;
  gl_Position = vec4(2.*uvw*min(uRes.y,uRes.x*.93)/uRes,1.02*z-.41,z);
}
