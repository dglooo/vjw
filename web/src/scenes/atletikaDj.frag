#version 300 es
// АТЛЕТИКА ЗВУКА · original VeeJay Wizard brushed print and magnetic corona.
precision highp float;
uniform sampler2D uInk, uNoise, uCamera, uMask, uField;
uniform vec2 uRes, uWidths;
uniform vec4 uRows, uFit;
uniform float uTime, uReveal, uBass, uHats, uFlare, uBolts, uEdge, uBrightness;
uniform bool uPlasma, uTesla, uCrossing, uMonoThrough, uStorm3d;
uniform float uVoltage, uThrough, uMantle;
out vec4 color;
#ifdef VOLT
// DJ Тесла 2 (teslaField.ts): the same poster, lit by its own current.
uniform vec4 uTouch[2]; // where a strike stands on the person, how strong
uniform vec4 uLamp[2*VOLT]; // both ends of a straight piece of the current: x, y in its plane, how much light it throws, its colour
uniform vec4 uHit[HITS]; // where it struck, seconds since, how hard
uniform float uCharge;
vec3 gLamp, gAir; // the light that falls on this place, and the air that glows there
vec2 gAim; // where it comes from
/** Four taps round off the squares of a small mip. */
vec4 soft(vec2 uv, float level) {
  vec2 d = .5*exp2(level)/uRes;
  return .25*(textureLod(uField,uv+d,level)+textureLod(uField,uv-d,level)+textureLod(uField,uv+vec2(d.x,-d.y),level)+textureLod(uField,uv+vec2(-d.x,d.y),level));
}
vec3 tint(vec4 f) { return vec3(.02,.13,1.42)*f.r + vec3(.02,.66,1.36)*f.g + vec3(1.55,1.75,2.1)*f.b + vec3(2.3,.06,.012)*f.a; }
// The air is never white, and deeper blue than the current.
vec3 halo(vec4 f) { return vec3(.02,.13,1.42)*(f.r+.75*f.b) + vec3(.012,.4,1.32)*(f.g+.35*f.b) + vec3(.13,.15,.18)*f.b + vec3(2.3,.06,.012)*f.a; }
/** The light of a strike rises once and only falls, whatever its channel does (three/volt/strike.ts). */
void lamps(vec2 at) {
  gLamp = gAir = vec3(0.);
  gAim = vec2(0.);
  for (int j=0; j<VOLT; j++) {
    vec4 a = uLamp[2*j];
    if (a.z <= 0.) break;
    vec2 d = uLamp[2*j+1].xy-a.xy, to = a.xy+d*clamp(dot(at-a.xy,d)/max(dot(d,d),1e-5),0.,1.)-at;
    float r = dot(to,to), near = a.z/(1.+9.*r);
    gLamp += near*mix(vec3(.3,.46,1.05),vec3(.2,.62,1.02),a.w);
    gAir += a.z*(.014/(r+.02)+.02/(1.+3.*r))*mix(vec3(.01,.06,.6),vec3(.008,.2,.56),a.w);
    gAim += near*to/(sqrt(r)+.03)*vec2(1.,-1.);
  }
  gAim /= length(gAim)+.04;
  gLamp *= 1.5/(1.+1.2*gLamp.b); // the steel keeps its scratches
}
float sum(vec4 f) { return dot(f,vec4(.55,.75,1.3,.2)); }
#endif

vec2 grain(vec2 p) { return textureLod(uNoise, (p+.5)/256., 0.).rg; }

vec2 cloud(vec2 p) {
  vec2 f = fract(p);
  return grain(floor(p) + f*f*(3.-2.*f)) - .5;
}

vec3 steel(vec2 uv, float bevel) {
  // The lapping marks and pitting stay attached to the stock. A long strip
  // light rakes across them independently of both moving baselines.
  vec2 q = uv * vec2(1680., 291.);
  float sweep = q.x * .018 - q.y * .026 + uTime * 2.5;
  vec2 broad = grain(q * vec2(.014, .021));
  vec2 brush = grain(q * vec2(.021, 1.2));
  vec2 fine = grain(q * vec2(.064, 2.1));
  vec2 pits = grain(q * .64);
  float band = .5 + .5*sin(sweep + 1.6*broad.x + .82*sin(q.x*.042 - uTime*1.7));
  float v = .605 + .324*band + .15*(broad.y-.5);
  v += .32*(brush.x-.5) + .24*(fine.x-.5) + .16*(pits.x-.5);
  v += .28 * smoothstep(.72,.93,brush.y) - .25 * smoothstep(.76,.96,fine.y);
  float wear = .51*pits.y + .26*grain(q*.168).x + .23*broad.y;
  v *= 1. - .97*smoothstep(.722, .827, wear);
  v *= 1. - .78*smoothstep(.855, .954, pits.x);
  return v*vec3(.976,.99,1.) + bevel*.46;
}

