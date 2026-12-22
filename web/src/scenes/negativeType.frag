#version 300 es
// Original VeeJay Wizard negative-space poster.
precision highp float;
uniform sampler2D uPlate, uInk, uNoise;
uniform vec4 uXf;
uniform vec2 uRes;
uniform float uTravel, uSwap, uBass, uSpark, uRows, uSwing, uKick, uTremor, uSway;
uniform int uStyle;
uniform bool uReady, uLive, uRedline, uHeadline;
out vec4 outColor;

vec2 field(vec2 p) { return textureLod(uNoise, p / 256., 0.).rg; }

// Marbled dye under a moving lattice of triangular cuts. Red and blue
// channels of each facet are chosen by its own normal, not by the beat.
vec3 fracture(vec2 p, out float tear) {
  float t = uTravel;
  vec2 drift = vec2(-.62, .24) * t;
  vec2 q = vec2(5.4*p.x + 1.3*p.y, 4.5*p.y + 4.7*p.x) + drift;
  q.x += .23*sin(t*.73 + q.y*.67);
  vec2 dye = q * vec2(1.2, 5.7) + drift.yx;
  vec2 wave = field(dye);
  vec2 vein = field(dye*3.1 + 3.4*wave);
  float grit = field(dye*9.1 + 3.*vein).x;
  tear = dot(vec3(wave.x, vein.x, grit) - .5, vec3(.014, .007, .004));
  vec2 tile = floor(q), f = fract(q);
  vec2 a = field(tile + .5);
  if (a.x > .5) f.x = 1. - f.x;
  float side = step(f.y, f.x);
  vec2 cut = field(tile.yx + vec2(37., 19.) + .5 + side * 71.);
  float value = .08 + .74*cut.x + .24*(f.y-f.x) +
                dot(vec3(wave.y, vein.y, grit) - .5, vec3(.53,.22,.1));
  vec3 plum = vec3(.145,.007,.31);
  vec3 violet = vec3(.51,.008,.99);
  vec3 magenta = vec3(1.,.009,.83);
  vec3 lilac = vec3(.995,.82,1.);
  vec3 paint = mix(plum, violet, smoothstep(.01,.47,value));
  paint = mix(paint, magenta, smoothstep(.11,.76,cut.y+.31*value-.12));
  paint = mix(paint, lilac, smoothstep(.664,.938,value));
  return paint * (.78 + .26*smoothstep(.03,.56,value)) +
         uSpark * smoothstep(.52,.9,value) * vec3(.13,.24,.16);
}

// A few large wedges cut in from opposite edges of the sheet.
float wedges(vec2 p, float tear) {
  float t = uTravel;
  vec2 edge = p.y < .5 ? p : 1.-p;
  edge.x += .027*sin(t*.91 + 5.*p.y);
  float a = .19 - .94*edge.x + .033*sin(.83*t);
  float b = min(1.45*(edge.x-.45), .72*(.77-edge.x)) + .025*cos(t);
  float c = min(1.75*(edge.x-.84), .84*(1.-edge.x));
  float d = min(1.6*(edge.x-.27), .98*(.36-edge.x));
  float gap = max(max(a,b), max(c,d)) - edge.y + tear;
  float sliver = min(1.2*(p.x-.924), .5*(1.06-p.x));
  gap = max(gap, sliver - abs(p.y - .59 + (p.x-.97)*1.32 - .073*sin(t*.62)));
  return smoothstep(-.0015,.0015,gap);
}

