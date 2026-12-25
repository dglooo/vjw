precision highp float;
uniform sampler2D uPlate, uNoise, uShadow;
uniform float uFlow, uClock, uSwing, uForce, uHaze, uLayer, uRain, uFlutter;
uniform vec3 cameraPosition;
in vec3 vPoint;
in vec2 vFilm;
out vec4 frag;
const vec2 film = vec2(1672.,941.);
const vec3 blue = vec3(.52,.73,.96);
const vec3 gold = vec3(1.,.534,.18);
float sq(float x) { return x*x; }
vec3 plate(float x, float y) { return texture(uPlate,vec2(x,y)/film).rgb; }
float cloud(vec2 p) {
  vec2 uv = p*vec2(.000057,.00013)-vec2(.012,.0027)*uFlow;
  return texture(uNoise,uv).r*.65+texture(uNoise,uv*2.6).g*.35;
}

vec3 roots(vec2 f) {
  float x = f.x, y = f.y;
  float arch = length(vec2((x-856.)/255.,max(0.,337.-y)/288.));
  if (arch < 1.017+.68*smoothstep(720.,929.,y)) discard;
  float edge = max(abs(x-836.)-826.,abs(y-470.)-464.);
  f = film-abs(abs(f)-film);
  // When the door swings out, continue the bark behind it from the far root.
  float corner = smoothstep(1107.,1113.,x)*(1.-smoothstep(1347.,1366.,x));
  float bark = 603.-(x-1108.)*.91;
  vec3 tree = mix(plate(f.x,f.y),plate(bark,f.y)*.64,corner);
  // Extend each side with a different stretch of undergrowth. Let the
  // outermost limbs recede into darkness on wide projectors.
  if (x<165.) tree = mix(plate(1429.-.61*x,f.y)*.6,tree,smoothstep(0.,165.,x));
  if (x>1510.) tree = mix(tree,plate(318.+.57*(x-1510.),f.y)*.57,smoothstep(1510.,1672.,x));
  float mist = cloud(vPoint.xy);
  float beam = exp(-sq((f.y-427.+.16*f.x)/127.));
  float rise = exp(-sq((f.y-618.+75.*mist)/129.));
  float spark = pow(texture(uNoise,vPoint.xy*.0008+uFlow*.003).r,2.);
  tree *= (.87+.27*mist+.32*spark*(uFlutter+.26*uForce));
  tree += blue*uHaze*sq(mist)*(.13*beam+.042*rise);
  tree += exp(-61.*(arch-1.))*gold*(.076+.062*uSwing);
  return tree*(1.-.84*smoothstep(-26.,156.,edge));
}

vec3 clearing(vec2 f) {
  // Fixed crop of the canopy inside the opening. Keep the original scale
  // on the cottage so the roof and window stay clear of the moving jamb.
  vec2 center = vec2(852.,373.);
  vec2 uv = center+(f-center)*.775;
  float x = uv.x, y = uv.y;
  float d = cloud(vec2(x,y)*1.29);
  float mist = cloud(vec2(x,y)*.64+vec2(262.,90.));
  // Clean canopy and mist on the far bank continue behind the moving coat.
  float rim = 858.-61.*smoothstep(134.,244.,y)-73.*smoothstep(409.,599.,y);
  float shoulder = 176.+.35*abs(x-912.);
  float coat = smoothstep(rim-25.,rim+2.,x)*smoothstep(shoulder-19.,shoulder+4.,y);
  float wall = smoothstep(959.,1021.,f.x+14.*(mist-.5))*smoothstep(343.,369.,f.y);
  float head = 1.-smoothstep(1.,1.28,length((vec2(x,y)-vec2(929.,164.))/vec2(55.,48.)));
  float coverage = max(head,coat);
  vec3 sky = plate(x,y);
  vec3 wood = plate(717.+.43*(x-942.),y*.83+25.);
  vec3 silver = mix(vec3(.138,.202,.235),vec3(.381,.507,.61),d);
  float shafts = sq(texture(uNoise,vec2((x+.58*y)*.00027-.002*uFlow,.47)).r);
  vec3 veil = mix(wood,silver,.56)+blue*shafts*.21;
  float fog = smoothstep(260.,541.,y);
  vec3 fill = mix(veil,silver*.74+wood*.18,fog);
  fill = mix(fill,plate(654.+(x-720.)*.24,min(697.,y-5.)),smoothstep(515.,602.,y));
  vec3 c = mix(sky,fill,coverage);
  if (wall>0.) {
    float offset = f.x < 1051. ? f.x-1008. : f.x-1088.;
    float sx = 1043.+.56*offset;
    vec3 moss = plate(sx,f.y+.24*offset);
    vec3 stone = plate(sx,519.+.72*(f.y-409.));
    vec3 bank = mix(moss,stone,smoothstep(387.,416.,f.y+.24*offset));
    float old = smoothstep(1008.,1027.,f.x)*(1.-smoothstep(1082.,1104.,f.x));
    c = mix(c,mix(bank,plate(f.x,f.y),old),wall);
  }
  float light = exp(-sq((f.x-1051.)/58.)-sq((f.y-461.)/64.));
  float sun = (.55+.53*uSwing+.16*uForce);
  c += gold*light*(.24*sun+light*.13);
  c += blue*(.05+.14*shafts)*(.54+uSwing*.64+uForce*.25)*smoothstep(548.,855.,x)*(1.-wall);
  float drift = exp(-sq((f.y-540.+56.*mist)/66.));
  c += blue*uHaze*(mist*.17*drift+.12*sq(d)*(.42+fog));
  return c;
}

