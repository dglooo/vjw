precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform float uFog,uFlow,uPressure;
in vec3 vP,vN,vLocal;
in float vShade;
flat in int vKind;
out vec4 frag;

vec4 field(vec2 p) {
  vec2 f=fract(p);
  return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}

void main() {
  float d=cameraPosition.z-vP.z;
  vec3 eye=normalize(cameraPosition-vP);
  vec3 n=normalize(vN);
  float edge=1.-min(1.,abs(dot(eye,n)));
  float r,tau;
  if(vKind==1) {
    // Rivulets cut across the slope. The ripples fragment the reflected light.
    vec2 p=vP.xz*vec2(7.8,18.);
    vec4 mud=field(p*.23);
    vec4 bed=field(p+4.*mud.gb);
    vec4 gravel=field(3.97*p+3.7*bed.ba);
    vec4 grain=field(11.8*p+3.17*gravel.ag);
    float wet=.27*bed.g+.36*gravel.b+.37*grain.r;
    float glitter=smoothstep(.5,.875,wet);
    float path=(vP.x-.073*d-.14)*1.83;
    float shine=exp2(-path*path);
    float ripple=field(vec2(.53,1.7)*p+vec2(.21*uFlow,.73*uFlow)).r;
    float intensity=(.79+1.74*shine)*(.47+.94*mud.b)*(.59+.85*ripple);
    float wash=.048*gravel.b+.071*grain.g+1.14*glitter*glitter;
    r=.014+vShade*intensity*(wash+1.6*smoothstep(.706,.89,wet));
    tau=.027*max(0.,d-4.7);
  } else {
    vec2 p=(vLocal.xy+vLocal.z*vec2(.73,.14))*vec2(68.,11.);
    vec4 crack=field(p*.28);
    vec4 flake=field(p+crack.gb*2.2);
    vec4 grain=field(3.6*p+flake.ab*3.17);
    vec4 moss=field(9.3*p+2.6*grain.ag);
    float bark=.27*crack.a+.29*flake.g+.27*grain.b+.17*moss.r;
    float wet=smoothstep(.51,.8,bark);
    vec3 rough=normalize(n+.5*(grain.rgb-.5)+.41*(moss.bgr-.5));
    vec3 light=normalize(vec3(-.48,.67,-1.));
    float lip=abs(dot(rough,light));
    float glint=pow(abs(dot(rough,normalize(light+eye))),22.);
    float rim=smoothstep(.28,.96,edge+.28*(flake.b-.5));
    r=.012+.184*wet*wet+(1.27*glint+.96*rim*lip)*wet;
    if(vKind==2) r=.009+vShade*(.053*lip+.9*glint+.19*wet*wet);
    float gap=max(0.,d-6.);
    tau=.024*gap+.015*gap*gap/(1.+.056*gap);
    if(vKind==2 && d>8.) tau*=.92;
  }
  float factor=exp(-tau*(.31+.69*uFog));
  vec2 ray=vP.xy/d;
  vec4 cloud=field(8.*ray+vec2(-.064*uFlow,.05*uFlow));
  float plume=.72+.31*cloud.r+.18*field(22.*ray+cloud.ba).b;
  float sky=plume*(.83+.085*ray.x-.2*abs(ray.y));
  frag=vec4(mix(sky,r,factor),factor,0.,1.);
}
