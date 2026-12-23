
in vec3 vPoint, vLocal, vN;
in vec4 vData;
out vec4 pixel;

float grain(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.103, .0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float card(float p, float center, float width, float rough) {
  return 1.-smoothstep(width*.54,width+rough,abs(p-center));
}

// Narrow studio cards leave the barrel dark between the reflections.
// Wider, softer lobes separate the two brushed faces of the carrier.
vec3 studio(vec3 r, float rough) {
  float vertical=r.x-.22*r.y;
  float edge=card(vertical,-.67,.094,rough)+.72*card(vertical,.32,.044,rough);
  float rake=card(r.y+.28*r.x,.59,.084,rough)+.37*card(r.y,-.83,.025,rough);
  float fill=.22*band(r.x,.63,.42)+.13*band(r.y,.54,.5);
  float gold=card(r.x+r.y*.3,-.91,.05,rough)+.4*card(r.y,-.33,.054,rough);
  vec3 room=vec3(.014,.013,.017)+vec3(.59,.71,.89)*fill;
  room+=vec3(.88,.93,1.)*(2.88*edge+2.12*rake);
  room+=vec3(1.,.53,.21)*gold*1.54;
  return room;
}
vec3 expose(vec3 c) {
  c = max(c,vec3(0.));
  return sqrt(c/(c+.7));
}

vec3 metal() {
  float mat=vData.x;
  vec3 p=vPoint;
  if (uMirror) p.y=-p.y;
  vec3 V=normalize(world(vec3(0.,0.,lens))-p);
  vec3 n=dot(vN,vN)>.01 ? normalize(vN) : normalize(cross(dFdx(p),dFdy(p)));
  if (dot(n,V)<0.) n=-n;
  vec2 coord=vLocal.xy;
  float grit=grain(floor((coord+.3*vLocal.z)*930.));
  float brush=grain(floor(vec2(coord.x*53.,(coord.y+.003*vLocal.z)*1086.)));
  float dull=.55*grit+.45*brush;

  if (mat>2.5 && mat<3.5) {
    // Cross-cut diamond knurling on the thumbscrew.
    vec2 knurl=vec2(vData.z*4.85,vLocal.y*96.);
    vec2 f=fract(knurl.x+knurl.y*vec2(1.,-1.))-.5;
    vec2 slope=sign(f)*smoothstep(vec2(.018),vec2(.152),abs(f));
    vec3 tangent=normalize(cross(Y,n));
    n=normalize(n+(.23*tangent*(slope.x+slope.y)+.27*Y*(slope.x-slope.y)));
    dull*=smoothstep(.0,.14,.5-max(abs(f.x),abs(f.y)));
  }
  float fres=1.-sat(dot(V,n));
  vec3 r=reflect(-V,n);
  if (mat>3.5) {
    vec3 b=studio(refract(-V,n,.418),.012);
    vec3 gem=.15*studio(r,.015)+b*.57+vec3(.007,.011,.027);
    gem+=amber*band(vLocal.y,.010,.017)*(.2+3.*sq(fres));
    float girdle = .83*band(vLocal.y,.037,.0012)+.49*band(vLocal.y,.045,.001);
    return expose(gem)+vec3(.8,.88,1.)*(.84*sq(fres)+girdle);
  }
  bool coat=mat<.5;
  bool brass=mat>1.5&&mat<2.5;
  float rough=(coat?.29:uPart==1?.16:.032)+dull*.054;
  vec3 F=brass?vec3(1.,.71,.29):vec3(.56,.57,.58);
  if (coat) F=vec3(.033,.028,.027);
  F=mix(F,vec3(1.),sq(sq(fres))*fres);
  vec3 reflection=studio(r,rough);
  float finish=coat?.43:.89;
  vec3 metalLight = F*reflection*finish;

  if (uPart==1) {
    float rim = 1.-smoothstep(.004,.019,abs(vLocal.y-.229));
    float polish = vLocal.x+.18*vLocal.z;
    float shine = 1.1*band(polish,.06,.086)+.25*band(polish,.395,.07)
      +3.51*band(polish,.342+.11*sin(.73*uClock),.057);
    bool blackBase = vData.y>3.5 && vData.y<4.5 && vLocal.x>.014;
    if (coat || blackBase) {
      if (blackBase) metalLight*=.07;
      metalLight*=.22;
      metalLight+=vec3(.009,.008,.011)*(.26+sq(n.z))*(.51+grit);
      metalLight*=1.-.86*rim;
    } else if (brass) {
      metalLight=vec3(1.,.49,.083)*(.38+.65*shine);
    } else {
      metalLight*=.124;
      metalLight+=vec3(1.,.95,.91)*shine*(.115+.36*abs(n.y));
    }
    if (vData.y>15.5) {
      float slot=length(vec2(vLocal.x-clamp(vLocal.x,-.078,.69),abs(vLocal.z)-.078));
      float seat=length(vLocal.xz-vec2(.153,.008));
      metalLight*=.36+.64*smoothstep(.066,.15,seat);
      metalLight=mix(vec3(.002),metalLight,smoothstep(.031,.034,slot));
      metalLight+=.54*band(slot,.034,.002);
    }
    metalLight*=.63+.72*mix(brush,grit,coat?.82:.26);
  }
  if (uPart==2) {
    float socket=length(vLocal.xz-vec2(.153,.008));
    if (vLocal.y>.4) {
      float slit=abs(dot(vLocal.xz-vec2(.153,.008),vec2(.52,.854)));
      metalLight*=mix(.067,1.,smoothstep(.009,.012,slit)+smoothstep(.048,.056,socket));
    }
    metalLight*=.46+.72*dull;
  }
  if (uPart==3) {
    float taper = smoothstep(.056,.06,vLocal.y)*(1.-smoothstep(.205,.224,vLocal.y));
    metalLight*=.48;
    metalLight+=vec3(.77,.83,1.)*taper*(.007+1.84*band(r.x,.25,.21));
    metalLight+=vec3(1.,.54,.22)*band(vLocal.y,.045,.032)*.43;
    if (brass) metalLight+=vec3(.24,.09,.02);
  }
  return expose(metalLight);
}
