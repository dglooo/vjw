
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
  // Metal flakes sit underneath the continuous reflection in the lacquer.
  float sky = .068+.098*n.y+.124*band(bank,.37,.57);
  float sheen = sky+.081*band(over,-.35,.26)-.083*band(bank,-.072,.27);
  sheen += .095*band(p.y-shoulder(p.x),-.212,.192)*band(p.x,.11,1.74);
  sheen += .10*band(bank,.35,.15)+.13*band(bank,-.72,.094);
  float hard = .61*band(bank,.381,.037)*band(over,-.2,.76);
  hard += .39*band(bank,.423,.014)*band(over,-.34,.47);
  hard += (.21+.38*max(n.y,0.))*band(over,.72,.047)*band(bank,.36,.64);
  hard += .33*band(bank,-.694,.043)*smoothstep(.06,.72,abs(over));
  hard *= .53+.47*smoothstep(-.35,.873,p.y);
  // Light the rolled lip with a broad source where the curvatures meet.
  hard *= smoothstep(.082,.285,arch(p));
  float metal = max(.014,sheen*(.89+.19*fleck));
  vec3 col = vec3(.92,.956,1.)*metal+hard;
  col += vec3(.16,.014,.005)*band(p.y,.762,.071)*band(p.x,1.43,.426);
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
  float strip = p.y-1.442+.041*along+.067*along*along-.035*uSweep;
  float pillar = p.x+1.7-.304*(p.y-1.14);
  // Faint seat silhouette and embedded heating elements behind the glass.
  vec2 seat = vec2(p.x+2.28-.35*(p.y-1.25)+.26*uYaw.y,p.y-1.186);
  float back = inset(seat,vec2(.225,.414),.131);
  float wire = abs(fract(16.*(p.y-bottom)-.14*along)-.5);
  vec3 glazing = vec3(.031,.043,.061)*(.63+.67*smoothstep(-.36,-.077,pane));
  glazing *= .23+.77*smoothstep(-.032,.009,back);
  glazing += .093*band(back,-.019,.009)*smoothstep(.0,.14,seat.x);
  glazing += vec3(.057,.051,.037)*bell(wire/.064)*smoothstep(.05,.12,pillar);
  glazing += .046*band(strip,.0,.152)+.93*band(strip,0.,.022)*band(along,.14+.26*uSweep,.79);
  glazing += .125*band(strip,.036,.0058)*band(along,.25,.64);
  float post = abs(pillar);
  glazing = mix(vec3(.014+.28*band(post,.024,.004)+.061*band(pillar,-.011,.007)),glazing,smoothstep(.022,.037,post));
  float seal = .065*band(pane,-.053,.005)+.281*band(pane,-.022,.004);
  glazing = mix(glazing,vec3(.012),smoothstep(-.051,-.027,pane)) + seal;
  paint = mix(glazing,paint,smoothstep(.002,.017,pane));
  paint += band(pane,.008,.006)*(.112+.67*topEdge);
  return paint;
}

