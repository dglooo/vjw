#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTip, uClock, uOpen;
uniform sampler2D uSrc;
out vec4 pixel;

void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec4 image=texture(uSrc,uv);
  vec3 soft=vec3(0.), glow=vec3(0.);
  vec2 d=vec2(.56,.27);
  float scale=min(uRes.y,.665*uRes.x);
  float blur=.81+image.a*scale*.009;
  for (int i=0;i<6;i++) {
    soft+=texture(uSrc,uv+d*blur/uRes).rgb;
    glow+=texture(uSrc,uv+d*(scale*.006)/uRes).rgb;
    d=mat2(.50,.866,-.866,.50)*d;
  }
  vec3 c=mix(image.rgb,soft/6.,.24+.63*image.a);
  c+=max(vec3(0.),glow/6.-.27)*.23;
  vec2 p=(gl_FragCoord.xy-uRes*vec2(.5,.275))/scale-vec2(.23+uTip,.07*uTip);
  float r=length(p);
  float spike=exp(-abs(p.x)*17.-abs(p.y)*1460.)+.4*exp(-abs(p.x)*827.-abs(p.y)*41.);
  float spark=exp(-r*326.)*1.78+exp(-r*63.)*.47+.71*spike;
  c+=mix(vec3(1.,.44,.012),vec3(1.,.97,.86),min(1.,spark*.55))*spark*(.68+.43*uOpen);
  pixel=vec4(c*(1.04-.54*dot(uv-.5,uv-.5)),1.);
}