vec3 strings(vec2 p) {
  float x = p.x, t = uTravel, s = uSwap;
  float y = .5 + (p.y-.5)/.876;
  // Low-pass coverage releases the wires in the counters and towards both ends.
  float ink = textureLod(uInk, vec2(x,y), log2(float(textureSize(uInk,0).x)/32.)).a;
  float loose = 1.-smoothstep(.08,.81,ink);
  float side = 1.-smoothstep(.0,.16,min(x,1.-x));
  float seam = 1.-smoothstep(.0,.24,abs(fract(y*uRows+.5)-.5));
  float bow = cos(15.708*x)*cos(3.65*t+2.3*y) + .39*sin(25.133*x)*sin(3.*t-3.8*y);
  float ripple = sin(34.*x+5.*y-2.1*t+.27*sin(12.*y+1.5*t));
  y += (.0012+.004*uBass+s*(.013+.008*uBass))*bow;
  y += (.004*loose+.004*seam+.028*side*side)*(1.+.20*s)*ripple;

  // Each filament samples a fixed horizontal cut of the type even while it bends.
  float count = max(uRows, floor(min(72.,uRes.y*.135)/uRows)*uRows);
  float grid = y*count;
  float line = floor(grid)+.5;
  float level = line*uRows/count;
  float local = (fract(level)-.5)*1.05;
  vec2 uv = vec2(x,(floor(level)+.5+local)/uRows);
  float strand = textureGrad(uInk, uv, vec2(1./uRes.x,0.), vec2(0.,1./uRes.y)).a;
  strand *= step(abs(local),.5)*step(abs(y-.5),.5);
  float d = abs(grid-line), aa = clamp(.55*fwidth(grid),.02,.24);
  float core = 1.-smoothstep(.19-aa,.19+aa,d);
  float halo = exp2(-20.*d*d);
  // Integrate the narrow return thread across a pixel as it moves between rows.
  float thread = clamp((.055+aa-d)/(2.*aa),0.,min(1.,.055/aa));
  float fringe = max(side,.86*seam);
  float bridge = (.115+.72*fringe)*(thread+.13*halo);
  float glint = smoothstep(.42,.98,sin(2.37*line+11.*x-2.*t));
  vec3 lime = vec3(.59,.96,.012);
  vec3 fibre = mix(lime,vec3(.68,1.,.48),glint*uSpark);
  vec3 colour = fibre*mix(bridge,.82*core+.23*halo,strand) + lime*.055*ink;
  return colour * (1.-smoothstep(.48,.506,abs(y-.5)));
}

vec3 shutters(vec2 p) {
  float travel = .005*sin(1.8*uTravel) + .006*uBass;
  float left = .390-travel-.032*smoothstep(0.,.82,uSwap);
  float right = .748+travel+.025*smoothstep(.18,1.,uSwap);
  float shift = .005*sin(1.35*uTravel)-.009*uSwap;
  float height = .906+.039*uSwap+.013*uBass;
  float level = (.5+(p.y-.5-shift)/height)*uRows;
  float local = (fract(level)-.5)*1.058;

  // Move the type with the two shutters. Keep both baselines continuous across the cuts.
  // The 940-unit wordmarks split at АТЛ | ЕТИ | КА and ЗВ | УК | А.
  vec2 gaps = (uRows == 2. && level >= 1. ? vec2(382.,733.) : vec2(364.5,697.5))/940.;
  float x = mix(gaps.x,gaps.y,(p.x-left)/(right-left));
  if (p.x < left) x = p.x*gaps.x/left;
  if (p.x > right) x = 1.-(1.-p.x)*(1.-gaps.y)/(1.-right);
  vec2 uv = vec2(x,(floor(level)+.5+local)/uRows);
  float mask = textureGrad(uInk,uv,vec2(1./uRes.x,0.),vec2(0.,1./(height*uRes.y))).a;
  if (abs(local)>.5 || abs(uv.y-.5)>.5) mask = 0.;
  float band = smoothstep(-.6,.6,min(p.x-left,right-p.x)*uRes.x);
  vec3 print = mix(vec3(.009,.008,.012),vec3(.952,.943,.919),mix(mask,1.-mask,band));
  float edge = abs(p.x-right)*uRes.x-max(1.,.0018*uRes.x);
  return mix(vec3(1.,.33+.05*uSpark,.012),print,smoothstep(-.6,.6,edge));
}

