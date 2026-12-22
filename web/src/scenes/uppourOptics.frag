#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 outColor;

void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 px=1./uRes;
  vec3 c=texture(uImage,uv).rgb;
  vec3 soft=texture(uImage,uv+px*vec2(-.64,-.46)).rgb
           +texture(uImage,uv+px*vec2(.46,-.64)).rgb
           +texture(uImage,uv+px*vec2(.64,.46)).rgb
           +texture(uImage,uv+px*vec2(-.46,.64)).rgb;
  c=.8*c+.05*soft;
  vec3 halo=texture(uImage,uv+px*vec2(2.6,.7)).rgb
           +texture(uImage,uv+px*vec2(-.7,2.6)).rgb
           +texture(uImage,uv+px*vec2(-2.6,-.7)).rgb
           +texture(uImage,uv+px*vec2(.7,-2.6)).rgb;
  c+=.039*max(vec3(0),halo-.93);
  vec2 p=uv-.5;
  outColor=vec4(c*(1.-.53*dot(p,p)),1.);
}
