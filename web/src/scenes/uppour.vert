#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uTime, uOpen, uWind, uFall, uDrift, uSpray, uKick, uAge;
uniform float uSteps, uRows;
uniform int uPart;
out vec3 vPoint, vNormal;
out vec2 vUV;
out vec3 vWater;

const float PI = 3.14159265;
const vec3 X = vec3(1,0,0), Y = vec3(0,1,0), Z = vec3(0,0,1);
mat2 roll, pitch;
float twist, zoom;
vec2 anchor;

vec3 random3(float id) {
  vec3 q = fract(id*vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
}
mat2 turn(float a) {
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}
vec3 view(vec3 p) {
  p.yz = pitch*p.yz;
  p.xy = roll*p.xy;
  return p;
}
vec4 project(vec3 p) {
  float w = 1.-p.z*.21;
  return vec4(2.*(zoom*p.xy+anchor*w)*uRes.y/uRes,w-.78,w);
}

// st.x runs from seam 0 to seam 8. The ribs, sewn gores, wet hem
// and spray emitters all use the same continuously inverting surface.
vec3 cloth(vec2 st) {
  float r=st.y, a=twist+st.x*PI*.25;
  vec2 radial=vec2(cos(a),sin(a));
  float panel=sin(fract(st.x)*PI);
  float edge=r*r, tip=edge*edge;
  float wave=r-.09-2.95*uAge;
  float shock=.068*uKick*cos(21.*wave)*exp(-21.*wave*wave);
  float flutter=sin(4.*a-4.1*uTime+6.*r)+.56*sin(7.*a+2.4*uTime-9.*r);
  float lift=-.417*r*(.24+.76*r)+uOpen*.752*r*edge;
  lift += edge*(.008+.031*uOpen+.009*uWind)*flutter + shock*r;
  lift += tip*uOpen*(.072*radial.x+.049*sin(3.*a+uTime*2.7));
  // The cloth retreats between rigid tips, then billows and creases.
  float pleat=sin(8.*a+.7*flutter+8.*r-4.2*uTime);
  float slack=.053+.018*pleat+.012*sin(16.*a+13.*r-6.*uTime);
  lift += panel*r*(slack+tip*(.012+.015*uWind+.019*uOpen)*flutter);
  float radius=r*(1.-(.068+.036*tip)*panel-.055*uOpen*tip+.009*panel*flutter);
  return vec3(radial.x*radius,lift,radial.y*radius);
}

void surface(vec3 p, vec3 n) {
  vPoint=view(p);
  vNormal=view(normalize(n));
  gl_Position=project(vPoint);
}
void silk(vec2 st) {
  vec2 e=vec2(.001,0.);
  vec2 s=vec2(st.x,max(st.y,.002));
  vec3 across=cloth(s+e)-cloth(s-e);
  vec3 along=cloth(s+e.yx)-cloth(s-e.yx);
  surface(cloth(st),cross(across,along));
  vUV=st;
}

vec3 rib(float seam,float r) {
  return cloth(vec2(seam,r)) - Y*.005;
}

float runner() { return -.294+.089*uOpen; }
void spoke(float x, float ring, float seam) {
  vec3 p, tangent;
  float width;
  if(uPart==1) {
    float r=x*1.018;
    p=rib(seam,r);
    tangent=rib(seam,r+.002)-rib(seam,r-.002);
    width=.0031+.0027*(1.-x)+.0032*step(.975,x);
  } else {
    vec3 root=Y*runner();
    vec3 joint=rib(seam,.46);
    tangent=joint-root;
    p=mix(root,joint,x);
    width=.0034+.0035*step(.87,x);
  }
  vec3 side=normalize(cross(tangent,Y));
  vec3 n=side*cos(ring)+normalize(cross(side,tangent))*sin(ring);
  surface(p+width*n,n);
}

// Radius and height profile. The runner slides up the shaft on inversion.
void stem(int i, float a) {
  float h=runner();
  vec2 profile[24]=vec2[24](
    vec2(.0001,.149), vec2(.003,.145), vec2(.007,.032),
    vec2(.019,.026), vec2(.023,.014), vec2(.03,.01),
    vec2(.03,-.01), vec2(.021,-.013), vec2(.019,-.034),
    vec2(.01,-.039), vec2(.009,h+.037), vec2(.021,h+.033),
    vec2(.021,h+.018), vec2(.032,h+.015), vec2(.035,h+.011),
    vec2(.035,h-.011), vec2(.032,h-.015), vec2(.02,h-.018),
    vec2(.018,h-.052), vec2(.009,h-.056), vec2(.009,-.756),
    vec2(.024,-.76), vec2(.024,-.78), vec2(.01,-.784)
  );
  vec2 q=profile[i], delta=profile[min(23,i+1)]-profile[max(0,i-1)];
  vec3 radial=vec3(cos(a),0,sin(a));
  surface(Y*q.y+radial*q.x,Y*delta.x-radial*delta.y);
}
void grip(float stepId,float a) {
  float bend=PI*clamp((stepId-1.)/31.,0.,1.);
  vec3 across=vec3(-cos(bend),-sin(bend),0);
  vec3 p=vec3(.079,stepId==0.?-.767:-.918,0)+.079*across;
  p.y+=.031*step(33.,stepId);
  float cap=clamp((stepId-33.)/3.,0.,1.)*1.565;
  vec3 n=cos(cap)*(across*cos(a)+Z*sin(a))+Y*sin(cap);
  surface(p+.0215*n,n);
}

// Velocity-aligned rain quads. Individual depth determines projection,
// travel speed, shutter length and the size of the circle of confusion.
void rain(vec2 uv) {
  float id=float(gl_InstanceID)+.67;
  vec3 seed=random3(id), attr=random3(id*1.412+86.);
  float z=-2.6+4.5*seed.z*seed.z;
  float w=1.-z*.21;
  float speed=(.61+.74*attr.y)/w;
  vec2 extent=vec2(uRes.x/uRes.y+.4,1.42);
  vec2 parallax=z*vec2(.017*sin(uTime*.72),.011*cos(uTime*.61));
  vec2 delta=speed*vec2(uDrift,-uFall)+parallax;
  vec2 p=(fract(seed.xy+delta/extent)-.5)*extent;
  vec2 velocity=vec2(.47+.41*uWind,-(1.-2.*uOpen)*(1.22+.32*uWind+.58*uOpen));
  vec2 along=normalize(velocity);
  float blur=smoothstep(1.,1.9,z);
  float lens=smoothstep(1.81,1.9,z)*smoothstep(.41,.88,attr.z);
  float width=max(1.24/uRes.y,(.00068+.0019*attr.z+.0019*blur+.0043*lens)/w);
  float trail=(.004+.019*attr.x+.009*lens)*speed;
  p+=uv.x*width*vec2(along.y,-along.x)+uv.y*velocity*trail;
  gl_Position=vec4(2.*p*uRes.y/uRes*w,w-.78,w);
  vUV=uv;
  float shine=.1+.71*pow(attr.z,3.4);
  vWater=vec3(shine*(1.-.66*blur)*(1.-.37*lens)/w,blur,0.);
}

// A thin sheet breaks off each curved hem. A family of particles shares
// its launch curve, then separates in the crosswind. Age 0 is the seam.
void plume(float seam,float age,vec3 seed) {
  vec3 rim=cloth(vec2(seam,1.));
  vec3 edge=view(rim);
  float phi=seam*PI*.25+twist;
  float curl=5.*phi+sin(3.*phi+3.*age-2.*uTime)+age*6.-uTime*3.;
  float swing=sin(curl)+.36*sin(curl*3.+4.*age);
  float stretch=.62+.42*uOpen;
  vec3 radial=view(vec3(cos(phi),0,sin(phi)));
  float outward=.59+.14*swing+age*(.21+.19*uOpen);
  vec3 offset=outward*radial+.165*X;
  offset.y+=.24-.71*age+uOpen*(.28+1.1*age)+.17*swing;
  offset.z+=.15*cos(curl);
  vec3 p=edge+stretch*age*(offset+seed*(.046+.44*age));
  float stream=.35+.65*smoothstep(-.35,.88,cos(3.*phi+.64*sin(uTime)+.91*age)+.44*radial.z);
  stream*=.7+.3*smoothstep(-.5,.8,radial.z);
  vWater=vec3(stream*(1.-smoothstep(.25,1.,age)),age,swing);
  vUV=vec2(seam,age);
  gl_Position=project(p);
}

void beads() {
  float id=float(gl_VertexID);
  vec3 q=random3(id+.231), p=random3(id*1.371+74.);
  float px=uRes.y/860.;
  if(uPart==7) {
    float age=fract(q.y+(.72+.73*p.y)*uSpray);
    float seam=8.*q.x;
    // Concentrated jets launched from the eight rib tips.
    if(q.z>.76) seam=floor(seam+.5)+.04*(p.x-.5);
    float scatter=.18+.98*p.z*p.z;
    plume(seam,age,scatter*(p*2.-1.));
    float width=(.95+1.68*p.x+4.4*pow(q.z,13.))/gl_Position.w;
    gl_PointSize=max(1.,width*px);
    vWater.x*=(.34+.92*q.z)*(.69+.41*uOpen);
  } else {
    bool end=gl_VertexID<8;
    float seam=end?id:8.*q.x;
    float r=end?1.017:(q.y>.79?1.:sqrt(q.y/.79));
    vec3 drop=view(cloth(vec2(seam,r)));
    drop.y-=(end?.016:r==1.?.003:0.);
    gl_Position=project(drop+Z*.004);
    gl_PointSize=max(1.,px*(end?10.:(1.7+6.5*pow(p.x,7.)))/gl_Position.w);
    vWater=vec3(end?1.:.25+.61*q.z,0.,0.);
  }
}

void main() {
  float row=float(gl_InstanceID), side=float(gl_VertexID&1);
  float i=float(gl_VertexID>>1);
  float x=i/uSteps, y=(row+side)/uRows;
  vNormal=Y;
  vPoint=vec3(0);
  vUV=vWater.xy=vec2(0);
  vWater.z=0.;
  if(uPart==5) {
    rain(2.*vec2(side,x)-1.);
    return;
  }
  roll=turn(.465+.049*sin(.85*uTime)+.054*uWind-.17*uOpen);
  pitch=turn(-.26-.055*sin(.63*uTime)+.123*uOpen);
  twist=.31+.32*sin(.37*uTime)+.42*uOpen+.048*sin(1.7*uTime);
  zoom=min(.72-.236*uOpen-.027*sin(PI*uOpen)-.017*uWind,.469*uRes.x/uRes.y);
  anchor=zoom*vec2(-.195+.14*uOpen+.035*sin(uTime*.75),.35-.29*uOpen+.011*sin(uTime*1.3));
  vec3 bottom=view(vec3(.036,-1.01,0));
  anchor.y=max(anchor.y,-.443-zoom*bottom.y/(1.-bottom.z*.21));
  if(uPart==0) silk(vec2(y*8.,x));
  else if(uPart<=2) spoke(x,(row+side)*PI*.25,floor(row/8.));
  else if(uPart==3) stem(gl_VertexID>>1,2.*PI*y);
  else if(uPart==4) grip(i,2.*PI*y);
  else if(uPart==6) plume(8.*y,x,vec3(0));
  else beads();
}
