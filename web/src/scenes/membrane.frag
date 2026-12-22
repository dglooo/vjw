#version 300 es
precision highp float;
// МЕМБРАНА · VeeJay Wizard. Two stationary softboxes, no light envelope.
uniform highp sampler2D uWeave;
in vec2 vUV;
in vec3 vNormal, vRestNormal;
out vec4 color;

float strip(vec3 d) { return exp2(-dot(d,d)); }
vec2 reflection(vec3 n) {
  float key = strip((n-vec3(-.48,.16,.86))*vec3(3.6,1.9,2.));
  float rim = strip((n-vec3(.71,.08,.70))*vec3(4.1,1.7,2.));
  float fill = .23*dot(n,vec3(-.77,.54,.32));
  return vec2(fill+.71*key+.66*rim,rim);
}

void main() {
  vec3 yarn = texture(uWeave,vUV).rgb;
  // A grazing reflection can move off a ridge. Attenuate all the fibres
  // together so the silver keeps its hue even on the steepest troughs.
  vec2 shift = reflection(normalize(vNormal))-reflection(normalize(vRestNormal));
  vec3 silk = yarn*exp2(.93*shift.x);
  silk += vec3(.02,.14,.17)*max(shift.y,0.)*smoothstep(.02,.45,yarn.g);
  color = vec4(silk,1.);
}
