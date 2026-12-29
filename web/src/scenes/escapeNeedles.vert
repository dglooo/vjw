#version 300 es
precision highp float;
uniform sampler2D uNoise, uMask;
uniform vec2 uRes, uOrigin;
uniform vec4 uFit;
uniform float uTime, uHats, uWave, uScale, uForce;
out vec2 uv;
flat out float heat;
void main() {
  vec2 id = vec2(gl_InstanceID%256, gl_InstanceID/256);
  vec2 a = textureLod(uNoise,(id+.5)/256.,0.).rg;
  vec2 b = textureLod(uNoise,(id+41.5)/256.,0.).rg;
  float age = fract(a.x+uTime*(.69+.84*b.x));
  float speed = .58 + .82*a.y;
  float distance = age*speed;
  vec2 velocity = vec2(-speed,-.39*speed*distance+.36*(b.y-.52));
  vec2 p = vec2((.223-distance)*uScale,.922-.19*distance*distance);
  p.y += distance*(b.y-.52)*.32+.027*cos(12.*distance-2.*uTime+5.*b.x);
  float angle = b.x*6.283;
  vec2 radial = vec2(cos(angle),sin(angle));
  if (gl_InstanceID < 384) {
    // A second spray rides the kick pressure front as it leaves the footprint.
    p = uOrigin + radial*(.79*uWave+.048*(a.x-.5));
    velocity = radial;
    age = uWave;
  }
  p += radial*(.017+.19*uHats)*age;
  vec2 st = p*uFit.xy+uFit.zw;
  vec2 edge = min(st,1.-st);
  float m = smoothstep(.0,.02,min(edge.x,edge.y))*textureLod(uMask,st,0.).r;
  heat = (.13+.76*b.y*b.y)*(1.-m)*sin(3.14159*age)*uForce;
  uv = vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.;
  vec2 dir = normalize(velocity+.14*radial);
  vec2 delta = uv.x*dir*(.84+2.56*b.x*b.x)+uv.y*vec2(-dir.y,dir.x)*.83;
  p += delta/max(620.,uRes.y);
  gl_Position = vec4(p.x*2.*uRes.y/uRes.x,1.-2.*p.y,0.,1.);
}
