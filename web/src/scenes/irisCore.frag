#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime,uDive,uBass,uSpark,uPower,uCharge,uFlare,uPupil;
uniform sampler2D uNoise,uPlate,uMask,uField;
uniform vec4 uXf,uHousing;
uniform vec3 uBore,uEye;
uniform bool uReady;
out vec4 color;

const float TAU = 6.2831853;
const vec3 fire = vec3(1.,.218,.026);
const vec3 gold = vec3(1.,.58,.19);
const vec3 steel = vec3(.79,.8,.86);
float px;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float bell(float x){return exp(-x*x);}
float line(float d,float w){return 1.-smoothstep(w,w+px,abs(d));}
mat2 rot(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
vec2 noise2d(vec2 p){return textureLod(uNoise,(p+.5)/256.,0.).rg*2.-1.;}

// The four channels hold the wire, impact, spatter and eye. Only the
// admitted snare turns up the local light. Kick moves the conductors.
vec4 filament,nearby,bloom,haze;
vec3 discharge(){
  float contact=filament.g;
  float sparks=filament.b;
  float core=filament.r;
  vec3 c=vec3(2.86,1.58,.47)*core + vec3(.9,1.19,1.72)*core*core;
  c+=fire*(2.16*nearby.r+1.54*bloom.r+.94*haze.r);
  c+=vec3(1.,.295,.027)*(2.23*sparks+1.33*nearby.b+.74*bloom.b)
    +gold*(1.84*sq(sparks));
  c+=fire*(1.29*bloom.g+1.04*haze.g)+vec3(3.42,2.16,.69)*contact
    +vec3(1.38,1.57,2.82)*sq(contact);
  return c*uPower*(.29+.71*uCharge)*(1.+.83*uFlare);
}

vec3 eye(vec2 p,float pupil){
  float r=length(p), d=r-pupil;
  vec2 v=p/max(.001,r);
  vec2 q=p-v*(pupil-.175)*bell(d/.13);
  vec2 uv=vec2(.50,.467)+q*vec2(.5625,-1.);
  vec3 photo=textureLod(uPlate,clamp(uv,.001,.999),max(0.,log2(941.*px))).rgb;
  float fibre=noise2d(v*114.+r*9.+.3*uTime).r;
  float zone=1.-smoothstep(.365,.504,r);
  float l=dot(photo,vec3(.29,.6,.11));
  vec3 c=mix(l*vec3(1.2,1.09,1.11),photo*vec3(1.35,1.22,1.07),zone);
  if(!uReady)c=fire*max(0.,fibre+.1)*zone*.63;
  c*=smoothstep(-.008,.02,d);
  c+=fire*max(0.,.56+fibre)*bell((d-.055)/.066)*smoothstep(-.006,.015,d);
  float g=abs(d+.0021*fibre);
  c+=(fire*(.76*bell(g/.019)+.31*bell(g/.054))+gold*1.7*bell(g/(.0025+px)))*(1.+.48*fibre+.42*uSpark);
  float voltage=uPower*mix(.48,1.,uCharge)*smoothstep(-.005,.002,d)*(1.-smoothstep(.391,.47,r));
  c+=voltage*(1.+uFlare)*(vec3(2.73,2.36,1.86)*filament.a+fire*(1.8*nearby.a+1.46*bloom.a));
  return c;
}

// Field lines advect through rotating sunspots on a ray-intersected globe.
vec2 curl(vec2 p,vec2 centre,float strength){
  vec2 v=p-centre;
  return centre+rot(strength*exp(-dot(v,v)*9.))*v;
}
vec3 plasma(vec3 origin,vec3 ray){
  vec3 offset=origin-vec3(0.,0.,.462);
  float b=dot(offset,ray), a=dot(ray,ray);
  float t=(-b-sqrt(max(0.,b*b-a*(dot(offset,offset)-sq(.593)))))/a;
  vec3 n=(offset+ray*t)/.593;
  float tm=.174*uTime;
  n.xz=rot(.21*sin(.83*tm))*n.xz;
  vec2 p=n.xy/(.75-.18*n.z);
  p=rot(.23*sin(tm))*p;
  p=curl(p,vec2(-.313,.32),4.1+1.9*sin(tm*1.49));
  p=curl(p,vec2(.422,-.175),-3.9+1.5*sin(tm));
  p=curl(p,vec2(.05,.49),-3.1+.83*cos(tm*2.));
  vec2 drift=vec2(tm,-tm*.48);
  vec2 flow=noise2d(p*3.6+drift);
  p+=flow*.135+.045*noise2d(p*11.-drift*1.4)+.016*noise2d(p*29.+drift);
  vec2 z=p*5.-drift;
  float sum=0., ridge=0., amp=.54;
  for(int i=0;i<6;i++){
    vec2 w=noise2d(z);
    float v=w.x+.39*w.y;
    sum+=amp*v;
    ridge+=amp*abs(v);
    z=mat2(1.72,1.32,-1.32,1.72)*z+.453*w+drift*.46;
    amp*=.58;
  }
  float f=sat(.377+.54*sum+.29*flow.x+.31*flow.y+.48*(.5-ridge));
  vec3 c=mix(vec3(.136,.008,.014),vec3(.83,.056,.003),smoothstep(.0,.41,f));
  c=mix(c,vec3(1.18,.48,.009),smoothstep(.37,.75,f));
  c+=vec3(.23,.45,.43)*smoothstep(.705,1.,f);
  float filaments=bell((sum+.055)/(.041+px*6.))+.48*bell((ridge-.4)/.035);
  c+=gold*filaments*(.18+.54*f);
  c+=fire*.16*max(0.,flow.y);
  return c*(.92+.09*uSpark);
}

// Machined annuli. Each nearer face has a larger bore, exposing its cut wall.
vec3 chamber(vec3 origin,vec3 ray,vec2 q){
  float r=length(q);
  vec3 c;
  if(r<.416){
    c=plasma(origin,ray);
  }else{
    float bore=.416;
    vec2 face=q;
    float layer=0.;
    for(int i=1;i<=5;i++){
      float k=float(i);
      vec2 nearFace=q-ray.xy*k*.042;
      float hole=.416+.037*k;
      if(length(nearFace)<hole)break;
      layer=k;
      face=nearFace;
      bore=hole;
    }
    float a=atan(face.y,face.x)/TAU;
    float direction=mod(layer,2.)*2.-1.;
    a+=direction*uTime*(.007+.002*layer);
    float depth=length(face)-bore;
    float side=smoothstep(.036,.04,depth);
    float segments=24.+12.*mod(layer,3.);
    float local=fract(a*segments);
    float seam=min(local,1.-local);
    vec2 patina=noise2d(face*277.);
    float light=.12+.28*sq(sin(3.*a*TAU-uTime*.14))+1.42*bell((abs(face.y)-.389)/.047);
    float bevel=line(depth-.003,.001)+.66*line(depth-.035,.001);
    float shade=(.092+.14*patina.x+.08*patina.y)*light;
    shade*=.84+.29*noise2d(vec2(floor(a*segments),layer)).x;
    shade=max(.024,shade)*(.72+.23*cos(1820.*depth));
    shade+=.21*bevel*light;
    shade*=1.-.86*side;
    shade*=smoothstep(.004,.026,seam);
    shade+=.07*line(seam-.023,.004);
    float pin=length(vec2((seam-.09)*.108,depth-.02));
    shade*=.28+.72*smoothstep(.002,.004,pin);
    shade+=.15*line(pin-.004,.00056);
    c=steel*shade+fire*(.39+.25*patina.x)*exp(-36.*depth)*(.5+.3*direction);
    c+=fire*side*.072*(.64+.56*sin(425.*a));
    c*=exp(-4.7*(r-.416));
    float bar=abs(fract((atan(q.y,q.x)/TAU+.025)*8.)-.5);
    if(bar<.043 && r<.576){
      float h=bell((bar-.038)/.003)+.64*line(r-.454,.002);
      c=steel*(.083+.056*patina.y+.15*h)+fire*(h+.47)*exp(-24.*(r-.416));
      c*=.4+.6*smoothstep(.004,.008,length(vec2(bar*.54-.012,r-.49)));
    }
  }
  float rim=abs(r-.416);
  return c+gold*1.23*bell(rim/.0042)+fire*(.55*bell(rim/.019)+.22*bell(rim/.064));
}

// A stepped solenoid on each side. Intersect the cap and curved casing of
// each cylinder, then shade the nearest hit in lathe coordinates.
vec3 coil(vec3 origin,vec3 ray,vec3 bg,float reach){
  float hand=sign(ray.x);
  origin.x*=hand;
  ray.x*=hand;
  origin.z+=.044;
  float a=dot(ray.yz,ray.yz);
  float b=dot(origin.yz,ray.yz);
  float d=dot(origin.yz,origin.yz);
  float best=8., radius=0., start=0., part=0.;
  bool cap=false;
  for(int i=0;i<5;i++){
    float k=float(i);
    float x=reach+(.018*k+.024*step(1.5,k)+.061*step(2.5,k));
    float r=i==0?.058:i==1?.128:i==2?.136:i==3?.239:.312;
    if(i==1)r+=.007*uBass;
    float disc=b*b-a*(d-r*r);
    if(disc<0.)continue;
    float front=(x-origin.x)/max(.001,ray.x);
    float t=max(front,(-b-sqrt(disc))/a);
    if(t<best && t<(-b+sqrt(disc))/a){
      best=t;
      cap=t==front;
      radius=r;
      start=x;
      part=k;
    }
  }
  if(best==8.)return bg;
  vec3 p=origin+ray*best;
  float x=p.x-start;
  float radial=length(p.yz);
  float a0=atan(p.y,p.z+.00001)/TAU;
  vec2 rust=noise2d(vec2(p.x*253.+hand,a0*330.));
  float lobe=bell((p.y/radius-.47)/.117)+.61*bell((p.y/radius+.21)/.054);
  float polished=.147+.52*lobe+.119*rust.x+.066*rust.y;
  float copper=step(1.5,part)*(1.-step(2.5,part));
  float turn=fract(x*160.);
  float seam=abs(fract(a0*14.)-.5);
  vec3 metal=steel*(.43+.32*lobe)*polished+fire*.078;
  if(cap){
    float edge=radius-radial;
    metal*=.34+.38*line(edge-.008,.004);
    metal+=fire*(.53*bell(edge/.006)+.3*bell((edge-.038)/.014))*(.58+.44*rust.r);
    metal*=smoothstep(.004,.024,seam);
  }else{
    metal*=1.-.89*line(x-.014,.002)-.8*line(x-.064,.003);
    metal+=fire*(.33+.3*rust.g)*bell(x/.003);
    metal*=smoothstep(.004,.033,seam);
    vec3 wire=(fire*.51+vec3(1.,.58,.36)*(.31+1.6*lobe))*(.23+.77*bell((turn-.38)/.18));
    metal=mix(metal,wire,copper);
  }
  if(part==0.)metal+=gold*.8*bell(radial/.028);
  return metal;
}

float box(vec2 p,vec2 h,float r){
  vec2 d=abs(p)-h+r;
  return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
}
float performer(vec2 p){
  float x=p.x-.02*sin(.84*uTime), y=p.y;
  vec2 q=rot(.055*sin(.94*uTime))*(vec2(x,y)+vec2(0.,.044+.011*uBass));
  q.x=abs(q.x);
  float a=atan(q.y,q.x+.000001);
  float hair=(.006*noise2d(vec2(a*53.,3.)).x+.0037*sin(a*167.+q.y*48.))*smoothstep(.041,.116,q.y);
  float head=length(q*vec2(1.03,.794))-.105-hair;
  float band=abs(length(q*vec2(1.,.89))-.113)-.004;
  band=max(-q.y,band);
  float cups=box(rot(-.086)*(q-vec2(.108,-.017)),vec2(.018,.047),.009);
  cups=min(cups,box(q-vec2(.122,-.016),vec2(.008,.031),.006));
  float neck=box(vec2(x,y+.169),vec2(.075,.066),.021);
  float width=abs(p.x-.012*sin(uTime*.84));
  float collar=-.165-.045*smoothstep(.071,.165,width);
  float slope=.47*max(0.,width-.16)+1.13*max(0.,width-.281);
  float shirt=y-collar+slope+.007*sin(width*42.);
  shirt=max(shirt,width-.426+.24*(y+.50));
  float lead=abs(x+.116+.011*sin(y*32.))-.0016;
  lead=max(lead,max(y+.082,-y-.23));
  return min(min(min(neck,shirt),lead),min(head,min(band,cups)));
}

vec3 foreground(vec3 bg,vec2 p){
  float alpha,rim;
  if(uXf.y!=0.){
    vec2 c=p*uXf.xy+uXf.zw;
    float edge=min(c.y,min(c.x,1.-c.x));
    if(edge<=0. || c.y>1.)return bg;
    float m=textureLod(uMask,c,0.).r;
    alpha=smoothstep(.33,.66,m)*smoothstep(.0,.024,edge);
    rim=bell((m-.56)/.17)*alpha;
  }else{
    if(p.y>.17 || abs(p.x)>.75)return bg;
    float d=performer(p);
    alpha=1.-smoothstep(-px,px,d);
    rim=bell(d/(.0021+px));
  }
  float folds=.5+.5*sin(abs(p.x)*154.+32.*p.y+sin(p.x*64.)*3.);
  float collar=bell((p.y+.197+.021*cos(p.x*15.))/.006);
  vec3 shirt=vec3(.009,.007,.009)+(.014*folds+.024*collar)*vec3(1.,.61,.47);
  return mix(bg,shirt,alpha)+rim*fire*(.12+.84*abs(p.x)+.76*bg.r)*smoothstep(-.52,-.20,p.y);
}

vec3 reactor(vec2 p){
  float distanceToBore=uHousing.z;
  vec2 offset=uHousing.xy;
  // Keep the portrait plane steady while the axle and housing take the hit.
  vec2 dj=(p*distanceToBore-.45*(p-offset/distanceToBore))/.55;
  dj.y+=.54*(1.-uDive);
  // Keep the live cutout planted at the bottom throughout the dive, clear of the bore's sway.
  if(uXf.y!=0.)dj=p+(p+vec2(0.,.5))*(1.25/.55)*(1.-uDive);
  vec2 q=p*uBore.z+uBore.xy;
  vec3 origin=vec3(offset,-uBore.z);
  vec3 ray=vec3((q-offset)/uBore.z,1.);
  float reach=uHousing.w;
  vec3 c=chamber(origin,ray,q);
  if(abs(q.x)>reach-.22)c=coil(origin,ray,c,reach);
  vec2 tip=q-.044*ray.xy;
  float socket=length(vec2(abs(tip.x)-reach,tip.y));
  c+=gold*.81*bell(socket/.018)+fire*(.68+.39*uSpark)*bell(socket/.061);
  c+=discharge()+uPower*uCharge*uFlare*(vec3(3.,2.72,2.31)*bell(socket/.034)+fire*1.56*bell(socket/.104));
  return foreground(c,dj);
}

void main(){
  px=1./uRes.y;
  vec2 uv=gl_FragCoord.xy/uRes;
  float lod=log2(uRes.y/720.);
  filament=textureLod(uField,uv,0.);
  nearby=textureLod(uField,uv,1.66+lod);
  bloom=textureLod(uField,uv,3.53+lod);
  haze=textureLod(uField,uv,5.23+lod);
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  vec2 iris=p*uEye.z+uEye.xy;
  float pupil=uPupil;
  float window=1.-smoothstep(pupil-.013,pupil+.001,length(iris));
  float portal=window*smoothstep(.021,.43,uDive);
  vec3 c=vec3(0.);
  if(portal<1.)c=eye(iris,pupil)*(1.-portal);
  if(portal>0.)c+=reactor(p)*portal;
  float vignette=smoothstep(.37,1.07,length(p));
  c*=1.-.34*vignette;
  c+=noise2d(gl_FragCoord.xy).x*.011;
  color=vec4(max(c,0.),1.);
}