// Inverse projection through a thin extrusion about the horizontal centreline.
// Sample the nearer face, then the ink between faces for the exposed sidewalls.
float turnedInk(vec2 p, vec2 extent, float row) {
  float angle = 3.14159265*uSwap;
  float sine = max(0.,sin(angle));
  float depth = .041*sine, lens = .037*sine;
  vec2 q = p/extent;
  float ray = cos(angle)+lens*q.y;
  float d = max(.0001,abs(ray));
  float y = ray < 0. ? -q.y : q.y;
  float front = (y+depth)/d;
  float hi = min(1.,front), lo = max(-1.,(y-depth)/d);
  if (hi < lo) return 0.;
  vec2 texel = .5*vec2(1.,1./uRows)/extent;
  float ink = 0.;
  for (int i = 0; i < 8; ++i) {
    float v = mix(hi,lo,float(i)/7.);
    vec2 uv = vec2(.5+.5*q.x*(1.-lens*v),(row+.5+.5*v)/uRows);
    bool face = i == 0 && front <= 1.;
    float dy = texel.y/max(d,face ? .16 : .8);
    float hit = textureGrad(uInk,uv,vec2(texel.x,0.),vec2(0.,dy)).a;
    ink = max(ink,hit*(face ? 1. : .72));
    if (ink > .99 || hi == lo) break;
  }
  return ink;
}

// Project three vertical edges of a rigid sign. The nearer end cap joins
// the faces. On the return side reverse the geometry, keeping the ink readable.
float swivel(vec2 q, vec2 box, vec2 extent, float row) {
  float angle = 3.14159265*uSwing;
  float hand = uSwing > .5 ? -1. : 1.;
  float c = abs(cos(angle)), s = max(0.,sin(angle));
  float lens = .36, depth = .022;
  vec3 x = vec3(-1.,-1.,1.), z = vec3(-depth,depth,depth);
  // Ease the camera back to keep the near corners inside the lower band's bounds.
  float distanceZ = 1.+lens*depth+(lens-.045)*s;
  vec3 height = 1./(distanceZ+lens*(s*x-c*z));
  vec3 edge = (c*x+s*z)*height*box.x;
  float px = hand*q.x;
  float value = 0.;
  if (edge.y > edge.x) {
    float u = clamp((px-edge.x)/(edge.y-edge.x),0.,1.);
    float h = mix(height.x,height.y,u)*box.y;
    float wall = min(h-abs(q.y),min(px-edge.x,edge.y-px));
    float bevel = 1.-smoothstep(.045,.17,min(u,1.-u));
    value = smoothstep(-.6,.6,wall)*(.39+.37*bevel-.12*q.y/h);
  }

  // Perspective-correct coordinates and gradients across the visible print.
  float width = edge.z-edge.y;
  if (width > .01 && px >= edge.y-.6 && px <= edge.z+.6) {
    float u = clamp((px-edge.y)/width,0.,1.);
    float h = mix(height.y,height.z,u);
    float face = min(h*box.y-abs(q.y),min(px-edge.y,edge.z-px));
    vec2 letter = vec2(hand*box.x*(2.*u*height.z/h-1.),q.y/h);
    vec2 texel = .5*vec2(1.,1./uRows)/extent;
    vec2 uv = vec2(.5,(row+.5)/uRows)+letter*texel;
    vec2 dx = vec2(hand*2.*box.x*height.y*height.z,q.y*(height.y-height.z))/(width*h*h);
    float ink = textureGrad(uInk,uv,dx*texel,vec2(0.,texel.y/h)).a;
    if (any(greaterThan(abs(letter),extent))) ink = 0.;
    float shade = 1.-s*s*(.12+.34*u);
    value = mix(value,shade*(1.-ink),smoothstep(-.6,.6,face));
  }
  return .009+.95*value;
}

