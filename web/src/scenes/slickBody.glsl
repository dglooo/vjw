
// Side-profile fastback. Coordinates stay on the stamped sheet as the rear
// suspension moves, including the glass seals, lamp housing and shut lines.
in vec3 vPanel, vNormal;
float sq(float x) { return x*x; }
float fillet(float a, float b, float radius) {
  return max(a,b) + .25*sq(max(0.,radius-abs(a-b)))/radius;
}
float cover(float d) { return clamp(.5-d*scale(),0.,1.); }
float inset(vec2 p, vec2 size, float r) {
  vec2 d = abs(p)-size+r;
  return min(max(d.x,d.y),0.)+length(max(d,0.))-r;
}

vec3 graphite(vec2 p) {
  vec3 n = normalize(vNormal);
  vec3 ray = normalize(vPanel-eye*vec3(-uYaw.y,0.,uYaw.x));
  vec3 h = reflect(ray,n);
  float fleck = grit(p*381.).b-.5;
  float bank = h.y+.085*h.x-.072*uSweep;
  float over = h.x+.19*h.y-.061*uSweep;
  float sheen = .048+.061*n.y+.087*band(bank,.37,.55)+.046*band(over,-.35,.26);
  sheen += .081*band(p.y-shoulder(p.x),-.212,.19)*band(p.x,.11,1.74);
  sheen += .10*band(bank,.35,.15)+.13*band(bank,-.72,.094);
  float hard = .66*band(bank,.381,.027)*band(over,-.2,.86);
  hard += (.21+.38*max(n.y,0.))*band(over,.72,.047)*band(bank,.36,.64);
  hard += .26*band(bank,-.694,.034);
  // Light the rolled lip with a broad source where the curvatures meet.
  hard *= smoothstep(.082,.285,arch(p));
  vec3 col = vec3(.93,.946,1.)*max(.013,sheen+.078*fleck)+hard;
  // Reflection of the backlit smoke in the flanks of the bumper.
  col += sulphur*uMist*(.05+.18*uOpen)*smoothstep(.59,.92,h.x)*(1.-smoothstep(.55,.91,p.y));
  return col;
}

vec3 greenhouse(vec2 p, vec3 paint) {
  float along = p.x+2.27;
  float top = 1.791-.107*along-.075*sq(along);
  float bottom = 1.14+.032*along+.028*sq(along);
  float pane = fillet(p.y-top,bottom-p.y,.067);
  if (pane>.034) return paint;
  float topEdge = smoothstep(.0,.13,p.y-bottom);
  float strip = p.y-1.419+.023*along+.055*along*along-.037*uSweep;
  vec3 glazing = vec3(.011,.013,.018)+.033*band(strip,0.,.14);
  glazing += .95*band(strip,0.,.019)*band(along,.18+.26*uSweep,.81);
  float pillar = abs(p.x+1.7-.304*(p.y-1.14));
  glazing = mix(vec3(.015)+.39*band(pillar,.018,.0036),glazing,smoothstep(.014,.024,pillar));
  float edge = .097*band(pane,-.054,.004)+.39*band(pane,-.019,.0037);
  glazing = mix(glazing,vec3(.017),smoothstep(-.041,-.026,pane)) + edge;
  paint = mix(glazing,paint,smoothstep(.002,.017,pane));
  paint += band(pane,.008,.004)*(.17+.84*topEdge);
  return paint;
}

vec3 sideDoor(vec2 p, vec3 paint) {
  float x = p.x, y = p.y;
  float doorX = -1.692 + .061*band(y,.908,.223)-.302*sq(max(.0,.84-y));
  float closure = fillet(x-doorX,-.51-y,.121);
  float seam = 1.-smoothstep(1.144,1.166,y);
  paint = mix(paint,vec3(.008),seam*cover(abs(closure)-.008));
  paint += seam*band(closure,.012,.0036)*(.09+.33*band(y,.98,.21));
  vec2 lever = p-vec2(-2.045,.811);
  lever -= vec2(lever.y*.31,lever.x*.049);
  float handle = inset(lever,vec2(.221,.056),.045);
  if (handle<.024) {
    float edge = .27*band(handle,.004,.0038);
    vec3 metal = vec3(.026+.109*smoothstep(.005,.088,lever.y+.04));
    metal *= smoothstep(-.035,-.024,lever.y);
    paint = mix(paint,mix(metal,vec3(.006),smoothstep(-.012,-.004,handle)),cover(handle)) + edge;
  }

  // Sculpted scoop, rolled intake edge and a deeply recessed return.
  float lip = -1.399+.55*y-x;
  float entry = fillet(-1.83+.394*y-x,-lip,.09);
  float ceiling = .70+.154*(x+1.04)-.55*sq(x+1.04);
  float base = -.194-.195*(x+1.41)+.41*sq(x+1.41);
  float cut = fillet(entry,fillet(y-ceiling,base-y,.039),.108);
  if (cut<.038) {
    float inner = lip-.06-.07*band(y,.28,.255);
    float fin = .085*band(inner,-.007,.008)*grit(p*120.).b;
    float bounce = band(y,.082+.201*(x+1.43)+.019*uSweep,.015);
    float ramp = .016+.175*(1.-smoothstep(.04,.51,y))+.55*bounce;
    ramp *= smoothstep(-.009,.007,inner)*(1.-smoothstep(.42,.539,y));
    vec3 duct = vec3(.008+fin+.097*band(inner,.002,.006)+ramp);
    duct += .067*band(cut,-.024,.019)*smoothstep(.23,.57,y);
    paint = mix(paint,duct,cover(cut));
    paint += band(cut,.008,.004)*(.13+.74*band(y,.27,.211)*band(lip,0.,.18));
  }
  return paint;
}

