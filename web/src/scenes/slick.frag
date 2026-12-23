
in vec2 vLocal;
in vec4 vGrain;
out vec4 colour;

vec3 brushed(vec3 n, vec3 ray, float grain) {
  vec3 h = reflect(ray,n);
  float soft = h.y+.31*h.x-.063*uSweep;
  float key = band(soft,.52,.12)+.67*band(soft,-.42,.11);
  float edge = band(soft,.56,.029)+band(h.x,-.84,.06)+band(soft,-.38,.048);
  float white = .136+.134*max(n.y,0.)+.58*key+.78*edge+.28*band(h.x,-.69,.23);
  white += .18*band(soft,-.14,.038)*band(h.x,.04,.48);
  vec3 tint = sulphur * (.11+.27*uOpen) * (band(h.y,-.71,.21)+.41*band(h.x,.95,.1));
  return (white*vec3(.97,.975,1.)+tint)*(.86+.25*grain);
}

// The contact plane clips the tyre as the shoulder spreads under the axle.
vec2 casing(vec3 p) {
  float r = length(p.xy);
  float flex = uLoad*smoothstep(.56,.97,-p.y)*smoothstep(.73,.92,r);
  return vec2(r-1.,abs(p.z)-.448-.88*flex)+.103;
}

vec3 rubber(vec3 p, vec3 ray) {
  float r = length(p.xy);
  vec2 q = normalize(max(casing(p),0.)+.0001);
  vec2 radial = p.xy/r;
  float a = atan(p.y,p.x)-uSpin;
  float across = p.z + (1.-r)*sign(p.z);
  vec2 tex = vec2(a,across);
  vec4 scuff = grit(tex*vec2(6.,319.));
  vec4 drag = grit(vec2(a*188.+across*72.,across*10.+a*14.));
  vec4 grain = grit(tex*217.);
  float abrasion = .61 + .43*scuff.y + .24*drag.r + .4*max(0.,grain.b-.59);
  vec4 bead = grit(tex*vec2(78.,64.));
  float pickup = band(abs(across)+.035*(scuff.r-.5),.408,.043);
  float wear = pickup*smoothstep(.13,.69,bead.r+.34*(grain.r-.5));
  vec3 n = vec3(radial*q.x,sign(p.z)*q.y);
  n = normalize(n + (grain.xyz-.5)*(.017+1.43*wear));
  float grazing = pow(1.-clamp(-dot(n,ray),0.,1.),3.);
  float side = smoothstep(.44,.995,q.y);
  float mould = band(r,.869,.006)+band(r,.842,.004)+band(r,.813,.009)+band(r,.791,.003);
  float groove = band(r,.862,.007)+band(r,.836,.005)+band(r,.802,.008)+band(r,.78,.005);
  float tread = (.39*band(n.y,.52,.086)+.19*band(n.y,.62,.25)
                + .17*band(n.y,.13,.054))*max(0.,-n.x);
  float rubberLight = .028+.073*max(n.y,0.)+.058*side*(.5+.5*radial.y)
                    + tread+.41*grazing+.54*band(grazing,.76,.24);
  rubberLight += side*(.065*mould-.064*groove)+1.37*wear*pow(grain.g,5.)+.76*pow(wear*bead.g,4.);
  // Mould seams and alternating fine ribs on the raised sidewall.
  float flank = band(r,.927,.043);
  float ribs = fract(a*112./tau+abs(r-.92)*8.);
  float blocks = smoothstep(-.67,-.22,cos(a*8.));
  rubberLight += side*(.074*band(r,.888,.005)+.039*band(r,.958,.004));
  rubberLight += flank*blocks*(.091*band(ribs,.42,.181)-.038*band(ribs,.19,.106))*(1.-.66*uRev);
  rubberLight += .041*side*grain.r;
  rubberLight *= abrasion*(1.-.7*wear);
  vec3 col = vec3(.97,.97,1.)*max(.009,rubberLight);
  float stripes = band(r,.814,.0075)+.32*band(r,.827,.003);
  col += side*sulphur*stripes*(.83+.12*radial.y+.18*scuff.r);
  col += sulphur*flank*.29*pow(grain.r,12.)*blocks;
  col += sulphur*(.095+.29*uOpen)*(smoothstep(.6,1.,-p.y)+grazing*max(0.,p.x));
  return col*(.18+.82*smoothstep(-1.,-.68,p.y));
}

