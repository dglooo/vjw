// ХРАПОВИК · VeeJay Wizard. A curved double comb cut from two flat inks.
uniform vec2 uRes;
uniform float uOpen, uBass, uPunch, uClock, uFlow, uTravel, uAdvance;
out vec4 color;

// Bend the flanks before folding the pitch. Subpixel teeth converge
// to their ink coverage instead of flickering at the two vanishing points.
float teeth(float pitch, float height, float rake) {
  float y = clamp(height, 0., 1.);
  float x = pitch - y*(rake - .63*(1.-y));
  float d = height - 2.*abs(fract(x+.5)-.5);
  float width = fwidth(x) + .25*uAdvance;
  float aa = max(.0001, width + .52*fwidth(height));
  return mix(smoothstep(-aa, aa, d), y, smoothstep(.23,.78,width));
}

float dots(vec2 p) {
  vec2 grid = 43.*mat2(.94,.342,-.342,.94)*p;
  grid.y += .009*grid.x*grid.x - .31*uFlow;
  float w = max(.0001,.54*length(fwidth(grid)));
  float r = length(fract(grid)-.5);
  return mix(smoothstep(.293-w,.293+w,r), .73, smoothstep(.20,.58,w));
}

vec2 comb(vec2 p, float yellow) {
  p.y -= .073*(1.-uOpen);
  // Bipolar coordinates. The long outer sweep converges on the other
  // comb's heel, compressing the same pitch into a tight hooked tip.
  vec2 l = p + vec2(1.55,0.), r = vec2(.46,0.) - p;
  float t = .5*log(max(.000001,dot(l,l))/max(.000001,dot(r,r)));
  float a = atan(2.01*max(p.y,.000001),dot(l,r));
  float curl = .032 + .82*smoothstep(-.22,2.9,t) + .17*smoothstep(.03,.73,-t)
    + 1.49*smoothstep(1.98,3.69,t);
  float bridge = smoothstep(.08,.83,t)*(1.-smoothstep(1.44,2.64,t));
  curl -= bridge*uOpen*(.103+.054*yellow+.027*uBass);
  float bulk = .838+.08*uOpen+.065*uBass+.025*uPunch-.54*smoothstep(1.95,3.7,t);
  float end = max(0.,a-2.59);
  float h = (a - curl + 3.2*end*end)/bulk;

  float pitch = t*(1.74+.16*t) - .15 - uTravel + .48*yellow;
  float depth = .596 + .067*uOpen + .057*sin(1.57*pitch) + .027*uBass;
  float body = teeth(pitch,h/depth,.47);
  float echo = t*(4.72+.62*t)-.67*uTravel-.72*uFlow;
  float fork = smoothstep(.68,1.68,t);
  body *= teeth(echo,(1.-h)/(.006+.193*fork),.42);
  float stripe = teeth(1.58*echo,(h-1.035)/(.006+.135*fork),.47)
    * teeth(1.58*echo+.29,(1.245-h)/(.006+.115*fork),-.38);
  stripe *= mix(dots(p),1.,fork);
  float rim = teeth(echo+.28*t,(h-1.275)/.16,.39)
    * teeth(echo+.28*t+.37,(1.79-.187*fork-h)/.145,-.33);
  float outer = h - 2.60 + .83*smoothstep(1.43,2.95,t);
  float barb = teeth(.82*echo,(outer+.085)/.154,.46)
    * teeth(.82*echo+.33,(.157-outer)/.15,-.45);
  return vec2(body+rim,stripe+barb)*smoothstep(0.,.002,p.y);
}

void main() {
  vec2 p = (gl_FragCoord.xy-.5*uRes)/min(uRes.y,uRes.x*.71);
  float turn = .333+.032*sin(.77*uClock)+.038*uBass+.017*uPunch;
  p = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p;
  p.y += (.038+.035*uOpen)*sin(6.65*p.x+.17*sin(.83*uClock));
  vec2 ink = comb(p,0.) + comb(-p,1.).yx;

  // Fixed screen and pinholes keep even the high-energy print matte.
  float grain = hash(uint(gl_FragCoord.x)+65536u*uint(gl_FragCoord.y));
  vec2 cell = floor(gl_FragCoord.xy*.5);
  float dust = hash(uint(cell.x)+65536u*uint(cell.y)+113u);
  float paper = (.956+.049*grain)*step(.007,grain)*mix(.16,1.,step(.003,dust));
  color = vec4((vec3(.006,.116,.99)*ink.x + vec3(1.,.954,.008)*ink.y)*paper,1.);
}
