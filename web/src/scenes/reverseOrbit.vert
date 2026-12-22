#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uOpen, uTravel, uBank, uBend, uFlow, uClock;
uniform bool uStreet;
out vec2 vTex;
flat out vec2 vSpan;
flat out int vKind;
out vec4 vInfo;
const float tau = 6.28318531;
float hash(float x) {
  vec3 p = fract(x * vec3(.1031,.11369,.13787));
  p += dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
mat2 rot(float a) {
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}

void main() {
  int k = gl_VertexID % 6;
  vec2 quad = vec2(k==1||k==2||k==4 ? 1.:0., k==2||k>=4 ? 1.:0.);
  int row = gl_InstanceID / 64;
  float seed = float(gl_InstanceID)+17.;
  float a;
  vec3 local;
  vInfo = vec4(0.);
  if (uStreet) {
    // A continuous viaduct, with raised shoulders and light rails.
    int strip = gl_InstanceID;
    a = tau*(float(gl_VertexID/6)+quad.y)/512.;
    float side = strip%2==0 ? 1. : -1.;
    vKind = strip==0 ? 4 : strip<3 ? 5 : 6;
    float z = mix(-6.6,6.6,quad.x);
    float h = 0.;
    if (strip>0) {
      z = side*(strip<3 ? 6.6 : 6.49+.22*quad.x);
      h = strip<3 ? mix(-1.15,.72,quad.x) : .72;
    }
    local = vec3(0.,h,z);
    vTex = vec2(strip==0 ? z : quad.x, (a+uTravel)*600./tau);
    vSpan = vec2(0.);
  } else {
    // The boxes stand upright in each block's own tangent frame. Each ring
    // has a different street setback, roofline, lift core and plant layout.
    float side = row%2==0 ? -1. : 1.;
    float lot = (float(gl_InstanceID%64)+hash(float(row)+17.)+.13*hash(seed*3.));
    a = lot*tau/64. - uTravel;
    vec3 rnd = vec3(hash(seed),hash(seed+77.),hash(seed+137.));
    float z = side * (11.7 + 10.*float(row/2) + .78*rnd.z);
    float h = 18. + 28.*rnd.x + 19.*step(.83,rnd.y);
    float w = 4.5+3.1*rnd.y, d = 6.1+2.95*rnd.z;
    // Cut back the outer bank on the approach so the arc is visible above it.
    float low = side<0. ? smoothstep(.54,.95,sin(a+.82))*(1.-uOpen) : 0.;
    h = mix(h,16.+10.*rnd.x,low);
    float s = rnd.z<.5 ? -1. : 1.;
    vec3 center = vec3(0.,.5*h-16.,z);
    vec3 span = vec3(w,h,d);
    int part = gl_VertexID/36;
    if (part==1) {
      center.y = h-16.;
      span = vec3(w+.22,.36,d+.19);
    } else if (part==2) {
      center += vec3(.19*w*s,.5*h+.72+1.3*rnd.z,.12*d);
      span = vec3((.28+.32*rnd.y)*w,1.6+2.6*rnd.z,.5*d);
    } else if (part==3) {
      center += vec3(-.24*w*s,.5*h+.53,-.17*d);
      span = vec3(.31*w,1.17,.29*d);
    } else if (part==4) {
      center += vec3(.21*w*s,.5*h+2.,.21*d);
      span = vec3(.112,4.+8.8*rnd.y,.112);
    } else if (part==5) {
      center += vec3(.39*w*s,.18,d*.46);
      span = vec3(.195*w,h+.64,1.62);
    } else if (part==6) {
      center += vec3(-.29*w*s,-.48,side*.49*d);
      span = vec3(.92,h-.43,.86);
    }

    int face = (gl_VertexID / 6) % 6;
    vec3 n = face<2 ? vec3(1,0,0) : face<4 ? vec3(0,1,0) : vec3(0,0,1);
    vec3 u = face<2 ? vec3(0,0,-1) : vec3(1,0,0);
    vec3 v = cross(n,u);
    if (face%2==1) { n = -n; u = -u; }
    vec3 pos = ((quad.x-.5)*u + (quad.y-.5)*v + .5*n)*span;
    local = center + pos;
    vSpan = vec2(dot(abs(u),span),dot(abs(v),span));
    vTex = quad*vSpan;
    vKind = part==4 ? 3 : n.y!=0. ? (part==3 ? 7 : 1) : part==0 ? 0 : 2;
    float key = .26+.48*max(0.,n.x)+.23*max(0.,-side*n.z)+.44*n.y;
    vInfo = vec4(seed, key, (local.y+16.)/h, a);
  }

  // One closed course for the carriageway and all the buildings. As the
  // camera drops, the deep bend at the top relaxes into a winding street.
  float angle = a+.82;
  float shoulder = max(0.,.093-.935*cos(angle));
  float depth = 13.*(1.-sin(angle)) + 118.*shoulder*shoulder*shoulder*smoothstep(-.3,.56,sin(angle));
  float axial = 1.62*sin(3.*(a+uTravel)) + 1.45*uBend*sin(4.*a-uFlow);
  float wave = (1.+2.55*uBend)*sin(4.*a-uFlow);
  vec3 p = vec3(rot(-a)*vec2(local.x,local.y-96.-wave),local.z+axial+depth*(1.-uOpen));

  // Move down the axis into the cleared lane first. Then descend below
  // the roofs, yaw onto the tangent and bank around the view direction.
  float fall = smoothstep(.075,1.,uOpen);
  p.y += (88.8 + 1.36*sin(.89*uClock) - 1.7*uBend*sin(uFlow))*fall;
  p.z += 53.*(1.-smoothstep(.07,.72,uOpen)) - fall*sin(3.*uTravel);
  p.xz = rot(-1.5707963*uOpen)*p.xz;
  p.yz = rot(.235*uOpen-.58*sin(3.14159265*uOpen))*p.yz;
  p.xy = rot(-uBank)*p.xy;
  vec2 lens = vec2(.235,.067)*(1.-uOpen);
  float wide = smoothstep(1.26,1.77,uRes.x/uRes.y);
  float focal = mix(.448+.114*wide,.60,uOpen);
  gl_Position = vec4((p.xy*focal+lens*p.z)*2.*min(uRes.y,.96*uRes.x)/uRes,1.001*p.z-.48,p.z);
}