vec3 neon(vec2 uv, float height) {
  float phase = .094*sin(uTime*3.) + .09*uHats;
  float ribs = 22.*uv.y + phase;
  float d = abs(fract(ribs)-.5);
  float aa = smoothstep(1.95,4.,height*uRes.y/22.);
  float hot = mix(.32, exp(-36.*d*d), aa);
  float core = mix(.105, exp(-254.*d*d), aa);
  vec2 glints = grain(vec2(uv.x*616. - uTime*30.,floor(ribs)*11.));
  float wave = .5+.5*cos(uv.x*21. - uTime*4. + uv.y*2.5);
  vec3 c = vec3(.293,.001,.004) + vec3(1.16,.025,.017)*hot;
  c += core * (.31+.6*wave+.59*glints.x) * vec3(.97,.31,.17);
  c += vec3(.47,.45,.34) * hot * smoothstep(.71,.95,glints.y);
  return c;
}

// Twist a flux surface in place. The pole pairs below share field lines,
// so the filaments fan out from each footpoint and converge at the next.
vec2 eddy(vec2 p, vec2 center, float turn) {
  vec2 r = p-center;
  float a = turn * exp(-dot(r,r)*81.);
  return center + mat2(cos(a),sin(a),-sin(a),cos(a))*r;
}

vec2 pairPhase(vec2 a, vec2 b) { return vec2(dot(a,b), a.x*b.y-a.y*b.x); }
vec2 product(vec2 a, vec2 b) { return vec2(a.x*b.x-a.y*b.y, a.x*b.y+a.y*b.x); }

vec3 plasma(vec2 p) {
  float t = uTime * .64;
  vec2 flow = vec2(.38,-.63)*t;
  vec2 q = p + (.043+.024*uBass)*cloud(p*8. + flow);
  q += .016*cloud(p*31. - flow*1.7) + .0057*cloud(p*86. + flow*3.);
  q = eddy(q,vec2(-.254,.397), 1.32 + .64*sin(t));
  q = eddy(q,vec2(.197,.363), -1.67 + .55*cos(t));
  q = eddy(q,vec2(-.028,.15), .91 + .75*cos(1.32*t));
  q = eddy(q*1.84,vec2(.105,.429), -1.62 + .85*sin(1.4*t))/1.84;
  q = eddy(q*2.33,vec2(-.184,.857), 1.39 + .62*cos(.96*t))/2.33;
  q += .0029*cloud(q*221. - flow*5.);

  vec2 a = q-vec2(.044*cos(t),.151+.036*sin(t));
  vec2 b = q-vec2(-.024,.417+.027*cos(t));
  vec2 c = q-vec2(-.19,.361+.041*cos(t));
  vec2 d = q-vec2(-.442,.451+.044*sin(t));
  vec2 e = q-vec2(.268,.302+.036*sin(t));
  vec2 f = q-vec2(.456,.469+.026*cos(t));
  vec2 g = q-vec2(-.142,.226+.047*sin(t));
  vec2 h = q-vec2(.137,.263+.032*cos(t));
  vec2 flux = product(product(pairPhase(a,b), pairPhase(g,h)), product(pairPhase(c,d), pairPhase(e,f)));
  float angle = atan(flux.y, flux.x+1e-10);
  float path = q.y*14. + q.x*8. + t + .64*cloud(p*38.+flow).y;
  float pole = min(min(dot(a,a),dot(b,b)), min(min(dot(c,c),dot(d,d)),min(dot(e,e),dot(f,f))));
  pole = min(pole, min(dot(g,g),dot(h,h)));
  float foot = .00082/(pole+.00082);
  // One turn is exactly one period of the repeating texture.
  float uv = angle * 40.743665;
  vec2 filaments = grain(vec2(uv + .86*sin(path),path*.76));
  vec2 hair = grain(vec2(uv*2. + 1.4*cos(path),path*2.35));
  float storm = cloud(p*73. - flow*3.).x + .65*cloud(q*178.+flow*7.).y;
  float fan = .355 + .31*cos(angle*4. + t) + .22*sin(angle*7. - t*1.4) + .22*cos(2.*angle - path);
  float nest = abs(cloud(q*57. + flow).x + .32*storm);
  float filigree = 1.-smoothstep(.016,.072,nest);
  float threads = smoothstep(.52,.94,filaments.x) + .64*smoothstep(.62,.956,hair.y);
  float strand = mix(threads, .35, smoothstep(.095,.63,foot));
  float heat = (.19 + .16*storm + .243*filaments.y + 1.02*strand) * max(.07,.18 + .87*fan);
  heat += .165*filigree*(.3+.76*hair.x);
  heat += foot*(.62+.53*filaments.x) + .20*smoothstep(.21,.82,storm);
  heat = max(.015, heat);
  vec3 fire = vec3(1.79*heat, .61*heat*heat, .178*pow(heat,4.));
  return fire * uBrightness;
}

