#version 300 es
precision highp float;
precision highp int;

uniform int uPart, uRows, uSteps;
uniform vec2 uRes;
uniform vec4 uPins[13];
uniform float uClock, uFlow, uSub, uBass, uOpen, uNeedles, uBeads;

out vec3 vN, vPoint;
out float vBlur;
out vec2 vFilm;

// x along the pool, draw height and horizontal pull.
const vec3 peaks[13] = vec3[](
  vec3(-.91, .014,-.023), vec3(-.572,.127,-.008),
  vec3(-.424,.043,-.007), vec3(-.302,.168,-.046),
  vec3(-.199,.184,-.038), vec3(-.066,.221,.066),
  vec3( .078,.098,.036), vec3( .217,.350,.128),
  vec3( .385,.165,.111), vec3( .467,.093,.105),
  vec3( .544,.060,.039), vec3( .675,.032,-.007),
  vec3( .94,.025,.037));

const float tau=6.2831853;
float hash(float i) { return fract(sin(i*63.437+7.24)*2731.64); }
float sq(float x) { return x*x; }
vec2 mound(float x,float center,float width) {
  float q=(x-center)/width;
  return exp(-q*q)*vec2(1.,-2.*q/width);
}
vec2 roll(float phase,float rate) { return vec2(sin(phase),rate*cos(phase)); }

// Value and slope travel together so even the skinny reflections stay continuous.
vec2 pool(float x,int layer) {
  float drift=.033*sin(.87*uClock)+.018*sin(uFlow*1.37)+.028*uSub;
  float a=x-drift;
  vec2 h=vec2(.398+.054*uSub+.018*uBass,0.);
  h+=.272*mound(a,-1.025,.36)+(.222+.024*uBass)*mound(a,.116,.354);
  h-=.104*mound(a,.619,.197);
  h+=.189*mound(a,1.063,.213);
  h+=.017*roll(9.*a-uFlow,9.)+.007*roll(16.*a+uClock,16.);
  h=mix(h,h*.76+vec2(.118,0.),uOpen);
  if (layer==1) h+=vec2(-.022,0.)+.029*roll(11.*x+1.1*uFlow,11.);
  if (layer==2) {
    h=vec2(.135+.027*uSub,0.)+.256*mound(a,-.805,.531);
    h+=.078*mound(a,-.075,.369)+.035*roll(4.5*x-.91*uFlow,4.5);
  }
  return h;
}

float anchor(int i,int layer) {
  return peaks[i].x+(layer==1 ? .073+.021*sin(float(i)*2.32) : 0.);
}

// The shoulder of a smooth, bent tube. t = 0 is the top, +t rolls toward the lens.
vec3 surface(float x,float t,int layer,out vec3 dx,out vec3 dt) {
  vec2 h=pool(x,layer);
  float depth=layer==2 ? .47 : layer==1 ? -.45 : 0.;
  float c=cos(t), s=sin(t);
  float r=layer==2 ? .265 : .41;
  vec2 corr=.036*roll(x*9.+uFlow,9.)+.009*roll(x*19.-1.3*uFlow,19.);
  float fold=5.*t+7.*x+uFlow;
  float a=.015*s*sin(fold);
  dx=vec3(1.,h.y+corr.y*(1.-c)+.105*s*cos(fold),0.);
  dt=vec3(.078*s,s*(corr.x-r)+.015*c*sin(fold)+.075*s*cos(fold),.321*c);
  return vec3(x+.078*(1.-c),h.x+(corr.x-r)*(1.-c)+a,.321*s+depth);
}

vec3 pull(int i,int layer) {
  vec3 peak=peaks[i];
  vec4 pulse=uPins[i];
  float k=float(i), a=k*2.371+uFlow*1.4;
  float peakWave=.5+.5*sin(a);
  float swing=.012*sin(k*3.72+uClock*1.27)+.006*cos(a*2.)+.026*pulse.x;
  float height=peak.y*(.95+.076*sin(a))+.014*peakWave;
  float lean=peak.z+swing;
  // During the release the same roots stay welded to the retreating wave.
  float openHeight=.767+.071*sin(k*3.75+uFlow)+.041*sin(k+uFlow*2.);
  float goal=clamp(openHeight-pool(peak.x,layer).x,.22,.49);
  float spread=clamp(peak.x*2.,-.84,.84);
  if (layer==1) {
    height=.024+.096*hash(k)*hash(k);
    lean=-.017+.05*sin(a);
    goal*=.65;
  }
  height=mix(height,goal,uOpen);
  lean+=uOpen*(.153*spread+.044*cos(a));
  float impact=.144*pulse.x+.042*pulse.y;
  if (i==7) {
    height+=.12*uOpen;
    impact*=.37;
  }
  float rise=max(.008,height+impact);
  return vec3(lean,rise*uNeedles,.035*sin(3.1*k+.84*uFlow));
}

vec3 liquid(int i,vec2 uv) {
  vec3 dx,dt;
  float t=uv.y*3.-1.;
  t*=.245+.47*abs(t);
  vFilm=vec2(uv.x,t);
  if (uPart==2) {
    vFilm.x=2.7*(uv.x-.5);
    vec3 p=surface(2.7*(uv.x-.5),t,2,dx,dt);
    vN=normalize(cross(dt,dx));
    return p;
  }
  float a=anchor(i,uPart);
  float left=i==0 ? -1.42 : .5*(a+anchor(i-1,uPart));
  float right=i==12 ? 1.42 : .5*(a+anchor(i+1,uPart));
  float q=2.*uv.x-1.;
  q*=.14+.86*abs(q);
  vec2 span=vec2(q<0. ? a-left : right-a,.53+.12*sin(float(i)*1.67));
  vFilm.x=a+span.x*q;
  vec3 p=surface(vFilm.x,t,uPart,dx,dt);

  // Compact pointed displacement, flat with zero slope at the neighbouring patch.
  vec2 local=vec2(q,t/span.y);
  float r=min(1.,sqrt(dot(local,local)+.000002));
  float w=(1.-r)/(1.+.55*r);
  float f=w*(1.-r);
  vec2 df=-(2.+.55*w)*w*local/(r*span);
  vec3 d=pull(i,uPart);
  p+=f*d*vec3(1.24-.24*f,1.,1.);
  d.x*=1.24-.48*f;
  vN=normalize(cross(dt+df.y*d,dx+df.x*d));
  return p;
}
