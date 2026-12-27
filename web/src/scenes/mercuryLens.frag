#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
out vec4 pixel;

void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec4 src=texture(uSrc,uv);
  float blur=src.a;
  vec2 d=vec2(.46,.18);
  vec3 soft=vec3(0.);
  for (int i=0;i<4;i++) {
    soft+=texture(uSrc,uv+d/uRes).rgb;
    blur=max(blur,texture(uSrc,uv+d*vec2(uRes.y/uRes.x,1.)*.013).a);
    d=vec2(-d.y,d.x);
  }
  vec3 c=mix(src.rgb,.25*soft,.44);
  if (blur>.0) {
    // Gather both sides of a near silhouette, including the sharp background.
    d=vec2(.012*blur*uRes.y,0.);
    vec3 near=vec3(0.);
    for (int i=0;i<18;i++) {
      d=mat2(-.73737,.67549,-.67549,-.73737)*d;
      near+=texture(uSrc,uv+d*sqrt((float(i)+.5)/18.)/uRes).rgb;
    }
    c=mix(c,near/18.,.988);
  }
  pixel=vec4(c,1.);
}
