
uniform sampler2D uGrain;
flat in mat3 vAxes;
flat in vec3 vCenter;
flat in float vRadius, vId;
in vec2 vUv;
out vec4 pixel;

float bigger(vec3 p) { return max(p.x,max(p.y,p.z)); }
float smaller(vec3 p) { return min(p.x,min(p.y,p.z)); }
vec3 grain(vec2 p) { return textureLod(uGrain,p/256.,0.).rgb; }
vec3 noise(vec3 p) { return grain(p.xy+vec2(.37,.81)*p.z)-.5; }
vec3 reciprocal(vec3 d) { return (step(0.,d)*2.-1.)/max(abs(d),vec3(.00001)); }

// Newton steps only within a bevel's width of the slab intersection.
vec3 polish(inout vec3 p, vec3 d) {
  const float core=1.-bevel;
  vec3 q=p-clamp(p,-core,core);
  if(dot(q,q)>sq(bevel)+.00001) {
    for(int i=0;i<4;i++) {
      float g=dot(q,d);
      p+=d*(.5*(sq(bevel)-dot(q,q))/min(-.0001,g));
      q=p-clamp(p,-core,core);
    }
    if(abs(dot(q,q)-sq(bevel))>.00005) discard;
  }
  return normalize(q);
}

float shoulder(vec3 p) {
  vec3 a=abs(p);
  return 1.-(a.x+a.y+a.z-bigger(a)-smaller(a));
}

vec3 frost(vec3 p,vec3 n,float lip) {
  float strength=.033+.145*bell(lip*5.);
  vec3 q=p+vId*.527;
  return normalize(n+strength*(noise(2.6*q)+.46*noise(7.*q)+.15*noise(23.*q)+.04*noise(92.*q)));
}

// The dark room leaves just narrow strip lights visible in the ice.
vec3 cards(vec3 r, vec3 p) {
  float a=r.x-.26*r.y+.31*p.z+.166*p.y;
  float b=r.y+.33*r.x+.41*p.x+.038*sin(.61*uClock);
  float c=r.x+.76*r.y-.32*r.z+.215*p.y;
  vec3 lights=silver*(.014+.53*bell((a+.71)*8.)+.34*bell((b-.43)*12.));
  lights+=vec3(.83,.92,1.)*(3.4*bell((a-.48)*26.)+10.*bell((a-.57)*64.)
    +9.*bell((b+.61)*43.)+7.*bell((c-.13)*62.)+1.4*bell((c+.76)*26.));
  lights+=vec3(.021,.31,1.)*4.*bell((a-.536)*61.)+vec3(1.,.38,.08)*2.5*bell((a-.60)*74.);
  return lights;
}

// The edge focuses a thin, dispersed caustic on the next wall.
vec3 fillet(vec3 p,vec3 view,float lip) {
  float axis=p.x+p.y+p.z;
  vec3 wave=noise(p*2.1+view*1.5)+.38*noise(p*7.3+view);
  float spot=wave.g+.15*wave.b;
  float bank=dot(p,view)+.27*axis+.57*wave.y;
  float x=lip+.074*wave.x+.012*wave.z;
  float glint=bell((axis*.59+.27*spot+view.y-1.28)*3.)+.39*bell((wave.y-.15)*5.);
  float s=3.1*bell((x-.026)*81.)+.42*bell((x-.072)*64.)+1.7*bell((x-.104)*167.);
  s+=.98*bell((x-.15-.068*spot)*102.)+.38*bell((x-.171+.08*spot)*54.);
  float focus=lip-.066-.074*wave.b;
  vec3 split=vec3(1.,.33,.037)*bell((focus-.017)*154.)+vec3(.011,.32,1.)*2.6*bell((focus+.017)*148.);
  float flare=bell((bank-.38)*7.)+.58*bell((bank+1.27)*15.);
  vec3 strips=vec3(.48,.73,1.)*s*(.009+2.63*sq(glint)+4.1*flare);
  strips+=vec3(.69,.84,1.)*bell((x-.062)*17.)*flare*2.85;
  return strips+1.8*split*sq(glint)+silver*(.018+.163*glint)*bell(lip*8.);
}


float bubbles(vec2 p,float grid,float r) {
  vec2 f=p*grid;
  vec3 h=grain(floor(f)+.5);
  vec2 d=fract(f)-.116-.768*h.xy;
  d.y+=.24*d.x*(2.*h.y-1.);
  d*=.93+.33*grain(p*grid*4.).x;
  float radius=r*(.09+.91*pow(h.z,3.));
  float edge=(length(d)-radius)*vRadius/grid;
  float hard=bell(edge*1.79);
  return smoothstep(.53,.96,h.z)*(.22*hard+2.3*bell(edge*2.-.5)*smoothstep(.056,.21,d.y-d.x));
}

