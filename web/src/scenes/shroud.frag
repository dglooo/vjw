#version 300 es
// САВАН · VeeJay Wizard. Orthographic relief in units of screen height, +y down.
precision highp float;
uniform vec2 uRes;
uniform float uClock,uFlow,uOpen,uWake,uPressure,uFlutter,uTide;
uniform vec4 uStrokes;
out vec4 color;

float sq(float x){ return x*x; }
float bell(float x){ return exp(-x*x); }
float hill(vec2 p,float x,float y,float w,float h){
  vec2 q=(p-vec2(x,y))/vec2(w,h);
  return exp(-dot(q,q));
}

// Contact smooths out large folds. Cavities keep a little reflected light.
float occ=1.,loose=1.,contact=0.,gleam=0.;
float mask(vec2 p,float jaw){
  p.x+=.064*p.y+.024*sin(.48*uClock)*smoothstep(.01,.46,p.y);
  p.y+=.043*p.x;
  float x=sqrt(p.x*p.x+.000024), y=p.y;
  vec2 q=vec2(x,y);
  float chin=.243+2.*jaw;
  float skull=hill(p,0.,.04,.304,.341);
  float lower=hill(p,0.,chin-.14,.195,.211);
  float h=.125*skull+.088*lower;
  h+=.037*hill(p,0.,chin,.101,.048)-.018*hill(p,0.,chin+.069,.18,.056);

  // Supraorbital arch, empty socket and the oblique crest of the cheek.
  float arch=-.084+2.38*sq(x-.082)+.073*x+.035*p.x;
  float socket=hill(q,.131,arch+.068,.077,.052);
  float brow=hill(q,.118,arch,.137,.041);
  float cheek=hill(q,.168,.018+.51*x,.132,.043);
  float lid=hill(q,.13,arch+.095,.074,.018);
  h+=.022*brow-.038*socket+.025*cheek+.009*lid;
  h-=.011*hill(q,.178,.136+.52*x,.072,.151);
  h+=.017*hill(q,.095,.06+.18*x,.045,.025);
  occ*=1.-.84*smoothstep(.14,.78,socket);

  // The cloth bridges the nose tip to the upper lip over the paired nares.
  float nostril=hill(q,.026+.25*y,.057,.018,.039);
  float apex=hill(p,0.,0.,.038,.033);
  h+=.045*hill(p,0.,-.015,.059,.081)+.029*apex;
  h+=.022*hill(q,.049,.039,.021,.022)-.022*nostril;
  h+=.009*hill(q,.016,.082,.011,.029);
  occ*=1.-.82*smoothstep(.06,.65,nostril);
  occ*=1.-.47*hill(p,0.,.077,.061,.035);

  // The jaw descends while the upper incisors stay fixed. Taper the lower
  // corners and roll the two lips back into the same continuous membrane.
  float v=(y-.149-jaw+.005*bell(x/.021)+.004*sin(33.*p.x))/jaw;
  float width=.088+.008*uOpen-.008*clamp(v,-1.,1.)+.007*(1.-min(1.,v*v));
  float d=length(vec2((p.x+.007*sin(9.*y))/width,v*(.82+.18*abs(v))));
  float rim=bell((d-1.12)/.246);
  float hollow=1.-smoothstep(.49,1.2,d);
  float edge=smoothstep(.25,1.,abs(v));
  float teeth=(.63+.37*cos(237.*p.x+.25*sin(91.*p.x)))*
    (bell((d-.86)/.086)+.22*bell((d-.78)/.11))*smoothstep(.49,.83,abs(v));
  h+=rim*(.007+.007*edge)-.044*hollow+.003*teeth;
  h-=.008*hill(p,0.,chin-.055,.091,.023);
  h-=.009*hill(q,.087+.19*y,.212,.017,.139);
  occ*=.22+.78*smoothstep(.42,1.22,d)+.38*teeth;
  occ*=1.-.85*hill(p,0.,chin+.097,.188,.094);
  contact+=brow*.34+apex*.71+cheek*.46+rim*.32*edge;
  contact+=.53*hill(p,0.,chin,.133,.057)+.57*hill(p,0.,0.,.055,.047);
  gleam+=.13*teeth;
  loose*=1.-.81*max(hill(p,0.,.007,.174,.118),hill(p,0.,.153+jaw,.127,jaw+.025));
  return h;
}

