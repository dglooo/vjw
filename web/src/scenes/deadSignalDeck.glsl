#version 300 es
// Dead Signal · original WebGL2. The lens sees one tilted deck through the whole shot.
// All dimensions are in socket radii. p is the footprint on the deck, ray points up.
precision highp float;
uniform vec2 uRes;
uniform sampler2D uGrain;
uniform float uTime,uWide,uPush,uWave,uBass,uKick,uZoom;
out vec4 color;
const vec3 nickel=vec3(.81,.92,.91), enamel=vec3(.53,.73,.65), brass=vec3(.98,.84,.62);
const float tau=6.2831853;
float px;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float sq(float a){return a*a;}
float g(float x){return exp(-x*x);}
float spot(vec2 p){return exp(-dot(p,p));}
float cut(float d){return 1.-smoothstep(-px*.55,px*.55,d);}
float ring(float r,float at,float width){return cut(abs(r-at)-width);}
float box(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(0.,max(q.x,q.y));}
vec2 grit(vec2 p){return textureLod(uGrain,p/256.,0.).rg;}
float hash(vec2 p){
  vec3 n=fract(p.xyx*vec3(.1031,.11369,.13787));
  n+=dot(n,n.yzx+19.19);
  return fract((n.x+n.y)*n.z);
}

// Pitted paint, flecks of exposed metal and a directional sanding grain.
vec3 wear(vec2 q){
  vec2 v=grit(q*6.3), z=grit(q*39.);
  vec2 fine=grit(q*235.);
  float pits=.29*v.x+.28*z.x+.43*fine.x;
  vec2 hair=grit((turn(.85)*q)*vec2(11.,340.)+v*.65);
  float chip=smoothstep(.625,.88,pits+.072*hair.x);
  float scratch=smoothstep(.80,.99,hair.y)*z.y;
  return vec3(.19+1.5*pits*pits+.58*scratch,chip+scratch,.72*v.y+.28*fine.y);
}

vec3 screw(vec2 q){
  float r=length(q);
  vec3 m=wear(q*1.6);
  vec2 d=turn(.57)*q;
  float slot=min(box(d,vec2(.106,.031)),box(d.yx,vec2(.106,.031)));
  float sheen=spot((q+vec2(.092,-.095))*29.);
  vec3 c=(.058+.08*q.y)*enamel*m.x+nickel*sheen*(.38+1.85*m.y);
  c+=brass*(.055+.54*m.y)*ring(r,.159,.0065);
  c+=nickel*(.16+.47*m.y)*ring(slot,.003,.0033);
  return mix(c,vec3(.009,.014,.011),cut(slot))*cut(r-.172);
}

