uniform sampler2D uPlate;
in vec2 vUV;
in vec3 vWorld;
in vec4 vDetail;
out vec4 color;

vec3 plate(vec2 p) { return texture(uPlate,p/sheet).rgb; }
float red(vec3 c) { return smoothstep(.019,.10,c.r-max(c.g,c.b)); }

float noise(vec2 p) {
  vec2 k = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(grain(k),grain(k+vec2(1,0)),f.x),
             mix(grain(k+vec2(0,1)),grain(k+1.),f.x),f.y);
}

float oval(vec2 p, vec2 center, vec2 size, float a) {
  return 1.-smoothstep(.62,1.,length((rotate(a)*(p-center))/size));
}

// Borrow material from adjacent dry rubber and an unbroken part of the flange.
// Both the cone mesh and its fixed mounting ring use the same join.
vec3 bare(vec2 px, vec2 d, float r) {
  vec3 c = plate(px);
  float a = atan(-d.y,-d.x+.0001);
  float dust = smoothstep(.19,.39,a)*(1.-smoothstep(.94,1.15,a));
  dust *= smoothstep(25.,45.,distance(px,vec2(334.,304.)));
  dust *= smoothstep(27.,45.,distance(px,vec2(515.,94.)));
  vec2 arc = (rotate(.09+(a-.67)*.29)*vec2(-r,0.))*vec2(.973,1.);
  vec3 dry = mix(plate(hub+arc),plate(hub-d*vec2(.973,1.)),smoothstep(442.,469.,r));
  vec2 roll = rotate(1.52+.84*(a-.67))*vec2(-r,0.)*vec2(.973,1.);
  dry = mix(plate(hub+roll),dry,smoothstep(366.,381.,r));
  return mix(c,dry,dust*smoothstep(252.,315.,r)*(1.-smoothstep(535.,673.,r)));
}

vec3 wall(vec2 px) {
  vec2 d = (px-hub)/vec2(.973,1.);
  float r = length(d);
  vec3 photo = bare(px,d,r);
  if (r<424.) return photo;

  float macro = noise(px*.009), form = noise(px*.043), chip = noise(px*.16);
  float pores = noise(px*.41);
  float grit = grain(floor(px));
  float grit2 = grain(floor(px*1.44));
  float pressure = max(0.,uKick);
  float warp = 44.*(macro-.5)+19.*(form-.5)+8.*(chip-.5)+4.*(pores-.5)+2.7*(grit-.5);
  // A split in the retaining wall, with two fault edges and short forks.
  float angle = atan(d.y,d.x+.0001);
  float split = .109*r*sin(11.*angle+sin(7.*angle))+.81*warp;
  float offshoot = split+.36*(r-542.-136.*sin(9.*angle))+.38*warp;
  float width = (1.21+2.6*pressure+.51*uOpen)*(1.-smoothstep(427.,987.,r));
  float joint = min(abs(split)-width,abs(offshoot)-.43*width);
  float seam = 1.-smoothstep(-.3,1.14,joint);
  float fleck = (.5-grit)*.091 + (.5-grit2)*.062 + (pores-.5)*.079;
  float slab = .815+.074*(macro-.5)+.041*(form-.5) + fleck;
  slab -= .37*(1.-smoothstep(.03,.19,pores))*(.16+.84*chip);
  slab -= .13*bell((r-448.)*.018)+.056*bell((joint-3.)*.3);
  slab += .077*bell((joint-1.55)*1.9);
  vec3 rock = vec3(.99,.985,1.)*(slab*(1.-seam*.82));
  float radius = r - warp - 28.*sin(13.*angle);
  float front = 448.+660.*smoothstep(.03,.85,uOpen);
  float grown = 1.-smoothstep(front-17.,front+33.,radius);

  // Clear the plate's airborne petals and their cast shadows. Live hats
  // put both back at a new depth on every launch.
  float clear = oval(px,vec2(1350.,726.),vec2(203.,65.),.60);
  clear = max(clear,oval(px,vec2(1472.,811.),vec2(247.,125.),.44));
  clear = max(clear,oval(px,vec2(1171.,915.),vec2(185.,68.),.60));
  clear = max(clear,oval(px,vec2(1240.,655.),vec2(123.,51.),.46));
  clear = max(clear,oval(px,vec2(124.,75.),vec2(98.,38.),-.58));
  clear = max(clear,oval(px,vec2(1609.,188.),vec2(73.,40.),-.15));
  photo = mix(photo,rock,clear);

  // Root mat behind the lower poppies. Include the black stamens in
  // the cutout so they don't hang in mid-air during the opening.
  vec2 q = px+warp*.24;
  float flowersL = max(oval(q,vec2(125.,424.),vec2(166.,116.),-.56),
                      oval(q,vec2(197.,829.),vec2(307.,201.),-.41));
  flowersL = max(flowersL,oval(q,vec2(64.,635.),vec2(103.,54.),.34));
  vec2 barkUV = vec2(1298.-.44*px.x,321.+.28*(832.-px.y))+.11*warp;
  if (px.y<550.) barkUV = vec2(1129.+.64*px.x,319.+.52*(421.-px.y));
  vec3 bark = plate(barkUV);
  bark = vec3(dot(bark,vec3(.25,.5,.25)))*mix(.91,.23,smoothstep(.27,.68,bark.g));
  float flowersR = max(oval(q,vec2(1360.,126.),vec2(172.,144.),-.20),
                      oval(q,vec2(1454.,294.),vec2(91.,73.),-.59));
  flowersR = max(flowersR,oval(q,vec2(1208.,168.),vec2(85.,52.),0.));
  float dye = red(photo);
  photo = mix(photo,rock,max(dye,flowersR));
  photo = mix(photo,bark,max(flowersL,dye*float(px.x<500. && px.y>290.)));
  // The original wall contributes its real cavities and forked roots
  // progressively from the speaker outwards. Preserve the stationary bolts.
  float rim = 1.-smoothstep(449.,468.,r+warp*.41);
  float border = min(min(px.x,sheet.x-px.x),min(px.y,sheet.y-px.y));
  float cover = max(rim,grown)*smoothstep(-.1,max(.1,min(100.,(viewSize().x-sheet.x)*.5)),border);
  photo *= 1.-.66*seam*smoothstep(438.,505.,r)*(.3+pressure*.71);
  return mix(rock,photo,cover);
}

