precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform vec4 uFlow;
in vec3 vP,vN;
in float vBark;
flat in int vKind;
out vec4 frag;

vec4 field(vec2 p) {
  vec2 f=fract(p);
  return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}

void main() {
  vec3 ray=vP-cameraPosition;
  float d=-ray.z;
  vec2 uv=ray.xy/d;
  float t=uFlow.x;
  vec4 haze=field(vec2(6.,4.)*uv+vec2(-.028*t,.011*t));
  vec4 cloud=field(16.*uv+1.38*haze.br);
  vec4 veil=field(46.*uv+2.9*cloud.rg);
  float mist=field(114.*uv+veil.gb).g;
  float air=.503+.39*haze.g+.246*cloud.b+.215*veil.r+.147*mist;
  air*=1.04-.38*uv.x*uv.x-.36*pow(abs(uv.y-.25),2.);
  vec3 fog=vec3(.011,.241,.547)*air;
  float depth=max(0.,d-10.8);
  float transmission=exp2(-(.059+.036*cloud.g+.027*haze.b)*depth);
  vec3 col=vec3(.007,.018,.037);
  if(vKind==0 && d<26.) {
    vec3 eye=-normalize(ray);
    vec3 n=normalize(vN);
    float rim=1.-min(1.,abs(dot(eye,n)));
    // Follow the bark around each cylinder, including its back-lit silhouette.
    vec2 p=vec2(vBark,vP.y)*vec2(43.,6.7);
    vec4 crack=field(.36*p);
    vec4 flake=field(1.26*p+crack.gb*1.47);
    vec4 groove=field(3.9*p+flake.ab*2.21);
    vec4 grain=field(9.17*p+groove.br*2.53);
    float bark=.24*crack.a+.32*flake.g+.27*groove.b+.17*grain.r;
    float wet=smoothstep(.39,.783,bark);
    float edge=smoothstep(.23,.89,rim+.28*(groove.b-.5));
    vec3 facet=normalize(n+.63*(groove.rgb-.5)+.46*(grain.gba-.5));
    float lip=max(0.,dot(facet,vec3(.75,.24,-.61)));
    float gleam=(.21+.87*grain.b)*wet*wet*(.39+edge+lip);
    col+=vec3(.131,.215,.322)*gleam;
    col+=vec3(.15,.266,.46)*wet*pow(lip,4.);
    // The bright paths narrow to hot filaments on alternating facets.
    vec2 st=vec2(vBark*1.65,vP.y*1.31-vBark*.91);
    vec4 a=field(st+vec2(.21,-.092)*t);
    vec4 b=field(st*2.44+1.18*a.bg+vec2(-.14,.26)*t);
    float f=.92*vP.y+.52*vBark+.43*a.a+.24*b.g+.083*t+.089*(flake.b-.5);
    float caustic=abs(fract(f)-.5);
    float beam=exp2(-19.*caustic)+.36*exp2(-7.7*caustic);
    float pool=exp2(-.136*pow(abs(vP.y-.216*d),2.));
    float light=.116+.38*edge+.66*pow(max(0.,dot(facet,vec3(.873,.19,.44))),2.);
    float flux=pool*light*(.41+2.16*wet)*(.37+.87*grain.b)*(.059+beam);
    col+=vec3(.033,.416,.997)*flux;
    col+=vec3(.54,.746,1.)*pow(max(0.,flux-.42),2.);
  } else if(vKind==1) {
    vec4 grit=field(vec2(14.,29.)*vP.xz);
    float dust=field(vec2(64.,137.)*vP.xz+grit.ab*2.).g;
    float rough=smoothstep(.39,.916,.56*grit.g+.44*dust);
    col=vec3(.004,.009,.017)+vec3(.078,.133,.208)*rough*(.3+.7*abs(vN.z));
    transmission=1.;
  }
  frag=vec4(mix(fog,col,transmission),1.);
}
