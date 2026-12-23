// One steel shard per instance, eight corners. uKind 0 the fist, 1 the heap, 2 the field lines.
layout(location=0) in vec4 aSpot;
layout(location=1) in vec4 aFace;
layout(location=2) in vec4 aGrain;
uniform int uKind;
const float LINES = 13.; // on each side of the fist
out vec3 vPos;
flat out vec3 vSee, vGlow, vForm; // vForm: lit form, light from above, rim
flat out vec2 vLook; // glint, laser

vec3 dice(uint i) { return vec3(hash(i),hash(i+1u),hash(i+2u)); }
vec3 bezier(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  float s = 1.-t;
  return s*s*s*a+3.*s*s*t*b+3.*s*t*t*c+t*t*t*d;
}
// The pile the fist comes from and falls back to. Sub raises magnetic spires in it.
vec3 pile(uint i, out vec3 up, out vec3 spire) {
  vec3 r = dice(i+11u);
  float rad = 1.62*sqrt(-log(1.-.965*r.x)), a = 2.*pi*r.y;
  vec2 q = rad*vec2(cos(a),.8*sin(a));
  vec2 cell = q/.46;
  vec2 g = vec2(floor(cell.x+.5*mod(floor(cell.y),2.)),floor(cell.y));
  vec2 c = (g+vec2(.5-.5*mod(g.y,2.),.5))*.46;
  float own = hash(uint(int(g.x)+40)*97u+uint(int(g.y)+40)*131u);
  c += .16*(vec2(own,fract(own*17.))-.5);
  vec2 off = q-c;
  float ring = front(rad,4.8,.42,2.4);
  float pull = (.15+.46*uSwell*own+.52*ring*(.4+.6*own))*(.35+.65*own)*smoothstep(3.2,.5,rad);
  float cone = exp(-dot(off,off)/.006)*.76+exp(-dot(off,off)/.026)*.24;
  vec3 p = vec3(q.x,ground(q)+.06*r.z+pull*cone,q.y);
  up = normalize(vec3(off.x*pull*cone*26.+.30*q.x*exp(-rad*rad/3.4),1.,off.y*pull*cone*26.+.30*q.y*exp(-rad*rad/3.4)));
  p.xz -= off*min(.85,4.*pull)*sqrt(cone);
  spire = vec3(-2.6*off.x,1.,-2.6*off.y)*smoothstep(.02,.10,pull*cone);
  return p;
}
// Breath, clench, twist and the kick's compression front, all on the assembled form.
vec3 flex(vec3 p, vec3 n, out float hit) {
  float body = smoothstep(-1.,.5,p.y), top = smoothstep(1.75,2.9,p.y);
  hit = front(p.y+1.2,8.6,.38,1.7)*body;
  p.xz *= 1.+uSwell*(.068*body-.03*top);
  p.y -= .085*uClench*top;
  p.z += .05*uClench*top;
  p += n*(.15*hit+.02*uSwell*body);
  p.y -= .09*hit;
  p.xz = spin(-uTwist*smoothstep(-1.1,2.3,p.y))*p.xz;
  return p;
}
// Most grains climb the arm that already stands, winding with its strands.
// The others are thrown wide and drawn in along the field.
vec3 rise(vec3 h, vec3 f, vec3 n, vec3 r, float side, bool wild, float t) {
  float e = t*t*(3.-2.*t);
  float a = atan(f.x,f.z+.3);
  vec3 b = wild ? h+vec3(side*(.7+1.9*r.y),1.2+1.5*r.z,.9*(r.y-.4)) : vec3(1.22*sin(a),-.75+.3*r.z,.92*cos(a));
  vec3 c = wild ? f+n*(.8+1.2*r.z)+vec3(side*.3,.45,0.) : f+n*(.10+.34*r.y*r.y)-vec3(0.,.45+.6*r.z,0.);
  vec3 p = bezier(h,b,c,f,e);
  p.xz = spin(wild ? side*1.7*(1.-e)*e : .85*(1.-e)*smoothstep(0.,.3,e))*p.xz;
  return p;
}
// Without current the grains drop, run down the arm and spread at its foot.
vec3 fall(vec3 h, vec3 f, vec3 n, vec3 r, float t) {
  float q = 1.-t, drop = pow(q,1.3+1.5*r.y);
  vec3 p = mix(f,h,vec3(q*q,drop,q*q));
  // The falling mass slumps into a cone instead of keeping the outline of the fist.
  p.xz *= 1.-.42*sin(pi*q)*smoothstep(-.5,1.7,p.y);
  p.xz += n.xz*(.03+.75*pow(r.x,4.))*sin(pi*q);
  return p;
}
void main() {
  uint i = uint(gl_InstanceID)*23u+7u+uint(uKind)*7919u;
  vec3 r = dice(i), s = dice(i+3u), w = dice(i+6u);
  vec3 c = vec3(gl_VertexID&1,(gl_VertexID>>1)&1,(gl_VertexID>>2)&1)*2.-1.;
  vec3 p, axis, macro;
  float len, wide, tip, ao = 1., heat = 0., hit = 0., nail = 0., rim = 0.;
  if (uKind == 0) {
    vec3 n = aFace.xyz, up = n, spire = vec3(0.), fly = vec3(0.), f = flex(aSpot.xyz,n,hit);
    vec3 flow = aGrain.xyz;
    mat2 twist = spin(-uTwist*smoothstep(-1.1,2.3,aSpot.y));
    n.xz = twist*n.xz;
    flow.xz = twist*flow.xz;
    float high = clamp((aSpot.y+1.15)/4.35,0.,1.);
    // Up: the wrist first, the knuckles last. Down: the knuckles let go first, in clumps.
    ivec3 lump = ivec3(aSpot.xyz*vec3(2.6,3.1,2.)+.35*sin(aSpot.yzx*4.)+40.);
    float clump = hash(uint(lump.x)+uint(lump.y)*71u+uint(lump.z)*337u);
    bool wild = s.x > .74;
    float late = wild ? .52*high+.40*r.x : .80*high+.16*r.x, early = .34*(1.-high)+.52*clump+.14*r.y;
    float up1 = clamp((uOpen-late*.58)/.42,0.,1.);
    float down = clamp((uOpen-(1.-early)*.60)/.40,0.,1.);
    float t = mix(down,up1,uPower);
    p = f;
    if (t < .9999) {
      vec3 home = pile(i,up,spire);
      p = home;
      if (t > .0001) {
        float side = home.x+.7*(r.z-.5) < 0. ? -1. : 1., dt = t < .96 ? .03 : -.03;
        p = mix(fall(home,f,n,s,t),rise(home,f,n,s,side,wild,t),uPower);
        fly = (mix(fall(home,f,n,s,t+dt),rise(home,f,n,s,side,wild,t+dt),uPower)-p)*sign(dt);
      }
    }
    float air = smoothstep(0.,.10,t)*(1.-smoothstep(.80,1.,t));
    float set = smoothstep(mix(.70,.82,uPower),mix(.92,1.,uPower),t);
    bool seam = aGrain.w > 1.5;
    nail = seam ? 0. : smoothstep(.6,.95,aGrain.w);
    float loose = seam ? 0. : min(1.,2.*aGrain.w), calm = smoothstep(.02,.10,aFace.w);
    // Spines stand along the field on the knuckles and the outline.
    float spine = step(1.-.028-.10*smoothstep(1.,2.9,aSpot.y)*smoothstep(-.1,.8,n.y+.7*abs(n.x)),w.x)*(1.-nail);
    spine *= 1.-calm;
    float lift = mix(.05+.22*w.y*w.y,1.35,spine)+1.3*hit*(.25+w.z)+.12*uClench*w.y;
    vec3 across = cross(n,flow);
    vec3 lie = normalize(flow+across*(w.z-.5)*mix(mix(.75,2.3,max(loose,smoothstep(-.45,-1.1,aSpot.y))),.1,max(nail,calm)));
    vec3 stand = normalize(lie*(1.-.75*spine)+n*lift*(1.-nail)+vec3(0.,.25*spine,0.));
    float turn = 2.*pi*w.x;
    vec3 rest = normalize(vec3(cos(turn),.25*w.y,sin(turn))*(1.-.8*spire.y)+spire*1.2);
    rest = normalize(rest+.16*(.3+uGlint)*sin(uClock*(4.+9.*s)+6.3*w)*step(.6,s.x));
    rest = normalize(mix(rest,vec3(.5*(w.x-.5),1.,.5*(w.z-.5)),.85*uPower));
    axis = mix(rest,stand,set);
    axis = normalize(mix(axis,normalize(fly+1e-5)+.5*sin(uClock*(3.+5.*r)+6.3*s)*(1.-uPower),air));
    macro = normalize(mix(up,n,set));
    len = mix(.050,.088,w.y*w.y)*mix(1.,(1.2+1.2*w.z*w.z)*mix(.62,1.,smoothstep(1.4,2.5,aSpot.y))*(1.+.7*hit),spine)*mix(1.,1.1,nail)*mix(1.,.78,loose)*(1.-.45*calm);
    wide = mix(.0092,.0150,s.z*s.z)*mix(1.,2.8,nail)*mix(1.,.85,spine);
    p += axis*len*.72*spine*set;
    // Deep, dark grains are broader: they close the gaps between the bright ones.
    wide *= mix(1.5,1.+1.5*smoothstep(.40,.05,aSpot.w)*(1.-spine),set);
    tip = mix(.35,.06,max(spine,step(.5,s.y)));
    ao = mix(mix(.62+.38*r.z,(.16+.78*r.z*r.z)*(.35+.65*smoothstep(-.9,.8,p.z)),air),aSpot.w,set);
    rim = mix(mix(.30,.10+.30*step(.8,r.y),air),1.,set);
    heat = aFace.w*set;
    // A few loose grains hop on every kick, some of them into the laser.
    float beat = min(min(uStrokes.x,uStrokes.y),min(uStrokes.z,uStrokes.w));
    float jump = max(0.,(1.1+3.2*w.z*w.z)*beat-4.6*beat*beat)*step(.978,w.y)*(1.-smoothstep(0.,.1,t));
    p.y += jump;
    p.xz += jump*.5*(r.xz-.5);
    if (seam) { len = .034; wide = .0045; }
  } else if (uKind == 1) {
    vec2 q = vec2((2.*r.x-1.)*(halfWidth()+.9),mix(-2.7,3.3+15.*(1.-fit()),pow(r.y,.8)));
    float bump = ground(q);
    vec2 e = vec2(.05,0.);
    macro = normalize(vec3(bump-ground(q+e),.05,bump-ground(q+e.yx)));
    hit = front(length(q),5.2,.5,2.8)+1.6*exp(-sq((length(q)-7.*uSurge)/.5)-3.*uSurge);
    p = vec3(q.x,bump+.05*s.x+.07*hit*w.x,q.y);
    float turn = 2.*pi*w.y;
    axis = vec3(cos(turn),0.,sin(turn))+2.2*exp(-dot(q,q)/4.)*normalize(vec3(q.x+.55*q.y,0.,q.y-.55*q.x)+1e-4);
    axis = normalize(normalize(axis)+macro*(1.05*s.y-.22+.5*hit*w.z));
    float big = pow(s.z,7.);
    len = mix(.038,.074,w.z)*(1.+1.5*big);
    wide = mix(.010,.017,w.x)*(1.+1.2*big);
    tip = .15;
    ao = .10+1.15*s.x*s.x;
  } else {
    // Loose steel on the magnet's field lines, dashed along distinct threads.
    float side = gl_InstanceID%2 == 0 ? -1. : 1.;
    float line = floor(r.x*LINES), seed = hash(uint(line)*17u+uint(gl_InstanceID%2)*5u+3u);
    float reach = pow(line/LINES,.85), stray = step(.66,s.y)*(.22+pow(s.x,3.));
    float t = fract(r.y+uFlow*(.75+.5*seed)*(1.+.3*stray));
    // Out from under the plate, together past the fist, then in to the wrist.
    vec3 a = vec3(1.35+1.30*reach,3.42,.9*(seed-.3));
    vec3 b = vec3(2.70+.62*reach+.3*(seed-.5),3.05,1.1*(seed-.5));
    vec3 d = vec3(2.75+.55*reach+.8*(seed-.5),.90-.4*seed,1.3*(seed-.4));
    vec3 f = vec3(.92+.62*reach*reach,-.30-.35*seed,.9*(seed-.2));
    // A third of the grains let go of their line and rain on the heap around the wrist.
    if (stray > 0.) f = vec3(1.5+2.6*s.z,-1.25,.4+1.8*(w.x-.5));
    vec3 loose = (dice(i+9u)-.5)*(.032+.9*stray+.70*t*t*t);
    // Steel gathers speed on the way down, so the lines are densest at the rim.
    float e = pow(t,1.35);
    p = bezier(a,b,d,f,e)+loose;
    vec3 next = bezier(a,b,d,f,e+.02)+loose;
    p.y = max(p.y,ground(vec2(side*p.x,p.z))+.02);
    p.x *= side;
    next.x *= side;
    axis = normalize(next-p+.012*(w-.5));
    macro = normalize(vec3(side,.3,.4));
    // The current feeds the lines from the rim. Without it they drain into the heap.
    float ragged = .30*(hash(uint(line)*7u+uint(gl_InstanceID%2)+91u)-.5)+.16*(r.z-.5);
    float leak = max(1.35*uOpen+ragged*smoothstep(1.,.8,uOpen),.12+.28*uSwell*(.4+.6*seed)+.5*ragged);
    float fed = mix(smoothstep(0.,.10,t-1.+leak),smoothstep(0.,.10,1.5*uOpen+ragged-t+.1*step(.99,uOpen)),uPower);
    fed *= smoothstep(0.,.03,t)*(1.-smoothstep(.95,1.,t));
    len = mix(.024,.060,w.y*w.y)*(1.+.7*smoothstep(.30,.0,t))*fed;
    wide = mix(.0045,.0080,w.z)*step(.01,fed);
    tip = .5;
    ao = .28+.60*fract(9.*seed);
  }
  vSee = normalize(vec3(0.,level,eye)-p);
  float metal = (.36+1.10*r.x*s.z)*(1.-.72*nail)*(uKind == 2 ? 1.25 : 1.);
  float wrap = clamp(.24+.80*dot(macro,KEY),0.,1.), edge = pow(max(0.,1.-abs(dot(macro,vSee))),2.1);
  float near = exp(-abs(p.y)/.10)+.34*exp(-abs(p.y)/.24);
  // The hall swallows the heap away from the lamps.
  float seen = uKind == 2 ? 1. : mix(1.,.80*exp(-dot(p.xz,p.xz)/19.)*smoothstep(3.6+13.*(1.-fit()),1.7,p.z)+.04,smoothstep(-.10,-.85,p.y));
  if (uKind == 1) seen *= 2.1;
  else if (uKind == 0) seen *= 1.+uPower*(.28*smoothstep(1.3,.3,p.y)-.95*smoothstep(.15,-.55,p.y));
  vForm = vec3(metal*seen*(1.-.55*min(near,1.))*vec2((.16+1.45*wrap)*ao*mix(ao,1.,.25),.42*ao*ao*max(macro.y,0.)),
    rim*edge*mix(edge,1.,.45)*(.45+.55*ao)*(.5+.5*metal)*(.30+.70*uPower)*smoothstep(-1.1,.1,p.y));
  // The laser only reaches the grains around its own plane. The snare throws a short slanted band on the form.
  vec2 band = (vec2(p.x-.35*uBand.z,p.y-uBand.x)*mat2(1.,-.42*uBand.z,.42*uBand.z,1.))/vec2(.80,.11);
  float hop = uKind == 2 ? 0. : uBand.y*exp(-dot(band,band));
  vLook = vec2(step(.965,hash(i+13u+uint(uSpark)*101u))*uGlint*1.4*ao,(near*1.5+hop*2.6)*(.3+.7*ao)*metal);
  vGlow = vec3(1.,.13,.008)*min(heat,1.)*(.30+.25*uSwell)+vec3(1.,.34,.03)*max(0.,heat-1.)*1.5;
  vec3 flat0 = abs(axis.y) < .9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.);
  vec3 u = normalize(cross(axis,flat0));
  vec3 v = cross(u,axis);
  // Heap flakes show their broad side upward, the rest roll freely about their length.
  float roll = uKind == 1 ? 1.5*(r.z-.5) : 2.*pi*s.x;
  if (nail > .5) {
    u = normalize(cross(axis,macro));
    v = cross(u,axis);
    roll = .12*(s.x-.5);
  }
  vec3 su = cos(roll)*u+sin(roll)*v, sv = cos(roll)*v-sin(roll)*u;
  // Never thinner than a pixel, or the tips break up into beads.
  vec2 thick = max(wide*(c.x > 0. ? tip : .72)*vec2(1.,.42),tall/uRes.y*vec2(.85,.65)*step(1e-5,wide));
  p += axis*(c.x*len+c.y*wide*.55)+su*c.y*thick.x+sv*c.z*thick.y;
  vPos = p;
  gl_Position = project(p);
}