// Each printed row moves as one plate. The black band's frame closes as the
// white band pulls away, with the same stroke weight at either stage aspect.
vec3 advisory(vec2 p) {
  bool flip = uStyle == 4;
  float s = flip ? 0. : uSwap, t = uTravel;
  float kick = flip ? .035 : .78*uBass+.15*uSpark+.035*(1.+sin(2.1*t));
  float recoil = 4.*s*(1.-s);
  float unit = min(1.,2./uRows);
  float gap = unit*(s*(.117+.017*sin(1.8*t)+.013*kick)+.036*recoil);
  if (uStyle == 6) gap *= .8;
  float pitch = (.89+.045*kick-.02*s+gap)/uRows;
  float row = clamp(floor((p.y-.5)/pitch+.5*uRows),0.,uRows-1.);
  bool plaque = uStyle == 6 && row == uRows-1.;
  float inverseBand = plaque ? 1. : mod(row,2.), side = 2.*inverseBand-1.;
  float slide = s*(.045+.008*sin(1.2*t))+.013*recoil;
  float width = .933+.03*kick-.107*s-.03*recoil;
  vec2 centre = .5+vec2(side*slide,(row+.5-.5*uRows)*pitch);
  float tilt = side*unit*(s*(.065+.013*sin(1.65*t))+.016*recoil)*uRes.y/uRes.x;
  mat2 turn = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
  vec2 q = turn*((p-centre)*uRes);
  vec2 box = .5*vec2(width,pitch-gap)*uRes;
  float rim = .022*uRes.y*unit;

  vec2 letter = q-vec2(0.,.5*rim*(1.-s)*(1.-inverseBand));
  vec2 extent = box-vec2(1.92,1.75)*rim;
  if (plaque && uSwing > 0.) return vec3(swivel(q,box,extent,row));
  float ink;
  if (flip && row == uRows-1. && uSwap > 0.) {
    ink = turnedInk(letter,extent,row);
  } else {
    vec2 texel = .5*vec2(1.,1./uRows)/extent;
    vec2 uv = vec2(.5,(row+.5)/uRows)+letter*texel;
    ink = textureGrad(uInk,uv,turn[0]*texel,turn[1]*texel).a;
    if (any(greaterThan(abs(letter),extent))) ink = 0.;
  }

  float edge = min(box.x-abs(q.x),box.y-abs(q.y));
  float frame = min(min(box.x-abs(q.x),box.y+q.y)-rim,box.y-q.y-s*rim);
  float plate = mix(1.,ink,smoothstep(-.6,.6,frame));
  return vec3(.009+.95*smoothstep(-.6,.6,edge)*mix(plate,1.-ink,inverseBand));
}

// Integer screen pitch keeps the grooves sharp as the text compresses on a drop.
vec3 ribs(float y) {
  float pitch = max(5.,round(uRes.y/100.));
  float phase = uStyle == 10 ? 0. : .16*uBass*(uStyle == 8 ? 1.-uSwap : 1.);
  float f = fract(y*uRes.y/pitch+phase);
  float aa = .55/pitch;
  float rib = 1.-smoothstep(.35-aa,.35+aa,abs(f-.5));
  float rim = 1.-smoothstep(.0,.18,abs(f-.29));
  if (uStyle == 5) {
    vec3 pink = vec3(1.,.21,.54) + vec3(0.,.31,.18)*rim;
    return mix(vec3(.16,.016,.067),pink*(1.-.18*smoothstep(.47,.86,f)),rib);
  }
  vec3 scarlet = vec3(1.-.14*smoothstep(.47,.86,f),.044+.14*rim,.013+.046*rim);
  return mix(vec3(.14,.002,.003),scarlet,rib);
}

// Compress towards the gutter. Opposing waves run down the rows as the drums advance.
float pulseGlyph(vec2 uv, float dy, float slot, float count) {
  float row = floor(uv.y*uRows);
  float side = mod(row,2.);
  float x = uHeadline ? (slot+.5)/count : uv.x;
  float beat = min(1.,.74*uBass+.87*uKick);
  float wave = .5+.5*cos(6.283185*(.69*uTravel+mix(-x,x,side)+.27*row));
  float squeeze = uSwap*(.095*(1.-beat)+(uHeadline ? .235 : .15)*wave*wave);
  float y = (uv.y*uRows-row-mix(.91,.09,side)*squeeze)/(1.-squeeze);
  if (y < 0. || y > 1.) return 0.;
  vec4 mark = textureGrad(uInk,vec2(uv.x,(row+y)/uRows),vec2(1./uRes.x,0.),vec2(0.,dy/(uRes.y*(1.-squeeze))));
  if (uHeadline && mod(slot,2.) != step(mark.r,mark.b)) return 0.;
  return mark.a;
}