// Three diameters form the six swept, bevelled spokes. The web retreats
// into the dish as it reaches the hub. The brake is on a deeper plane.
float shaft(vec2 q) { return min(abs(q.y),abs(abs(q.x)*.8660254-abs(q.y)*.5)); }

vec3 milled(vec3 metal, vec2 q, float r, float grain) {
  // Narrow tapered channel cut into the front face of each forging.
  float cut = fillet(shaft(q)-.024-.014*smoothstep(.46,.634,r),abs(r-.472)-.174,.042);
  float edge = band(cut,.003,.0048);
  float floorLight = .037+.047*grain+.077*band(r,.53,.081);
  vec3 recessed = mix(metal,metal*.198+floorLight,cover(cut))+.33*edge;
  return mix(recessed,metal,.79*smoothstep(.08,.96,uRev));
}

float blade(vec2 q, float r) {
  return shaft(q)-.066-.039*smoothstep(.49,.75,r)-.028*smoothstep(.608,.725,r);
}

float dish(float r) {
  return .25+.133*smoothstep(.18,.7,r)+.041*smoothstep(.608,.725,r);
}

float forged(vec3 p, mat2 spin) {
  float r = length(p.xy);
  float edge = blade(spin*p.xy,r);
  float hub = r-.223;
  float fillet = max(.068-abs(edge-hub),0.);
  float web = min(edge,hub)-fillet*fillet/.272;
  vec2 d = vec2(web,abs(p.z-dish(r)+.05)-.05)+.022;
  return length(max(d,0.))+min(max(d.x,d.y),0.)-.022;
}

vec3 hubCap(vec2 q, vec3 col) {
  float a = atan(q.y,q.x);
  float r = length(q);
  float b = mod(a,tau/6.)-tau/12.;
  vec2 bolt = vec2(r*cos(b)-.171,r*sin(b));
  float d = length(bolt);
  float hex = max(abs(bolt.x),dot(abs(bolt),vec2(.5,.866)));
  if (d<.043) {
    float ang = atan(bolt.y,bolt.x);
    float facet = sin(floor(ang*6./tau+.5)*tau/6.+a);
    float head = .204+.125*facet+.43*band(hex,.02,.0044);
    float rim = (.42-.29*sin(ang+a))*band(d,.039,.0031);
    return vec3(.015+rim+head*cover(hex-.024)*smoothstep(.008,.012,d));
  }
  if (r>.124) return col*(1.-.74*band(r,.126,.006))+.21*band(r,.132,.004);
  float cap = .079+.54*pow(abs(cos(a+.92)),10.)+.19*band(sin(a-.15),.11,.22);
  cap *= .81+.074*sin(433.*r)+.15*band(r,.073,.008)-.57*band(r,.061,.0038);
  return vec3(cap*(1.-smoothstep(.092,.104,r))+.61*band(r,.112,.003)+.045);
}

vec3 rotor(vec2 q, float r) {
  float a = atan(q.y,q.x);
  float b = (r-.47)*21.;
  float h = fract(a*24./tau+.32*floor(b+.5))-.5;
  float hole = length(vec2(h*1.27,fract(b+.5)-.5));
  float drill = 1.-step(1.5,abs(b));
  float disc = smoothstep(.31,.39,r)*(1.-smoothstep(.574,.586,r));
  float heat = (.42+.65*uOpen)*band(r,.47,.091);
  vec3 iron = vec3(.078,.06,.046)+vec3(1.44,.311,.04)*heat+vec3(.15,.186,.02)*heat*heat;
  iron *= (.77+.29*grit(vec2(482.*r,a)).g)*(1.-drill*(1.-smoothstep(.097,.20,hole)));
  // Curved slots between drilled rows and a steel bell on the hub.
  float slot = abs(fract(a*12./tau+1.71*(r-.47)+.48)-.5);
  float vent = band(slot,.0,.021)*smoothstep(.344,.392,r)*(1.-smoothstep(.543,.571,r));
  iron *= 1.-.78*vent;
  float carrier = .057+.186*band(r,.335,.007)+.101*band(r,.282,.004);
  float stud = length(vec2(r-.32,(fract(a*12./tau)-.5)*.151));
  carrier += .33*band(stud,.014,.003);
  return vec3(.012+carrier*(1.-smoothstep(.33,.365,r)))+disc*iron
       + vec3(.24,.043,.002)*heat*band(r,.475,.167);
}

