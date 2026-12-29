#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 colour;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 c=texture(uImage,uv).rgb;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  float v=1.-.32*smoothstep(.25,.8,length((uv-.5)*vec2(1.13,1.)));
  c=min(c,.92)+.08*(1.-exp(-max(c-.92,0.)/.08));
  colour=vec4(c*v+grain*.019,1.);
}
