#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uFocal, uTravel, uPressure, uKickAge, uClock, uDust, uEye, uLimit;
uniform int uMode, uOffset;
out vec2 vTex, vEdge;
out vec3 vWorld;
out float vChannel;
flat out vec4 vInfo; // local light, lot seed, side, roof distance
flat out int vKind;
const vec3 X = vec3(1,0,0), Y = vec3(0,1,0), Z = vec3(0,0,1);
vec2 uv;
float bank, seed, gap, relief;

vec3 hash(vec2 v) {
  vec3 q = fract(v.xyx * vec3(.1031,.1030,.0973));
  q += dot(q,q.yxz+33.33);
  return fract((q.xxy+q.yxx)*q.zyx);
}

void project(vec3 p) {
  vWorld = p;
  p.x -= uEye;
  p.y *= bank;
  gl_Position = vec4(2.*uFocal*p.xy*uRes.y/uRes - vec2(0.,.03*p.z), p.z-.16, p.z);
}

void face(vec3 o, vec3 u, vec3 v, float key, int kind) {
  vec3 p = o + uv.x*u + uv.y*v;
  vec2 span = vec2(length(u),length(v));
  // Lock the pour marks to a moving building in both directions.
  vec3 local = p - vec3(0.,gap,-uTravel);
  vTex = vec2(dot(abs(u),local),dot(abs(v),local))/max(span,vec2(.001));
  vEdge = min(uv,1.-uv)*span;
  vInfo = vec4(key,seed,bank,gap);
  vKind = kind;
  project(p);
}

// Four cast lintels, a deep return on every side, and the rear wall.
// The same cut is used for a light well and for a front-facing portal.
void cut(vec3 o, vec3 u, vec3 v, vec3 d, vec2 a, vec2 b, int i, float key, int kind) {
  d *= relief;
  vec3 lo = o + a.x*u + a.y*v;
  vec3 w = (b.x-a.x)*u, h = (b.y-a.y)*v;
  if (i==0) face(o,u,a.y*v,key,kind);
  if (i==1) face(o+b.y*v,u,(1.-b.y)*v,key,kind);
  if (i==2) face(o+a.y*v,a.x*u,h,key,kind);
  if (i==3) face(o+b.x*u+a.y*v,(1.-b.x)*u,h,key,kind);
  if (i==4) face(lo,w,d,.48,2);
  if (i==5) face(lo+h,w,d,.76,2);
  if (i==6) face(lo,d,h,.58,2);
  if (i==7) face(lo+w,d,h,.34,2);
  if (i==8) face(lo+d,w,h,mix(key,.075,relief),kind);
}

// The flank is a folded profile. The camera can see between the piers.
void flutes(vec3 o, vec3 u, vec3 v, vec3 depth, int i, float key) {
  vec3 lip = Y * (.38 + seed*.32);
  vec3 wall = v-lip;
  vec3 start = o+lip;
  if (i==0) face(o,u,lip,key,0);
  if (i==1) face(start,u,depth,key*.52,2);
  if (i<2) return;
  int slot = (i-2)/4, side = (i-2)%4;
  vec3 pitch = u*.1;
  vec3 pier = pitch*(.39+.24*seed);
  vec3 p = start + float(slot)*pitch;
  if (side==0) face(p,pier,wall,key,3);
  if (side==1) face(p+pier,depth,wall,key*.31,2);
  if (side==2) face(p+pier+depth,pitch-pier,wall,key*.14,2);
  if (side==3) face(p+pitch,depth,wall,key*.54,2);
}

