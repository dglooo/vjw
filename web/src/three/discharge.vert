precision highp float;
uniform mat4 projectionMatrix, modelViewMatrix;
uniform vec2 uRes;
uniform vec4 uPhase;  // clock, current, contact, bass
uniform vec4 uRhythm; // hats, punch, kick age, kick strength
uniform vec4 uSnares;
in vec3 position;
in vec4 aStart, aEnd, aBud;
out vec2 vLocal;
flat out vec3 vChannel;

// Every path samples the same moving field at a junction. Only the last
// generation stretches about its own hinge, without moving the attachment.
vec3 projectPoint(vec3 p, float side, float reach) {
  float t = uPhase.x, flow = uPhase.y, open = uPhase.z, bass = uPhase.w;
  if (aBud.w > 0.) p = mix(aBud.xyz, p, reach);
  float s = dot(p.xy, vec2(.907,-.421));
  float d = length(p.xy);
  float outer = smoothstep(.0,.116,d);
  float current = .5 + .5*cos(5.6*s - 5.2*flow);
  current *= current;
  current *= current;
  current *= current;
  float beat = (s + 1.23 - 4.56*uRhythm.z)*7.2;
  float kick = uRhythm.w*exp2(-beat*beat);
  vec4 snap = (d + .13 - 3.1*uSnares)*9.;
  float push = dot(exp2(-snap*snap), vec4(.022,-.024,.022,-.024));

  // Large changes in curvature follow the groove. Finer kinks drift
  // independently through depth, so the small arcs keep their identity.
  float bend = (.021+.019*bass)*sin(7.6*s-2.69*flow) + .013*cos(4.9*s+1.76*t);
  bend += open*(.055*sin(8.7*s-4.3*flow)+.067*(current-.26));
  bend += kick*.046 + .012*uRhythm.y + push*outer;
  vec2 k = vec2(s + .49*p.z, p.x + .37*p.y - .74*p.z);
  vec2 split = .012*sin(k*vec2(23.,31.) + vec2(3.6,-4.3)*flow);
  split += .0058*sin(k.yx*vec2(73.,56.)+vec2(-6.1,7.8)*flow);
  split += .0025*sin(k*vec2(168.,203.)+vec2(9.1,-11.5)*flow);
  p.xy += (outer + .34*open)*split + vec2(.38,1.)*bend;
  p.xy += vec2(.024*sin(1.65*t), -.027 + .014*cos(1.16*t));
  p.z += outer * (.07+.119*open)*sin(5.2*s - 1.86*flow);

  float gap = max(.015,.038 + .014*sin(2.38*t)+.009*sin(3.37*flow) - .015*bass);
  gap *= (1.-smoothstep(0.,.81,open)) * (1.-smoothstep(0.,.38,d));
  p.xy += side * vec2(.56+.32*sin(1.3*t),-.83)*gap;
  p.x *= .5625*uRes.x/uRes.y;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p,1.);
  float taper = mix(.08+.92*outer, 1.+.53*current, open);
  return vec3(.5*uRes*clip.xy/clip.w, taper * (1.+.31*open) * 1.5/clip.w);
}

void main() {
  float reach = .62 + .52*uRhythm.x + .21*sin(aBud.w + 6.7*uPhase.y);
  float side = sign(aStart.w);
  vec3 a = projectPoint(aStart.xyz,side,reach);
  vec3 b = projectPoint(aEnd.xyz,side,reach);
  vec2 delta = b.xy-a.xy;
  float span = length(delta);
  vec2 dir = span > .001 ? delta/span : vec2(1.,0.);
  float q = .5*abs(aStart.w+aEnd.w);
  float r = max(.30, uRes.y/940.*(.31 + 3.61*q*q*q*(a.z+b.z)));
  vChannel = vec3(span, r, q);
  vLocal = (r+1.86)*position.xy + vec2(span*(.5+.5*position.x),0.);
  vec2 px = a.xy + mat2(dir,vec2(-dir.y,dir.x))*vLocal;
  gl_Position = vec4(2.*px/uRes, 0., 1.);
}