vec3 woofer() {
  float r = vDetail.z;
  vec3 c = bare(vUV,vDetail.xy*r,r);
  vec3 n = normalize(cross(dFdy(vWorld),dFdx(vWorld)));
  vec3 light = normalize(vec3(1170.,-161.,392.)-vWorld);
  vec3 view = normalize(eye-vWorld);
  vec3 halfWay = normalize(light+view);
  float spec = max(0.,dot(n,halfWay));
  float lit = max(0.,dot(n,light));
  float cap = 1.-smoothstep(136.,142.,r);
  float rubber = smoothstep(303.,310.,r);
  float grazing = pow(1.-clamp(dot(n,view),0.,1.),3.);
  float gloss = .067*cap*pow(spec,27.) + .077*rubber*pow(spec,10.);
  float fiber = pow(spec,4.)*(1.-cap)*(1.-rubber);
  // The roll casts a longer shadow as the cone withdraws into the basket.
  float lip = 1.-smoothstep(-19.,6.,vWorld.z);
  float shade = lip*bell((r-299.)/36.)*(.5+.5*vDetail.x);
  float contact = .19*bell((r-141.)/6.)+.22*bell((r-309.)/8.);
  vec3 key = vec3(.91,.94,1.)*(gloss+.022*grazing+.043*fiber);
  return (c*(.91+.19*lit)+key)*(1.-.46*shade-contact);
}

vec4 blossom() {
  if (vUV.x<0. || vUV.y>sheet.y) discard;
  vec3 c = plate(vUV);
  float r = length(vDetail.xy);
  float core = 1.-smoothstep(.19,.45,r);
  float dye = max(red(c),core);
  int id = int(vDetail.z+.5);
  bool bud = vUV.x<min(1281.,1254.+.64*(vUV.y-119.)) && vUV.y>119.;
  if ((id==2 && bud) || (id==0 && !bud)) discard;
  bool side = vUV.x>1381. && vUV.y>220.;
  if ((id==1 && !side) || (id==2 && side)) discard;
  bool lower = vUV.y<678. && vUV.x+.72*(vUV.y-645.)<99.;
  if ((id==4 && lower) || (id==5 && !lower)) discard;
  float shade = .61+.39*smoothstep(.03,.93,vDetail.w);
  float fringe = smoothstep(0.,2.+19.*(1.-vDetail.w),min(vUV.x,sheet.y-vUV.y));
  return vec4(c*shade,dye*fringe*smoothstep(.02,.34,vDetail.w));
}

vec4 airborne() {
  float u = vUV.x, v = vUV.y;
  float edge = 1.-.84*u*u-abs(v)+.074*sin(12.*u+3.*v);
  float fade = vDetail.w*smoothstep(-.14,.18,edge);
  if (vDetail.z>.5) return vec4(.027,.021,.06,.24*fade);
  vec3 paint = plate(vec2(1310.+41.*u,44.+19.*v));
  float crease = 1.+.14*cos(15.*v+4.*u)+.068*cos(45.*v+7.*u);
  paint = mix(paint,vec3(.73,.018,.023),.32);
  return vec4(paint*crease*(.87+.26*vDetail.y),fade);
}

void main() {
  if (uPart==0) color = vec4(wall(vUV),1.);
  else if (uPart==1) color = vec4(woofer(),1.);
  else if (uPart==2) color = blossom();
  else if (uPart==3) color = airborne();
  else {
    float r = length(gl_PointCoord-.5);
    float a = mix(1.-smoothstep(.15,.5,r),bell(5.*r),vDetail.z);
    color = vec4(vec3(vDetail.y),a*vDetail.w*vDetail.x);
  }
}