void building(int q) {
  int id = gl_InstanceID + uOffset;
  bank = id%2==0 ? 1. : -1.;
  int lot = id/2;
  int r = int((sqrt(25.+8.*float(lot))-5.)*.25);
  int column = lot - r*(2*r+5) - 2*r - 3;
  float row = floor((uTravel-2.)/6.) - 1. + float(r);
  if (row<0.) return;
  vec2 index = vec2(float(column)+91.*bank,row+7.);
  vec3 a = hash(index), b = hash(index+83.), c = hash(index.yx+17.);
  seed = c.x;
  float w = 1.75 + 2.85*a.x;
  float d = 2.65 + 3.22*a.y;
  float x = float(column)*4.7 + 3.8*(hash(vec2(row,bank)).x-.5) + (4.7-w)*b.y - 2.35;
  float z = 2. + 6.*row + (6.-d)*b.z - uTravel;
  gap = 1.08 + 4.35*a.z*a.z + 1.16*c.y;
  bool wing = w>2.9 && b.x>.44;
  bool portal = c.z>.78;
  bool well = c.z<.58;
  bool ribbed = b.y<.86;

  // The opening group is composed individually. All later rows roll
  // through the frustum with a persistent lot number and no loop.
  if (row==0.) {
    if (abs(column)>1) return;
    wing = false;
    ribbed = true;
    bool up = bank>0.;
    well = !up;
    portal = column==0 && up;
    z = 3.4-uTravel;
    if (column==0) {
      x = up ? -1.34 : -2.14;
      w = up ? 3.56 : 3.2;
      d = up ? 5.02 : 6.32;
      z = (up ? 8.98 : 7.28)-uTravel;
      gap = up ? 2.74 : 3.67;
      wing = !up;
    } else if (column<0) {
      x = up ? -9.92 : -9.72;
      w = up ? 4.42 : 4.92;
      d = up ? 6.96 : 7.26;
      gap = up ? 1.48 : 1.46;
    } else {
      x = up ? 6.74 : 5.38;
      w = up ? 4.82 : 5.5;
      d = up ? 7.21 : 8.37;
      gap = up ? 1.54 : 1.11;
    }
  }
  if (row==1.) {
    if (column==0) return;
    if (abs(column)==1) {
      x = column<0 ? -7.32 : 4.92;
      w = column<0 ? 2.71 : 2.55;
      d = 2.56;
      z = 11.94-uTravel;
      gap = bank>0. ? (column<0 ? 1.97 : 3.7) : 2.51;
    } else {
      x = 4.7*float(column) - 2.;
      d = 2.;
      z = 11.92-uTravel;
    }
  }
  if (z+d<0. || abs(x+.5*w-uEye) > (z+d)*uRes.x/(2.*uFocal*uRes.y)+.5*w+1.) return;
  float front = (z+.5*d-68.*uKickAge)/3.6;
  float wave = exp(-front*front);
  gap *= 1. + .027*sin(seed*32.+uClock*.48) - .49*uPressure - .16*wave;
  vec3 o = vec3(x,gap,z);
  if (wing) {
    float stepWidth = row==0. ? .91 : w*(.23+.19*b.y);
    if (row!=0.) w -= stepWidth;
    if (q>=3 && q<=5) {
      float setback = row==0. ? 1.21 : (.08+.72*c.y)*d;
      gap += row==0. ? 0. : .25+1.88*c.y;
      o += vec3(w,gap-o.y,setback);
      w = stepWidth;
      d -= setback;
      seed = 1.-seed;
      well = portal = false;
      q -= 3;
      ribbed = false;
    }
  }
  if (q>=3 && q<=5) return;

  vec3 width = w*X, height = 110.*Y, lengthwise = d*Z;
  float side = o.x+w*.5>uEye ? -1. : 1.;
  float flank = .72 + .56*b.y;
  float frontKey = .48 + .43*seed;
  float roof = (bank<0. ? 1.28 : .77) + .43*b.x;
  // The relief settles flat before the draw switches to distant silhouettes.
  relief = 1.-smoothstep(uLimit-10.,uLimit,z);
  bool detail = uMode==0 && relief>.02;
  if (q==0 || (q>=6 && q<14 && well)) {
    if (well && detail) {
      vec2 lo = vec2(.13+.13*b.z,.15+.18*b.y);
      vec2 hi = vec2(.83-.09*b.y,.82-.09*b.z);
      if (row==0.) {
        lo = column==0 ? vec2(.18,.23) : vec2(.28,.04);
        hi = column==0 ? vec2(.82,.72) : vec2(.76,.83);
      }
      cut(o,width,lengthwise,(1.65+2.2*b.z)*Y,lo,hi,q==0 ? 0 : q-5,roof,1);
    } else face(o,width,lengthwise,roof,1);
  }
  if (q==1 || (q>=6 && q<14 && portal)) {
    if (portal && detail) {
      vec2 lo = vec2(.31+.11*b.y,.245);
      vec2 hi = vec2(.92,.245+w*(.92-lo.x));
      cut(o,width,height,Z*(.27+.21*b.z)*d,lo/vec2(1.,110.),hi/vec2(1.,110.),q==1 ? 0 : q-5,frontKey,0);
    } else face(o,width,height,frontKey,c.z<.45 || (row==0. && bank<0.) ? 4 : 0);
  }
  if (q==2 || q>=14) {
    vec3 start = side<0. ? o : o+width;
    if (ribbed && detail) flutes(start,lengthwise,height,-.24*side*X*relief,q==2 ? 0 : q-13,flank);
    else if (q==2) face(start,lengthwise,height,flank,ribbed ? 7 : 0);
  }
}

