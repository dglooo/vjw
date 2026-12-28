precision highp float;
uniform mat4 projectionMatrix, modelViewMatrix;
uniform vec2 uRes;
uniform vec3 uWeld;
in vec3 position;
in vec4 aStart, aEnd;
out vec2 vLocal;
flat out vec4 vChannel;

vec3 projectPoint(vec3 p) {
  p.x *= .5625*uRes.x/uRes.y;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p,1.);
  return vec3(.5*uRes*clip.xy/clip.w, 1.5/clip.w);
}

void main() {
  vec3 a = projectPoint(aStart.xyz);
  vec3 b = projectPoint(aEnd.xyz);
  vec2 delta = b.xy-a.xy;
  float span = length(delta);
  vec2 dir = span > .001 ? delta/span : vec2(1.,0.);
  float q = .5*(aStart.w+aEnd.w);
  float r = max(.31, uRes.y/940.*(.14 + 1.19*q*q*(a.z+b.z)));
  float weld = uWeld.z * (1.-smoothstep(.02,.225,distance(uWeld.xy,aStart.xy)));
  vChannel = vec4(span, r, q, weld);
  vLocal = (r+1.86)*position.xy + vec2(span*(.5+.5*position.x),0.);
  vec2 px = a.xy + mat2(dir,vec2(-dir.y,dir.x))*vLocal;
  gl_Position = vec4(2.*px/uRes, 0., 1.);
}
