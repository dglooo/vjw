precision highp float;
uniform sampler2D uNoise;
in vec4 vYarn;
out vec4 frag;

void main() {
  float u=vYarn.x, y=vYarn.y;
  float a=asin(clamp(y,-1.,1.));
  float h=cos(a);
  float phase=u*183.+a*3.2;
  float braid=.5+.5*cos(phase);
  float ply=.5+.5*cos(u*91.5-a*2.1+1.7*braid);
  vec4 nap=textureLod(uNoise,vec2(1.52*u+.007*a,.18*a+.018*ply),0.);
  float relief=.23+.77*smoothstep(.05,.77,.63*braid+.46*ply+.22*nap.g);
  float light=.54+.26*y+.19*h;
  float spec=pow(max(0.,.59*y+.78*h),16.)*pow(braid,3.);
  float red=.093+relief*light*(.62+.38*nap.a)+1.57*spec*(.5+nap.r);
  red=mix(red,.31+.63*nap.g+.27*vYarn.w,vYarn.z);
  frag=vec4(red,0.,0.,1.);
}