// The far cheek is hidden. The near eye sits behind a steep forehead and
// the rim of the mouth turns away from the camera towards the outer edge.
float profile(vec2 p,float side){
  p.x+=(.31+.14*side)*p.y;
  p.y+=.25*p.x*side;
  float chin=.164+.022*side;
  float brow=hill(p,.078,-.082+.071*p.x,.076,.022);
  float eye=hill(p,.094,-.032,.061,.036);
  float tip=hill(p,.006,0.,.027,.018);
  float jaw=hill(p,.04,chin,.059,.029);
  float lip=hill(p,.014,.061,.039,.017);
  float open=hill(p,.017,.093,.054,.024+.013*side);
  float bridge=hill(p,.008-.58*p.y,-.027,.022,.052);
  float cheek=hill(p,.106,.042-.29*p.x,.067,.023);
  float mass=hill(p,.098,.005,.138,.175)+.66*hill(p,.055,.116,.078,.079);
  float h=.046*mass+.016*brow-.026*eye+.015*cheek;
  h+=.028*tip+.023*bridge+.01*hill(p,.04,.01,.014,.009);
  h+=.016*lip-.023*open+.014*hill(p,.018,chin-.037,.043,.012)+.026*jaw;
  h*=.46+.54*smoothstep(-.071,.018,p.x);
  float strength=1.-.52*uOpen;
  occ*=1.-.77*smoothstep(.095,.76,max(eye,open));
  occ*=1.-.62*hill(p,.027,.026,.04,.015);
  occ*=1.-.52*uOpen*hill(p,.065,.029,.208,.257);
  loose*=1.-.94*hill(p,.043,.029,.135,.186);
  contact+=strength*(.62*brow+tip+.42*lip+.57*jaw+.27*mass+.42*cheek);
  return h*strength;
}

float finger(vec2 p,vec2 tip,vec2 root,float w,float t){
  tip+=vec2(.009*sin(t),.019*cos(.71*t))-.015*uOpen;
  vec2 axis=root-tip;
  float len=length(axis);
  vec2 d=axis/len;
  vec2 q=p-tip;
  float y=dot(q,d), x=dot(q,vec2(d.y,-d.x));
  float joint=bell((y-.58*len)/.027);
  float pad=bell(y/(1.29*w));
  float ridge=bell((x+.007*joint)/(w*(1.21+.18*joint+.15*pad)));
  float shaft=ridge*smoothstep(-1.6*w,.36*w,y)*(1.-smoothstep(.78*len,1.32*len,y));
  float reach=hill(q,0.,0.,.074,.087);
  float cap=pad*bell(x/w);
  loose*=1.-.82*max(shaft,cap);
  contact+=.91*cap+(.48+.24*joint)*shaft;
  // A triangular tent of fabric runs from each finger back to the face.
  float tent=bell((q.x-.77*q.y)/(.017+.35*abs(q.y)))*bell(q.y/.151);
  gleam+=.089*tent*bell((q.x-.77*q.y+.004*sin(q.y*57.))/.007);
  return .023*reach+.018*cap+.021*shaft+.008*joint*shaft+.015*tent;
}

float hand(vec2 p,float side){
  if(p.y<.26) return 0.;
  p.y-=.095*side+.012*sin(uClock+side);
  p.x+=side*(.13*(p.y-.78)-.024);
  float t=uFlow*1.46+side*2.6;
  float h=.044*hill(p,.633,.947,.171,.123);
  h+=.016*hill(p,.658,.872,.127,.044);
  h+=finger(p,vec2(.701,.75),vec2(.736,.885),.022,t);
  h+=finger(p,vec2(.562,.676),vec2(.671,.879),.024,t+.75);
  h+=finger(p,vec2(.439,.742),vec2(.595,.9),.025,t+1.41);
  h+=finger(p,vec2(.375,.864),vec2(.524,.945),.023,t+2.22);
  h+=finger(p,vec2(.325,.983),vec2(.523,1.063),.03,t+3.04);
  return h;
}

