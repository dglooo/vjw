#version 300 es
// VeeJay Wizard · thin-film drainage under three counter-rotating currents.
precision highp float;
uniform sampler2D uGrain;
uniform vec2 uRes;
uniform float uT, uBass, uPush, uRim, uForce;
uniform vec4 uWaves;
out vec4 pixel;

float sq(float a) { return a*a; }
vec3 field(vec2 p) {
  vec2 f=fract(p);
  return textureGrad(uGrain,(floor(p)+f*f*(3.-2.*f)+.5)/256.,dFdx(p)/256.,dFdy(p)/256.).xyz-.5;
}
vec2 rot(vec2 p,float a) {
  return cos(a)*p+sin(a)*vec2(-p.y,p.x);
}

// Backtrace a vortex. The angular shear vanishes at the rim and
// winds more tightly towards a finite core.
vec2 curl(vec2 p,vec2 c,float radius,float twist) {
  vec2 d=(p-c)*vec2(.92,1.08);
  float r=min(1.,sqrt(dot(d,d)+.000019)/radius);
  float a=twist*(r-1.-log(r));
  return c+rot(d,a)/vec2(.92,1.08);
}

// Small shear rolls peel off the fast side of each ribbon.
vec2 rolls(vec2 p,float k) {
  vec2 z=p*k;
  vec3 seed=textureLod(uGrain,(floor(z)+.5)/256.,0.).rgb;
  vec2 d=fract(z)-.41-.18*seed.rg;
  float r=max(0.,1.-2.42*length(d));
  float a=r*r*(18.*seed.z-9.+2.*sin(uT*.6+seed.y*6.28));
  return p+(rot(d,a)-d)/k;
}

float swell(vec2 p) {
  vec4 front=(p.x+.14*p.y-uWaves)*6.7;
  return dot(exp(-front*front),vec4(uForce));
}

vec2 tide(vec2 p) {
  float t=uT;
  p+=.047*field(p*5.6+vec2(-.16*t,.07*t)).xy+.009*field(p*18.-.19*t).xy;
  p+=.0019*field(p*44.+.3*t).xy;
  float r=1.+.093*uBass;
  p=curl(p,vec2(.653,.147)+.024*sin(t*.79+vec2(.2,3.8)),.234*r,7.75+1.02*sin(.73*t));
  p=curl(p,vec2(1.423,.24)+.031*sin(t*.63+vec2(2.,.6)),.331*r,7.7+1.03*sin(.91*t));
  p=curl(p,vec2(1.302,.727)+.028*sin(t*.78+vec2(3.,2.)),.297*r,-7.8+1.05*sin(.8*t));
  p=curl(p,vec2(.653,.435)+.021*cos(.86*t+vec2(4.,1.)),.112,-4.6);
  p=curl(p,vec2(1.045,.236)+.035*sin(t*.57+vec2(.9,3.)),.163,-3.9);
  p=curl(p,vec2(1.74,.733)+.027*sin(t*.75+vec2(1.2,.4)),.186,4.5);
  return p;
}

// Smaller bubbles fit the spaces remaining between larger membranes.
float cell(vec2 p,float n,float prev,float edge) {
  vec2 q=p*n;
  vec3 seed=textureLod(uGrain,(floor(q)+.5)/256.,0.).rgb;
  float r=(.072+.383*seed.z)*smoothstep(.0,.64,n*edge);
  float d=(length(fract(q)-.5-(seed.xy-.5)*(.96-2.*r))-r)/n;
  float gap=.022/n+.0013;
  float roundness=.11/n;
  float h=clamp(.5+.5*(d+prev-gap)/roundness,0.,1.);
  return min(prev,mix(gap-prev,d,h)+roundness*h*(1.-h));
}

float foam(vec2 q,float edge) {
  q.x-=uT*.038;
  q+=.061*field(6.*q+.18*uT).xy;
  q+=.021*field(18.*q-.12*uT).xy;
  q+=.003*field(41.*q-.18*uT).xy;
  float d=cell(q,10.8,1.,edge);
  d=cell(rot(q,.64),17.,d,edge);
  d=cell(rot(q,1.28),30.,d,edge);
  d=cell(rot(q,2.21),57.,d,edge);
  return cell(rot(q,2.81),112.,d,edge);
}

// Convolve a spectral line with the pixel footprint before sampling
// the compressed bands in the eyes of the three vortices.
vec4 lines(vec4 d,vec4 k,float variance) {
  vec4 s=1./(1.+variance*k);
  return sqrt(s)*exp(-d*d*k*s);
}

