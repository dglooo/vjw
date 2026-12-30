// Live camera apertures. Coordinates inside each box start at the top left, as on the three stage sketches.
// Limit the width on panoramic outputs so a 16:9 camera retains at least 72% of its height in a framed view.
export const stageFrames = ['Без рамки', 'Визор', 'Разлёт', 'Пятигранник', 'Разлом', 'Жалюзи', 'Портал', 'Лезвие', 'Сдвиг', 'Крылья', 'Эквалайзер'] as const
export const camBackgrounds = ['Камера', 'Сцена', 'Шлифованная сталь', 'Грани', 'Нуар', 'Оптика', 'Янтарь', 'Сияние', 'Бархат', 'Соты'] as const

const boxes = [
  [1, 1, .5, .5], [.9, .85, .53, .425], [1, .78, .5, .39], [.60, .86, .51, .43],
  [.86, .84, .5, .5], [.95, .88, .5, .5], [.86, .93, .5, .465], [.96, .91, .5, .5],
  [.94, .89, .5, .5], [.99, .92, .5, .46], [.91, .9, .5, .45],
]

export function stageBox(frame: number, aspect: number) {
  const [width, height, x, y] = boxes[frame]
  return { x, y, height, width: frame ? Math.min(width, height * 2.45 / aspect) : width, panY: frame ? .7 : 0 }
}