vec3 socket(vec2 p,vec2 ray,vec3 base){
  vec2 q=p+ray*.17;
  // Housing and two steel screws below a raised barrel.
  vec2 back=turn(.67)*(p+ray*.035);
  vec2 s=q-vec2(.805,1.022)*sign(q.y);
  float plate=box(back,vec2(.95,1.22))-.23;
  if(plate<.04){
    vec3 m=wear(back);
    base=mix(base,enamel*(.043*m.x+.07*m.y)+nickel*ring(plate,-.01,.005)*(.033+.2*m.y),cut(plate));
  }
  if(length(s)<.212)base=screw(s);
  float r=length(q);
  vec2 n=q/max(.0001,r);
  float l=dot(n,normalize(vec2(-.8+.28*sin(uTime*.55),.58)));
  float key=pow(max(0.,l),13.);
  float bounce=pow(max(0.,-l),9.);
  float foot=length(p+ray*.03);
  if(min(foot,r)>1.074)return base;
  vec3 flank=wear(p);
  vec3 c=nickel*(.071+.37*bounce+.19*key)*flank.x;
  c*=.4+.6*ring(foot,1.029,.008);
  c=mix(base,c,cut(min(r,foot)-1.043));
  vec3 m=wear(q);
  vec2 brush=grit(vec2(atan(n.y,n.x)*13.,r*246.)+m.y*.45);
  float patina=m.x*(.14+1.03*brush.x)+1.33*m.y;
  float spec=(.055+1.78*key+.56*bounce+.42*pow(max(0.,n.y),18.))*patina;
  vec3 steel=mix(nickel,brass,smoothstep(.43,.8,m.z));
  vec3 rim=steel*(spec*g((r-.973)*19.)+.024*patina);
  rim+=nickel*(.09+1.21*bounce+.27*key+.64*pow(max(0.,-n.y),21.))*ring(r,.917,.0048)*m.x;
  rim+=steel*(.11+.65*key)*ring(r,1.023,.004)*patina;
  c=mix(c,rim,cut(r-1.042));
  // Deep black insert and a keyway at twelve o'clock.
  vec2 face=p+ray*.128;
  float d=max(length(face)-.847,.016-box(face-vec2(0,.843),vec2(.104,.118)));
  c=mix(c,enamel*(.012+.047*m.y),cut(r-.907));
  vec3 b=wear(face);
  vec3 paint=(enamel*(.028+.059*b.x*b.x)+steel*.27*b.y)*(.4+.92*b.z);
  paint+=nickel*ring(d,-.008,.003)*(.077+.30*b.y);
  paint*=.44+.56*smoothstep(0.,.19,-d);
  c=mix(c,paint,cut(d)*cut(r-.902));
  // Each socket lip catches two narrow strip lights. Shift the inner edge down the bore.
  vec2 h=vec2(abs(face.x)-.381,face.y-.174);
  if(dot(h,h)>dot(face+vec2(0,.393),face+vec2(0,.393)))h=face+vec2(0,.393);
  else h.x*=sign(face.x);
  float hr=length(h);
  vec2 hn=h/max(hr,.0001);
  float ld=dot(hn,normalize(vec2(-.44+.37*sin(.58*uTime)+.83*face.x,1.)));
  float lip=pow(abs(ld),11.);
  vec3 collar=steel*(.019+.08*b.y+.09*lip);
  collar+=steel*(.081+.71*lip)*ring(hr,.259,.004)*b.x;
  collar+=nickel*(.05+1.38*lip)*ring(hr,.233,.0038)*(.66+.62*brush.y);
  c=mix(c,collar,cut(hr-.275));
  float bore=length(h-ray*.042);
  float inner=pow(max(0.,-hn.y),5.);
  vec3 dark=vec3(.009,.015,.012)+enamel*.03*inner*pow(min(1.,hr/.23),6.);
  dark+=nickel*.047*inner*ring(bore,.23,.006);
  return mix(c,dark,cut(hr-.228));
}

const vec3 mint=vec3(.23,.95,.75), amber=vec3(1.,.39,.073);
vec3 lamp(vec2 q,vec2 size,vec3 hue){
  float d=max(0.,box(q,size));
  return hue*(.88*cut(box(q,size))+.38*g(d*10.)+.106*g(d*3.));
}

// A knurled cap above a recessed ring. The lens sees the shaft between
// the axial projections of its two ends and its shadow on the strip.
vec3 pot(vec2 q,vec2 ray,vec3 c,float value,vec3 led){
  vec2 v=ray*.83;
  vec2 t=q+v;
  float top=length(t), foot=length(q);
  float h=clamp(-dot(v,q)/max(.0001,dot(v,v)),0.,1.);
  vec2 side=q+v*h;
  float r=length(side);
  vec2 n=side/max(.0001,r);
  float phase=atan(q.x,q.y);
  c*=1.-.88*spot((q+vec2(-.26,.31))*1.46);
  c+=nickel*.29*ring(foot,.619,.022)*step(abs(phase),2.38);
  c+=nickel*.34*ring(foot,.717,.054)*cut(abs(sin(phase*7.))-.15)*step(abs(phase),2.38);
  float shine=dot(n,vec2(-.82,-.57));
  float ridges=.67+.33*cos(atan(n.x,n.y)*30.);
  vec3 shaft=nickel*(.016+.23*pow(abs(shine),8.)*ridges)*(.5+.57*h);
  c=mix(c,shaft,cut(r-.46));
  vec2 a=turn(value)*t;
  vec3 head=nickel*(.046+.034*t.y+.017*sin(top*116.)+.26*g((t.x-t.y+.43)*5.)*ring(top,.414,.044));
  head+=nickel*.088*ring(top,.369,.018);
  head+=led*lamp(a-vec2(0,.31),vec2(.038,.14),vec3(1.));
  return mix(c,head,cut(top-.446));
}

