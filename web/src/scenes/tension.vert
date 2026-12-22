
uniform ivec3 uGrid;
uniform bool uHero;
uniform sampler2D uGrain;

out vec3 vPos, vNormal, vTangent, vMetal;
out vec2 vUV;
out vec2 vFace;
out float vRim;

void main() {
  int halfId = gl_InstanceID/uGrid.y;
  float side = (halfId%2 == 0) ? -1. : 1.;
  float link = uHero ? 0. : (halfId < 2 ? -1. : float(halfId/2));
  float around = float(gl_InstanceID%uGrid.y+gl_VertexID%2)/float(uGrid.y);
  float angle = 2.*pi*around;
  float t = float(gl_VertexID/2-uGrid.z)/float(uGrid.x);
  float lengthU = 2.*rail + pi*bend;
  float arc = clamp(t,0.,1.)*lengthU;
  float turn = clamp((arc-rail)/bend,0.,pi);
  vec2 radial = vec2(side*sin(turn),cos(turn));
  vec2 path = vec2(side*min(rail,min(arc,lengthU-arc)),0.) + bend*radial;
  vec3 n = vec3(radial*cos(angle),sin(angle));
  vec3 tangent = vec3(radial.y,-radial.x,0.);
  vUV = vec2(2.*side*arc/lengthU + .197*link,around + .31*link);
  float cap = max(0.,max(-t,t-1.))*float(uGrid.x)/float(max(1,uGrid.z));
  vec2 noiseUV = .043*vec2(sin(side*arc*pi/lengthU)+n.z,n.y+cos(side*arc*pi/lengthU));
  float radius = bar + .009*(textureLod(uGrain,noiseUV,0.).x-.5);
  float dist = min(arc,lengthU-arc);
  float lip = uHero ? 1.-smoothstep(.0,.54,dist) : 0.;
  // The same irregular fracture profile mates on both pieces at zero.
  // At the break the crowns peel back, exposing torn metal across the cut.
  vec2 q = vec2(n.y,n.z)*(1.-cap);
  vec2 fault = q + vec2(path.y,2.*path.y);
  vec4 plates = textureLod(uGrain,fault*.009,0.)-.5;
  float chip = textureLod(uGrain,fault*.044,0.).z-.5;
  float fracture = .239*plates.y+.076*chip+.053*q.x*sign(path.y);
  radius += lip*uOpen*(.096*chip+.057*plates.w-.037);
  vec3 p = vec3(path,0.) + n*radius*(1.-cap);
  float peel = min(q.y*.084,q.y*.141) + max(q.y,0.)*(.088-.107*side);
  p.x += lip*(fracture + side*uOpen*(peel+.068*chip+.054*plates.x));
  vFace = fault + vec2(side,0.);
  vPos = mount(p,link,uHero ? side : sign(link));
  mat2 twist = spin(roll(link));
  n.yz = twist*n.yz;
  tangent.yz = twist*tangent.yz;
  vNormal = view()*n;
  vTangent = view()*tangent;
  // Relative distance to the bar of the perpendicular neighbour.
  vec3 local = vec3(side*p.x-pitch,p.z,p.y);
  float d = length(vec2(max(0.,abs(local.x)-rail),local.y))-bend;
  float contact = length(vec2(d,local.z))-bar;
  vMetal = vec3(uHero ? dist : 9.,contact,cos(angle));
  vRim = cap;
  gl_Position = project(vPos);
}