// The two neighbouring paths can share an x coordinate. Read their own
// coverage at independent heights. Custom lettering moves as a continuous line.
float pulseInk(vec2 uv, float dy) {
  float count = uv.y < .5 ? 8. : 5.;
  float slot = floor(uv.x*count-.5);
  float ink = pulseGlyph(uv,dy,slot,count);
  if (uHeadline) ink = max(ink,pulseGlyph(uv,dy,slot+1.,count));
  return ink;
}

// Stagger the small vertical rebound across the interlocking letterforms.
// Edited words use the same continuous motion without guessing their widths.
float swayInk(vec2 local, float row, float phase, float hop, float scale, float width) {
  float count = row == 0. ? 8. : 5.;
  float slot = floor(local.x*count-.5);
  float ink = 0.;
  for (int i = 0; i < 2; i++) {
    float x = uHeadline ? (slot+.5)/count : local.x;
    float y = (local.y+hop*sin(1.85*phase-5.2*x))/scale;
    vec2 uv = vec2(local.x,(row+.5+y)/uRows);
    vec4 mark = textureGrad(uInk,uv,vec2(width/uRes.x,0.),vec2(0.,1.08/(scale*uRes.y)));
    if (abs(y) <= .5 && (!uHeadline || mod(slot,2.) == step(mark.r,mark.b))) ink = max(ink,mark.a);
    if (!uHeadline) break;
    slot += 1.;
  }
  return abs(local.x-.5) > .5 ? 0. : ink;
}

vec3 scarletPoster(vec2 p) {
  float beat = min(1.,.74*uBass+.87*uKick);
  float drive = uSway*(.36+.64*uSwap);
  float recoil = 4.*uSwap*(1.-uSwap);
  float gap = uRows == 1. ? 0. : uSway*(.034*uSwap+.025*recoil)+.016*drive*beat;
  float cut = uRows == 1. ? .5 : floor(.5*uRows);
  float line = (.5+(p.y-.5)*1.08)*uRows;
  bool lower = line >= cut;
  line += lower ? -gap : gap;
  float row = clamp(floor(line),0.,uRows-1.);
  float y = line-row-.5;

  float t = 3.45*uTravel, phase = t+2.55*row;
  float width = 1.044+.085*drive;
  float slide = .033*drive*(.72+.28*beat);
  float x = .5+(p.x-.5)*width-slide*sin(phase)+.031*drive*y*sin(phase-.4);
  float hop = .018*drive*(.42+.58*beat);
  float scale = (.95-.04*uSway*uSwap)*(1.+uTremor);
  float mask = swayInk(vec2(x,y),row,phase,hop,scale,width);
  if (uRows > 1. && lower != (row >= cut)) mask = 0.;
  if (lower) return ribs(p.y)*mask;

  // One undistorted photograph follows the upper line. The strokes move over it.
  float eyes = .276-gap/(1.08*uRows);
  vec2 offset = (p-vec2(.5,eyes))*width-vec2(slide*sin(t),0.);
  vec2 pos = vec2(.505,.312)+(offset/1.044+vec2(.013,0.))*.93*(uRes/uRes.x);
  float gray = uReady ? texture(uPlate,pos).r : .58;
  float lift = .15+.20*smoothstep(.26,.47,abs(p.x-.5));
  float photo = mix(lift,.99,mix(gray,smoothstep(.015,.94,gray),.45));
  return vec3(photo)*mask;
}

