#version 300 es
precision highp float;
uniform float uOpen, uFlow, uHit, uTravel;
in vec2 vTex;
flat in vec2 vSpan;
flat in int vKind;
in vec4 vInfo;
out vec4 outColor;
const vec3 ice = vec3(.81,.91,1.);
const vec3 zinc = vec3(.13,.19,.285);
const vec3 cobalt = vec3(.036,.235,.81);
float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float bell(float x) { return 1./(1.+x*x); }
float line(float x, float w, float aa) {
  return 1.-smoothstep(w-.5*aa,w+.5*aa,abs(x));
}

vec3 tower() {
  float seed = vInfo.x;
  float light = vInfo.y;
  float high = clamp(vInfo.z,0.,1.);
  float angle = vInfo.w;
  vec2 edge = min(vTex,vSpan-vTex);
  vec2 fw = max(fwidth(vTex),vec2(.002));
  float trim = max(line(edge.x,.046,fw.x),line(edge.y,.048,fw.y));
  float grain = hash(floor(vTex*18.))-.5;
  float stone = hash(floor(vTex*vec2(1.2,2.7))+seed);
  float streak = hash(vec2(seed,floor(vTex.x*8.)));
  float glaze = .5+.5*sin(4.*angle+3.*uTravel-uFlow);
  float scan = bell(24.*(high-.52-.36*sin(uFlow+3.*angle)));
  float style = hash(vec2(seed,5.));
  float side = .23+1.12*light;
  vec3 base = mix(zinc,vec3(.255,.306,.395),.75*style)*(.61+.44*grain+.37*stone+.31*streak)*side;
  vec3 rim = vec3(.33,.52,.77)*(.18+.82*light+.56*glaze);
  if (vKind==3) return .23*base+rim*(.23+.54*line(edge.y,.33,fw.y));

  if (vKind==7) {
    vec2 p = vTex/vSpan-.5;
    float r = length(p);
    float blades = .5+.5*cos(12.*atan(p.x,p.y+.0001)+r*8.);
    return base*(.18+.22*blades+.49*smoothstep(.38,.42,r)) +
      rim*(.62*trim+.48*line(r-.38,.027,fw.x)+.2*line(r-.08,.048,fw.x));
  }

  if (vKind==1) {
    float lip = min(edge.x,edge.y);
    vec2 seam = abs(fract(vTex*1.6)-.5);
    float panel = max(line(seam.x,.032,1.6*fw.x),line(seam.y,.043,1.6*fw.y));
    float curb = line(lip-.22,.037,fw.x);
    float runoff = .5+.5*sin(.6*vTex.y+vTex.x*.45+seed);
    return base*(.85-.27*panel)*(.46+.6*runoff)*(.53+.47*smoothstep(.05,.62,lip)) + rim*(trim*.84+curb*.33);
  }
  if (vKind==2) {
    float vents = line(fract(vTex.y*7.)-.5,.24,max(.01,7.*fw.y));
    float frame = smoothstep(.07,.14,edge.x)*smoothstep(.1,.17,edge.y);
    float ledge = line(fract(vTex.y*.29)-.5,.043,.29*fw.y);
    return base*(.61-.41*vents*frame) + rim*(trim*.52+ledge*.26);
  }

  // Three building types. Long rows of office glazing, narrow paired
  // apartments or punched openings separated by heavy concrete piers.
  float glass = step(.66,style), slab = 1.-step(.32,style);
  vec2 count = floor(vSpan*vec2(.96+.46*style,.97+.44*hash(vec2(seed,47.)))+.5);
  vec2 uv = vTex*count/vSpan;
  vec2 cell = floor(uv), q = abs(fract(uv)-.5);
  vec2 px = max(fwidth(uv),vec2(.003));
  float haze = smoothstep(.34,1.44,max(px.x,px.y));
  float band = hash(vec2(cell.y,seed));
  float unit = hash(cell+vec2(seed,3.*seed));
  float floors = mod(cell.y,4.+floor(style*6.));
  float blank = step(floors,.5);
  float pier = step(mod(cell.x,3.+glass),.5)*(1.-glass);
  float lit = smoothstep(.599,.696,unit+(.19+.49*glass)*(band-.5));
  lit *= (1.-pier)*(1.-blank)*(1.-.34*glass);
  vec2 opening = vec2(.285+.136*glass-.091*slab,.299-.098*glass+.044*slab);
  float pane = line(q.x,opening.x,px.x)*line(q.y,opening.y,px.y);
  float cut = line(q.x,opening.x+.056,px.x)*line(q.y,opening.y+.052,px.y);
  float divider = line(q.x,.021+.015*glass,px.x)*(1.-smoothstep(.035,.13,px.x));
  float sill = line(q.y-opening.y-.04,.024,px.y)*line(q.x,.35,px.x);
  float joint = line(q.y-.47,.027,px.y);
  float shade = .54+.46*smoothstep(.01,.1,1.2-fract(uv.y)-.66*hash(cell.yx+seed));
  float white = (.69+.42*band+.14*unit)*(1.-.78*divider)*shade;
  float display = mix(lit*white*pane,.051,haze);
  float halo = mix(lit*bell(q.x*3.)*bell(q.y*3.),.076,haze);

  float banding = line(fract((uv.y+.2)/4.)-.5,.055,.25*px.y);
  float ribs = line(fract(uv.x/3.)-.17,.037,.33*px.x);
  vec3 wall = base*(.41+.38*high)*(.82+.31*band-.39*joint-.61*cut*(1.-pier));
  wall *= 1.-.48*banding-.19*blank;
  wall += rim*(sill*.13+trim*.53+joint*.072+(.18*ribs+.072*banding)*glaze);
  wall += cobalt*(.05*glaze+.086*scan)*high;
  wall += ice*(display+.28*halo)*(.85+.19*high);
  wall += (ice*halo+rim*trim)*scan*uHit*.46;
  return wall;
}

