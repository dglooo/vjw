#version 300 es
precision highp float;
uniform sampler2D uImage,uRide;
uniform float uFlight;
uniform vec2 uRes;
out vec4 outColor;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 col=texture(uImage,uv).rgb;
  if(uFlight>0.) col=mix(col,texture(uRide,uv).rgb,uFlight);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  float vig=1.-.42*smoothstep(.4,.86,length((uv-.5)*vec2(1.26,1.)));
  float peak=max(max(col.r,col.b),col.g);
  float slope=max(0.,peak-.61);
  col*=min(1.,(.61+.44*(1.-exp(-slope*2.3)))/max(.001,peak));
  outColor=vec4(vig*col+(.013+.049*col)*grain,1.);
}
