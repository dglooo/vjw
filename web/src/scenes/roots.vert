uniform vec4 uDust;
uniform float uPetals[12];
out vec2 vUV;
out vec3 vWorld;
out vec4 vDetail;

vec2 project(vec3 p) { return eye.xy+(p.xy-eye.xy)*eye.z/(eye.z-p.z); }

// Reference pixels identify material at rest. Unproject the cap, pulp cone
// and half-roll rubber onto their own surfaces before applying any stroke.
vec3 driver(vec2 dir, float r, vec2 uv) {
  float cap = -128.+74.*sqrt(max(0.,1.-pow(r/139.,2.)));
  float cone = -128.+122.*clamp((r-139.)/168.,0.,1.);
  float roll = -6.+26.*sqrt(max(0.,1.-pow(abs(r-339.)/32.,2.)));
  float z = r<139. ? cap : r<307. ? cone : roll;
  vec3 p = vec3(eye.xy + (uv-eye.xy)*(1.-z/eye.z), z);
  float compliance = 1.-.67*smoothstep(158.,310.,r);
  float flex = 1.-smoothstep(296.,371.,r);
  p.z += 131.*uStroke*compliance*flex;
  p.xy += dir*(4.6*uStroke*bell((r-324.)/21.));
  return p;
}

vec2 woofer(int i, float side) {
  float a = tau*float(i)/192.;
  vec2 dir = vec2(cos(a),sin(a));
  float band = float(gl_InstanceID)+side;
  float r = band<40. ? band*(139./40.)
            : band<96. ? 139.+(band-40.)*3. : 307.+(band-96.)*2.;
  vec2 center = mix(vec2(707.,464.),hub,smoothstep(139.,320.,r));
  vUV = center+dir*vec2(.972,1.)*r;
  vWorld = driver(dir,r,vUV);
  vDetail = vec4(dir,r,vWorld.z);
  return project(vWorld);
}

vec2 bloom(int i, float side) {
  int id = gl_InstanceID/24;
  vec4 b = flowers[id];
  vec2 uv = vec2(float(i)/32.,(float(gl_InstanceID%24)+side)/24.)*2.-1.;
  vec2 d = uv*b.zw;
  vUV = b.xy+d;
  float r = length(uv), a = atan(uv.y,uv.x+.0001);
  float t = smoothstep(.17+.048*float(id),.76+.046*float(id),uOpen);
  float outer = smoothstep(.06,.92,r);
  float fold = (.13+.06*cos(5.*a+float(id)))*outer;
  float spread = t + sin(3.14159*t)*fold;
  float wind = (uKick*.065+uBass*.088)*outer;
  d *= vec2(.065+.935*spread,.23+.77*spread);
  d *= 1.+wind*vec2(.45,-.76)*sin(a*3.+.4);
  d.x += b.z*wind;
  d.y += b.w*(1.-t)*(.38+fold);
  vDetail = vec4(uv,float(id),t);
  float z = b.w*outer*(.47*(1.-t)+wind)*(.8+.2*cos(5.*a));
  return project(vec3(b.xy+d,z));
}

vec2 petal(int i, float side) {
  int id = gl_InstanceID%24;
  bool shade = gl_InstanceID<24;
  float age = uPetals[id/2];
  if (age>1.46) return vec2(-10000.);
  float seed = float(id);
  float r = grain(vec2(seed,53.1));
  float s = grain(vec2(seed,8.6));
  vec4 b = flowers[(id*5+2)%6];
  float signX = b.x<hub.x ? -1. : 1.;
  float speed = 1.-exp(-2.4*age);
  float depth = (.35+.65*s)*speed;
  vec2 center = b.xy+vec2(signX*b.z*.52,-.25*b.w);
  center.x += signX*(248.*r-24.)*speed + 142.*sin(3.*age+seed)*age;
  center.y += (b.y<400. ? 1. : -1.)*(177.+334.*s)*speed + 163.*age*age - 80.*age;
  // A curled ribbon rotating about its midrib, then falling in the air jet.
  float u = float(i)/12.*2.-1., v = side*2.-1.;
  float spin = seed+age*(4.+6.*s);
  float reach = (19.+33.*r)*(1.+2.4*depth*depth);
  vec2 p = vec2(u,.12*sin(3.4*u+spin)+.34*v*(.36+.64*abs(cos(spin+1.8*u))));
  p = rotate(.74*sin(spin*.44)+age*(s-.5)*3.)*p*reach;
  if (shade) center += vec2(-54.,105.)*depth;
  vUV = vec2(u,v);
  vDetail = vec4(s,cos(spin+1.8*u),shade ? 1. : 0.,
                 smoothstep(0.,.075,age)*(1.-smoothstep(.91,1.46,age))*smoothstep(.31,.7,uOpen));
  return center+p;
}

vec2 dust() {
  float age = uDust[gl_VertexID%4];
  if (age>=.78) return vec2(-10000.);
  float id = float(gl_VertexID);
  vec4 g = vec4(grain(vec2(id,11.)),grain(vec2(id,17.)),grain(vec2(id,23.)),grain(vec2(id,31.)));
  float a = g.x<.51 ? 3.87 : g.x<.70 ? 5.8 : g.x<.86 ? 2.35 : 1.16;
  a += (g.y-.5)*(.67+.45*g.z);
  vec2 dir = vec2(cos(a),sin(a));
  float speed = 1.-exp(-5.5*age);
  float range = 359.+61.*g.w+speed*(54.+230.*g.z*g.z);
  vec2 p = hub+dir*range;
  p += vec2(-dir.y,dir.x)*speed*(g.w-.5)*(.44*range-66.);
  p.y += 143.*age*age;
  bool fog = g.z<.09;
  float size = fog ? (13.+speed*41.) : (.84+4.*pow(g.w,6.));
  gl_PointSize = max(1.,size*uRes.x/viewSize().x);
  vDetail = vec4(fog ? .026 : .73, g.y<.14 ? .12 : .96, fog ? 1. : 0.,
                 smoothstep(.0,.036,age)*(1.-smoothstep(.12,.75,age)));
  return p;
}

void main() {
  gl_PointSize = 1.;
  vUV = vec2(0.);
  vDetail = vec4(0.);
  vWorld = vec3(0.);
  int i = gl_VertexID/2;
  float side = float(gl_VertexID%2);
  vec2 p;
  if (uPart==0) {
    p = aim()+(vec2(float(i),side)-.5)*viewSize();
    vUV = p;
  } else if (uPart==1) p = woofer(i,side);
  else if (uPart==2) p = bloom(i,side);
  else if (uPart==3) p = petal(i,side);
  else p = dust();
  gl_Position = vec4((p-aim())*vec2(2.,-2.)/viewSize(),0.,1.);
}