mat2 spin(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}

vec3 shard(float id, float side, int index) {
  vec3 r = hash(vec2(float(index),id+side*17.));
  float a = 1.25664*float(index)+side*.26+r.x*.28;
  return vec3(cos(a),side*(.16+.27*r.y),sin(a))*(.69+.37*r.z);
}

void debris() {
  bool motes = uMode==3;
  float id = float(motes ? gl_VertexID : gl_InstanceID);
  vec3 a = hash(vec2(id,48.)), b = hash(vec2(id,77.));
  vec3 p = vec3((a.x-.5)*52.,(a.y-.5)*(motes ? 12. : 1.3),a.z*48.);
  if (!motes) {
    if (id==0.) p = vec3(-6.4,-.1,7.3);
    if (id==1.) p = vec3(7.8,-.22,10.4);
  }
  float age = motes ? uDust : uClock;
  p.z = mod(p.z-uTravel,48.);
  p.x += .66*sin(age*.31+b.y*11.);
  p.y += (motes ? .29 : .12)*sin(age*.66+b.x*11.);
  bank = 1.;
  vKind = motes ? 6 : 5;
  float radius = smoothstep(1.3,5.,p.z)*(1.-smoothstep(34.,48.,p.z));
  if (motes) {
    if (radius<.1) return;
    gl_PointSize = clamp((.6+1.1*b.y)*uRes.y*.001,1.,3.);
    vInfo = vec4(radius*b.z,b.x,1.,0.);
  } else {
    int band = gl_VertexID/15;
    int i = gl_VertexID/3%5, j = (i+1)%5;
    vec3 top = shard(id,1.,i), bottom = shard(id,-1.,j);
    vec3 left = band<2 ? top : bottom;
    vec3 right = band==0 ? vec3(.2,.74,.06) : band==3 ? vec3(-.1,-.78,.28) : band==1 ? bottom : top;
    vec3 end = band<2 ? shard(id,1.,j) : shard(id,-1.,i);
    vec3 v = gl_VertexID%3==0 ? left : gl_VertexID%3==1 ? right : end;
    vec3 n = cross(left-right,end-right);
    if (dot(n,v)<0.) n = -n;
    mat2 rot = spin(.37*age+b.x*8.);
    v.xy = rot*v.xy;
    n.xy = rot*n.xy;
    rot = spin(.23*age+b.z*7.);
    v.yz = rot*v.yz;
    n.yz = rot*n.yz;
    float scale = id==0. ? .22 : .04+.094*b.y;
    p += v*scale*radius;
    vTex = (v.xy+v.z*vec2(.22,.4))*scale;
    vInfo = vec4(.18+.88*max(0.,dot(normalize(n),vec3(.62,.72,.31))),b.y,1.,0.);
  }
  project(p);
}

void main() {
  int k = gl_VertexID%6;
  uv = vec2(k==1 || k==2 || k==4 ? 1. : 0., k==2 || k>=4 ? 1. : 0.);
  gl_Position = vec4(2.,2.,2.,1.);
  gl_PointSize = 1.;
  vTex = vEdge = vec2(0.);
  vChannel = 10.*uv.x;
  vWorld = vec3(0.);
  vInfo = vec4(0.);
  vKind = 0;
  if (uMode>1) debris();
  else building(gl_VertexID/6);
}
