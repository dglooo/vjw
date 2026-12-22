
uniform sampler2D uNoise;
in vec2 vLocal;
in vec4 vGrain;
out vec4 colour;

vec4 grit(vec2 p) { return textureLod(uNoise,p/256.,0.); }
float band(float x, float radius, float width) { return bell((x-radius)/width); }

vec3 brushed(vec3 n, vec3 ray, float grain) {
  vec3 h = reflect(ray,n);
  float soft = h.y+.19*h.x;
  float key = band(soft,.52,.12)+.67*band(soft,-.42,.11);
  float edge = band(soft,.56,.029)+band(h.x,-.84,.06)+band(soft,-.38,.048);
  float white = .094+.12*max(n.y,0.)+.44*key+.69*edge+.17*band(h.x,-.69,.23);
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
  rubberLight *= abrasion*(1.-.7*wear);
  vec3 col = vec3(.97,.97,1.)*max(.009,rubberLight);
  float stripes = band(r,.916,.006)+.32*band(r,.931,.0028);
  col += side*sulphur*stripes*(.46+.18*radial.y+.13*scuff.r);
  col += sulphur*(.095+.29*uOpen)*(smoothstep(.6,1.,-p.y)+grazing*max(0.,p.x));
  return col*(.18+.82*smoothstep(-1.,-.68,p.y));
}

// Three diameters form the six swept, bevelled spokes. The web retreats
// into the dish as it reaches the hub. The brake is on a deeper plane.
float forged(vec3 p, mat2 spin) {
  vec2 q = spin*p.xy;
  float r = length(q);
  float spoke = min(abs(q.y),abs(abs(q.x)*.8660254-abs(q.y)*.5));
  // Flare into the inner barrel and sweep the ends up towards the lip.
  float root = smoothstep(.608,.725,r);
  float edge = spoke-.066-.039*smoothstep(.49,.75,r)-.028*root;
  float hub = r-.223;
  float fillet = max(.068-abs(edge-hub),0.);
  float web = min(edge,hub)-fillet*fillet/.272;
  float front = .25+.133*smoothstep(.18,.7,r)+.041*root;
  vec2 d = vec2(web,abs(p.z-front+.05)-.05)+.022;
  return length(max(d,0.))+min(max(d.x,d.y),0.)-.022;
}

vec3 hubCap(vec2 q, vec3 col) {
  float a = atan(q.y,q.x);
  float r = length(q);
  float b = mod(a,tau/6.)-tau/12.;
  vec2 bolt = vec2(r*cos(b)-.171,r*sin(b));
  float d = length(bolt);
  float hex = max(abs(bolt.x),dot(abs(bolt),vec2(.5,.866)));
  if (d<.039) {
    float rim = band(d,.035,.0025)+band(hex,.024,.003);
    return vec3(.017+(.66-.31*sin(atan(bolt.y,bolt.x)))*rim+.13*band(d,.02,.005));
  }
  if (r>.124) return col;
  float cap = .105+.58*pow(abs(cos(a+.92)),10.)+.19*band(sin(a-.15),.11,.22);
  cap *= .96+.04*sin(433.*r);
  return vec3(cap*(1.-smoothstep(.092,.104,r))+.61*band(r,.112,.003)+.045);
}

vec3 rotor(vec2 q, float r) {
  float a = atan(q.y,q.x);
  float b = (r-.47)*21.;
  float h = fract(a*24./tau+.32*floor(b+.5))-.5;
  float hole = length(vec2(h*1.27,fract(b+.5)-.5));
  float drill = 1.-step(1.5,abs(b));
  float disc = smoothstep(.31,.39,r)*(1.-smoothstep(.574,.586,r));
  float heat = (.29+1.05*uOpen)*band(r,.47,.086);
  vec3 iron = vec3(.078,.06,.046)+vec3(1.48,.215,.017)*heat+vec3(.15,.32,.045)*heat*heat;
  iron *= (.86+.14*grit(vec2(674.*r,a)).g)*(1.-drill*(1.-smoothstep(.097,.20,hole)));
  return vec3(.012)+disc*iron+vec3(.29,.048,.002)*heat*band(r,.475,.167);
}

vec3 lip(vec3 p, vec3 ray, float r) {
  float cut = band(r,.73,.012)-band(r,.748,.01)+.68*band(r,.767,.007);
  vec3 n = normalize(vec3(p.xy*cut*1.6,1.));
  return brushed(n,ray,grit(vec2(535.*r,2.)).g)+.52*band(r,.752,.0055)+.23*band(r,.728,.0035);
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
  if (p.z<.089) return rotor(q,r);
  vec2 e = vec2(.002,0.);
  vec3 n = vec3(forged(p+e.xyy,spin)-forged(p-e.xyy,spin),
                forged(p+e.yxy,spin)-forged(p-e.yxy,spin),
                forged(p+e.yyx,spin)-forged(p-e.yyx,spin));
  n = normalize(n+vec3(0.,0.,.00001));
  vec3 col = brushed(n,ray,brush)*(.32+.68*max(n.z,0.));
  col += vec3(.43,.061,.003)*(.28+uOpen)*band(r,.476,.093)*max(0.,.98-n.z);
  if (r<.218 && p.z>.24) col = hubCap(q,col);
  return col;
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

vec3 smoke(vec2 pos, float h, bool inFront) {
  float x = pos.x+.08;
  float arm = max(.0,x);
  float lift = .43+.77*uOpen;
  float y = h/lift;
  float source = smoothstep(-.49,.28,x)*smoothstep(-.015,.052,h);
  if (inFront) source *= smoothstep(.09,.93,x+.23)*(1.-smoothstep(.05,.36+.19*uOpen,h));
  if (source<.001 || y>1.62*arm+.53) return vec3(0.);

  float t = uFlow;
  vec2 q = vec2(x-.77*t,y-.39*x);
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
  float lightPath = .44+.72*uOpen;
  light *= lightPath*(1.-smoothstep(1.,1.73,abs(y-.4*arm)/(.54*arm+.26)));
  light += .71*core*(.8+.42*n.r+.41*facing.b);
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
  float shadow = smoothstep(.38,.95,length(xz*vec2(.84,.87)));
  float white = .042+.67*band(x,-1.03,.13)+.25*band(x,.58,.074);
  vec3 spec = vec3(.95,.96,1.)*white;
  spec += vec3(1.,.18,.021)*band(x,.15,.18)*(.27+.6*uOpen);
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
  float h = pos.y+1.-uLoad+.071;
  vec3 col;
  bool hit = wheel(pos,col);
  if (!hit) col = asphalt(pos,h);
  col += smoke(pos,h,hit);
  float contact = band(h,.061,.053)*band(pos.x,.06,.78);
  col += sulphur*contact*uMist*(.16+.34*uOpen);
  colour = vec4(max(col,vec3(0.)),1.);
}