vec3 redLens(vec2 p, vec3 paint) {
  float x = p.x, y = p.y;
  float u = x-.897;
  float arc = .922-.008*u-.043*sq(u);
  float casing = fillet(y-arc,arc-.045-.097*smoothstep(.012,.344,u)-y,.026);
  float lens = fillet(casing,.91-x+1.49*(arc-y),.029);
  if (lens>.114) return paint;
  float strip = arc-y-.052-.021*sq(u);
  float head = smoothstep(.154,.232,u);
  vec3 inside = vec3(.048,.006,.009)+vec3(.31,.014,.009)*band(lens,-.018,.013);
  inside += vec3(.32,.026,.01)*band(strip,.019,.056)*head;
  inside += vec3(1.27,.071,.014)*band(strip,.0,.019)*head;
  inside += vec3(.37,.69,.56)*band(strip,.0,.0058)*head;
  inside += .094*band(lens,-.012,.0028)+.23*band(lens,-.142,.01);
  paint = mix(paint,inside,cover(lens));
  paint += vec3(.41,.015,.01)*band(strip,.0,.062)*head;
  return paint;
}

vec4 fastback() {
  vec2 p = vPanel.xy;
  float x = p.x, y = p.y;
  float roof = 1.929-.117*(x+2.25)-.036*sq(x+2.25);
  float tail = 1.125+.146*sq(max(0.,x-.968));
  float crown = fillet(roof,tail,.092);
  float end = 1.833-.09*smoothstep(.62,.864,y)-.044*smoothstep(.83,1.,y)
            + .121*smoothstep(1.,1.242,y)-.298*sq(max(.0,.56-y));
  float sill = -.706+.019*x+.212*smoothstep(1.02,1.685,x);
  float opening = arch(p);
  float silhouette = fillet(fillet(x-end,y-crown,.036),sill-y,.117);
  float alpha = cover(max(silhouette,-opening));
  if (alpha<=0.) discard;

  vec3 col = graphite(p);
  float fold = y-shoulder(x);
  // White strip reflected across the rolled quarter, with a return at the
  // arched roof line and a thinner edge on the upturned lip.
  col += .94*band(fold,-.012,.009)*band(x,.05+.52*uSweep,1.25);
  col += .12*band(fold,-.018,.041)*band(x,.15,1.32);
  col += .24*band(y-crown,-.016,.004)+.46*band(y-crown,-.006,.005);
  col += .27*band(x-end,-.009,.006)*band(y,1.104,.139);
  if (x<-.22) col = greenhouse(p,col);
  if (x<-.92) col = sideDoor(p,col);

  if (x>.51) {
    float spoiler = smoothstep(1.04,1.484,x)*smoothstep(.966,1.004,y+.16*(x-1.1));
    float wing = y-tail;
    col = mix(col,vec3(.017)+.26*band(wing,-.026,.004)+.77*band(wing,-.009,.008),spoiler);
    float joint = y-.928+.089*sq(x-1.281);
    col *= 1.-.92*cover(abs(joint)-.0044);
    col += .18*band(joint,-.008,.0043);
    col = redLens(p,col);
    float scallop = y-.011+.306*sq(x-1.735);
    float inset = fillet(1.26-x-.314*scallop,scallop,.073);
    col = mix(col,vec3(.018)+.117*band(scallop,-.061,.007),cover(inset));
  }

  float skirt = y-sill;
  col *= .14+.86*smoothstep(.103,.132,skirt);
  col += .17*band(skirt,.015,.004)*band(x,-1.727,.771);
  float chamfer = smoothstep(.038,.063,opening);
  float bright = .16+.54*band(y,.967,.24);
  col = mix(vec3(.022+.087*max(0.,y)),col,chamfer)+bright*band(opening,.057,.0049);
  col *= .24+.76*smoothstep(.0,.033,opening);
  return vec4(col,alpha);
}
