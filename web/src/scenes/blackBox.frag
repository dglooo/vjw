#version 300 es
// Black Box · original VeeJay Wizard. Shared optics and graphite finish.
precision highp float;
#ifdef TESSERACT
const int core = TESSERACT;
uniform vec3 uExtent[core+1], uRest[core+1];
uniform bool uMono;
uniform float uCutWidth;
#if TESSERACT == 16
#define SHUTTERS
uniform float uStroke;
uniform vec4 uHinge, uLeaf;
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

#ifdef SHUTTERS
// The upper rails run behind the top crop. Set their V just below it.
float sill(int i) { return uExtent[i].y - (i < 4 ? .184 : .012); }
float toHinge(vec2 p) { return uHinge.z*uLeaf.x - dot(uHinge.zw,p); }

vec3 scores(vec3 c, vec2 st, int i, float wear, float px) {
  vec2 p = vec2(abs(st.x),sill(i)-st.y);
  float q = toHinge(p);
  float lip = .0017+.4*px;
  if (min(q,p.y) > -.007) {
    float edge = min(p.y,q);
    if (edge >= -.0001) {
      // Softbox reflected by the tilted front, registered to the steel.
      float side = sign(st.x)*((i&1)==0 ? 1. : -1.);
      float card = falloff((q-.08+.06*side)*12.);
      c += silver * (.034+.124*card)*wear*uHinge.y;
      // The exposed, ground edge catches a sliver of the high window.
      float glint = falloff((min(p.x,p.y)-.003)/lip);
      c += (.31*silver+.23*red)*glint*wear*uHinge.y;
      edge = min(edge,p.x);
    }
    float line = falloff(edge/lip);
    c = c*(1.-.69*line) + red*wear*(.23*line+.13*falloff(edge*112./uCutWidth));
    c += silver*.16*wear*falloff((edge-.004)/lip);
  }
  // Fine horizontal courses at the foot. Only the width of the
  // recessed shadow changes, by roughly one pixel at 720p.
  float pitch = i < 4 ? .021 : .043;
  float course = (st.y+uExtent[i].y)/pitch;
  if (course > .5 && course < (i < 4 ? 4.5 : 5.5)) {
    float d = (course-floor(course+.5))*pitch;
    float gap = .001+.0022*uStroke;
    c *= .19+.81*smoothstep(gap,gap+px,abs(d));
    c += wear*(.052*silver+.035*red)*falloff((d-gap-.002)/lip);
  }
  return c;
}
#endif

