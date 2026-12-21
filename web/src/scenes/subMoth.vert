uniform highp int uPart;
out vec2 vUV;

// Trace the natural overlap on the source so the two wings articulate separately.
const vec2 seam[14] = vec2[14](
  vec2(536,257),vec2(575,272),vec2(606,302),vec2(674,335),
  vec2(754,354),vec2(880,376),vec2(989,404),vec2(1099,429),
  vec2(1193,445),vec2(1260,455),vec2(1310,451),vec2(1363,441),
  vec2(1420,449),vec2(1774,449)
);

void main() {
  int i = gl_VertexID/2;
  float edge = float(gl_VertexID%2);
  float side = (gl_InstanceID%2==0) ? -1. : 1.;
  vec3 p;
  if (uPart < 2) {
    bool rear = uPart==0;
    vec2 cut = seam[i];
    vUV = vec2(cut.x, rear ? mix(cut.y-14.,887.,edge) : edge*(cut.y+4.));
    p = mount(vec3((vUV-vec2(575.,262.))*vec2(.82,1.),0.),rear);
  } else if (uPart==2) {
    side = 1.;
    vUV = vec2(568.*float(i)/32.,887.*(float(gl_InstanceID)+edge)/48.);
    float y = vUV.y, x = vUV.x-285.;
    float tail = smoothstep(258.,414.,y);
    float comb = (1.-smoothstep(113.,150.,y))*smoothstep(34.,260.,abs(x));
    float width = mix(.83,1.,uOpen)-.25*tail+.34*comb;
    p = vec3(x*width,y,16.+31.*max(0.,1.-x*x/16500.));
    p.z += comb*36.*sin(2.4*uTime+.01*x);
    p.y += comb*(7.*sin(3.*uTime+.004*abs(x))-13.);
    p.x += tail*7.*sin(2.2*uTime-.004*y);
  } else {
    float a = TAU*float(i)/128.;
    float r = (float(gl_InstanceID/2)+edge)/48.;
    float travel = piston()*(1.-smoothstep(.32,.83,r));
    float dome = sqrt(max(0.,1.-r*r/.098));
    float z = 2.+travel+47.*dome+33.*clamp((r-.31)/.45,0.,1.);
    z += 15.*sqrt(max(0.,1.-pow(abs(r-.855)*11.,2.)));
    z -= 18.*smoothstep(.92,1.,r);
    vUV = vec2(cos(a),sin(a))*r*(1.+.045*travel/30.);
    p = driver(vUV,z);
  }
  gl_Position = project(p,side);
}
