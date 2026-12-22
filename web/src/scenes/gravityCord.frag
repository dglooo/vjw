#version 300 es
precision highp float;
// Analytic oil columns and free drops, including the front half of each
// circular cross-section. The sloping neck tips the reflected studio strips.
uniform float uOpen, uFlow, uTime, uBass, uKick, uThreads;
in vec2 vP;
flat in vec4 vLip, vDrop;
flat in float vAlpha;
flat in int vIndex;
out vec4 color;

float sq(float a) { return a*a; }
float bell(float a) { return exp2(-a*a); }

// A heavier lower lobe and a longer taper towards the feed.
float bead(float y, float r, float elongation) {
  float z = y/max(r,.001);
  return r*sqrt(max(0.,1.-sq(z/(z>0. ? 1. : elongation))))*(1.+.17*min(0.,z));
}

vec3 oil(float x, float r, float slope, float bend) {
  float q = clamp(x/max(r,.01),-1.,1.);
  vec3 n = normalize(vec3(q,-slope-q*bend,sqrt(max(0.,1.-q*q))));
  float key = bell((n.x+.45)*12.)*bell(n.y*1.8);
  float rim = bell((n.x-.73)*18.)*bell(n.y*1.45);
  float cap = bell((n.y+.48)*6.)*bell((n.x-.2)*3.8);
  float light = .035+.095*sq(n.x)+.83*key+.6*rim+.89*cap;
  return mix(vec3(.06),light*vec3(.961,.98,1.),smoothstep(.62,3.2,r));
}

void main() {
  bool centre = vIndex==0;
  float id = float(vIndex);
  float y = vP.y-vLip.y, len = max(1.,vDrop.x-vLip.y);
  float t = clamp(y/len,0.,1.);
  float phase = vDrop.w;
  float force = centre ? uOpen : uFlow;
  float feed = uThreads*(.9+.21*uBass);
  float bulb = vDrop.z*feed;
  float r = max(.48,vLip.w*.237)*feed*(.81+.78*force);
  float travel = 1.84*uTime+.48*force-id*2.36;
  float wave = .029*y-travel;
  float belly = bell(6.3*sin(.52*wave));
  float swing = (2.+6.5*force)*(.36+.086*vLip.w);
  float axis = vLip.x+swing*sin(3.141593*t)*sin(.3*wave+.85*travel+id)*(1.-.56*uKick);
  if (centre) {
    axis += (836.-vLip.x)*smoothstep(0.,1.,t)*uOpen;
    // A compression travels from the hand back to the crown.
    float returnWave = bell(7.*sin(3.141593*(1.-t-1.16*uTime)));
    r += feed*uOpen*(.52+(1.+2.4*uKick)*returnWave);
  }
  float rim = vLip.z*exp2(-max(0.,y)/max(4.,vLip.z*2.6));
  float strand = r*(1.+.13*sin(wave)+(.6+.86*uBass)*belly);
  strand *= 1.-.26*uKick*sin(3.141593*t);
  float dy = y-len;
  float pinch = smoothstep(.55,.68,phase)*(1.-smoothstep(.685,.87,phase));
  if (!centre) strand *= 1.-.95*pinch*bell((dy+1.92*bulb)/max(.1,.94*bulb));
  float shaft = mix(strand,rim,exp2(-max(y,0.)/max(1.,vLip.z*.76)));
  shaft = max(shaft,rim);
  shaft *= 1.-smoothstep(-max(.1,r),.1,dy);

  float tip, detached = 0.;
  if (centre) {
    tip = bead(dy,bulb*mix(.69,.42,uOpen),1.75);
    tip += uOpen*feed*(.73+2.1*uKick)*bell(dy/5.);
  } else {
    float growing = .23+.77*smoothstep(.04,.67,phase);
    tip = bead(dy,bulb*(phase<.68 ? growing : .23),2.15);
    float fall = vP.y-vDrop.y;
    detached = bead(fall,bulb,1.32+.86*bell((vDrop.y-vDrop.x)/47.));
    detached += bead(fall+4.9*bulb,.34*bulb,1.46)*smoothstep(11.,60.,vDrop.y-vDrop.x);
  }
  float radius = sqrt(sq(shaft)+sq(tip)+sq(detached));
  float px = max(.1,abs(dFdy(vP.y)));
  float w = max(.1,abs(dFdx(vP.x)));
  float slope = -dFdy(radius)/px, bend = -dFdy(axis)/px;
  float dx = vP.x-axis;
  float aa = .58*(w+px*min(1.,abs(slope)+abs(bend)));
  float cover = (1.-smoothstep(-aa,aa,abs(dx)-radius))*min(1.,2.*radius/w);
  cover *= smoothstep(-10.,-1.,y);
  vec3 ink = oil(dx,radius,slope,bend);

  // The largest outlets collect on the stage. Each impact disturbs a shallow,
  // foreshortened pool instead of dropping through the floor.
  if (!centre && vLip.w>5.5) {
    float floorY = 922.+8.*sin(3.42*id);
    cover *= 1.-smoothstep(floorY,floorY+2.,vP.y);
    float spread = smoothstep(0.,.95,uFlow)*min(1.,uThreads);
    float impact = bell((vDrop.y-floorY)/111.);
    vec2 puddle = vec2(vP.x-vLip.x,vP.y-floorY)/vec2(6.*vLip.w+6.*uBass,4.1+2.*impact);
    float d = length(puddle);
    float pool = spread*(1.-smoothstep(spread-.12,spread+.12,d));
    ink = mix(ink,vec3(.05+.41*bell(12.*(d-.76))+.5*impact*bell(19.*(d-.42))),pool);
    cover = max(cover,pool);
  }
  color = vec4(ink,vAlpha*cover);
}
