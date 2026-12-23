
vec4 vinyl() {
  vec2 xy=(gl_FragCoord.xy-anchor())/scale();
  vec3 eye=world(vec3(0.,0.,lens)), ray=world(vec3(xy,-lens));
  if (ray.y>-.21) return vec4(0.);
  vec3 p=eye-ray*(eye.y/ray.y);
  vec2 q = p.xz+vec2(.435,.62);
  float radius=length(q);
  vec2 n=q/max(radius,.001);
  vec2 cut=turn(-uSpin)*n;
  float skew=dot(cut,vec2(.014,-.009));
  float groove=(radius-.758+skew)/.041;
  float jitter=grain(vec2(floor(groove),2.5));
  float blade = dot(cut,vec2(.52,-.85));
  float scuff = .5+.5*cos(31.*blade+groove*.41);
  float phase=groove+.063*sin(24.*blade+groove*.72)+.023*scuff;
  float width=max(fwidth(phase),.016);
  float ridge=abs(fract(phase+.5)-.5);
  float focus=smoothstep(.2,1.14,abs(p.z));
  float line = .045+.26*width+focus*.053;
  float wall=bell(ridge/line)*(.054/line);
  float shoulder=bell((ridge-.15)/.098);
  float thread=cos(tau*phase*4.)*(1.-smoothstep(.068,.17,width));
  float lacquer=.43+.24*scuff+.28*jitter+.077*thread;
  float depth=1.-smoothstep(.14,1.15,-p.z);
  float turnLight=dot(n,vec2(.88,-.29));
  float skim=dot(n,vec2(.41,-.91));
  float l=xy.x+.39*xy.y;
  float warm=band(l,-.84,.14)+.46*band(l,-.32,.076);
  float silver=band(l,.478,.074)+.58*band(l,-.524,.064);
  float pin=band(turnLight,.198,.046)+.79*band(skim,-.976,.051);
  float track = .57+.65*sat(.51+blade*.52)+.18*sin(phase*.55+uClock);
  vec3 cards=vec3(1.,.62,.19)*warm*(.77+uOpen*1.33);
  cards+=vec3(.91,.88,1.)*silver*1.39;
  cards+=vec3(.79,.64,.48)*pin*(.43+.43*scuff);
  float shadow=1.-.64*band(p.x,.31,.32)*band(p.z,-.23,.37);
  vec3 c=(.016+.027*lacquer)*vec3(1.,.95,1.09);
  c+=cards*track*(.049+.11*focus+1.23*wall+.093*shoulder);
  c+=vec3(.48,.35,.27)*wall*(.24+.46*scuff)*lacquer;
  c*=shadow*(.63+.39*lacquer+.074*thread);
  float a=length(p.xz);
  c+=amber*band(a,.0,.137)*(.055+wall*.58);
  c+=amber*band(radius,.758,.038)*wall*(.53+.52*uOpen);
  c+=vec3(1.,.64,.28)*uOpen*band(l,-.81,.42)*(.032+wall*.38);
  // Blur only the foreground. Rear grooves are filtered analytically by
  // their footprint, so their depth never bleeds through the flying gold.
  return vec4(c*depth,smoothstep(.18,.98,p.z));
}

vec4 threads() {
  float k=abs(vData.x), t=vData.y, seed=vData.z, s=vData.w;
  float width=vLocal.y;
  float roll=cos(15.*t-2.73*uFlow+6.*s+.42*sin(s*22.));
  float reel=sin(33.*t+.1+12.*seed-4.2*uFlow);
  float shine=pow(max(0.,roll),7.)+sq(sq(reel))*.51;
  float glint=band(t,.66+.082*sin(s*4.+uFlow),.026);
  float broad=.39+.56*width+.14*roll;
  float value=(broad+shine*.91+glint*.93)*(.42+.84*seed);
  float taper = smoothstep(0.,.14,1.-vLocal.x);
  float fine=bell(k/(.26+.17*width));
  float glow=bell(k/.75);
  float front = smoothstep(.0,.135,t);
  float focus = (.095+.905*uOpen)*(.31+.69*front)*taper;

  vec3 pigment=mix(vec3(1.,.39,.026),vec3(1.,.85,.48),sat(.59*value));
  vec3 strand=(pigment*fine*1.16+vec3(.88,.378,.039)*.19*glow)*value;
  float cover=(.43*glow+.44*fine)*focus;
  return vec4(strand*focus,cover);
}

void main() {
  if (uPart==0) { pixel=vinyl(); return; }
  if (uPart==4) { pixel=threads(); return; }
  if (uPart==5) {
    float d=length(gl_PointCoord-.5)*2.;
    float mote = bell(d*1.56)+.38*band(d,.74,.17)*vData.z;
    vec3 gold=mix(vec3(1.,.37,.035),vec3(1.,.84,.45),vData.w);
    pixel=vec4(gold*vData.x*mote*vData.y*(1.-.84*vData.z),0.);
    return;
  }
  if (uPart==6) {
    float a=.12+.98*sq(sq(vData.y));
    float edge=1.-smoothstep(.36,1.,abs(vData.z));
    pixel=vec4(mix(amber,vec3(1.,.94,.66),a*.62)*vData.x*edge*a,0.);
    return;
  }
  vec3 c=metal();
  if (uMirror) {
    float depth=-vPoint.y;
    float banding=.64+.36*sin(depth*241.+uFlex*50.);
    pixel=vec4(c,banding*(1.-smoothstep(.011,.236,depth)));
  } else {
    pixel=vec4(c,0.);
  }
}