float matte(vec2 uv) {
  return smoothstep(.34,.68, textureLod(uMask,uv,0.).r);
}

float luma(vec2 uv) {
  return dot(textureLod(uCamera,uv,0.).rgb, vec3(.25,.64,.11));
}

vec3 mono(vec2 uv) {
  vec2 d = uFit.xy * .00196;
  float c = luma(uv);
  float soft = .25*(luma(uv+d) + luma(uv-d) + luma(uv+vec2(d.x,-d.y)) + luma(uv+vec2(-d.x,d.y)));
  float contrast = smoothstep(.058,.918,c) * .84 + .19*c;
  return vec3(max(0.,contrast + 1.33*(c-soft)));
}

// The two shoulders catch first. Lift the ripples with the hot gas, even
// when the front itself is receding. Positive distance is the solar side.
vec2 fireline(vec2 p) {
  float s = uMantle;
  float envelope = smoothstep(0.,.15,s)*(1.-smoothstep(.857,1.,s));
  float height = .61 - .674*s + .18*exp(-15.*s);
  float wings = .14*smoothstep(.024,.265,abs(p.x))*(1.-smoothstep(.26,.76,s));
  vec2 q = p*vec2(1.,.61) + vec2(.074,.29)*uTime;
  vec2 gust = cloud(q*7.3);
  q += .084*gust;
  vec2 curl = cloud(q*23.);
  q += .026*curl;
  float ripple = .112*gust.y + .056*curl.x + .024*cloud(q*74.).y + .009*cloud(q*193.).x;
  float distanceToFire = p.y - height + envelope*(wings+ripple);
  return vec2(distanceToFire,envelope*uBrightness*(1.+.68*curl.y));
}

vec3 performer(vec2 p, vec3 bg, float strike, out vec4 subject) {
  subject = vec4(0.);
  vec2 uv = p*uFit.xy + uFit.zw;
  vec2 border = min(uv, 1.-uv);
  if (min(border.x,border.y) <= 0.) return bg;
  float crop = smoothstep(.0,.038,border.x)*smoothstep(0.,.012,border.y);
  float m = matte(uv);
  vec2 front = vec2(-1.,0.);
  float solar = uPlasma ? 1. : 0.;
  float radius = (uPlasma ? .0078 : .00275)*uEdge;
  if (uMantle>0. && uMantle<1.) {
    front = fireline(p);
    solar = smoothstep(-.006,.006,front.x);
    radius = mix(.00275,.0078,smoothstep(-.024,.024,front.x))*uEdge;
  }
  vec2 stepUV = radius * uFit.xy;
  float hi = m, lo = m, inside = m, ambient = 0.;
  const vec2 offsets[8] = vec2[8](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1),
    vec2(.707,.707),vec2(-.707,.707),vec2(.707,-.707),vec2(-.707,-.707));
  for(int i=0; i<8; i++) {
    vec2 d = offsets[i]*stepUV;
    float a = matte(uv+d);
    hi = max(hi,a);
    lo = min(lo,a);
    float b = matte(uv+1.83*d);
    inside = min(inside,b);
    ambient += b*.125;
  }
  float core = smoothstep(.07,.85,hi-lo);
  float wrap = max(0.,m-inside);
  float light = abs(ambient-m);
  vec3 head = bg;
#ifdef VOLT
  // The side that looks to the current catches it, and the print of the shirt with it.
  vec2 way = gAim*uFit.xy;
  float rim = 0., jitter = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+17.3*uTime);
  for(int i=0; i<12; i++) { float r = (float(i)+jitter)/12.; rim += (1.-matte(uv+.13*r*r*way))*(1.-r)*.167; }