// Lift the headline first, then let the eyes open above it.
vec3 rose(vec2 p) {
  bool gaze = uStyle == 8;
  bool pulse = uStyle == 9;
  bool red = uStyle == 7 || gaze || pulse;
  float open = pulse ? 0. : gaze ? uSwap : smoothstep(.17,1.,uSwap);
  float bass = gaze ? uBass*(1.-open) : uBass;
  float hop = pulse ? 0. : (red ? .036 : .053)*sin(3.141593*smoothstep(0.,.55,uSwap));
  if (red) hop += .016*uBass;
  if (gaze) hop = .016*bass+open*(.005*uBass+.002*sin(1.7*uTravel));
  float top = mix(.080,gaze ? .360 : .282,open)-hop-.007*bass-(red ? .018 : 0.);
  float seam = mix(.514,gaze ? .647 : .612,open);
  float upperEnd = seam-.010-hop, lowerStart = seam+.008;
  float base = .955+.006*bass;
  if (pulse) {
    top = mix(top,.016,uSwap);
    upperEnd = mix(upperEnd,.497,uSwap);
    seam = mix(seam,.5,uSwap);
    lowerStart = mix(lowerStart,.503,uSwap);
    base = mix(base,.984,uSwap);
  }
  float cut = uRows == 1. ? .5 : floor(.5*uRows)/uRows;
  if (uRows == 1.) upperEnd = lowerStart = seam = .5*(top+base);
  bool lower = p.y >= seam;
  float dy = lower ? (1.-cut)/(base-lowerStart) : cut/(upperEnd-top);
  float y = lower ? cut+(p.y-lowerStart)*dy : (p.y-top)*dy;
  vec2 uv = vec2(.5+(p.x-.5)*(1.043-.010*bass),y);
  if (red && (!lower || uRows == 1.)) {
    float inset = gaze ? .018*(1.-open) : .018+.032*open;
    float drift = gaze ? mix(.013,.004,open) : .013+.022*open;
    uv.x += (p.x-.5)*inset+drift*sin(1.38*uTravel);
  }
  if (pulse) uv.x = mix(uv.x,.5+(p.x-.5)*(1.026-.012*uBass),uSwap);
  float mask = pulse && uSwap > 0. ? pulseInk(uv,dy) : textureGrad(uInk,uv,vec2(1./uRes.x,0.),vec2(0.,dy/uRes.y)).a;
  if (any(greaterThan(abs(uv-.5),vec2(.5))) || (lower ? y < cut : y > cut)) mask = 0.;
  if (pulse && uSwap >= .32) return ribs(p.y)*mask;

  if (red) {
    // Lift the same image out of the cuts, keeping the pupils registered throughout.
    float eyes = mix(.286,.165,open)+(.008+.014*open)*sin(.95*uTravel);
    if (gaze) eyes = mix(.286+.008*sin(.95*uTravel),.155,open);
    vec2 pos = vec2(.505,.312)+(p-vec2(.487,eyes))*(.936-.012*uBass)*(uRes/uRes.x);
    pos.x += .006*sin(.81*uTravel);
    if (gaze) pos = mix(pos,vec2(.505,.317)+(p-vec2(.5,eyes))*.988*(uRes/uRes.x),open);
    float gray = uReady ? texture(uPlate,pos).r : .58;
    float lift = .15+.20*smoothstep(.26,.47,abs(p.x-.5));
    float printValue = mix(lift,.99,mix(gray,smoothstep(.015,.94,gray),.45));
    if (pulse && !lower) return mix(vec3(mix(.006,printValue,mask)),ribs(p.y)*mask,smoothstep(0.,.32,uSwap));
    if (gaze && !lower) {
      float strip = smoothstep(0.,1.,(.155-abs(p.y-eyes))*uRes.y);
      vec3 raised = mix(ribs(p.y)*mask,vec3(.015+.96*gray),strip);
      return mix(vec3(mix(.006,printValue,mask)),raised,open);
    }
    float aperture = open*(1.-smoothstep(top-.024,top+.006,p.y));
    float ground = mix(.006,.015+.96*gray,aperture);
    return lower ? ribs(p.y)*mask : vec3(mix(ground,printValue,mask));
  }

  // Register the pupils with the Т and К stems. Keep the photo's aspect ratio.
  float band = (top-.014)*smoothstep(.12,.56,uSwap);
  float line = mix(.5*(top+upperEnd),.5*band,smoothstep(.08,.53,uSwap));
  vec2 plate = vec2(1942.,809.);
  vec2 pos = vec2(981.,380.)/plate + (p-vec2(.489,line))*.965*(uRes/uRes.x)*(plate.x/plate);
  float gray = uReady ? texture(uPlate,pos).r : .58;
  float lift = .16+.22*smoothstep(.27,.48,abs(p.x-.5));
  float printValue = mix(lift,.98,smoothstep(.02,.88,gray));
  vec3 ivory = vec3(1.,.925,.76);
  vec3 ink = lower ? ribs(p.y) : mix(vec3(printValue),ivory,smoothstep(.06,.69,uSwap));
  float aperture = smoothstep(0.,1.,(band-p.y)*uRes.y);
  vec3 ground = mix(vec3(.006,.008,.014),vec3(.015+.94*gray),aperture);
  return mix(ground,ink,mask);
}