vec3 fader(vec2 q,vec2 ray,vec3 c,float offset){
  float d=abs(q.y);
  float ticks=cut(abs(fract(q.y*2.+.5)-.5)-.045);
  c+=nickel*.27*ticks*cut(d-2.53)*ring(abs(q.x),.48,.13+.12*step(.72,cos(q.y*6.28)));
  c=mix(c,vec3(.006),cut(box(q,vec2(.084,2.64))));
  q.y-=offset;
  c*=1.-.88*cut(box(q+vec2(-.16,.28),vec2(.68,.43))-.09);
  vec2 p=q+ray*.34;
  vec3 cap=nickel*(.06+.04*cos(10.*p.y)+.4*g((abs(p.y)-.339)*52.)+.65*g(p.y*23.));
  return mix(c,cap,cut(box(p,vec2(.544,.299))-.072));
}

vec3 mixer(vec2 p,vec2 ray,vec3 c){
  float channel=floor(p.x/2.62);
  vec2 q=vec2(p.x-2.62*(channel+.5),p.y);
  c+=nickel*.15*ring(abs(q.x),1.266,.014)*smoothstep(0.,.48,uWide);
  if(q.y< -1.6 && q.y> -12.9){
    float i=floor((-q.y-1.6)/2.26);
    q.y+=2.73+i*2.26;
    float dial=hash(vec2(channel,i));
    vec3 hue=i>3.5 ? amber : i<.5 ? mint : nickel*.48;
    c=pot(q,ray,c,(dial-.5)*3.1,hue);
    if(i==0.)c+=lamp(q-vec2(.87,.63),vec2(.105,.064),dial>.48?amber:mint*.28);
  }else if(q.y<= -12.9){
    q.y+=16.78;
    c=fader(q,ray,c,3.4*hash(vec2(channel,1.29))-1.68);
    if(abs(q.y)<2.64){
      float level=.19*sin(uWave*.47+channel*2.3)+.54+.12*uBass;
      vec2 led=vec2(q.x-.922,mod(q.y,.216)-.108);
      c+=lamp(led,vec2(.107,.062),(q.y>1.1?amber:mint)*mix(.064,.92,smoothstep(-.5,.0,level*5.-2.5-q.y)));
    }
    c+=lamp(q-vec2(0.,3.3),vec2(.48,.19),channel==1.||channel==4.?amber:mint*.19);
  }
  return c;
}

