precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform vec4 uFlow;
in vec3 vP,vN;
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
  vec4 haze=field(5.*uv+vec2(-.034*t,.009*t));
  vec4 cloud=field(14.*uv+.81*haze.br);
  float air=.53+.51*haze.g+.342*cloud.b+.139*field(51.*uv+cloud.rg).g;
  air*=1.-.27*uv.x*uv.x+.16*sin(uv.y*6.);
  vec3 fog=vec3(.009,.283,.662)*air;
  float depth=max(0.,d-10.);
  float transmission=exp2(-.086*depth);
  vec3 col=vec3(.003,.009,.017);
  if(vKind==0 && d<27.) {
    vec3 eye=-normalize(ray);
    vec3 n=normalize(vN);
    float rim=1.-min(1.,abs(dot(eye,n)));
    vec2 p=(vP.xy+vP.z*vec2(.73,.061))*vec2(24.,4.5);
    vec4 crack=field(.55*p);
    vec4 flake=field(1.94*p+crack.gb*1.47);
    vec4 groove=field(5.6*p+flake.ab*1.73);
    vec4 grain=field(13.*p+groove.br*1.29);
    float bark=.33*crack.a+.27*flake.g+.21*groove.b+.19*grain.r;
    float wet=smoothstep(.42,.81,bark);
    float edge=smoothstep(.18,.96,rim+.26*(groove.b-.5));
    vec2 st=(vP.xy+vP.z*vec2(-.83,.23))*vec2(1.6,1.4);
    vec4 a=field(st+.26*vec2(.9,-.36)*t);
    vec4 b=field(st*2.1+.93*a.bg+vec2(0.,.32*t));
    float caustic=abs(a.a-.495+.41*(b.g-.5)+.052*(flake.b-.5));
    float light=.25+.49*edge+.59*pow(max(0.,dot(n,normalize(vec3(.51,.68,-.74)))),2.);
    float pool=exp2(-.109*pow(abs(vP.y-.271*d),2.));
    float beam=exp2(-29.*caustic)+.32*exp2(-9.*caustic);
    float gleam=(.3+.7*grain.b)*wet*wet*(.19+1.6*edge);
    col+=vec3(.121,.238,.417)*gleam;
    col+=pool*(.74+edge)*light*vec3(.027,.34,.918)*(.028+beam)*(.23+2.39*wet);
    col+=vec3(.77,.91,1.)*pow(beam*wet,3.)*light*pool;
  } else if(vKind==1) {
    vec4 grit=field(vec2(16.,34.)*vP.xz);
    float dust=field(vec2(78.,142.)*vP.xz+grit.ab*2.).g;
    float rough=smoothstep(.54,.94,.56*grit.g+.44*dust);
    col+=vec3(.087,.15,.238)*rough*(.26+abs(vN.z));
    transmission=1.;
  }
  frag=vec4(mix(fog,col,transmission),1.);
}