vec3 brake(vec2 p, mat2 spin) {
  float r = length(p);
  // Fixed upright and caliper in front of the spinning, drilled rotor.
  float pad = fillet(abs(p.y)-.261,abs(r-.535)-.089,.061);
  if (p.x<0. && pad<0.) {
    float pins = length(vec2(r-.531,abs(p.y)-.156));
    float flank = band(pad,-.013,.006)+.65*band(r,.528,.044);
    float bridge = inset(vec2(r-.565,p.y),vec2(.031,.096),.016);
    float rib = band(bridge,-.005,.006)+.47*band(r,.575,.006);
    float steel = .056+.177*flank+.21*rib+.58*band(pins,.018,.005);
    steel *= (1.-.82*cover(pins-.013))*(1.-.66*cover(bridge));
    return vec3(.92,.959,1.)*steel+vec3(.47,.075,.007)*band(r,.451,.008)*(.32+uOpen);
  }
  return rotor(spin*p,r);
}

vec3 lip(vec3 p, vec3 ray, float r) {
  float cut = band(r,.73,.012)-band(r,.748,.01)+.68*band(r,.767,.007);
  vec3 n = normalize(vec3(p.xy*cut*1.6,1.));
  vec3 steel = brushed(n,ray,grit(vec2(535.*r,2.)).g);
  return steel*(.79-.48*band(r,.745,.004))+.41*band(r,.752,.006)+.17*band(r,.728,.004);
}

vec3 alloy(vec3 p, vec3 ray) {
  mat2 spin = turn(-uSpin);
  float r = length(p.xy);
  if (r>.722) return lip(p,ray,r);
  for (int i=0; i<30; ++i) {
    float d = min(min(.722-r,p.z-.082),forged(p,spin));
    if (d<.0012) break;
    p += ray*d;
    r = length(p.xy);
  }
  vec2 q = spin*p.xy;
  float brush = grit(vec2(r*500.,atan(q.y,q.x)*2.)).g;
  if (r>.72) {
    vec3 n = normalize(vec3(-p.xy,.09 + .24*band(p.z,.414,.009)));
    float joint = 1.-.74*exp(-44.*max(0.,forged(p,spin)));
    return joint*(brushed(n,ray,brush)*(.11+.91*smoothstep(.19,.46,p.z)) + .17*band(p.z,.415,.005));
  }
  // Resolve the edge travelled during the shutter interval against the
  // deeper brake plane. Sample the same dished surface across the entire
  // sweep so the specular reflection remains continuous along each spoke.
  float sweep = .094*uRev*r*smoothstep(.216,.316,r)*(1.-smoothstep(.618,.711,r));
  float blur = smoothstep(.003,.021,sweep);
  vec3 exposure = vec3(0.);
  if (blur>0.) {
    vec2 face = p.xy+ray.xy*((dish(r)-p.z)/ray.z);
    float radius = length(face);
    float d = blade(spin*face,radius);
    vec2 rear = p.xy+ray.xy*((.082-p.z)/ray.z);
    float coverage = 1.-smoothstep(-sweep,sweep,d);
    if (coverage<1.) exposure = brake(rear,spin);
    if (coverage>0.) {
      float slope = (dish(radius+.003)-dish(radius-.003))/.006;
      vec3 n = normalize(vec3(-slope*face/radius,1.));
      vec3 metal = brushed(n,ray,brush)*(.32+.68*n.z);
      exposure = mix(exposure,milled(metal,spin*face,radius,brush),coverage);
    }
    if (blur>=1.) return exposure;
  }
  if (p.z<.089) return mix(brake(p.xy,spin),exposure,blur);
  vec2 e = vec2(.002,0.);
  vec3 n = vec3(forged(p+e.xyy,spin)-forged(p-e.xyy,spin),
                forged(p+e.yxy,spin)-forged(p-e.yxy,spin),
                forged(p+e.yyx,spin)-forged(p-e.yyx,spin));
  n = normalize(n+vec3(0.,0.,.00001));
  vec3 col = brushed(n,ray,brush)*(.32+.68*max(n.z,0.));
  col += vec3(.43,.061,.003)*(.28+uOpen)*band(r,.476,.093)*max(0.,.98-n.z);
  if (r<.218 && p.z>.24) col = hubCap(q,col);
  else col = milled(col,q,r,brush);
  return mix(col,exposure,blur);
}