vec3 platter(vec2 q,vec3 ray,vec3 c){
  vec2 t=q+ray.xy*.61;
  float r=length(t),a=atan(t.y,t.x);
  c*=1.-.91*cut(length(q-vec2(.4,-.5))-5.8);
  vec3 steel=nickel*(.12+.31*sq(sin(a*3.4))+.15*cos(a*27.));
  c=mix(c,steel*(.29+.38*cos(140.*a)),cut(length(q)-5.73));
  vec3 disc=nickel*(.059+.074*sq(sin(a*3.))+.024*sin(r*72.));
  disc+=steel*(ring(r,5.59,.068)+ring(r,4.85,.046)+ring(r,2.11,.058));
  disc+=steel*ring(r,5.26,.185)*smoothstep(.3,.84,cos(a*110.));
  disc+=mint*(.12+.6*step(.87,cos(a-uWave*.35)))*ring(r,4.61,.047);
  disc+=mint*.63*ring(r,1.77,.091)*step(-.22,cos(a+uTime));
  disc+=nickel*.29*ring(r,1.33,.06)*step(.3,cos(51.*a-uWave));
  disc+=amber*ring(r,1.49,.47)*cut(abs(sin(a-uWave*.35))-.055);
  c=mix(c,disc,cut(r-5.69));
  if(q.y>6.23&&abs(q.x)<5.3&&uWide>0.){
    vec3 base=c;
    float h=.063+.23*sq(sin(q.x*6.))+.57*hash(vec2(floor(q.x*16.+uWave*3.),4.));
    c+=mint*.13*cut(box(q-vec2(0,7.91),vec2(5.2,1.33)));
    c+=(q.x<0.?mint:amber)*.74*cut(abs(q.y-7.92)-h);
    c+=nickel*cut(abs(q.x)-.035)*cut(abs(q.y-7.92)-1.18);
    c=mix(base,c,smoothstep(.0,.47,uWide));
  }
  if(q.y< -6.4 && abs(q.x)<4.9){
    vec2 pos=(q+vec2(4.9,9.1))/vec2(2.45,1.33);
    float id=hash(floor(pos));
    c+=lamp((fract(pos)-.5)*vec2(2.45,1.33),vec2(.951,.46),(id>.62?amber:mint)*(.18+.5*id))*cut(abs(q.y+7.77)-1.32);
  }
  return c;
}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float t=uTime;
  float pan=sin(.39*t);
  float roll=mix(-.048+.048*pan,.17+.079*sin(.76*t),uWide)+.34*uWide*(1.-uWide);
  vec2 q=turn(roll)*uv;
  float height=mix((3.26-.75*uPush)/uZoom,20.9+1.24*sin(t*.65),uWide)
    *(1.-.026*uBass-.02*uKick)*max(1.,1.5*uRes.y/uRes.x);
  // Perspective projection onto the tabletop, including an oblique macro view.
  vec2 slope=mix(vec2(.43+.073*pan,-.22+.05*cos(.5*t)),vec2(-.23+.21*pan,-.73),uWide);
  float z=1./max(.29,1.+dot(q,slope)*mix(.26,.54,uWide));
  vec2 aim=mix(vec2(.261+.055*pan,-.238+.038*cos(t*.69)),vec2(7.86+1.19*pan,-10.16+.64*cos(t*.47)),uWide);
  vec2 p=aim+(q+slope*dot(slope,q)*.46)*height*z;
  vec2 ray=slope-(p-aim)*.38/height;
  px=height*z/uRes.y;
  vec2 frame=p-vec2(7.86,-9.78);
  float deck=box(frame,vec2(22.36,11.12))-.41;
  vec2 dust=grit(p*29.);
  float seam=ring(abs(frame.x),8.26,.057);
  vec3 c=enamel*(.021+.056*dust.x*dust.x+.017*grit(p*2.74).y)*(1.-.9*seam);
  c+=nickel*.16*ring(deck,-.14,.045)*smoothstep(.0,.32,uWide);
  if(abs(frame.x)<7.86)c=mixer(p,ray,c);
  else if(abs(frame.x)>8.4)c=platter(p-vec2(7.86+15.15*sign(frame.x),-9.94),vec3(ray,1.),c);
  if(max(abs(p.x),abs(p.y))<1.85)c=socket(p,ray,c);
  c*=cut(deck);
  float smoke=grit(uv*7.+.31*t).y+.47*grit(uv*18.-.18*t).x;
  float haze=spot((uv-vec2(.13,-.43))*vec2(2.,5.))+spot((uv-vec2(.61,.12))*vec2(4.,3.))*.33;
  c+=vec3(.1,.161,.135)*smoke*haze;
  float vignette=exp(-dot(uv,uv)*mix(3.38,1.21,uWide));
  c*=vignette*1.34;
  c+=vec3(.009,.015,.013)+.032*(hash(floor(gl_FragCoord.xy)+floor(t*19.))-.5);
  color=vec4(max(c,vec3(0.)),1.);
}
