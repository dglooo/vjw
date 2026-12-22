#version 300 es
// Black Box · original VeeJay Wizard. Shared optics and graphite finish.
precision highp float;
#ifdef TESSERACT
const int core = TESSERACT;
uniform vec3 uExtent[core+1], uRest[core+1];
uniform bool uMono;
uniform float uCutWidth, uBass;
#if TESSERACT == 16
#define RED_SHIFT
uniform float uStroke;
#endif
#else
const int core = 4;
const float uCutWidth = 1.;
uniform vec2 uTaps;
uniform highp sampler2DArray uFilm;
#endif
uniform vec4 uView, uBody[core+1], uSpin[core+1], uXf;
uniform vec2 uRes;
uniform float uOpen, uDrift, uSpark, uDust, uCrop;
uniform sampler2D uNoise, uPlate;
uniform bool uLive;
out vec4 outColor;

const vec3 red = vec3(1., .024, .041);
const vec3 silver = vec3(.983, .975, 1.);
vec2 grain(vec2 p) { return textureLod(uNoise, p / 256., 0.).rg; }
float falloff(float x) { return 1. / (1. + x*x); }

// Undo the roll, then the yaw. Intersections and material space share a basis.
vec3 local(vec3 p, vec4 r) {
  p.xy = vec2(dot(p.xy, r.zw), dot(p.yx, vec2(r.z, -r.w)));
  p.xz = vec2(dot(p.xz, vec2(r.x, -r.y)), dot(p.zx, r.xy));
  return p;
}

// Oxide mottling, a coarse vertical mill finish, patches of crosswise
// abrasion and fine bright cuts. All stay registered through the split.
vec3 graphite(vec2 p) {
  vec2 oxide = grain(p*3.7);
  vec2 mottle = grain(p*11. + oxide*.35);
  vec2 grit = grain(p*149.);
  vec2 fleck = grain(p*486.);
  vec2 mill = grain(vec2(p.x + .011*p.y, p.y*.041)*257.);
  vec2 score = grain(vec2(p.x*.065, p.y - .019*p.x + .001*mottle.y)*355.);
  float worn = smoothstep(.31,.83,.52*mottle.x + .48*oxide.y);
  float scratch = smoothstep(.75,.97,score.x) * (.25 + .75*mottle.y)
                + smoothstep(.81,.98,mill.y) * grit.y;
  float albedo = .16 + .31*oxide.x + .23*mottle.y + .22*mill.x + .23*grit.x
               + .33*fleck.x + .27*worn + .49*scratch;
  float chip = smoothstep(.52,.94, .45*fleck.y + .32*grit.y + .23*mill.y);
  return vec3(albedo, chip, scratch);
}

#ifdef TESSERACT
// On a box face the middle clearance is the distance to its closest edge.
float rimDistance(vec3 d) {
  return max(min(d.x,d.y),min(max(d.x,d.y),d.z));
}

// Trace the entrance and return reflections of three silvered edges
// through one continuous pane. All depths share the same local ray.
vec3 glassCore(vec3 p, vec3 n, vec3 rd, float px) {
  vec3 inv = (step(vec3(0.),rd)*2.-1.) / max(abs(rd),vec3(1e-6));
  vec3 c = vec3(.007,.009,.014);
  for (int k = 0; k < 3; ++k) {
    float h = .205 + .119*float(k);
    vec3 a = -p*inv - h*abs(inv), b = -p*inv + h*abs(inv);
    float front = max(a.x,max(a.y,a.z)), back = min(b.x,min(b.y,b.z));
    if (back <= front) continue;
    vec3 q = p + front*rd;
    float d = rimDistance(h-abs(q));
    float farEdge = rimDistance(h-abs(p+back*rd));
    float line = .0014 + .49*px;
    float run = q.x + q.z + .64*q.y;
    float travel = .5 + .5*sin(run*6. - 1.45*uDrift + float(k)*1.7);
    if (k == 0) {
      vec3 finish = graphite(vec2(q.x+q.z,q.y));
      float belt = abs(q.y-.016);
      c += silver*(.029+.16*falloff((q.y-.18)*14.))*finish.x;
      c += (red+.36*silver)*falloff(belt/line) + red*.48*falloff(belt*68.);
    }
    float metal = (.15+.46*travel)*falloff(d/line);
    float redLip = falloff((d-.016)/line) + .22*falloff((d-.016)*37.);
    float shadow = .65*falloff((d-.033)*62.);
    c *= 1.-shadow;
    c += silver*metal + red*(.31+.46*travel)*redLip;
    c += vec3(.34,.094,.096)*falloff(farEdge/line)*smoothstep(.01,.14,back-front);
  }
  float edge = rimDistance(uExtent[core]-abs(p));
  vec3 r = reflect(rd,n);
  float x = r.x*n.z-r.z*n.x + .28*r.y;
  float window = falloff((abs(x)-.72)*8.)*falloff((r.y-.24)*6.);
  float strip = falloff((abs(x)-.64)*54.);
  float glint = .6*falloff(edge/(.002+.46*px)) + .17*falloff((edge-.018)*270.);
  return c*(.44+.56*smoothstep(.0,.055,edge))
    + silver*(glint + .14*window + .058*strip)
    + red*(.29*falloff(edge*29.) + .15*falloff((p.y+.51)*17.));
}
#endif