#endif
  if (m>0.) {
    vec3 face = solar<1. ? mono(uv) : vec3(0.);
    if (uThrough>0. && solar<1.) {
      float tint = mix(.37,.96,smoothstep(.31,.54,p.y));
      vec3 camera = uMonoThrough ? vec3(luma(uv)) : textureLod(uCamera,uv,0.).rgb;
      face = mix(face,camera,tint*uThrough);
    }
#ifdef VOLT
    float skin = pow(luma(uv),.62);
    face = face*mix(1.,.78,uCharge)+gLamp*(.05+1.7*skin)*(.4+2.8*rim);
#endif
    if (solar>0.) face = mix(face,plasma(p),solar);
    if (front.y>0.) {
      float white = exp(-182.*abs(front.x));
      float gold = exp(-42.*abs(front.x));
      float wake = smoothstep(-.006,.018,front.x)*exp(-17.*max(0.,front.x));
      face *= 1.-vec3(.04,.43,.79)*gold*min(1.,front.y);
      face += front.y*(vec3(2.1,1.61,.86)*white + vec3(1.02,.291,.014)*gold + vec3(.67,.082,.004)*wake);
    }
    head = mix(bg,face,m);
  }
  if (solar>=.5) {
    head = mix(head, vec3(1.,.289,.007), .84*wrap);
    head += vec3(1.42,.439,.018)*light;
    head = mix(head, vec3(1.55,1.22,.87), core);
  } else {
    head += vec3(.813,.854,.91)*(.46*wrap + light);
#ifdef VOLT
    head = mix(head, vec3(.93,.96,1.02)+1.6*gLamp, core);
#else
    head = mix(head, vec3(1.34,1.35,1.38), core);
#endif
  }
  // A channel's exit is hidden by the real matte. Heat only the contact.
#ifdef VOLT
  head += vec3(.7,.95,1.4)*strike*(core+light);
#else
  head += vec3(2.32,1.69,1.39)*strike*(core+light);
#endif
  subject = vec4(head,crop*max(m,core));
  return mix(bg,head,crop*(1.-smoothstep(uRows.x-.006,uRows.x+.04,p.y)));
}

// A bent copy of the actual print edge, including the counters of both As.
float streamer(vec2 q, float level) {
  float edge = textureLod(uInk,vec2(q.x,.005+.49*clamp(q.y,0.,1.)),level+1.18).a;
  edge *= smoothstep(-.004,.004,min(q.y,1.-q.y));
  return 1.-smoothstep(.035,.41,abs(edge-.5));
}

