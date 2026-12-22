#version 300 es
precision highp float;
// МЕМБРАНА · VeeJay Wizard. Two stationary softboxes, no light envelope.
uniform sampler2D uWeave;
in vec2 vUV;
in vec3 vNormal, vRestNormal;
out vec4 color;

float strip(vec2 p) { return exp2(-dot(p,p)); }
vec3 reflection(vec3 n) {
  vec3 r = reflect(vec3(0.,0.,-1.),n);
  float key = strip(vec2(r.x+.78,r.y-.24)*vec2(4.6,1.8));
  float rim = strip(vec2(r.x-.88,r.y-.19)*vec2(8.1,1.6));
  float fill = .26*dot(n,vec3(-.77,.54,.32));
  return vec3(fill)+key*vec3(.57,.72,.75)+rim*vec3(.16,.71,.81);
}

void main() {
  vec3 yarn = texture(uWeave,vUV).rgb;
  // Transport the difference in specular response, keeping the source's
  // occlusion and microscopic thread contrast at the neutral orientation.
  vec3 shift = reflection(normalize(vNormal))-reflection(normalize(vRestNormal));
  vec3 silk = yarn*(1.+.86*shift);
  silk += max(shift,vec3(0.))*.24*smoothstep(.02,.45,yarn.g);
  color = vec4(silk,1.);
}