vec3 street() {
  float x = vTex.x, s = vTex.y;
  vec2 px = max(fwidth(vTex),vec2(.001));
  float beacon = bell(7.*sin(.157079633*s-uFlow));
  if (vKind==6) return ice*(.54+.56*beacon)+cobalt*.36;
  if (vKind==5) {
    float joint = line(fract(.6*s)-.5,.06,max(.01,.6*px.y));
    return zinc*(.86-.7*joint) + ice*line(x-.82,.056,px.x)*(.42+.41*beacon);
  }

  float t = abs(x);
  float lane = floor(t);
  float id = hash(vec2(lane,sign(x)));
  // Opposing ribbons of long exposures. The cycle repeats exactly at
  // the end of the 600-unit viaduct, even with independent lane speeds.
  float run = s + sign(x)*uFlow*(24.+18.*id)+52.*id;
  float train = fract(run*(2.+floor(5.*id))/600.);
  float peak = smoothstep(.12,.31,train)*(1.-smoothstep(.58,.96,train));
  float lead = bell(70.*(train-.41));
  float q = abs(fract(t)-.5);
  float pair = line(q-.187,.045,px.x);
  float cloud = bell((q-.187)*10.);
  float flare = bell(q*4.2);
  float unlit = smoothstep(.06,.18,t)*(1.-smoothstep(6.,6.24,t));
  float speed = .23+.57*peak+.44*lead;
  float beam = (1.32*pair+.8*cloud+.51*flare)*speed;
  float farMix = smoothstep(.12,.66,px.x);
  beam = mix(beam,.86*speed,farMix);
  vec3 asphalt = zinc*(.49+.22*hash(floor(vec2(x*25.,s*.65))));
  float dash = line(q-.5,.018,px.x)*step(.64,fract(.2*s));
  vec3 c = asphalt + (ice*beam + vec3(.26,.46,1.)*(.24*speed+.15*cloud))*unlit;
  c += ice*(.32*dash+.76*line(t-6.36,.055,px.x)+.55*line(x,.035,px.x));
  return c + (.12+.16*uHit)*beacon*ice;
}

void main() {
  vec3 c = vKind>=4 && vKind<=6 ? street() : tower();
  float dist = 1./gl_FragCoord.w;
  float air = smoothstep(29.,166.,dist)*(.55+.26*uOpen);
  vec3 fog = mix(vec3(.041,.11,.25),vec3(.098,.28,.69),uOpen);
  outColor = vec4(mix(c,fog,air),1.);
}