vec3 portrait(vec2 uv, vec3 n, float edge, float px, vec3 wear, vec3 p) {
#ifdef TESSERACT
  if (!uLive) {
    // Smoked glass. The high window and the narrow flag sweep with
    // the reflection vector rather than sticking to the panel.
    vec3 eye = uView.x*vec3(0.,-uView.z,uView.w);
    vec3 incident = normalize(p-local(eye-uBody[core].xyz,uSpin[core]));
    vec3 r = reflect(incident,n);
    float x = r.x*n.z-r.z*n.x;
    float card = falloff((abs(x)-.71)*11.)*falloff((r.y-.34)*8.);
    float strip = falloff((abs(x+.17*r.y)-.655)*67.);
    float glass = .026 + .135*card + .062*strip + .014*wear.x;
    float silvering = .43*falloff(edge/(.001+.55*px));
    float glow = .125*falloff((uv.y-.99)*12.) + .055*falloff(edge*37.);
    return silver*(glass+silvering) + red*glow;
  }
  vec3 rgb = textureLod(uPlate, ((uv-.5)/uCrop+.5)*uXf.xy+uXf.zw, 0.).rgb;
#else
  // Adjacent sides read "now", half a beat ago and one beat ago.
  vec3 rgb;
  if (uLive) {
    vec2 st = ((uv-.5)/uCrop + .5) * uXf.xy + uXf.zw;
    if (abs(n.x) > .5) rgb = textureLod(uPlate, st, 0.).rgb;
    else rgb = textureLod(uFilm, vec3(st, n.z < -.5 ? uTaps.y : uTaps.x), 0.).rgb;
  } else {
    vec2 crop = (uv-.5)*vec2(.913,.97) + vec2(.506,.498);
    crop.x = .5*(crop.x + abs(n.z));
    float lod = log2(max(1., px * float(textureSize(uPlate, 0).y) * .86));
    rgb = textureLod(uPlate, crop, lod).rgb;
  }
#endif
  float light = dot(rgb, vec3(.2126,.7152,.0722));
  float scan = sin(uv.y * 790.) * smoothstep(0., 280., 1./px - 160.);
  float ink = .035 + .895*light + .052*scan*light + .056*(wear.x-1.);
  ink *= mix(.91,1.,abs(n.x)) * (.88 + .12*smoothstep(0.,.07,edge));
  ink += (.39 + .12*wear.y) * falloff(edge / (.001 + .42*px));
  return ink*silver + red * (.075*falloff((uv.y-1.)*8.) + .036*wear.z);
}

vec3 extent(int i) {
#ifdef TESSERACT
  return uExtent[i];
#else
  float h = uBody[i].w, w = i == core ? h : 1.;
  return vec3(w,h,w);
#endif
}

#ifdef RED_SHIFT
vec3 scores(vec3 c, float y, int i, float wear, float px) {
  float lip = .0017+.4*px;
  // Fine horizontal courses at the foot. Only the width of the
  // recessed shadow changes, by roughly one pixel at 720p.
  float pitch = i < 4 ? .021 : .043;
  float course = (y+uExtent[i].y)/pitch;
  if (course > .5 && course < (i < 4 ? 4.5 : 5.5)) {
    float d = (course-floor(course+.5))*pitch;
    float gap = .001+.0022*uStroke;
    c *= .19+.81*smoothstep(gap,gap+px,abs(d));
    c += wear*(.052*silver+.035*red)*falloff((d-gap-.002)/lip);
  }
  return c;
}
#endif