vec3 conductor(vec2 q, float level, float ink, float soft, float bevel, vec3 bg, vec3 arcs, float power) {
  vec2 cut = vec2(940.,224.);
  vec2 pos = q*cut;
  vec2 flow = vec2(-3.8,2.6)*uVoltage;
  vec2 warp = cloud(pos*.059+flow) + .48*cloud(pos*.153-flow*1.35)
            + .22*cloud(pos*.42+flow*2.7);
  float run = .5+.5*cos(20.*q.x-6.3*uVoltage+q.y*3.9+warp.x);
  float tip = streamer(q + warp*11./cut,level);
  float fork = streamer(q - warp.yx*19./cut,level);
  float rim = min(1.,abs(ink-soft)*2.45);
  float charge = min(1.,power);
  float reflection = clamp(.1+.43*run*run+.81*rim+.36*arcs.b,0.,1.);
  vec3 metal = steel(q,bevel)*mix(vec3(1.),vec3(.075,.29,.97),charge*reflection);
  vec3 c = mix(bg,metal+min(arcs,vec3(1.45))*.68,ink);
  c += vec3(.026,.19,.86)*rim*power*(.48+.82*run);
  c += vec3(.17,.59,1.92)*power*(.34+.66*run)*(tip+.61*fork);
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  uv.y = 1.-uv.y;
  vec2 p = vec2((uv.x-.5)*uRes.x/uRes.y,uv.y);
  float lod = log2(uRes.y/940.);
  vec4 line = textureLod(uField,uv,0.);
  vec4 local = textureLod(uField,uv,lod+1.73);
  vec4 bloom = textureLod(uField,uv,lod+3.61);
  vec4 flare = textureLod(uField,uv,lod+5.23);
  float ignition = smoothstep(.11,.76,uReveal);
  float volts = uBolts*mix(uFit.y>0. ? .032 : .077, 1., ignition)*(1.+.46*uFlare);
  vec4 glow = (1.03*local+.97*bloom+.76*flare)*volts;
  vec2 sparks = (line.zw*vec2(2.36,2.68)*volts + glow.zw)*ignition;
  // Separate blue and white cores survive the MAX blend even where forks meet.
  vec3 blue = mix(vec3(.043,.49,2.22),vec3(.32,.69,1.72),smoothstep(.69,1.,line.y));
  vec3 arcs = (vec3(1.98,2.03,2.09)*line.x + blue*line.y)*volts
            + vec3(.57,.68,.90)*glow.x + vec3(.012,.103,.67)*glow.y;
  if (uTesla) {
    float haze = textureLod(uField,uv,lod+6.38).r;
    float mist = .97 + cloud(p*5.+uTime*.39).x + .54*cloud(p*14.-uTime*.72).y
               + .21*cloud(p*36.+uTime*.51).x;
    float air = mist*(haze+.095*smoothstep(.016,.177,flare.r+.41*haze));
    arcs = vec3(.023,.21,1.37)*line.r*volts + vec3(.34,.57,.92)*min(1.,line.g*volts)
         + vec3(.016,.074,.62)*glow.r + vec3(.18,.35,1.61)*air*volts;
    if (uStorm3d) {
      // A cold sheath around the white leaders, a separate amber return
      // stroke. Keep its heat out of the monochrome print until ignition.
      vec3 ice = vec3(.041,.231,1.69)*line.r + vec3(.018,.86,1.41)*line.g;
      vec3 hot = vec3(2.76,.74,.073)*line.a + vec3(1.16,1.38,.94)*line.a*line.a;
      arcs = (ice + vec3(.11,.24,1.31)*air)*volts + vec3(.014,.094,.78)*glow.r;
      arcs += vec3(.017,.48,.88)*glow.g;
      arcs += ignition*((vec3(1.86,2.07,2.31)*line.b+hot)*volts
            + vec3(.29,.45,.96)*glow.b + vec3(1.37,.253,.019)*glow.a);
    } else if (uCrossing) {
      float cyan = max(0.,line.g-line.r);
      arcs += vec3(-.32,.78,1.) * min(1.,cyan*volts) + vec3(.02,.56,.95)*max(0.,glow.g-glow.r);
      arcs += ignition*(vec3(1.86,1.98,2.25)*line.b*volts + vec3(.42,.56,.93)*glow.b);
      float hot = ignition*(line.a*volts+.67*glow.a);
      arcs += vec3(2.41,.052,.009)*hot + vec3(.91,.44,.21)*smoothstep(.8,1.61,hot);
    } else {
      arcs += ignition*(vec3(.042,.28,.96)*glow.a + vec3(.109,.39,.97)*line.a*volts
            + vec3(1.86,1.98,2.25)*line.b*volts + vec3(.13,.28,.66)*glow.b);
    }
    arcs *= 1.-smoothstep(uRows.z-.01,uRows.z,uv.y);
    sparks = vec2(0.);
  }
#ifdef VOLT
  // White-hot, with the colour in the air close around it. Where nothing burns the air is black.
  float smoke = .9+1.1*cloud(p*4.+vec2(.2,.31)*uTime).x+.6*cloud(p*13.-vec2(.3,-.5)*uTime).y;
  lamps(vec2(2.*p.x,1.-2.*uv.y));
  volts = uBolts;
  gLamp *= volts;
  vec4 close = soft(uv,lod+1.6);
  arcs = (tint(line)+.32*halo(close)+.4*halo(soft(uv,lod+3.2))+gAir*max(.2,smoke))*volts;
  glow = vec4(sum(soft(uv,lod+2.4))*volts);
#endif
  vec3 c = arcs;
  vec4 subject = vec4(0.);
  if (uFit.y>0. && (uv.y<uRows.x+.04 || (uThrough>0. && uv.y<uRows.z-.005))) {
    c = performer(p,c,max(glow.x,glow.y),subject);
#ifdef VOLT
    // It strikes him: around the contact the current runs over his body, not behind it.
    float hit = 0.;
    for (int i=0; i<2; i++) { vec2 d = p-vec2(.5*uTouch[i].x,.5-.5*uTouch[i].y); hit = max(hit,uTouch[i].z*exp(-dot(d,d)*150.)); }
    c += arcs*subject.a*min(1.,hit);
#endif
  }

  if (uv.y > uRows.x-.016) {
    bool lower = uv.y > uRows.z-.005;
    vec2 row = lower ? uRows.zw : uRows.xy;
    float w = lower ? uWidths.y : uWidths.x;
    vec2 q = vec2(.5+(uv.x-.5)/w,(uv.y-row.x)/row.y);
    vec2 st = vec2(q.x,.5*((lower ? 1. : 0.)+.01+.98*clamp(q.y,-.009,1.009)));
    vec2 delta = vec2(1./w,.49/row.y)/uRes;
    float level = log2(delta.x*float(textureSize(uInk,0).x));
    float bound = smoothstep(-.6,.6,min(q.y,1.-q.y)*row.y*uRes.y);
    float ink = textureLod(uInk,st,level).a*bound;
    float soft = textureLod(uInk,st,level+3.7).a;
    float bevel = textureLod(uInk,st+delta*1.44,level).a - textureLod(uInk,st-delta*1.44,level).a;
    vec2 excess = max(vec2(0.),abs(q-.5)-.5)*vec2(w*uRes.x,row.y*uRes.y);
    soft *= exp(-.142*length(excess));
#ifdef VOLT
    if (!lower) soft *= smoothstep(-.016,-.002,uv.y-uRows.x); // the glow ends before this row does
#endif
    if (lower) c += vec3(.78,.01,.006)*soft;
#ifdef VOLT
    if (!lower) {
      // Brushed steel in the light of the strikes: the faces by the scratches, the bevels by the side they turn to it.
      vec2 slope = vec2(textureLod(uInk,st+vec2(delta.x*2.,0.),level+.6).a-textureLod(uInk,st-vec2(delta.x*2.,0.),level+.6).a,
        textureLod(uInk,st+vec2(0.,delta.y*2.),level+.6).a-textureLod(uInk,st-vec2(0.,delta.y*2.),level+.6).a);
      float turned = dot(-slope,gAim), rim = min(1.,abs(ink-soft)*2.45), run = .5+.5*cos(20.*q.x-6.3*uVoltage+q.y*3.9);
      vec3 plain = steel(q,bevel), metal = plain*mix(vec3(1.),vec3(.68,.71,.79),uCharge)+gLamp*plain*plain*1.9+gLamp*(2.2*max(0.,turned)+.2*rim);
      metal *= mix(vec3(1.),vec3(.08,.24,.95),.85*smoothstep(.1,.55,volts*(close.r+close.g+close.b))); // white on silver shows nothing: right beside the current the steel is blue
      float edge = uCharge*(.4+.9*min(1.6,gLamp.b));
      float heat = 0.; // red-hot where it entered the steel, for a moment
      for (int i=0; i<HITS; i++) { vec2 d = p-vec2(.5*uHit[i].x,.5-.5*uHit[i].y); heat += uHit[i].w*exp(-3.6*uHit[i].z-dot(d,d)*2600.); }
      c = mix(c,metal+vec3(2.6,.42*heat,.05*heat)*2.2*heat,ink)+arcs*ink*.85;
      float thread = 1.-smoothstep(.08,.46,abs(textureLod(uInk,st,level+1.7).a*bound-.5));
      c += vec3(.03,.2,1.15)*rim*edge*(.8+.6*run)*(1.-.4*ink)+vec3(.1,.42,1.6)*edge*thread*(.45+.5*run);
    } else
#endif
    if (uTesla && !lower && ignition*volts>0.) {
      c = conductor(q,level,ink,soft,bevel,c,arcs,ignition*volts);
    } else if (ink>0.) {
      vec3 paint = lower ? neon(q,row.y) : steel(q,bevel);
#ifdef VOLT
      c = mix(c,paint+gLamp*.12,ink)+arcs*ink*.85; // the current jumps over the red word as over the silver one
#else
      c = mix(c,paint + min(arcs,vec3(1.6))*(lower ? .08 : .24),ink);
#endif
    }
    if (uThrough>0. && !lower) {
      // Bridge the face over the counters. Keep the shoulder image strongest inside the print.
      float torso = smoothstep(.18,.57,q.y);
      float frame = min(1.,abs(bevel)+1.44*abs(ink-soft));
      float pane = mix(.99-.06*frame,mix(.24,.94,ink)*(1.-.69*frame),torso);
      c = mix(c,subject.rgb,uThrough*subject.a*pane);
#ifdef VOLT
      c += arcs*uThrough*subject.a*pane; // the small arcs run on the front of the letters
#endif
    }
  }
  c += vec3(1.93,.17,.079)*sparks.x + vec3(.88,.9,.98)*smoothstep(.72,1.7,sparks.x);
  c += vec3(1.51,.073,.038)*sparks.y;
  color = vec4(max(c,vec3(0.)),1.);
}
