precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
in vec4 vYarn;
in vec3 vN,vRadial,vP;
out vec4 frag;

void main(){
  if(vYarn.z<0.){
    float nap=textureLod(uNoise,vec2(1.52*vYarn.x,.182*vYarn.y),0.).g;
    frag=vec4(.23+.55*nap+.38*vYarn.w,0.,0.,1.);
    return;
  }
  float len=vYarn.x, a=vYarn.y;
  vec3 eye=normalize(cameraPosition-vP);
  vec3 radial=normalize(vRadial);
  // Counter-twist along each ply. Filter the last ridges at grazing angles.
  float spin=4.*a-32.*len+.43*sin(len*11.);
  vec2 uv=vec2(15.*len,spin*.87);
  vec4 nap=textureLod(uNoise,uv/256.,0.);
  vec4 lint=textureLod(uNoise,(uv*vec2(2.35,1.16)+nap.gr*.52)/256.,0.);
  float band=1.-smoothstep(1.46,3.83,fwidth(spin));
  float fibre=band*sin(spin+nap.g*1.12);
  float fuzz=mix(.5,lint.r,band);
  vec3 n=normalize(.67*vN+.33*radial+(.28*band+.072)*(lint.rgb-.5)+.145*fibre*vec3(.5,.94,0.));
  vec3 left=normalize(vec3(-.51,.82,.39));
  vec3 right=normalize(vec3(.68,.79,.34));
  float key=max(0.,dot(n,left));
  float fill=max(0.,dot(n,right));
  float lip=pow(max(0.,1.-abs(dot(radial,eye))),3.);
  float sky=.5+.5*radial.y;
  float light=.266+.337*sky+.31*key+.226*fill;
  float grain=.74+.32*nap.a+.21*fuzz+.17*fibre;
  float rake=max(0.,dot(n,normalize(vec3(.08,.79,.63))));
  float sheen=pow(rake,13.)*(.28+1.27*fuzz);
  sheen+=.74*pow(max(0.,dot(n,normalize(eye+left))),24.)*nap.g;
  sheen+=.58*pow(max(0.,dot(n,normalize(eye+right))),29.)*nap.b;
  float red=light*grain+sheen+lip*(.118+.44*sky);
  red=.034+red*vYarn.z*vYarn.w;
  frag=vec4(red,0.,0.,1.);
}