float fold(float phase){
  float x=.5+.5*sin(phase);
  return sq(sq(x))*x;
}

// Spread a subpixel ridge over the pixel footprint as it moves.
float thread(float phase){
  float width=1.+2.6*sq(min(1.5,fwidth(phase)));
  return sqrt(width)/(width+67.*(1.-sin(phase)));
}

float pleats(vec2 q,vec2 edge,float r,float wave){
  // Bend the load paths around the temples, then let gravity bow each span.
  float down=smoothstep(.06,.43,q.y);
  q.y+=(.52+.06*sin(.61*uFlow))*sq(q.x)-.023*bell((q.y+.08)/.12);
  q.y-=.033*hill(vec2(abs(q.x),q.y),.231,.101,.142,.157);
  q.x+=.049*q.y*sin(4.*q.y+uClock*.48);
  q.x*=1.-.46*down*bell(q.x/.24);
  float a=atan(q.x,q.y+.00001);
  float wind=sin(3.*a+3.7*r-.56*uFlow)+.39*sin(9.*a-7.*r+.58*uFlow);
  a+=.063*wind+.008*wave+.018*uPressure*sin(7.*a-uFlow);
  a+=.005*sin(17.*r+11.*a+wind)+.0016*sin(43.*r-29.*a+wind);
  float b=26.*a+1.45*sin(6.*a+1.3*r)+.34*sin(14.*a);
  float c=89.*a+3.1*sin(21.*a-1.3*r)+.56*sin(b+4.*r);
  float e=251.*a+4.6*sin(46.*a+3.*r)+.86*sin(c+12.*r);
  float span=r*uRes.y;
  float height=.014*fold(b)+.0041*fold(2.*b+2.2);
  height+=.0026*fold(c)*smoothstep(110.,365.,span);
  float tuft=.46+.54*sq(sin(13.*a-3.1*r+.78*sin(b)));
  float slip=sin(13.*r+29.*a+2.45*sin(13.*a-8.*r));
  float shine=.29*thread(c)*(.95+.82*slip)+.18*thread(e)*smoothstep(85.,253.,span);
  shine+=.062*thread(c+.64+.34*sin(41.*r+7.*a));

  // The side profiles interrupt the central span. The last strip of silk
  // pulls outwards from each nose, gradually taking over the same folds.
  float turn=smoothstep(-.18,.042,-edge.x)*(1.-smoothstep(.129,.324,abs(edge.y)));
  gleam+=(shine+.083*fold(b))*tuft*(.45+.55*loose)*smoothstep(.015,.13,r)*(1.-.94*turn);

  // Tendrils pulled vertically across the chin slip between the larger folds.
  float hem=308.*q.x+2.1*sin(q.x*57.+q.y*4.)+2.4*sin(q.y*6.+uFlow*.3);
  gleam+=down*.103*thread(hem)*bell(q.x/.19);
  float pull=atan(edge.y+.045*sin(18.*edge.x)*edge.y,-edge.x+.28*abs(edge.y)+.00001);
  pull+=.087*sin(4.*pull+13.*edge.x)+.019*sin(9.*pull-23.*edge.y);
  float gather=43.*pull+3.*sin(9.*pull)+.41*sin(27.*pull);
  float tail=smoothstep(-.036,.063,-edge.x)*(1.-smoothstep(.19,.37,length(edge)));
  gleam+=.27*thread(gather)*tail*smoothstep(.01,.14,length(edge));
  height*=min(r,.71)*smoothstep(.026,.118,r)*(1.-.86*turn)*(.96+.24*slip);
  height+=.007*fold(gather)*length(edge)*tail*(1.-.54*uOpen);
  return height*loose;
}

float grain(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}

