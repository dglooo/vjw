uniform vec2 uRes;
uniform sampler2D uPlate, uNoise, uReflection;
uniform float uFog, uSnare, uFlutter;
uniform float uShelf;
uniform vec4 uSoles[2];
in vec3 vPoint;
in float vWater;
out vec4 frag;
const vec2 film = vec2(1672.,941.);
const vec3 frost = vec3(.63,.83,.94);
const vec3 gold = vec3(1.,.45,.117);
float bell(float x) { return exp2(-x*x); }
vec3 paint(vec2 p) { return textureLod(uPlate,p/film,0.).rgb; }

// The original stick and scarf are now in front of the bank. Continue the
// bark and dark stream into the strip revealed as the camera moves past.
vec3 bank(vec2 p) {
  float x = p.x, y = p.y;
  vec3 c = paint(p);
  if (x>1100. && y>250. && y<821.) {
    float b = 798.-y;
    float staff = 1160.+.00088*b*b+.068*b;
    float cut = min(23.-abs(x-staff), min(y-249.,819.-y));
    cut = max(cut,min(min(x-1183.,1284.-x),min(y-541.,738.-y)));
    if (cut>0.) {
      float sash = smoothstep(536.,552.,y)*(1.-smoothstep(723.,744.,y));
      vec2 sides = mix(staff+vec2(-36.,36.),vec2(1138.,1302.),sash);
      float t = smoothstep(sides.x,sides.y,x);
      // At the tip sample neighbouring twigs at their original scale.
      float crown = 1.-smoothstep(437.,534.,y);
      float dx = mix(.26*(x-mix(sides.x,sides.y,t)),x-staff,crown);
      float dy = 2.1*crown*sin(.14*x+.1*y);
      vec3 a = textureLod(uPlate,vec2(sides.x+dx,y+dy)/film,.53).rgb;
      vec3 b2 = textureLod(uPlate,vec2(sides.y+dx,y-dy)/film,.53).rgb;
      c = mix(c,mix(a,b2,t),smoothstep(0.,10.,cut));
    }
  }
  return c;
}

// Use the moonlit canopy above the parapet for the clear reflection behind
// the three virtual bodies. Let the reflected stone obscure the tree line.
vec3 channel(vec2 p, vec2 grit) {
  float x = p.x, y = p.y;
  vec3 c = bank(p);
  vec2 d = p-vec2(863.,719.);
  float area = min(173.-abs(d.x),143.-d.y);
  if (area>0. && y>637.) {
    float light = bell((x-870.)/108.)*bell((y-723.)/79.);
    float above = y+.00034*d.x*d.x;
    vec2 tree = vec2(x+54.,min(317.,972.-y))+grit*vec2(3.4,1.79);
    vec3 leaves = textureLod(uPlate,tree/film,.87).rgb;
    vec3 fill = leaves*(.43+.24*light)+frost*(.019+.108*light+.023*grit.y);
    vec3 stone = vec3(.033,.061,.067)+.023*grit.x;
    fill = mix(stone,fill,smoothstep(655.,665.,above+2.*grit.x));
    fill *= 1.-.61*smoothstep(747.,838.,y);
    c = mix(c,fill,smoothstep(0.,46.,area)*smoothstep(637.,651.,y));
  }
  return c;
}

float flame() {
  return .96+.057*sin(uClock*7.78)+.034*sin(uFlow*15.4)+.056*uSnare;
}

