uniform sampler2D uBird;
uniform int uAir;
in vec2 vUv;
flat in vec4 vFlight;
flat in float vDepth;
out vec4 pixel;
void main() {
  float depth=texture(uBird,gl_FragCoord.xy/uRes).a;
  float opacity=vFlight.x*smoothstep(-.03,.015,vDepth-depth);
  vec2 p=vUv*1.42;
  float blur=vFlight.y, seed=vFlight.z;
  if (uAir==0) {
    p.y+=p.x*p.x*.25;
    float r=dot(p,p);
    float spark=.21*exp(-r*1.8)+.8*exp(-r*(4.5-2.9*blur));
    vec3 c=mix(vec3(.012,.006,.008),vec3(1.,.056,.017),step(.36,vFlight.w));
    pixel=vec4(c,opacity*spark*(.74+.21*sin(17.*seed+uTime*2.7)+.24*uHats));
  } else {
    p.y+=p.x*p.x*(seed-.45)*1.54;
    float rib=abs(p.y);
    float edge=rib*(1.02+.26*p.y)+pow(abs(p.x),1.94);
    float barbs=.5+.5*cos(87.*p.x-8.*rib);
    edge+=barbs*.13*(1.-blur);
    float shade=.18+.51*seed+.21*barbs;
    vec3 vane=vec3(.09,.084,.112)*shade;
    vane+=vec3(.29,.31,.39)*(.52+.41*barbs)*exp(-7.*pow(abs(p.y-.17),2.))*(1.-.84*blur)*seed;
    vane+=vec3(.45,.034,.009)*smoothstep(.59,.93,edge)*shade;
    float alpha=1.-smoothstep(.84-.68*blur,1.04+.68*blur,edge);
    pixel=vec4(vane,opacity*alpha*(1.-.42*blur));
  }
}
