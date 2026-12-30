precision highp float;
uniform vec3 cameraPosition;
uniform float uPart;
centroid in vec3 P, N;
out vec4 color;
float sq(float x){return x*x;}
float card(float d, float width){
  float spread=width+.26*min(.14,fwidth(d));
  return exp2(-1.56*sq(d/spread));
}
void main(){
  vec3 eye=normalize(cameraPosition-P);
  vec3 n=normalize(N);
  vec3 l=reflect(-eye,n);
  float edge=pow(max(0.,1.-abs(dot(n,eye))),3.);
  if(uPart>6.5 && uPart<7.5){
    // Finite softboxes travel over a small drop as its path crosses the rim.
    vec3 key=normalize(vec3(-1.25,1.86,.64)-P);
    vec3 fill=normalize(vec3(.74,1.57,-1.05)-P);
    float spot=exp2(49.*(dot(l,key)-1.));
    float strip=exp2(-28.*sq(l.x-fill.x)-4.*sq(l.y-fill.y)-15.*sq(l.z-fill.z));
    float horizon=exp2(-11.*sq(l.y+.81-.17*P.x));
    float coil=horizon*(.28+.51*edge+.19*l.z);
    vec3 c=vec3(.009,.008,.012)+vec3(.9,.93,1.)*(1.51*spot+1.36*strip+.18*edge);
    c+=vec3(1.,.25,.018)*coil;
    color=vec4(c,.78*P.z+.63*P.y);
    return;
  }
  // Long strip boxes on the ceiling, two uprights, and reflection off the coil.
  float a=exp2(-57.*sq(l.y-.68)-3.1*sq(l.x-.15))*smoothstep(-.04,.44,-l.z);
  float b=exp2(-58.*sq(l.z-.17)-4.*sq(l.y-.5))*smoothstep(.01,.32,-l.x);
  float d=exp2(-265.*sq(l.y-.22)-7.*sq(l.z+.16))*smoothstep(.05,.36,l.x);
  float strip=a+.94*b+.69*d;
  float right=card(l.x-.53*l.z-.41*l.y,.083)*smoothstep(-.69,-.31,l.y)*smoothstep(-.08,.21,l.z);
  float left=card(l.z+.25*l.y,.062)*smoothstep(-.87,-.46,l.y)*smoothstep(-.01,.32,l.x);
  float key=card(l.x+.33*l.z+.48*l.y,.069)*smoothstep(-.87,-.36,l.y)*smoothstep(-.06,.31,-l.z);
  float bounce=exp2(-9.*max(0.,P.y));
  float amber=card(l.y+.67-.22*l.x,.04)+.48*card(l.z-.54*l.x+.12,.039);
  float ring=exp2(-60.*sq(l.y+.84));
  vec3 c=vec3(.006,.005,.01)+vec3(.89,.92,1.)*(.19*strip+1.14*smoothstep(.31,.89,strip)+.15*edge);
  c+=vec3(.91,.94,1.04)*(1.12*right+1.16*left+.82*key);
  c+=vec3(1.,.24,.014)*(.49+.51*bounce+edge)*(.77*amber+.046*ring);
  float box=card(l.y+.51-.21*l.x,.108)*smoothstep(.17,.46,l.z);
  c+=vec3(.89,.93,1.)*box*.97;
  c+=vec3(.98,.22,.01)*bounce*edge*.46;
  color=vec4(c,.78*P.z+.63*P.y);
}
