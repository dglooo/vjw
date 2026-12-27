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
  vec3 red = vec3(2.64,.375,.019)*d.y;
  vec3 heat = vec3(2.84,2.55,1.65)*d.z;
  color = vec4(1.-exp2(-blue-red-heat),1.);
}