#ifdef TESSERACT
vec3 machined(vec3 c, vec3 p, vec3 n, int i, vec3 wear, float px) {
  vec3 eye = uView.x*vec3(0.,-uView.z,uView.w);
  vec3 rd = normalize(p-local(eye-uBody[i].xyz,uSpin[i]));
  vec3 gap = uExtent[i]-abs(p);
  float edge = rimDistance(gap);
  float exposed = max(uOpen,1.-smoothstep(.003,.03,rimDistance(1.-abs(p+uRest[i]))));
  float radius = .016+.009*wear.y;
  vec3 lip = (1.-smoothstep(vec3(0.),vec3(radius),gap))*(1.-abs(n));
  vec3 normal = normalize(n + sign(p)*lip*exposed);
  vec3 r = reflect(rd,normal);
  vec3 axis = local(vec3(1.,0.,0.),uSpin[i]);
  float flag = dot(r,axis) - .26*r.y + .12*p.y;
  float card = falloff((abs(flag)-.84)*12.)*falloff((r.y-.16)*3.);
  float skim = .5+.5*sin(8.*flag+1.7*r.y + .63*uDrift);
  float satin = .022+.16*card+.052*skim;
  float edgeLight = (.14+.43*skim+.4*card)*exposed;
  float polish = falloff((edge-.008)/(.002+.34*px));
  float joint = smoothstep(0.,.042,edge);
  c *= .54+.46*joint;
  c += silver*(satin*joint*(.39*wear.x+.58*wear.y+.54*wear.z)
    + edgeLight*polish*(.39+.56*wear.y+.16*wear.x));

  // Upper and lower rails shade the cavity as they slide past the core.
  vec3 toCore = local(uBody[core].xyz-uBody[i].xyz,uSpin[i])-p;
  float inward = max(0.,dot(normal,normalize(toCore)));
  float bounce = inward*falloff((length(toCore)-.68)*1.72);
  float shade = 1.-.55*bounce;
  float wave = abs(p.y+uRest[i].y-.08) - .07 - .13*uBass;
  float reflection = falloff(wave*26.)*(.38+.62*skim);
  c *= mix(1.,shade,uOpen);
  c += red * wear.x * (uOpen*(.28*bounce + .18*inward*polish)
    + (1.-uOpen)*(.11*reflection+.065*falloff(wave*7.)));
  return c;
}
#endif

