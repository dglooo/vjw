#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uImage;
out vec4 color;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec4 raw=textureLod(uImage,uv,0.);
  float lod=log2(min(uRes.x/1780.,uRes.y/1000.));
  float blur=smoothstep(.83,1.41,raw.a);
  vec3 c=mix(raw.rgb,textureLod(uImage,uv,max(1.,1.55*blur+lod)).rgb,.21+.66*blur);
  vec3 nearGlow=textureLod(uImage,uv,2.7+lod).rgb;
  vec3 farGlow=textureLod(uImage,uv,5.1+lod).rgb;
  float orange=max(0.,nearGlow.r-1.23*nearGlow.g)+.73*max(0.,farGlow.r-1.23*farGlow.g);
  c+=.055*nearGlow+.038*farGlow+vec3(.43,.113,.012)*orange;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  float vig=1.-.28*smoothstep(.32,.84,length((uv-.5)*vec2(1.2,1.)));
  c=c*vig+grain*(.009+.034*c);
  c=min(c,.74)+.26*(1.-exp(-max(vec3(0.),c-.74)/.26));
  color=vec4(c,1.);
}
