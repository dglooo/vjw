#version 300 es
precision highp float;

layout(location=0) in vec4 aRoot;
layout(location=1) in vec4 aTip;
layout(location=2) in vec2 aFinish;
uniform vec2 uFrame;
uniform vec3 uGrid;
uniform float uLens;
uniform bool uHair;
out vec3 vP, vN, vQ;
flat out float vKind, vSeed;

vec3 random3(float seed) {
  vec3 h = fract(seed * vec3(.1031,.1030,.0973));
  h += dot(h, h.yxz + 33.33);
  return fract((h.xxy + h.yxx)*h.zyx);
}

void main() {
  vec3 d = aTip.xyz - aRoot.xyz;
  vec3 U = normalize(d), V = normalize(vec3(-U.y,U.x,0)), W = cross(U,V);
  float kind = aFinish.x;
  float t, a, id = float(gl_InstanceID);
  vKind = kind;
  vSeed = random3(id+19.).x;
  int root = gl_VertexID / 6;
  vec3 roll = random3(float(root) + id*241. + 1.);
  if (uHair) {
    if (aFinish.y < 1. || (kind < 1. && float(root) > min(length(d)*.48,128.))) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    t = .05+.9*roll.x;
    a = roll.y*6.283185;
  } else {
    t = floor(float(gl_VertexID)/uGrid.x)/uGrid.y;
    a = mod(float(gl_VertexID),uGrid.x)*6.283185/(uGrid.x-1.);
  }
  vec2 radial = vec2(cos(a),sin(a));
  vec3 normal = V*radial.x + W*radial.y;
  if (kind == 0.) {
    float ring = .079*exp(-abs(t-.08)*50.) + .047*exp(-abs(t-.925)*72.);
    float radius = mix(aRoot.w,aTip.w,t)*(1.+ring+.028*sin(3.14159*t));
    radius *= 1. + .013*sin(a*8.+t*2.) + .008*sin(a*5.-t*8.);
    vQ = vec3(t,radial);
    vP = aRoot.xyz + d*t + normal*radius;
    vN = normal + U*((aRoot.w-aTip.w)/length(d));
  } else {
    vQ = vec3(-cos(3.141593*t),radial*sin(3.141593*t));
    vec3 r = vec3(.5*length(d),aRoot.w,aTip.w);
    if (kind == 2.) r.yz *= 1.+.085*vQ.x;
    if (kind == 5.) r.yz *= 1.-.15*vQ.x;
    mat3 frame = mat3(U,V,W);
    vP = aRoot.xyz + .5*d + frame*(vQ*r);
    vN = frame*(vQ/r);
  }
  if (uHair) {
    // Setae grow in the segment's local frame. Skin and hairs share the
    // same pose, including the outer ellipsoid taper on the mouthparts.
    int vertex = gl_VertexID % 6;
    float h = vertex == 2 || vertex >= 4 ? 1. : 0.;
    float side = vertex == 0 || vertex == 2 || vertex == 3 ? -1. : 1.;
    float len = aFinish.y*(.26+roll.z*roll.z*.91);
    vec3 rnd = random3(id*361.+float(root)*2.+119.);
    vec3 dir = kind == 5. ? normalize(U + normal*(.17+.33*rnd.x)) :
               kind == 0. ? normalize(normal + U*(rnd.x*2.-.35)) :
               normalize(normalize(vN)*.38 + U*(rnd.x*2.-1.));
    vec3 width = normalize(vec3(-dir.y,dir.x,0));
    float widthPx = (1.-vP.z/uLens)*uGrid.z;
    vP += dir*(len*h) + width*side*(mix(.40+.93*rnd.y,0.,h)+widthPx*.72);
    vN = normalize(vN) + width*(.27-.54*rnd.z);
    vQ = vec3(side,h,rnd.x);
    vKind = 7.;
  }
  float w = 1. - vP.z/uLens;
  gl_Position = vec4(vP.xy*uFrame, -vP.z*.00059*w, w);
}
