#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
out vec4 frag;

vec3 around(vec2 uv,vec2 offset) {
  vec2 reverse=vec2(offset.x,-offset.y);
  return .25*(texture(uSrc,uv+offset).rgb+texture(uSrc,uv-offset).rgb+
              texture(uSrc,uv+reverse).rgb+texture(uSrc,uv-reverse).rgb);
}

void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 px=1./uRes;
  vec3 scene=mix(texture(uSrc,uv).rgb,around(uv,px*.786),.34);
  vec3 mist=around(uv,px*2.86);
  vec3 flare=max(mist-vec3(.33,.35,.39),0.);
  float vig=1.-.294*smoothstep(.31,.73,length(uv-.5));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  frag=vec4(max(vec3(0.),(scene+.159*flare)*vig+.009*grain),1.);
}