// A period of optical thickness, from the dark fringe through
// indigo, emerald, fuchsia and the double reflected gold line.
vec3 interference(float h,float grain) {
  vec4 a=fract(h-vec4(.128,.233,.325,.506)+.5)-.5;
  vec4 b=fract(h-vec4(.422,.678,.758,.87)+.5)-.5;
  float spread=min(.6,fwidth(h));
  float variance=sq(.59*spread);
  vec4 f=lines(a,vec4(264.,390.,422.,251.),variance);
  vec4 g=lines(b,vec4(636.,161.,462.,685.),variance);
  vec3 col=f.x*vec3(.087,.069,.444)+f.y*vec3(.018,.54,.92)
    +f.z*vec3(.019,.696,.243)+f.w*vec3(1.1,.013,.604)
    +g.x*vec3(.28,.041,.73)+g.y*vec3(1.12,.425,.021)
    +g.z*vec3(1.18,.905,.254)+g.w*vec3(1.09,.465,.075);
  vec4 glints=lines(vec4(b.w+.046,b.y-.061,a.x+.019,a.w+.104),vec4(1970.,2866.,1700.,2184.),variance);
  col+=vec3(.92,.83,.72)*(glints.x+.68*glints.y)+vec3(.29,.35,.49)*(glints.z+.74*glints.w);
  float fringe=cos(47.*h+grain)+.63*sin(107.*h+.51*grain);
  col*=.852+.24*fringe*exp(-sq(20.*spread))+.56*grain;
  return mix(col,vec3(.385,.264,.276),smoothstep(.18,.64,spread));
}

void main() {
  vec2 p=vec2((gl_FragCoord.x-.5*uRes.x)/uRes.y+.88889,1.-gl_FragCoord.y/uRes.y);
  float t=uT;
  p.y-=.023*swell(p)+.018*uPush*sin(9.*p.x-1.5*t)+.021*sin(3.4*p.x-.59*t);
  p.x+=.014*cos(p.y*6.+t*.5);
  vec2 bank=rot(p,-.644);
  float lip=.30+.029*sin(13.2*bank.x-.7*t)+.015*sin(24.*bank.x-.85*t)
    +.018*field(vec2(18.*bank.x-.4*t,2.)).r+1.6*sq(max(0.,bank.x-1.02));
  float edge=lip-bank.y;
  vec2 q=tide(p);
  float s=q.x-.065*t;
  float d=q.y-.332*q.x-.037-.031*sin(3.4*q.x-1.15+.28*sin(.73*t))-.023*sin(6.*q.x-4.1+.37*cos(t));
  vec2 flow=vec2(s,d);
  float broken=smoothstep(.044,.134,abs(d));
  vec2 f=flow;
  f+=vec2(.098,.017+.117*broken)*field(flow*vec2(5.6,9.)+.14*t).rg;
  f=mix(f,rolls(f,5.),.09+.91*broken);
  f+=vec2(.052,.005+.042*broken)*field(f*vec2(9.,24.)-.18*t).rg;
  f+=vec2(.057,.021);
  f=mix(f,rolls(f,11.3),.1+.9*broken);
  f+=vec2(.022,.003+.018*broken)*field(f*vec2(24.,56.)+.14*t).rg;
  f=mix(f,rolls(f,26.),.24+.76*broken);
  f+=vec2(.009,.0017+.008*broken)*field(f*vec2(41.,94.)-.15*t).xy;
  vec3 thread=field(f*vec2(13.,109.)+.12*t);
  vec3 grit=field(f*vec2(59.,276.));
  vec3 hairs=field(f*vec2(31.,453.)+thread.xy*.45);
  float h=.697-f.y*(9.3+1.42*broken)+.033*sin(172.*f.y+grit.r)
      +(.147+.136*broken)*thread.r+.073*grit.b+.064*hairs.g;
  vec3 col=interference(h,grit.r);
  vec3 ridges=field(vec2(f.x*9.,f.y*263.+.28*grit.r));
  col*=.971+.52*thread.g+.52*hairs.r+.76*ridges.g;
  col+=vec3(.544,.287,.092)*smoothstep(.18,.43,ridges.b);
  vec3 pores=field(f*vec2(12.,26.)+.056*t);
  // Thin pockets carried into the faster water stretch into dark filaments.
  float pore=max(pores.g+.16*pores.r,.89*pores.b)+.106*thread.x;
  float contour=exp(-sq(24.*(pore-.21)));
  col+=broken*contour*mix(vec3(.075,.45,.64),vec3(.76,.412,.082),.5+grit.r);
  col*=1.-.97*broken*smoothstep(.22,.291,pore);
  float froth=1.-smoothstep(.205,.31,edge-.192*field(q*6.8-.26*t).b);
  float bubble=foam(vec2(bank.x,bank.y*1.19+.14*edge),edge);
  float aa=max(.64/uRes.y,min(.002,fwidth(bubble)*.6));
  float wall=.00041+.00124*uRim;
  float rim=bubble+wall+.044*sq(1.-froth);
  float air=smoothstep(-aa,aa,rim);
  float seam=exp(-abs(rim)/.00124);
  vec3 membrane=interference(h+.395+clamp(bubble*112.,-.25,.55),grit.b);
  membrane+=vec3(.19,.466,.62)*seam+vec3(.52,.197,.041)*exp(-abs(rim-.0021)/.0011);
  vec3 core=vec3(.002,.004,.011)+vec3(.019,.091,.162)*exp(-abs(rim)*225.);
  col=mix(core,mix(col,membrane,froth),air);
  vec3 turquoise=vec3(.006,.94,.9);
  col*=smoothstep(-.001,.002,edge);
  col=mix(col,turquoise,exp(-sq(edge*267.)));
  col+=turquoise*(.24*exp(-abs(edge)*93.));
  float fleck=textureLod(uGrain,gl_FragCoord.xy/256.,0.).z-.5;
  pixel=vec4(col*(.987+.126*fleck),1.);
}
