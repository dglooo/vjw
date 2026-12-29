#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 outColor;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes, dx=vec2(.78/uRes.x,0.), dy=vec2(0.,.78/uRes.y);
  float c=texture(uImage,uv).r;
  float blur=.25*(texture(uImage,uv+dx).r+texture(uImage,uv-dx).r+
                  texture(uImage,uv+dy).r+texture(uImage,uv-dy).r);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  float vig=1.-.44*smoothstep(.36,.84,length((uv-.5)*vec2(1.23,.93)));
  float r=vig*mix(c,blur,.39)+(.012+.026*c)*grain;
  float hot=.42*(1.-exp(-max(0.,r-.95)));
  outColor=vec4(max(vec3(0.),vec3(r,.002+.021*r*r+hot,.011+.026*r+hot)),1.);
}