// Intersect a rift born at the impact corner. Local xy runs away from
// the contact and z steps forward into the block.
float rift(vec3 a,vec3 b,vec3 plane,vec2 tilt,float seed) {
  float da=dot(a,plane),db=dot(b,plane);
  if(da*db>=0.) return 0.;
  vec2 p=mix(a.xy,b.xy,da/(da-db));
  vec2 q=p+seed;
  vec3 coarse=grain(2.3*q)-.5, chips=grain(41.*q)-.5, dust=grain(153.*q)-.5;
  vec3 rip=coarse+.38*(grain(8.1*q)-.5)+.113*chips+.05*dust;
  p+=.175*rip.xy;
  p.y+=.033*abs(fract(7.1*p.x+.2*rip.y)-.5);
  float side=p.y-tilt.y*p.x;
  float base=p.x+.39*p.y-tilt.x;
  float top=-side-p.x*(.285+.42*rip.z)+.12*coarse.y;
  float dist=max(base,max(side,top));
  float seam=bell(dist*211.)+.47*bell((dist-.016-.041*rip.z)*152.);
  seam+=.36*bell((base-.37*side)*156.)*bell(side*2.56);
  seam+=.31*bell((p.x-.61*p.y-.18)*182.)*bell((p.x-.94)*2.);
  float rake=.63+.32*sin(12.*rip.x+14.*p.y)+.5*chips.z;
  float sheen=bell((p.x-.04*p.y+.37*rip.z-tilt.x*.79)*3.1);
  float fill=(1.-smoothstep(-.004,.004,dist))*(.011+.19*sheen+.071*bell(dist*11.));
  float cut=max(.0,1.14+coarse.y+chips.x+1.45*dust.y);
  // Broken, mirrored slivers catch the key at different angles.
  float ridge=abs(fract(4.*p.x+2.6*p.y+1.7*rip.y)-.5);
  float shard=bell((dist+.16*ridge+.022*rip.x)*121.);
  float facet=smoothstep(.008,.131,-dist)*smoothstep(.18,.34,ridge);
  float reflected=dot(vAxes[2],vec3(.53,.32,.37))+.81*rip.z+.07*uHats;
  float sparkle=bell((reflected-.42)*9.)+.47*bell((reflected-.17)*13.);
  float ice=(.78+.71*rake)*seam+(.33+2.18*sparkle)*shard;
  ice+=fill*max(.0,rake)*(1.1+2.7*sparkle)+.079*bell(dist*15.);
  return cut*(ice+.46*facet*sparkle);
}

float faults(vec3 a,vec3 b) {
  float side=2.*vId-1.;
  a.xy=1.+a.xy*side;
  b.xy=1.+b.xy*side;
  a.z+=.87;
  b.z+=.87;
  float f=rift(a,b,vec3(.55,.29,-1.),vec2(2.14-.31*vId,1.10+.44*vId),vId*5.);
  f+=.63*rift(a.yxz,b.yxz,vec3(.14,.62,-1.),vec2(1.6,.31+.14*vId),3.8+vId);
  f+=.42*rift(a,b,vec3(.83,.35,-1.),vec2(1.42+.16*vId,.37+.11*vId),5.8+vId);
  return f;
}

void main() {
  if(uMist) {
    gl_FragDepth=gl_FragCoord.z;
    pixel=vec4(vec3(.69,.83,1.)*vRadius*bell(vUv.x*1.86)*bell(vUv.y*1.36),0.);
    return;
  }
  vec2 pt=(2.*gl_FragCoord.xy/uRes-1.)*span();
  vec3 o=transpose(vAxes)*(camera-vCenter)/vRadius;
  vec3 d=normalize(transpose(vAxes)*vec3(pt,-lens));
  vec3 inv=reciprocal(d);
  vec3 t=-o*inv;
  float entry=bigger(t-abs(inv)), end=smaller(t+abs(inv));
  if(entry>end) discard;
  vec3 p=o+entry*d;
  vec3 n=polish(p,d);
  vec3 world=vCenter+vRadius*(vAxes*p);
  gl_FragDepth=.5-world.z/3900.;

  float lip=shoulder(p);
  n=frost(p,n,lip);
  float glancing=1.-abs(dot(d,n));
  float fresnel=.004+.29*pow(max(0.,glancing),5.);
  vec3 r=vAxes*reflect(d,n);
  vec3 col=cards(r,p)*fresnel+fillet(p,r,lip);
  float scatter=0.;
  vec3 start=p;
  vec3 local=refract(d,n,.762);
  float throughput=1.;
  for(int bounce=0;bounce<3;bounce++) {
    vec3 distances=(mix(vec3(-1.),vec3(1.),step(0.,local))-p)*reciprocal(local);
    float path=smaller(distances);
    p+=path*local;
    vec3 wall=polish(p,-local);
    float ridge=shoulder(p);
    wall=frost(p,wall,ridge);
    vec3 exitRay=refract(local,-wall,1.313);
    bool tir=dot(exitRay,exitRay)<.1;
    float stripe=1.-abs(dot(wall,local));
    float glow=bell(ridge*6.)+.21*sq(stripe);
    if(bounce==0 && vId<2.) {
      vec3 a=mix(start,p,.36)+vId*1.6, b=mix(start,p,.78)+vId*3.223;
      scatter=.91*bubbles(a.xy,7.2,.226)+.68*bubbles(b.xy,17.,.184);
      scatter+=.26*bubbles(a.xy+b.zy,35.,.13)+1.19*faults(start,p);
      scatter+=.21*smoothstep(.81,.99,grain(a.xy*114.).g);
    }
    if(bounce==0 && vId>=4.) {
      scatter=.12*bubbles(start.xy+p.yz,4.,.17);
      scatter+=.09*bell((start.x+.64*p.y)*8.)*(.16+grain(p.xy*16.).r);
    }
    vec3 reflected=reflect(local,wall);
    col+=throughput*.67*fillet(p,vAxes*reflected,ridge);
    if(!tir) {
      vec3 w=vCenter+vAxes*p*vRadius;
      float y=mix(pt.y,w.y,.29)-origin();
      col+=beam(y)*throughput*1.13;
      col+=cards(vAxes*exitRay,p)*throughput*(.0028+.105*glow+.007*float(bounce));
      break;
    }
    local=reflected;
    col+=cards(vAxes*local,p)*throughput*(.029+glow*.37);
    col+=silver*.017*throughput;
    throughput*=.81;
  }
  col+=silver*(.0028+scatter);
  col+=cyan*.065*bell((pt.y-origin())/16.);
  pixel=vec4(sqrt(col/(col+.64)),vId==2.||vId==3.?1.:.05);
}