float shadowMask(vec2 q) {
  vec2 uv = .5+.5*(q-vec2(0.,212.))/vec2(525.,378.);
  float r = .0015+.0036*smoothstep(0.,274.,q.y);
  float shade = texture(uShadow,uv).r*.2;
  for (int i=0; i<8; i++) {
    float a = 2.4*float(i);
    shade += .1*texture(uShadow,uv+vec2(sin(a),cos(a))*r*(.6+.14*float(i))).r;
  }
  return shade;
}

vec3 stones(vec3 world) {
  vec2 q = world.xz;
  vec2 f = .5*film+vec2(world.x,-world.y)*(1320./(1320.-world.z));
  float x = f.x, y = f.y;
  y = min(y,939.-abs(y-939.));
  vec2 n = texture(uNoise,q*vec2(.0021,.0017)).rg;
  float mist = cloud(q*.67);
  // Expose clean flagstones behind both boots and the two original strips of shadow.
  float middle = smoothstep(639.,714.,x)*(1.-smoothstep(994.,1075.,x));
  vec3 rock = plate(x,y);
  float wet = texture(uNoise,f*vec2(.00044,.00068)).r;
  float offset = 5.*wet-2.5+4.*sin(x*.027);
  float cut = smoothstep(753.,876.,x+15.*n.x);
  vec3 west = plate(710.+.47*(x-728.),y+offset);
  vec3 center = plate(857.+.17*(x-856.),y+.66*offset);
  vec3 east = plate(1021.+.55*(x-977.),y-offset);
  vec3 bed = mix(mix(west,center,cut),east,smoothstep(865.,968.,x+10.*n.x));
  vec3 trail = plate(688.+.234*(x-844.),y-24.+offset);
  bed = mix(trail*.93,bed,smoothstep(696.,747.,y+4.*n.y));
  vec3 c = mix(rock,bed,middle);
  float depth = smoothstep(608.,760.,y);
  float pool = exp(-sq((x-870.+.29*(y-779.))/184.));
  float distanceLight = .26+.65*depth+.22*uSwing;
  float amber = exp(-sq((x-985.+.48*(y-743.))/86.))*smoothstep(614.,819.,y+120.*uSwing);
  float specular = texture(uNoise,q*vec2(.0014,.013)+vec2(.003,.005)*uFlow).g;
  float shine = smoothstep(.11,.51,c.r)*(.81+.26*specular);
  c *= (.64+.38*pool+.19*n.x)*distanceLight;
  c += gold*(.15+.57*uSwing+.14*uForce)*amber*shine;
  c += blue*(.047+.22*shine)*specular*(.46+.45*uForce+.19*uFlutter)*depth;
  // Wind-driven pin splashes disturb reflections, independently of the moving light.
  vec2 cell = q/41.;
  vec2 seed = texture(uNoise,(floor(cell)+.5)/256.).rg;
  float t = fract(seed.y+uClock*1.92);
  float ring = length(fract(cell)-.28-.42*seed)-.23*t;
  c += blue*exp2(-6200.*ring*ring)*(1.-t)*.29*uRain*smoothstep(.68,.93,seed.x);
  c *= 1.-.81*smoothstep(237.,302.,q.x);
  float shade = shadowMask(q);
  c = mix(c,c*.058+vec3(.011,.019,.023),shade*.985);
  c += blue*uHaze*(.035+.21*mist)*(1.-depth);
  // Cross the distant path at the exact ray that hit the clearing, then
  // let the near stones take its place under the translucent ground fog.
  if (world.z < -580.) {
    vec3 ray = world-cameraPosition;
    vec3 back = cameraPosition+ray*((-1810.-cameraPosition.z)/ray.z);
    vec2 uv = .5*film+vec2(back.x,-back.y)*(1320./3130.);
    c = mix(clearing(uv),c,smoothstep(-1810.,-580.,world.z));
  }
  return c;
}
void main() {
  vec3 c;
  if (uLayer < .5) c = clearing(vFilm);
  else if (uLayer < 1.5) c = roots(vFilm);
  else c = stones(vPoint);
  frag = vec4(c,1.);
}