float yarn(vec2 p,float z,float wave){
  // Warp and weft pass alternately over one another. Project the grid
  // onto the raised cloth, so that its grain travels with the contact.
  vec2 uv=p-vec2(.23*p.x,.255*(p.y-.27))*z;
  uv+=.0015*sin(26.*uv.yx+6.*z)+.00021*sin(207.*uv.yx+.7*uFlow);
  uv+=.00029*uFlutter*sin(141.*uv.yx+7.*wave+13.*uClock);
  uv*=min(319.,.324*uRes.y);
  float fibre=grain(floor(uv*2.));
  vec2 strand=cos(6.283185*uv);
  float crossing=sin(3.141593*uv.x)*sin(3.141593*uv.y);
  float weave=mix(strand.x,strand.y,.5+.48*crossing);
  return 1.+(.23*weave+.32*(fibre-.5))*smoothstep(150.,620.,uRes.y);
}

void main(){
  vec2 p=vec2((gl_FragCoord.x-.5*uRes.x)/uRes.y,1.-gl_FragCoord.y/uRes.y);
  float t=uClock;
  float side=step(0.,p.x);
  float breath=sin(t*1.36)+.38*sin(2.11*t);
  float scale=.89+.205*uOpen+.057*uWake+.055*uPressure+.013*breath;
  vec2 nose=vec2(.052+.016*sin(.61*t),.168-.031*uOpen+.009*breath);
  vec2 q=p-nose;
  float r=length(q*vec2(.96,1.));
  vec4 front=(r-1.72*uStrokes)*10.;
  float wave=dot(exp(-front*front)*sin(2.19*front),vec4(1.))*uTide;
  float jaw=.135+.036*uOpen+.013*uPressure+.006*breath;
  float z=mask(q/scale,jaw)*scale;
  // Fit the outer impressions uniformly about nose and knuckle height.
  float fit=min(1.,9.*uRes.x/(16.*uRes.y));
  vec2 edge=vec2(.729-abs(p.x)/fit,(p.y-.293-.024*side)/fit);
  edge+=vec2(.012*sin(.74*t+3.7*side),.018*cos(t*.67+1.7*side));
  z+=fit*profile(edge,side);
  z+=fit*hand(vec2(abs(p.x),p.y-.8*(1.-fit))/fit,side);
  float folds=pleats(q,edge,r,wave);
  z+=folds+.007*wave*(.21+.79*loose);
  vec3 n=normalize(vec3(-dFdx(z)*uRes.y,dFdy(z)*uRes.y,1.));

  // Fixed grazing lights. Sound moves the cloth, never the lamps.
  float key=max(0.,dot(n,vec3(-.207,-.977,.041)));
  float white=max(0.,dot(n,vec3(-.157,-.628,.762)));
  float rim=max(0.,dot(n,vec3(.615,-.509,.602)));
  float red=max(0.,dot(n,vec3(-.979,-.197,-.034)));
  float blade=max(0.,dot(n,vec3(-.747,-.164,.644)));
  float left=1.-smoothstep(-.78,.167,p.x+.17*(.26-p.y));
  float pool=1.-.41*smoothstep(.43,.96,p.y);
  float volume=smoothstep(.023,.137,z);
  float glow=.59+.51*min(1.,contact)+.23*volume;
  float diffuse=.019+.061*volume+.092*contact;
  float chalk=diffuse+.17*key+.19*sq(key)+.38*pow(white,10.)+.24*pow(rim,10.);
  chalk+=.087*abs(n.x)+.76*gleam;
  chalk*=(1.-.61*left)*glow*pool;
  float scarlet=(.027+.21*red+.13*sq(red)+.44*pow(blade,11.)+1.41*gleam)*left*glow;
  float silk=yarn(p,z,wave);
  vec3 rgb=vec3(.962,.976,1.)*chalk+vec3(1.,.046,.021)*scarlet;
  rgb*=silk*occ;
  rgb+=.012*(grain(gl_FragCoord.xy)-.5);
  color=vec4(clamp(rgb,0.,1.),1.);
}