vec3 stream(vec2 p) {
  vec2 q = vPoint.xz-source;
  float r = length(q);
  vec4 w = waves(q);
  vec2 wind = vec2(.009*uFlow,.016*uClock);
  vec3 slope = texture(uNoise,q*vec2(.00016,.00079)+wind).rgb-.5;
  vec3 grain = texture(uNoise,q*vec2(.0004,.00237)-wind*.82).rgb-.5;
  vec2 capillary = slope.xy+.562*grain.xy;
  float loud = uStroke*uPressure;
  vec2 normal = capillary*(1.32+1.44*loud) + w.y*q/max(r,1.);
  vec2 shift = normal*vec2(4.91,3.51);
  float water = smoothstep(513.,664.,p.y)*vWater;
  vec2 filmPoint = p+shift*(.11+.56*water);
  vec3 c = channel(filmPoint,capillary);
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 silhouettes = texture(uReflection,uv+shift*vec2(1.,-1.)/film).rg;
  float centre = smoothstep(-24.,27.,w.w+13.*grain.y);
  float dark = silhouettes.x+silhouettes.y*centre;
  vec3 shade = vec3(.023,.053,.066)*(1.+.22*capillary.x);
  c = mix(c,shade,.974*clamp(dark,0.,1.));
  float cold = (.07+.25*bell((p.x-882.)/139.))*(.71+.43*grain.z);
  float glint = smoothstep(.523,.775,capillary.y)*(.038+.29*uFlutter+.07*loud);
  c += frost*water*(w.z*cold + glint*bell((p.x-870.)/303.));
  float lantern = bell((filmPoint.x+7.*grain.x-641.)/3.3)*bell((p.y-601.)/84.);
  c += gold*lantern*(.39+.27*uFlutter)*flame()*(1.+capillary.x);
  return c;
}

// A submerged lip of the mossy bank. Each step shades the contact patch
// and sends a short ripple through the shallows around the planted sole.
vec3 footing(vec3 water) {
  vec2 q = vPoint.xz-vec2(-173.,-563.);
  vec2 grain = texture(uNoise,q*.00061).rg;
  float d = length(q/vec2(69.,45.))+.225*(grain.r-.47)+.127*(grain.g-.5);
  vec3 rock = textureLod(uPlate,(vec2(1383.,786.)+q*vec2(-1.54,1.18))/film,.29).rgb;
  float ledge = 1.-smoothstep(.83,1.08,d);
  vec3 c = mix(water,rock*.84+vec3(.004,.012,.018),.86*ledge);
  c += frost*.104*grain.g*bell((d-.989)/.031);
  for (int i=0;i<2;i++) {
    vec4 boot = uSoles[i];
    vec2 delta = vPoint.xz-boot.xy;
    float shade = length((delta-vec2(-2.,3.))/vec2(13.,19.));
    c *= 1.-(.33+.61*boot.z)*bell(shade);
    float wave = length(delta)+grain.r-12.-boot.w*36.;
    float crest = ring(wave,1.14,8.1).z;
    float life = smoothstep(0.,.11,boot.w)*(1.-smoothstep(.3,1.23,boot.w));
    c += frost*crest*life*boot.z*(.13+.17*grain.g)*(1.-.76*ledge);
  }
  return mix(water,c,uShelf*vWater);
}

void main() {
  vec2 p = film*.5 + vec2(vPoint.x,-vPoint.y)*(-1190./vPoint.z);
  vec3 c = bank(p);
  float x = p.x, y = p.y;
  if (vWater > .0) c = mix(c,stream(p),vWater);
  if (uShelf>0. && vWater>0. && x<734. && y>652. && y<847.) c = footing(c);
  float lamp = bell((x-638.)/36.)*bell((y-454.)/31.);
  c += gold*lamp*flame()*.125;

  // A pair of wind-sheared shafts behind the stone, with cooler mist
  // collecting in the opening. Keep the front boughs and arch opaque.
  float dx = x-995.+y*.323;
  vec2 air = texture(uNoise,p*vec2(.000046,.000121)+vec2(-.006*uFlow,.0016*uClock)).rg;
  float hole = smoothstep(3600.,5800.,-vPoint.z);
  float beam = bell(dx/(24.+.156*y)) + .6*bell((dx+51.+.111*y)/(11.+.077*y));
  float haze = (.044+.069*air.x+.017*air.y)*beam;
  c += frost*hole*haze*smoothstep(84.,228.,y)*uFog;
  float mist = bell((y-497.-25.*air.x)/33.)*bell((x-874.)/179.);
  c += frost*mist*.18*uFog*(.12+.88*air.y);
  float moon = bell((x-471.)/169.)*bell((y-367.)/284.);
  float rise = smoothstep(.03,.71,uWake);
  c += frost*moon*rise*(.099+.113*air.x)*(.49+.51*uFog);
  frag = vec4(c,1.);
}
