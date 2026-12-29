
// ТОРСИОН · VeeJay Wizard
uniform vec2 uRes, uWave;
uniform bool uTile;
uniform float uTurn, uGrip, uSnap, uHats, uReese, uMid, uVoices;
out vec4 vLight, vGrain;
out float vSize;

void main() {
  uint id = uint(gl_VertexID), i = id*29u+2779u;
  float side = (id & 1u)==0u ? -1. : 1.;
  float face = (id & 2u)==0u ? -1. : 1.;
  float end = (id & 4u)==0u ? -1. : 1.;

  // Flutes, a sparse skin in the valleys, and an over-wound leading edge.
  float a = hash(i);
  float lane = floor(28.*a+.5);
  float rib = hash(8431u+uint(lane)*67u+(id&3u));
  float valley = pow(hash(i+1u),5.);
  a = mix((lane+(rib-.5)*.25)/28.,a,valley);
  if (hash(i+2u)<.052) a *= .054;
  vec2 q = vec2(side*(1.-a), face*a);
  float rim = 1.-smoothstep(.0,.135,a);
  float h = sqrt(1.53*hash(i+3u)+.0064)-.08;
  float body = smoothstep(.0,.235,h);
  float split = pow(hash(i+4u),5.);
  h += body*(rib-.5)*(.085*uMid+.15*split*uSnap);

  // A signed square section swaps corners through the throat. Its small
  // perpendicular offset puts silver in front of ember at their crossing.
  float y = end*h;
  vec2 p = (y*q+.058*vec2(q.y,-q.x))*(1.7+.45*(h-1.)-.063*y);
  float drive = clamp(2.1*uTurn,-1.,1.);
  float angle = uTurn*mix(h,body,.42*uGrip) - drive*.74*body;
  float kick = (1.-smoothstep(.0,.235,abs(h-1.49*uWave.x)))*uWave.y;
  angle += drive*body*(.24*kick + .082*(rib-.5)*uReese);
  float peel = split*(.1*uSnap + .18*uVoices*uVoices);
  // Catch square-on. As the wind resumes, both coloured crests pass to the opposite edge.
  float catchPose = uGrip*(1.-smoothstep(.0,2.5,abs(uTurn)));
  angle = end*angle + .7854*catchPose + face*body*(peel+.019*valley);
  float c = cos(angle), s = sin(angle);
  p = mat2(c,-s,s,c)*p;
  p *= 1.-valley*(.014+.035*rib)+.043*kick*abs(drive)-.15*catchPose*body;

  // Hats shed a small bank of grains tangentially from each ridge.
  float loose = pow(hash(i+5u),10.);
  float spray = loose*loose*uHats;
  p += vec2(-p.y,p.x)*side*(.23*spray);
  y -= (.16+.27*h)*spray;
  float jitter = (.0035+.036*loose)*(.65+.65*h);
  p += (vec2(hash(i+6u),hash(i+7u))-.5)*jitter;
  y += (hash(i+8u)-.5)*jitter;

  float w = 1.-.132*p.y, aspect = clamp(uRes.x/uRes.y,1.55,2.);
  gl_Position = vec4(p.x/aspect,y+.037*p.y,.17*p.y,w);
  float scale = uRes.y/(941.*w);
  float size = hash(i+9u), chip = pow(size,24.);
  float thick = (.92+1.13*size+2.95*chip)*scale;
  float trail = (pow(hash(i+10u),7.)*(1.2+1.6*size)+2.5*spray)*scale;
  if (uTile) { thick = max(.8,2.2*thick); trail *= 1.6; }
  vSize = min(54.,ceil(1.44*thick+trail+1.42));
  gl_PointSize = vSize;
  vec2 dir = vec2(p.x+y*angle*p.y,y);
  vGrain = vec4(dir/max(length(dir),.001),.5*thick,.5*trail);

  // Pigment belongs to a strand. Light is fixed in view space.
  float hot = step(.05,q.x+(hash(i+11u)-.5)*.52);
  vec3 silver = mix(vec3(.75,.84,.98),vec3(1.),chip);
  vec3 ember = vec3(1.36,.22+.38*chip,.009);
  float front = smoothstep(-.39,.09,p.y/(.07+1.68*h));
  float light = (.066+.934*max(front,rim))*(.62+.84*rib)*(.98-.44*a+1.28*rim);
  light *= 1.38-.58*smoothstep(.02,.48,valley);
  light *= (.28+.68*pow(hash(i+12u),2.)+.52*chip)*min(1.,thick*1.3);
  vLight = vec4(mix(silver,ember,hot),light);
}