vec3 surface(vec3 p, vec3 n, int i, float px) {
  vec3 halfSize = extent(i);
  float h = halfSize.y, w = abs(n.x)>.5 ? halfSize.z : halfSize.x;
  vec2 st = vec2(n.z*p.x - n.x*p.z, p.y);
  if (abs(n.y) > .5) {
    vec2 uv = p.xz / halfSize.xz;
    float edge = 1. - max(abs(uv.x),abs(uv.y));
    vec3 wear = graphite(p.xz);
    float level = .17 + .54*falloff((uv.x+.54)*4.) + .32*falloff((uv.y-.52)*5.);
    level *= (.22 + .78*falloff((uv.x-uv.y+.65)*1.7));
    level += .3*falloff(edge*16. / (i == core ? 1. : uCutWidth)) + .3*wear.z;
    float bounce = level * (.68*wear.x+.35*wear.y) * (.96+.23*uSpark);
    vec3 c = .018 * silver * wear.x + uOpen * (red * bounce + vec3(.28,.14,.11)*max(0.,bounce-.59));
#ifdef TESSERACT
    if (!uMono && i != core) c = machined(c,p,n,i,wear,px);
#endif
    return c;
  }
  vec2 rim = vec2(w,h)-abs(st);
  float edge = max(0.,min(rim.x, rim.y));
#ifdef TESSERACT
  vec3 rest = uRest[i];
  float tangent = n.z*rest.x - n.x*rest.z;
  vec2 uv = st + vec2(tangent+n.z*2.,rest.y);
  st.x += tangent;
#else
  const float level[5] = float[5](.785, .325, -.17, -.71, 0.);
  vec2 uv = st + vec2(n.z*2.,level[i]);
#endif
  vec3 wear = graphite(uv);
  if (i == core) return portrait(.5 + st*vec2(.5,-.5)/w, n, edge, px, wear, p);

  // A softbox skims the upper edge. The wider feather catches worn corners.
  float key = falloff((st.x - (.27 + .26*n.z) + .24*(1.-uv.y))*1.72);
  float sheen = key * falloff((uv.y - .88)*2.7) * (.18 + .08*abs(n.x));
  float top = smoothstep(.12,1.,uv.y);
  float side = .029 + .042*top + .015*abs(n.x) + sheen;
  float chips = wear.y*wear.y * (.06 + .19*top + .17*key);
  float polished = .17 + .65*top + .43*wear.y + .41*wear.z;
  float bevel = falloff(rim.x/(.0019+.46*px)) * polished;
#ifdef TESSERACT
  // Keep the closed vertical joints dark. Only a separating edge catches light.
  float outer = smoothstep(.966,.998,abs(st.x));
  bevel *= max(.13+.67*uOpen, outer);
  float crown = abs(rest.y) > .7 ? sign(rest.y)*p.y : -1.;
#else
  float crown = i == 0 ? p.y : (i == 3 ? -p.y : -1.);
#endif
  if (crown > 0.) bevel += falloff(rim.y/(.0018+.4*px)) * polished;
  float groove = smoothstep(.0007, .0028+.28*px, rim.y);
  float lip = .088*falloff((rim.y-.005)/(.001+.26*px)) * max(0.,sign(p.y));
  vec3 c = silver * ((side*wear.x + chips)*groove + bevel + lip);
#ifdef TESSERACT
  if (i >= 2 && i < 12) {
    float d = abs(uv.y-.08);
#else
  if (i == 1 || i == 2) {
    float d = h + (i == 1 ? p.y : -p.y);
#endif
    float white = 1.-smoothstep(.0014,.0028+.6*px,d);
    float flare = .38*falloff(d*100. / uCutWidth) + .14*falloff(d*14.)*wear.x;
    float spark = .92 + .19*uSpark + .2*falloff(rim.x*9.);
    c += (1.-uOpen) * spark * (red*(white+flare) + vec3(.45,.29,.31)*white);
  }
  float cut = falloff(rim.y*64. / uCutWidth) * (.47 + .25*wear.y) + .083*falloff(rim.y*6.);
  c += red * uOpen * (cut + .082*falloff(rim.x*8. / mix(1.,uCutWidth,.3))) * wear.x;
#ifdef TESSERACT
  if (!uMono) c = machined(c,p,n,i,wear,px);
#endif
#ifdef RED_SHIFT
  if (i >= 2 && i <= 5 && ((i&1)==0 ? n.z : -n.x) > .5) {
    vec3 scored = scores(c,st.y,i,wear.x,px);
    c = mix(c,scored,smoothstep(.4,.95,uOpen));
  }
#endif
  return c;
}

// Floating graphite shavings. Grid space moves with the cloud, so no
// particle pops when its path crosses a cell boundary.
float dust(vec2 p, float grid, float depth) {
  float zoom = 1. + depth*uOpen;
  vec2 q = (p/zoom - uDrift*depth*vec2(.019,.027))*grid;
  vec2 cell = floor(q);
  vec2 seed = grain(cell + .5);
  vec2 r = fract(q) - .15 - .7*seed;
  vec2 scatter = grain(cell.yx + vec2(41.5,12.5));
  r.y += r.x*(scatter.x-.5)*1.42;
  r.x *= .51 + .68*scatter.x;
  float px = grid / (zoom*uRes.y);
  float d = length(r);
  float size = px*.39 + (.017+.018*depth)*scatter.y;
  float cover = 1. - smoothstep(max(0.,size-.45*px),size+.42*px,d);
  return cover*(.15+.72*scatter.y)*smoothstep(.49,.97,seed.x);
}

#ifdef TESSERACT
// Camera-space sheets move through the actual gaps between the plates.
vec3 shavings(vec2 q, float hitT, float depth, float grid, float speed) {
  float t = uView.x-depth;
  if (t >= hitT) return vec3(0.);
  vec2 p = q*t;
  float time = uDrift*speed;
  float flow = p.y-.045 + .21*abs(p.x);
  vec2 curl = vec2(sin(3.*p.y-.61*time),cos(2.2*p.x+.4*time));
  vec2 uv = (p + (.062+.019*uBass)*curl - vec2(.073,.123)*time)*grid;
  vec2 cell = floor(uv);
  vec2 seed = grain(cell+.5);
  vec2 spec = grain(cell.yx+vec2(17.5,89.5));
  vec2 v = fract(uv) - .2 - .6*seed;
  v.x -= v.y*(.5+.68*(spec.y-.5));
  v.y *= .53+.61*spec.y;
  float pixel = grid*t/(uView.y*min(uRes.y,uRes.x*.93));
  float size = (.0009+.0041*spec.x*spec.x)*grid*(1.+.21*uBass) + .4*pixel;
  float d = length(v);
  float coreLight = 1.-smoothstep(max(0.,size-.56*pixel),size+.63*pixel,d);
  float halo = .14*falloff(d/(size*1.8))*(1.-smoothstep(.1,.18,d));
  float bright = smoothstep(.56,.94,seed.y)*(.32+.8*spec.x);
  float hot = falloff(flow*6.) + .43*falloff((length(p)-.88)*3.);
  float glint = .65+.35*sin(time*2.9+seed.x*19.);
  vec3 metal = mix(silver,vec3(1.,.17,.085),smoothstep(.25,.8,spec.y+.35*hot));
  return metal*(coreLight+halo)*bright*(.78+hot+.35*uSpark)*glint;
}
#endif

vec3 chamber(vec2 p) {
  float ray = p.y - p.x*.525 + .032;
  vec2 mist = grain(23.*vec2(p.x,ray) - .18*uDrift);
  float band = falloff((ray+.064*(mist.x-.5))*9.);
  float streak = p.y - .068 + .156*abs(p.x);
  float beam = .12*falloff(streak*197.) + .055*falloff(streak*25.);
  float haze = .017*band*(.54+.78*mist.y) + .003;
  float smoke = .08 * falloff((length(p)-.46)*6.) + .11*falloff((p.y+.06)*5.);
  float motes = dust(p,78.,.14) + dust(p+1.72,43.,.32);
  vec3 lum = mix(silver, vec3(1.,.42,.33), uOpen);
  vec3 c = silver*haze + red * mix(beam*falloff((abs(p.x)-.37)*6.), smoke*(.48+.64*mist.y), uOpen);
  return c + uDust * lum * motes * (.074 + band*.78 + .56*uOpen);
}

struct Hit { float t; int id; vec3 point; vec3 normal; };

void intersectBox(inout Hit hit, int id, vec3 ro, vec3 rd, vec3 inv, vec3 halfSize) {
  vec3 e = abs(inv)*halfSize;
  vec3 a = -ro*inv - e, b = -ro*inv + e;
  float nearT = max(a.x,max(a.y,a.z));
  if (nearT > 0. && nearT < hit.t && nearT <= min(b.x,min(b.y,b.z))) {
    hit = Hit(nearT,id,ro+rd*nearT,-sign(rd)*step(vec3(nearT),a));
  }
}

void main() {
  vec2 screen = (gl_FragCoord.xy - .5*uRes) / min(uRes.y, uRes.x*.93);
  vec2 q = (screen + vec2(0.,.032+.014*uOpen)) / uView.y;
  vec3 origin = uView.x * vec3(0.,-uView.z,uView.w);
  vec3 ray = vec3(q.x, uView.z + uView.w*q.y, -uView.w + uView.z*q.y);
  Hit hit = Hit(100.,-1,vec3(0.),vec3(0.));
  for (int i = 0; i <= core; ++i) {
    vec3 ro = local(origin-uBody[i].xyz,uSpin[i]);
    vec3 rd = local(ray,uSpin[i]);
    vec3 inv = (step(vec3(0.),rd)*2.-1.) / max(abs(rd),vec3(1e-6));
    intersectBox(hit,i,ro,rd,inv,extent(i));
  }
  float px = hit.t/(uView.y*min(uRes.y,uRes.x*.93));
  vec3 c;
#ifdef TESSERACT
  if (hit.id == core && !uLive && !uMono)
    c = glassCore(hit.point,hit.normal,normalize(local(ray,uSpin[core])),px);
  else
#endif
    c = hit.id < 0 ? chamber(screen) : surface(hit.point,hit.normal,hit.id,px);
#ifdef TESSERACT
  if (uMono) {
    // Separate the cutting light from the steel. Keep its fine white
    // centre bright while letting the broader reflected light fall off.
    float steel = dot(c.gb, vec2(.72,.28));
    float cut = max(0., c.r-steel);
    float level = steel + cut * (.29 + .26*smoothstep(.40,1.35,cut));
    c = level * mix(vec3(.948,.976,1.),vec3(1.),smoothstep(.26,.81,level));
  } else if (uDust > 0.) {
    vec3 motes = shavings(q,hit.t,-.45,11.,.4)
               + shavings(q,hit.t,1.16,8.,.73)
               + shavings(q,hit.t,2.42,5.8,1.22);
    c += uDust * (hit.id == core && uLive ? .32 : 1.88) * motes;
  }
#else
  if (hit.t > 2.55) {
    float mote = dust(screen-.75,18.,.71);
    float proximity = falloff((screen.y-.055+.14*abs(screen.x))*19.);
    c += uDust * mote * (.038+.23*proximity+.48*uOpen) * mix(silver,red,max(proximity,uOpen));
  }
#endif
  outColor = vec4(max(c,vec3(0.)),1.);
}