bool wheel(vec2 pos, out vec3 col) {
  if (abs(pos.x)>1.26 || abs(pos.y)>1.12) return false;
  vec3 right = vec3(uYaw.x,0.,uYaw.y);
  vec3 camera = vec3(-uYaw.y,0.,uYaw.x)*eye;
  vec3 ray = normalize(right*pos.x+vec3(0.,pos.y,0.)-camera);
  float t = eye-1.29;
  for (int i=0; i<26; ++i) {
    vec3 p = camera+t*ray;
    if (p.y < uLoad-1. || t>eye+1.24) break;
    vec2 q = casing(p);
    float d = length(max(q,0.))-.103;
    if (d<.0015) {
      if (length(p.xy)<.775 && p.z>0.) {
        // Two subpixel samples across the projected flange and polished
        // spoke bevels. Keep the tyre and plume at one sample per pixel.
        vec3 dx = right - ray*(right.z/ray.z);
        vec3 shift = (dx*.26+vec3(0.,.24,0.))*t/(eye*scale());
        col = .5*(alloy(p+shift,ray)+alloy(p-shift,ray));
      } else col = rubber(p,ray);
      return true;
    }
    t += d;
  }
  return false;
}

vec4 vapour(vec2 p) {
  vec2 f = fract(p);
  return grit(floor(p)+f*f*(3.-2.*f)+.5)-.5;
}

// The four channels carry independent density slices through the rolling
// wake. Advect the broad billows and shear successive octaves into wisps.
vec4 cloud(vec2 q, float t) {
  vec2 warp = vapour(q*1.12+vec2(.16,-.31)*t).rg;
  warp += .44*vapour(q*2.74+warp*1.2+vec2(.025,.31)*t).ba;
  q = q*2.67 + warp*1.48;
  vec4 n = vec4(0.);
  float amp = .61;
  for (int i=0; i<7; ++i) {
    vec4 level = vapour(q);
    n += amp*level;
    q = mat2(1.73,1.07,-1.07,1.73)*q+.61*level.gb+vec2(.32,-.21)*t;
    amp *= .666;
  }
  return n;
}

vec3 smoke(vec2 pos, float h) {
  float x = pos.x+.08;
  // Preserve the contact cloud at wheel scale, then let the wake grow
  // toward the height available above the road on this screen.
  vec2 room = runway();
  float travel = max(0.,x-1.18);
  float spread = travel*travel/(travel+.78);
  float arm = max(.0,x+(.99*room.y-room.x)*spread/(room.x-1.96));
  float lift = .48+.79*uOpen;
  float y = h/lift;
  float source = smoothstep(-.49,.28,x)*smoothstep(-.015,.052,h);
  // Foreground spray and drifting vapour share a continuous fade across
  // the wheel well, including the air between the contact and the bumper.
  float occlusion = smoothstep(.044,.46+.147*uOpen,h)*(1.-smoothstep(.75,1.19,pos.x));
  source *= (1.-occlusion)*smoothstep(-.19,.28,x);
  if (source<.001 || y>1.62*arm+.53) return vec3(0.);

  float t = uFlow;
  y -= .28*(uLoad-.038)*band(x,.95,.62);
  vec2 pivot = vec2(1.28+.227*sin(1.55*t),.46+.134*sin(1.34*t));
  vec2 offset = vec2(x,y)-pivot;
  vec2 q = pivot+turn(1.39*exp(-5.14*dot(offset,offset)))*offset;
  vec2 roll = vec2(.51*room.x+.75*sin(.61*t),.31*room.y+.4*cos(.9*t));
  vec2 radius = q-roll;
  q = roll+turn(1.52*exp(-.68*dot(radius,radius)))*radius;
  q.x -= .33*spread+.92*t;
  q.y = (q.y-.39*arm)*mix(1.,clamp(4.24/room.y,.56,1.),smoothstep(1.5,6.,x));
  q.y += .14*sin(2.6*q.x-.4*t);
  vec4 n = cloud(q,t);
  vec4 shadow = cloud(q+vec2(.031,.058),t);
  vec4 d = (y - arm*vec4(.58,.28,.43,.15)) / (vec4(.128)+arm*vec4(.36,.31,.21,.14));
  vec4 shell = exp(-d*d);
  vec4 mass = .78*shell-.39+.92*n;
  vec4 opacity = smoothstep(vec4(-.05),vec4(.39),mass);
  vec4 facing = clamp(.44+2.16*(n-shadow),0.,1.);
  vec4 edge = exp(-19.*(mass-.18)*(mass-.18));
  vec4 scatter = .065+.23*edge+(.36+.48*edge)*facing;
  // Farther, cooler haze shows through low-density pockets.
  float light = .07*shell.x;
  light = mix(light,scatter.x*.8,opacity.x);
  light = mix(light,scatter.y,opacity.y);
  light = mix(light,scatter.z,opacity.z*.84);
  light = mix(light,scatter.w*.72,opacity.w*.93);
  float core = band(y,.165*arm,.052+.087*arm)*band(x,.56,.96);
  float lightPath = .49+.97*uOpen;
  light *= lightPath*(1.-smoothstep(1.,1.73,abs(y-.4*arm)/(.54*arm+.26)));
  light += .76*core*(.8+.42*n.r+.41*facing.b);
  light += band(x,1.21,.446)*band(y,.39,.34)*(.14+.24*opacity.y);
  light = 1.-exp(-1.47*source*uMist*light);
  return vec3(.87,1.,.016)*light + vec3(.095,.04,.27)*pow(light,5.);
}