// VeeJay Wizard. One image plane for every pane of a cut. Distances are positive inside.
// The derivative puts straight and curved cuts on the same pixel scale for the bevel and coverage.
export const STAGE_WINDOW = `
uniform vec3 uWindow; // cut (-1 saved, 0 unframed), background, metal edge

float opening(vec2 p) {
  float x = p.x, y = p.y, a = abs(x-.5);
  float id = uWindow.x;
  if (id == 1.) { // visor
    float top = min(y+.054*x-.054, x+.36*y-.206);
    float right = min(1.006-x-.068*y, 1.215-x-.485*y);
    return min(min(top,right), min(x-.82*y+.438,1.-y));
  }
  if (id == 2.) { // flared band
    float top = min(y-.08*x+.016, x+.36*y-.205);
    float right = min(.804-x+.345*y, 1.36-x-.63*y);
    return min(min(top,right), min(x-.74*y+.434,1.-y));
  }
  if (id == 3.) { // standing pentagon
    return min(min(y-.66*a,1.-y), min(x-.27*y+.089,1.136-x-.412*y));
  }
  if (id == 4.) { // two shards, one unbroken video
    float span = min(min(y+.19*x-.19,1.07-y-.31*x),min(x-.24*y+.046,1.-x-.18*y));
    return min(span,abs(x+.17*y-.337)-.021);
  }
  if (id == 5.) {
    float lane = abs(x-.5+.20*(y-.5));
    return min(min(.4-lane,abs(lane-.182)-.019),min(y,1.-y));
  }
  if (id == 6.) { // stepped portal with a broad crown and chamfered shoulders
    float crown = max(min(.244-a,y+.37-1.9*a),y-.146);
    float shoulder = max(min(.39-a,y+.50-1.9*a),y-.295);
    float sides = min(y+.554,1.60-y)-1.9*a;
    float foot = max(.829-y,min(.34-a,1.54-y-1.9*a));
    return min(min(crown,shoulder),min(sides,foot));
  }
  if (id == 7.) {
    vec2 t = vec2(x,1.-x);
    t *= t;
    return min(1.-y-t.x*t.x,y-t.y*t.y);
  }
  if (id == 8.) { // stagger the apertures across the shoulders, keeping the image aligned
    float seam = y+.31*x-.885;
    float skew = x+.225*y;
    float upper = min(min(skew-.194,.85-skew),min(y+.15*x-.1275,-.024-seam));
    float lower = min(min(skew-.412,1.135-skew),min(seam-.024,1.03-y-.154*x));
    return max(upper,lower);
  }
  if (id == 9.) return min(y+.22*a-.11, .674-a-.50*y); // shallow V above the booth
  // Centre column plus three progressively shorter pairs.
  float bars = min(.158-a,1.-y);
  for(int i=0; i<3; ++i) {
    float j = float(i);
    bars = max(bars,min(.045-abs(a-.229-.111*j),y-.105-.142*j));
  }
  return min(bars,min(y,1.-y));
}

float shine(float d) { return 1./(1.+d*d); }

vec3 silver(vec2 uv, float grain, float shinePos) {
  float g = .27+.13*cos(12.*shinePos) + .43*shine(14.*(shinePos-.26))
          + .62*shine(21.*(shinePos-.68)) + .38*shine(62.*(shinePos-.84));
  vec3 steel = mix(vec3(.58,.71,.9),vec3(1.,.98,.93),smoothstep(.27,.62,g));
  return g*steel + grain + .045*(uv.y-.5);
}

vec3 bevel(vec3 body, vec2 uv, vec2 size, float depth, vec2 normal) {
  float w = max(3.2,.009*size.y);
  float r = depth/w;
  if (r > 2.6) return body;
  float incidence = dot(normal,vec2(.48,.87));
  float s = uv.x+.24*uv.y+.18*incidence;
  float grain = .14*cloud(vec2(5.*s,depth*.84));
  vec3 metal = silver(uv,grain,s);
  metal += vec3(.57,.69,.8)*shine(6.*(r-.25)) + .16*incidence;
  metal *= 1.-.8*shine(9.*(r-.61));
  metal += vec3(.49,.57,.72)*shine(10.*(r-.82));
  if (uWindow.x == 9.) metal += vec3(.95,.56,.17)*shine(5.*(r-.32));
  metal = mix(vec3(.024,.035,.055),metal,smoothstep(-.2,.85,depth));
  body *= 1.-.49*shine(2.45*(r-1.));
  return mix(body,clamp(metal,0.,1.),smoothstep(-.65,.65,w-depth));
}

// Amber: machined concentric collars, diagonal braces and a static pair of discharges.
vec3 reactor(vec2 q, float height) {
  float r = length(q), angle = atan(q.y,q.x+1.e-7);
  vec3 hot = vec3(1.,.48,.075), core = vec3(1.,.89,.54);
  float rim = r-.29;
  float radial = cos(96.*angle);
  float haze = cloud(q*14.)+.39*cloud(q*41.);
  float flame = max(0.,.85+1.25*haze+.24*sin(angle*17.+haze*13.));
  vec3 col = vec3(.045,.009,.023)+vec3(.36,.043,.012)*shine(r*2.4);
  float brace = abs(dot(abs(q),vec2(-.5547,.83205)));
  float groove = smoothstep(.54,.91,cos(275.*r));
  col += vec3(.49,.24,.18)*(.9-.5*groove)*(shine(280.*(brace-.03))+shine(120.*(brace-.016)));
  col += hot*shine(500.*(brace-.026));
  float cap = smoothstep(.003,.007,abs(rim-.023))*.68+.32;
  float rib = .21+.12*radial+.11*groove;
  vec3 steel = vec3(.62,.37,.32)*(rib+.63*shine(460.*(rim-.024))+.39*shine(510.*(rim+.008)));
  col = mix(col,steel*cap,1.-smoothstep(.037,.043,abs(rim)));
  col += hot*(shine(395.*(rim-.04))+.94*shine(210.*(rim+.02))+.34*shine(21.*rim));
  col += core*shine(525.*(rim+.027))*(.66+.5*radial);
  float beam = q.y+.28*(abs(q.x)-.24)+.052*cloud(vec2(q.x*18.,2.))+.016*cloud(vec2(q.x*73.,.3));
  float arc = shine(beam*height*.82)+.37*shine(beam*74.);
  float fork = beam+.34*(abs(q.x)-.56)+.032*cloud(vec2(q.x*48.,.2));
  arc += .83*shine(fork*height)*shine(7.*(abs(q.x)-.54));
  col += smoothstep(.24,.29,r)*(core*1.4+hot*.65)*arc;
  vec3 fire = hot*(.55+flame)+core*(.12+flame*.46);
  return mix(col,fire,1.-smoothstep(.215,.256,r+.025*haze));
}

vec3 interior(vec2 uv, vec2 size) {
  vec2 p = (uv-.5)*size/size.y;
  float x = uv.x, y = uv.y, id = uWindow.y;
  float v = 1.-.49*dot(uv-.5,uv-.5);
  float dust = cloud(gl_FragCoord.xy);
  if (id == 2.) { // directional polishing, two broad soft boxes and a narrow kicker
    float g = .14*cloud(vec2(8.*x,gl_FragCoord.y))+.053*dust;
    return v*silver(uv,g,x+.19*y-.085+.085*p.x*p.x);
  }
  if (id == 3.) { // planes split along alternating diagonals
    vec2 q = (p+vec2(.07,.11))*vec2(4.,3.7);
    q.x += .42*q.y;
    vec2 t = fract(q);
    float salt = fract(dot(floor(q),vec2(.313,.792)));
    if (salt < .5) t.x = 1.-t.x;
    float split = smoothstep(-3./size.y,3./size.y,t.x-t.y);
    float height = fract(salt+.48*step(t.y,t.x));
    vec3 a = mix(vec3(.028,.054,.23),vec3(.075,.91,.98),salt);
    vec3 b = mix(vec3(.84,.23,.66),vec3(.062,.051,.31),salt);
    return v*mix(a,b,split)*(.46+.54*height+.37*abs(t.x-t.y))+.026*dust;
  }
  if (id == 4.) { // smoked glass fins, grazing light
    float f = fract(14.*(p.x+.26*p.y));
    float lamp = shine(6.*(x-.26+.39*p.y))+.68*shine(8.*(x-.82+.39*p.y));
    return vec3(.018,.023,.03)+vec3(.6,.72,.87)*lamp*(.10+.16*f*f+.68*shine(40.*(f-.91)))+.019*dust;
  }
  if (id == 5.) { // optical print
    float r = length(p);
    float rings = cos(33.*log(1.+2.6*r)+2.8*p.x);
    float ink = smoothstep(-.32,.24,rings);
    return v*mix(vec3(.04,.026,.08),vec3(.94,.88,.75),ink)*(.98-.4*y)+.036*dust;
  }
  if (id == 6.) return reactor(p+vec2(0.,.045),size.y)+.038*dust;
  if (id == 7.) { // veils of aurora
    float bend = .16*sin(5.2*p.x+1.3)+.12*cloud(vec2(p.x*4.,.2));
    float mist = .65+.56*cloud(vec2(59.*p.x+2.*p.y,2.*p.y));
    float glow = shine(9.*(p.y+bend-.08));
    float sky = shine(5.*(p.y+.22-.6*bend));
    return vec3(.035,.038,.14)+vec3(.09,.88,.68)*glow*mist
           + vec3(.34,.12,.65)*sky + .45*smoothstep(.475,.5,dust);
  }
  if (id == 8.) { // pleated velvet
    float wave = x*81.+2.7*sin(9.*x+2.*y)+9.*p.x*p.y;
    float satin = .38+.28*sin(wave)+.16*sin(wave*1.96)+.11*sin(wave*.48);
    float light = (.96-.62*y)*v;
    return vec3(.084,.008,.042)+vec3(.93,.054,.23)*satin*light
           + vec3(.56,.18,.26)*light*pow(max(satin,0.),6.)+.042*dust;
  }
  // Honeycomb in smoked brass
  vec2 pitch = vec2(1.,1.73205), q = p*10.;
  vec2 a = mod(q,pitch)-.5*pitch, b = mod(q+.5*pitch,pitch)-.5*pitch;
  vec2 h = dot(a,a)<dot(b,b) ? a : b;
  float edge = max(abs(h.x),dot(abs(h),vec2(.5,.866)));
  float spot = shine(4.4*(p.x-.5*p.y-.34))+.74*shine(6.*(p.x-.5*p.y+.57));
  float brass = (.94+cloud(q-h))*(.12+.19*edge+.65*shine(48.*(edge-.428)));
  return vec3(.038,.028,.039)+vec3(.96,.68,.27)*spot*brass+.028*dust;
}`
