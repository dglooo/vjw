#version 300 es
precision highp float;
uniform sampler2D uLight, uGlow;
uniform vec2 uRes;
uniform float uBloom;
out vec4 color;

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 d = texture(uLight,uv).rgb + uBloom*texture(uGlow,uv).rgb;
  vec3 blue = vec3(.085,.428,2.69)*d.x;
  // Isolated filaments stay crimson. Only overlapping threads reach amber.
  vec3 red = vec3(3.1,.051+.16*smoothstep(.92,3.6,d.y),.032)*d.y;
  vec3 heat = vec3(2.84,2.55,1.65)*d.z;
  color = vec4(1.-exp2(-blue-red-heat),1.);
}
