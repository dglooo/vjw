#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
out vec4 pixel;

void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec4 src=texture(uSrc,uv);
  float blur=src.a;
  vec2 d=vec2(.645,.285);
  vec3 soft=vec3(0.);
  for (int i=0;i<4;i++) {
    soft+=texture(uSrc,uv+d/uRes).rgb;
    blur=max(blur,texture(uSrc,uv+d*vec2(uRes.y/uRes.x,1.)*.025).a);
    d=vec2(-d.y,d.x);
  }
  vec3 c=mix(src.rgb,.25*soft,.74);
  if (blur>.0) {
    // Rotate the aperture per pixel to prevent concentric sampling rings.
    float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    d=vec2(cos(angle),sin(angle))*(.022*blur*uRes.y);
    vec3 sum=vec3(0.);
    float w=0.;
    for (int i=0;i<32;i++) {
      d=mat2(-.73737,.67549,-.67549,-.73737)*d;
      float r=(float(i)+.5)/32.;
      sum+=texture(uSrc,uv+d*sqrt(r)/uRes).rgb*(1.-r);
      w+=1.-r;
    }
    c=sum/w;
  }
  pixel=vec4(c,1.);
}
