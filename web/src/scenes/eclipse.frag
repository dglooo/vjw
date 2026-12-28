#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uRadius, uOpen;
uniform sampler2D uField, uGlow;
out vec4 color;

void main() {
  float px = 1000. / min(uRes.x, uRes.y);
  float d = length(gl_FragCoord.xy - .5 * uRes) * px - uRadius;
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 dust = texture(uField, uv).rg;
  vec2 glow = texture(uGlow, uv).rg;

  // Keep an unbroken, perfectly round lip underneath the torn material.
  float rim = abs(d - .9);
  float width = max(.42 * px, 1.5 + uOpen + .85 * dust.x);
  float line = 1. - smoothstep(width - .5 * px, width + .5 * px, rim);
  float white = dust.x * smoothstep(-3.5, -.4, d) + .36 * glow.x * smoothstep(-9., 2., d);
  white += line + .3 * exp2(-.25 * rim);
  float scarlet = dust.y + .95 * glow.y;
  vec3 light = vec3(1., .988, .98) * white + scarlet * vec3(1.85, .012, .004);
  color = vec4(light, 1.);
}
