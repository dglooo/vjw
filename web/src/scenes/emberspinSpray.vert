
uniform vec4 uSnares, uHeels[96];
uniform float uHistory, uTravel;

vec3 brush(vec3 a,vec3 b,vec3 c,vec3 d,float t) {
  return mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);
}

void main() {
  uint i=uint(gl_VertexID)*23u+7963u;
  vec3 r=vec3(hash(i),hash(i+1u),hash(i+2u));
  vec3 j=vec3(hash(i+3u),hash(i+4u),hash(i+5u));
  vec3 s=vec3(hash(i+6u),hash(i+7u),hash(i+8u));
  uint g=(uint(gl_VertexID)/64u)%16u;
  float t=uClock, k=hash(i+10u), br=1.;
  vec3 p;
  if(g<9u) {
    bool high=g<6u;
    vec3 l=swivel(mix(uJoints[10],uJoints[11],.89),uYaw);
    vec3 h=swivel(mix(uJoints[16],uJoints[17],.8),uYaw);
    float age=fract(r.x+uFlow*(.24+.14*r.y));
    float v=high?age:age*.9;
    vec3 rest=high?brush(h,vec3(1438.,-92.,-80.),vec3(56.,137.,-280.),l,v)
      :brush(l,vec3(58.,635.,43.),vec3(575.,735.,-35.),vec3(947.,766.,-136.),v);
    // The two plumes leave the heels and keep the exact paths of the turn.
    float elapsed=age*45.;
    float sampleAt=elapsed<uTravel ? elapsed/max(.0001,uTravel) : elapsed+1.-uTravel;
    int at=2*int(sampleAt)+int(high);
    vec4 a=uHeels[at],b=uHeels[at+2];
    vec3 trail=mix(swivel(a.xyz,a.w),swivel(b.xyz,b.w),fract(sampleAt));
    trail.y+=115.*age*age;
    float wind=uOpen*smoothstep(0.,13.,uHistory);
    bool live=k<wind;
    p=live?trail:rest;
    if(live) br*=1.-smoothstep(uHistory-5.,uHistory,sampleAt);
    float loose=sq(j.y);
    float spread=3.5+11.*loose+49.*sq(loose)+6.*uHats*uForce;
    float lane=floor(12.*j.z);
    vec3 noise=(s-.5)*2.;
    float width=(j.z<.25?.21:1.)*(1.+.46*uOpen);
    p+=width*(spread*noise+vec3(7.*cos(lane),8.*sin(lane+age*4.+t),0.));
    p.y+=width*(12.+48.*age)*sin(age*3.+lane*7.+t*.72)*sq(r.z);
    br*=(high?1.50:1.18)*(1.-.43*loose)*(1.-.38*age);
    br*=mix(1.,1.-smoothstep(.51,1.,age),max(uOpen,float(!high)));
  } else {
    bool burst=g>=14u;
    float age=burst?uSnares[gl_VertexID%4]*1.46:fract(r.x+.74*t);
    float lane=floor(88.*r.y);
    bool lowJet=g<11u;
    float speed=635.+405.*hash(uint(lane)+93u)+115.*s.y;
    float distance=age*speed;
    float spread=sq(j.x);
    float az=sin(24.9*lane+.085*t);
    float incline=cos(7.2*lane+.3*t);
    float lift=age*speed*(lowJet?.061*az:.21+.28*incline+.16*az-.17*age);
    lift*=burst?1.32:1.;
    lift+=distance*spread*(s.x-.5)*(lowJet?.089:.34);
    if(g==9u)lift*=.14;
    p=vec3(836.+distance*sign(r.z-.5),875.-lift+9.*(s.z-.5),-36.+distance*az);
    br=(burst?uForce:1.)*(1.-smoothstep(.57,1.,age))*(1.-.41*spread);
    br*=lowJet?1.08:1.64;
    if(!lowJet) p.y-=41.*age;
  }
  float hot=sq(sq(k)), white=pow(r.y,8.);
  vec3 c=mix(vec3(1.,.239,.032),vec3(1.,.82,.64),.9*white);
  float d=1.05+1.67*j.z+1.31*hot;
  grain(p,d,c*(.17+1.52*hot+.67*white)*br*(.91+.09*cos(6.*t+137.*k)));
}