vec3 surface(vec3 p, vec3 n, int i, float px) {
#ifdef SHUTTERS
  if (i == core+1) {
    // Recess walls catch the bounce from the cut. The back stays dark.
    float light = (1.-abs(n.z)) * falloff(p.z*21.);
    return (.022*silver + red*(.036+.24*light))*graphite(p.xy).x;
  }
  if (i == core+2) {
    vec3 wear = graphite(p.xy);
    float edge = falloff((p.z+.002)/(.0016+.39*px));
    float bounce = .115+.32*falloff(p.z*54./sqrt(uCutWidth))+.09*wear.y;
    return wear.x*(silver*(.026+.58*edge)+red*(bounce+.17*edge));
  }
#endif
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
    return .018 * silver * wear.x + uOpen * (red * bounce + vec3(.28,.14,.11)*max(0.,bounce-.59));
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
#ifdef SHUTTERS
  if (i >= 2 && i <= 5 && ((i&1)==0 ? n.z : -n.x) > .5) {
    vec3 scored = scores(c,vec2(st.x-tangent,st.y),i,wear.x,px);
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

#ifdef SHUTTERS
// Inverse rotation around the diagonal through the upper outside
// corner and the bottom of the V. q is signed distance to that axis.
vec3 unhinge(vec3 p, float q) {
  return vec3(p.xy+uHinge.zw*((1.-uHinge.x)*q-uHinge.y*p.z),
              uHinge.x*p.z-uHinge.y*q);
}

// Clip against three side planes and the two skins of a tapered prism.
// All distances are relative to the plane of the original rail end.
void shutter(inout Hit hit, int i, float t, vec2 p, vec3 rd, float side) {
  p.x *= side;
  rd.x *= side;
  vec3 o = unhinge(vec3(p,0.),toHinge(p));
  vec3 d = unhinge(rd,-dot(uHinge.zw,rd.xy));
  vec3 edges = vec3(o.xy+o.z*uLeaf.w,toHinge(o.xy));
  vec3 slope = vec3(d.xy+d.z*uLeaf.w,-dot(uHinge.zw,d.xy));
  vec3 times = -edges*(step(vec3(0.),slope)*2.-1.)/max(abs(slope),vec3(1e-6));
  vec3 entry = mix(vec3(-100.),times,step(vec3(0.),slope));
  vec3 exitT = mix(times,vec3(100.),step(vec3(0.),slope));
  vec2 skin = (vec2(0.,-uLeaf.z)-o.z)*(step(0.,d.z)*2.-1.)/max(abs(d.z),1e-6);
  float a = max(min(skin.x,skin.y),max(entry.x,max(entry.y,entry.z)));
  float b = min(max(skin.x,skin.y),min(exitT.x,min(exitT.y,exitT.z)));
  if (a > b || t+a >= hit.t) return;
  vec3 r = o+a*d;
  if (a == skin.x) {
    // Shade the original coordinates so scratches follow the flap.
    vec2 st = vec2(r.x*side,sill(i)-r.y);
    if ((i&1)==0) hit = Hit(t+a,i,vec3(st,uExtent[i].z),vec3(0.,0.,1.));
    else hit = Hit(t+a,i,vec3(-uExtent[i].x,st.yx),vec3(-1.,0.,0.));
  } else {
    hit = Hit(t+a,core+2,r,vec3(0.));
  }
}

// Facing coordinates, with y measured down from the top of the cut.
// Trace the silhouette even when a raised tip overhangs the rail.
void shutters(inout Hit hit, int i, vec3 ro, vec3 rd) {
  bool left = (i&1)==0;
  if (!left) {
    ro = vec3(ro.zy,-ro.x);
    rd = vec3(rd.zy,-rd.x);
  }
  float depth = left ? uExtent[i].z : uExtent[i].x;
  float t = (depth-ro.z)/rd.z;
  vec2 p = ro.xy+t*rd.xy;
  p.y = sill(i)-p.y;
  rd.y *= -1.;
  float reach = uHinge.y*uHinge.z*uLeaf.x;
  vec2 pad = abs(rd.xy/rd.z)*reach;
  if (abs(p.x) > uLeaf.x+pad.x || p.y < -pad.y || p.y > uLeaf.y+pad.y) return;

  if (hit.id==i && (left ? hit.normal.z : -hit.normal.x) > .5 &&
      p.y >= 0. && toHinge(abs(p)) >= 0.) {
    // The aperture continues into a hollow V. Pick the first wall
    // the ray reaches, or its graphite back if neither is visible.
    vec2 axis = uHinge.zw;
    vec3 dist = vec3(toHinge(p),toHinge(vec2(-p.x,p.y)),p.y);
    vec3 rate = vec3(dot(axis,rd.xy),dot(axis,vec2(-rd.x,rd.y)),-rd.y);
    vec3 exits = dist/max(rate,vec3(1e-6));
    float back = -4.*uLeaf.z/rd.z;
    float wall = min(back,min(exits.x,min(exits.y,exits.z)));
    hit = Hit(t+wall,core+1,vec3(p,0.)+wall*rd,vec3(0.,0.,step(back,wall)));
  }
  shutter(hit,i,t,p,rd,-1.);
  shutter(hit,i,t,p,rd,1.);
}
#endif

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
#ifdef SHUTTERS
    if (i >= 2 && i <= 5 && uStroke > 0.) shutters(hit,i,ro,rd);
#endif
  }
  float px = hit.t/(uView.y*min(uRes.y,uRes.x*.93));
  vec3 c = hit.id < 0 ? chamber(screen) : surface(hit.point,hit.normal,hit.id,px);
#ifdef TESSERACT
  if (uMono) {
    // Separate the cutting light from the steel. Keep its fine white
    // centre bright while letting the broader reflected light fall off.
    float steel = dot(c.gb, vec2(.72,.28));
    float cut = max(0., c.r-steel);
    float level = steel + cut * (.29 + .26*smoothstep(.40,1.35,cut));
    c = level * mix(vec3(.948,.976,1.),vec3(1.),smoothstep(.26,.81,level));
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
