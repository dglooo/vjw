precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform float uFog;
in vec3 vN,vP,vLocal;
flat in float vKind;
out vec4 frag;

void main() {
  vec3 n=normalize(vN), eye=normalize(cameraPosition-vP);
  float rim=pow(1.-min(1.,abs(dot(n,eye))),3.);
  vec3 light=normalize(vec3(-.37,.73,-.6));
  float lip=max(0.,dot(n,light));
  vec2 uv=vec2(vLocal.x+.63*vLocal.z,vLocal.y);
  vec4 ridges=texture(uNoise,uv*vec2(.48,.099));
  vec4 folds=texture(uNoise,uv*vec2(1.84,.36)+.013*ridges.gb);
  vec4 grain=texture(uNoise,uv*vec2(4.8,2.6)+.009*folds.ba);
  vec3 rough=normalize(n+.44*(folds.rgb-.5)+.36*(grain.gbr-.5));
  vec3 halfWay=normalize(light+eye);
  float dew=pow(max(0.,dot(rough,halfWay)),31.);
  float pin=smoothstep(.51,.79,.39*folds.r+.4*grain.a+.21*ridges.g);
  float r=.009+.024*pin+.008*grain.b;
  r+=(.076+1.92*pin*pin)*(.65*rim+.29*lip*lip)+.92*dew*pin;
  float seam=smoothstep(.24,.91,rim+.19*(grain.r-.5));
  float wet=smoothstep(.33,.86,.52*ridges.g+.48*folds.r);
  r+=.128*seam+.31*pin*pin*(.48+.52*lip)+.057*wet*wet;
  r+=.062*wet*smoothstep(.19,.94,lip+rim);
  if(vKind==6.) r+=.056*lip+.098*seam;
  if(vKind==1.) {
    vec3 key=normalize(vec3(-.5,.72,.67));
    float face=max(0.,dot(n,key));
    float skin=.272*face*face+.142*lip+.18*rim;
    float hands=1.-step(1.,vLocal.y);
    r=.032+.039*hands+skin*(.69+.31*grain.g)+.33*dew;
  } else if(vKind==2.) r=.011+.062*rim+.109*dew;
  else if(vKind==4.) r=.004;
  float z=max(0.,cameraPosition.z-vP.z-4.1);
  float mist=1.-exp(-.014*z*(.46+.54*uFog));
  frag=vec4(mix(r,.79,mist),1.-mist,0.,1.);
}