void main() {
  vec2 p = gl_FragCoord.xy / uRes;
  p.y = 1. - p.y;
  if (uStyle == 1) {
    outColor = vec4(strings(p),1.);
    return;
  }
  if (uStyle == 2) {
    outColor = vec4(shutters(p),1.);
    return;
  }
  if (uStyle == 3 || uStyle == 4 || uStyle == 6) {
    outColor = vec4(advisory(p),1.);
    return;
  }
  if (uStyle == 10) {
    outColor = vec4(scarletPoster(p),1.);
    return;
  }
  if (uStyle == 5 || uStyle == 7 || uStyle == 8 || uStyle == 9) {
    outColor = vec4(rose(p),1.);
    return;
  }
  float t = uTravel, s = uSwap;
  float impact = 4.*s*(1.-s);
  float grain = field(gl_FragCoord.xy + floor(t*16.) * vec2(73., 41.)).x - .5;

  // Close the leading on bass, then compress both rows below the eyes on a drop.
  float top = mix(.100, .218, s) - .016*uBass;
  float base = mix(.942, .976, s) + .009*uBass;
  vec2 uv = vec2(p.x, (p.y-top)/(base-top));
  float row = floor(uv.y*uRows);
  float signX = 1. - 2.*mod(row,2.);
  uv.x = .5 + (uv.x-.5) * (1.050 - .012*uBass + .034*impact);
  uv.x += signX * (.006*sin(t*1.32) + .004*uBass + .016*impact);
  float mask = textureGrad(uInk, uv, vec2(1./uRes.x,0.), vec2(0.,1./((base-top)*uRes.y))).a;
  if (any(greaterThan(abs(uv-.5),vec2(.5)))) mask = 0.;

  // The portrait moves as one print behind the cuts. A live feed uses the
  // camera's cover transform including its mirror setting.
  float eyes = mix(.236,.116,s);
  vec2 scale = vec2(.925, mix(1.037,.937,s)) / (1. + .019*uBass);
  vec2 pos = vec2(.5,.154) + (p - vec2(.5,eyes)) * scale;
  // Fit the forehead to the available print above the eyes as the ground opens.
  pos.y += max(0., eyes*scale.y-.153) * (1.-smoothstep(0.,eyes,p.y));
  pos.x += .015*sin(.71*t) + .011*s;
  if (uLive) pos = p*uXf.xy + uXf.zw;
  vec3 source = texture(uPlate, pos).rgb;
  float gray = uReady ? dot(source, vec3(.2126,.7152,.0722)) : .62;
  float printValue = smoothstep(.042, uLive ? .77 : .735, gray + .067*grain);
  float paper = mix(.144, .016, s) + mix(.829,.894,s) * printValue;
  float tear;
  vec3 colour = fracture(p, tear);
  vec3 black = vec3(.013,.009,.014);
  vec3 outer = mix(black, colour * (.57 + .26*sin(27.*p.x + t)), wedges(p,tear));
  float side = smoothstep(.22,.44,abs(p.x-.5));
  float lift = uLive ? .12 + .33*side : .34*side;
  vec3 ink = mix(vec3(paper + lift*(1.-printValue)), colour, s);
  vec3 ground = mix(outer, vec3(paper), s);
  vec3 rgb = mix(ground, ink, mask) + grain*.052;
  // Follow the moving gutter, or bisect a single line. Empty space below stays black.
  if (uRedline && uv.y >= (uRows == 1. ? .5 : floor(.5*uRows)/uRows)) rgb = ribs(p.y)*mask;
  outColor = vec4(clamp(rgb,0.,1.), 1.);
}
