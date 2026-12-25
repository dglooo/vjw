#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 outColor;

void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 pixel=1./uRes;
  vec2 dx=vec2(.69*pixel.x,0.), dy=vec2(0.,.69*pixel.y);
  vec2 center=texture(uImage,uv).rg;
  vec2 ink=.56*center+.11*(texture(uImage,uv+dx).rg+texture(uImage,uv-dx).rg
    +texture(uImage,uv+dy).rg+texture(uImage,uv-dy).rg);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  vec2 stepRay=(vec2(.654,.862)-uv)*.046;
  float rays=0.;
  for(int i=0;i<8;i++) {
    vec2 q=uv+(float(i)+.51+grain)*stepRay;
    rays+=1.-textureLod(uImage,q,0.).g;
  }
  vec2 at=uv-.5;
  float vig=1.-.51*smoothstep(.34,.774,length(at*vec2(1.1,1.)));
  float r=ink.r*(1.+.19*(1.-ink.g)*(rays*.125-.46));
  r=vig*min(1.,r)+(.015+.031*ink.r)*grain;
  vec3 shade=vec3(r,.003+.016*r*r,.006+.034*r);
  outColor=vec4(max(shade,vec3(0.)),1.);
}