vec3 sideDoor(vec2 p, vec3 paint) {
  float x = p.x, y = p.y;
  float doorX = -1.692 + .061*band(y,.908,.223)-.302*sq(max(.0,.84-y));
  float closure = fillet(x-doorX,-.51-y,.121);
  float seam = 1.-smoothstep(1.144,1.166,y);
  paint = mix(paint,vec3(.008),seam*cover(abs(closure)-.008));
  paint += seam*band(closure,.012,.0036)*(.09+.33*band(y,.98,.21));
  vec2 lever = p-vec2(-1.936,.811);
  lever -= vec2(lever.y*.31,lever.x*.049);
  float handle = inset(lever,vec2(.221,.056),.045);
  if (handle<.024) {
    float edge = .215*band(handle,.008,.005);
    float grip = inset(lever-vec2(.0,.009),vec2(.215,.031),.026);
    float latch = inset(lever-vec2(.151,.012),vec2(.021,.006),.004);
    float metal = .046+.103*smoothstep(-.012,.041,lever.y);
    metal += .61*band(grip,-.006,.004)*smoothstep(-.03,.028,lever.y);
    metal += .25*band(lever.x,-.074+.098*uSweep,.047)*smoothstep(.015,.028,lever.y);
    metal *= 1.-.91*cover(latch);
    vec3 recess = vec3(.007+.065*band(lever.y,-.041,.005)+metal*cover(grip));
    paint = mix(paint,recess,cover(handle)) + edge;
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
    // Vanes sit under the curved inner lip and recede into the intake.
    float vanes = fract((y-.146*x)*13.);
    float grille = .159*band(vanes,.39,.071)+.053*band(vanes,.54,.136);
    grille *= smoothstep(-.143,-.036,inner)*(1.-smoothstep(-.024,-.003,inner));
    vec3 duct = vec3(.008+fin+.186*band(inner,.002,.006)+ramp+grille);
    duct *= .34+.66*smoothstep(-.024,-.004,cut)+.31*smoothstep(.021,.11,-cut);
    duct += .067*band(cut,-.024,.019)*smoothstep(.23,.57,y);
    paint = mix(paint,duct,cover(cut));
    paint += band(cut,.011,.006)*(.107+.64*band(y,.27,.211)*band(lip,0.,.18));
    paint += .154*band(cut,.023,.006)*smoothstep(.33,.65,y);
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
  // A continuous guide over individually recessed reflector cells.
  float strip = arc-y-.046-.019*sq(u);
  float head = smoothstep(.114,.213,u);
  float prisms = fract(19.*(u+.52*strip));
  float rib = band(prisms,.49,.32);
  float cell = band(strip,.049,.014)*rib*head;
  vec3 inside = vec3(.051,.008,.011)+vec3(.245,.012,.007)*band(lens,-.02,.011);
  inside += vec3(1.24,.136,.029)*cell;
  inside += vec3(.79,.048,.018)*band(strip,.0,.023)*head;
  inside += vec3(.921,.715,.491)*band(strip,.0,.0076)*head;
  inside += vec3(.48,.042,.013)*band(strip,.019,.0045)*rib;
  float glass = .45*band(lens,-.012,.0036)*band(u,.561+.09*uSweep,.234);
  paint = mix(paint,inside+glass,cover(lens));
  paint *= 1.-.79*band(lens,.004,.005);
  paint += vec3(.35,.012,.012)*band(strip,.0,.041)*head;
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
  col += .83*band(fold,-.012,.011)*band(x,.05+.52*uSweep,1.04);
  col += .164*band(fold,-.018,.067)*band(x,.15,1.32);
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
    // Flush filler door, with a shadow on its rolled lip.
    vec2 lid = p-vec2(1.337,.433);
    float cap = length(lid)-.177;
    if (cap<.036) {
      float roll = band(cap,-.018,.011);
      col *= 1.-.46*roll;
      col += (.26-.91*lid.y)*band(cap,.012,.006);
      col += .27*band(cap,-.011,.005)*smoothstep(-.051,.159,lid.y);
      col *= 1.-.947*cover(abs(cap)-.0054);
    }
    float scallop = y-.023+.306*sq(x-1.735);
    float diffuser = fillet(1.26-x-.314*scallop,scallop,.073);
    float fin = fract(10.*(scallop+.01));
    vec3 outlet = vec3(.013+.092*band(fin,.34,.052)+.033*band(fin,.26,.151));
    float marker = inset(vec2(x-1.606,scallop+.061),vec2(.277,.031),.022);
    outlet += vec3(.254,.017,.003)*cover(marker)*(.67+.33*sq(sin(144.*x)));
    outlet += vec3(.28,.02,.0)*band(marker,-.012,.005);
    outlet *= .46+.54*smoothstep(-.009,.063,-diffuser);
    col = mix(col,outlet,cover(diffuser))+.25*band(diffuser,.009,.006);
  }

  float skirt = y-sill;
  float weave = .5+.5*sin(x*163.+skirt*191.)*sin(skirt*138.-x*78.);
  col *= mix(.081+.11*weave,1.,smoothstep(.103,.139,skirt));
  col += .25*band(skirt,.023,.006)*band(x,-1.891,.811);
  col += .13*band(skirt,.078,.011)*band(x,-1.75,1.46);
  float chamfer = smoothstep(.038,.063,opening);
  float bright = .113+.44*band(y,.956,.191);
  col = mix(vec3(.022+.087*max(0.,y)),col,chamfer)+bright*band(opening,.057,.006);
  col *= .24+.76*smoothstep(.0,.033,opening);
  return vec4(col,alpha);
}