vec3 asphalt(vec2 pos, float h) {
  if (pos.y>-.18) return vec3(0.);
  vec2 xz = vec2(pos.x*(uLoad-1.)/pos.y,eye*(1.+(1.-uLoad)/pos.y));
  vec3 gritA = grit(xz*vec2(148.,69.)).rgb;
  vec3 gritB = grit(xz*vec2(23.,44.)).rgb;
  float rough = .7*gritA.r+.3*gritB.b;
  float pools = .52*rough+.48*grit(xz*vec2(4.,14.)).g;
  float water = smoothstep(.51,.81,pools);
  float wet = .048+water*1.3+.16*rough*rough;
  float x = pos.x+.31*(gritB.g-.5);
  float shadow = smoothstep(.35,1.,length(xz*vec2(.84,.87)));
  shadow *= .09+.91*smoothstep(.36,1.48,xz.y+.77*smoothstep(.85,2.,pos.x));
  float white = .068+.38*band(x,-1.14,.176)+.26*band(x,.58,.074);
  vec3 spec = vec3(.95,.96,1.)*white;
  spec += vec3(1.,.16,.013)*band(x,.064,.16)*(.33+.54*uOpen);
  spec += vec3(1.,.027,.016)*(.88*band(x,1.456,.288)+.26*band(x,1.662,.091));
  float pool = band(x,.66,.32)+.47*band(x,-.52,.17)+.48*smoothstep(.3,1.25,x);
  spec += sulphur*pool*(.33+.57*uOpen)*uMist;
  return ((spec*wet+.095*pow(gritA.g,4.))*shadow+.007)*(1.-smoothstep(.045,.34,h));
}

vec4 particle() {
  float d = length(vLocal);
  float bokeh = vGrain.z;
  float edge = smoothstep(.81-1.17*bokeh,1.,d);
  vec3 dye = mix(sulphur,vec3(1.,.96,.42),vGrain.w);
  if (vGrain.y>.5) {
    d += .086*sin(10.*vLocal.x+vGrain.w*12.) + .059*cos(7.*vLocal.y);
    edge = smoothstep(.72-.92*bokeh,1.,d);
    float glint = .42*band(d,.67,.155)*max(0.,vLocal.y-.3*vLocal.x);
    dye = vec3(.026+.036*vGrain.w)+glint;
  }
  return vec4(dye,vGrain.x*(1.-edge)*(1.-.4*bokeh));
}

void main() {
  if (uPart==1) {
    colour = particle();
    return;
  }
  vec2 pos = (gl_FragCoord.xy-framing())/scale();
  float h = pos.y+1.-uLoad+.055;
  if (uPart==2) {
    colour = fastback();
    float veil = smoothstep(.83,1.28,pos.x)*(1.-smoothstep(.3,.9+.87*uOpen,h));
    if (veil>.001) {
      vec3 mist = smoke(pos,h)*veil;
      colour.rgb = colour.rgb*(1.-mist.g*.66)+mist;
    }
    return;
  }
  vec3 col;
  bool hit = wheel(pos,col);
  if (!hit) {
    col = asphalt(pos,h);
    // A recessed dark inner liner behind the visible gap around the wheel.
    float liner = smoothstep(-.94,-.62,pos.y)*(1.-smoothstep(1.,1.24,length(pos)));
    col = mix(col,vec3(.009),liner);
  }
  col += smoke(pos,h);
  float contact = band(h,.061,.053)*band(pos.x,.06,.78);
  col += sulphur*contact*uMist*(.16+.34*uOpen);
  colour = vec4(max(col,vec3(0.)),1.);
}
