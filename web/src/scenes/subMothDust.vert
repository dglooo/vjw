uniform vec4 uAges;
uniform float uPowder;
out vec3 vGrain;

vec3 seeds(float x) {
  vec3 p = fract(vec3(x)*vec3(.1031,.103,.0973));
  p += dot(p,p.yzx+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
}

void main() {
  int id = gl_VertexID;
  float side = (id%2==0) ? -1. : 1.;
  vec3 r = seeds(float(id)+43.);
  vec3 s = seeds(float(id)+761.);
  float age = uAges[(id/2)%4];
  float phase = 2.7*uTime;
  float a = TAU*s.z + .11*sin(phase+r.z*TAU);
  float thin = (s.y-.5)*(.038+.54*pow(r.x,4.));
  float z = 58.+piston();
  float size = 1.53 + 2.69*pow(r.x,6.);
  float density = .48+.42*s.x;
  vec2 offset;
  if (r.y<.19) {
    // Tangential blast caught in the grazing light across the dust cap.
    float x = 1.29*fract(r.z+.26*uTime);
    float spray = (s.y-s.z)*(.18+.59*x);
    float y = .088*sin(4.*x-phase) + .12*x + spray;
    offset = vec2(x+.10*uStroke,y);
    density *= (.45+.55*smoothstep(.03,.64,x))*(1.-smoothstep(.68,1.29,x));
    z += 100.*x*s.x;
  } else if (r.y<.48) {
    // Fine nodal lines drift over the surround and separate as it rebounds.
    float ring = floor(r.z*4.);
    float node = sin(5.*a-phase+.25*ring) + .38*sin(9.*a+phase);
    float radius = .61+.237*ring+.072*node+.106*uStroke+thin;
    vec2 d = vec2(cos(a),sin(a));
    offset = d*radius;
    density *= .22+.9*smoothstep(-.39,.74,d.x+.18*node);
    z += 33.*ring + 35.*s.x;
  } else {
    bool pulse = r.y>.72;
    float lane = floor(r.z*3.);
    float t = pulse ? clamp((age-.047*s.x)*1.22,0.,1.) : .24+.23*lane;
    a = (s.z-.5)*4.61 + .12*sin(phase+lane) + .21*t;
    float node = sin(5.*a-6.*t+.8*sin(8.*a+uTime));
    float curl = cos(9.*a-8.*t+.6*sin(6.*a));
    float radius = 1.04+1.61*t+.16*node+.09*curl+thin;
    if (pulse) {
      radius += -.63 + 1.15*t*(1.-t) + .24*uBass*t;
      density *= smoothstep(0.,.09,t)*(1.-smoothstep(.71,1.,t));
    } else {
      radius += .14*sin(phase+lane);
    }
    offset = vec2(cos(a),sin(a))*radius;
    offset.y += 1.05*t*t - .22*t + .13*t*node;
    z += (pulse ? 1650. : 1100.)*t*(.83+.34*r.x);
    size *= 1.32;
    density *= .55+.47*smoothstep(-.6,.88,node);
  }
  vec3 p = driver(offset,0.);
  p.z += z;
  p.x -= z*.115;
  gl_Position = project(p,side);
  float blur = smoothstep(370.,1270.,z);
  gl_PointSize = max(1.7,size*(1.+2.9*blur*blur)*pixels()/gl_Position.w);
  density *= smoothstep(130.,296.,p.x)*smoothstep(.52,.95,uOpen);
  vGrain = vec3(density*uPowder,blur,s.y);
}
