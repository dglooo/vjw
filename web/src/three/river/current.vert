precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform sampler2D uNoise,uChannel;
uniform vec4 uFlow,uBeat,uPulses;
uniform vec3 uStems[4];
uniform float uHeight;
out vec3 vP;
out vec4 vWater;

#ifndef SPRAY
in vec3 position;
#else
vec4 random4(float i) {
  vec4 h=fract(i*vec4(.1031,.11369,.13787,.1099));
  h+=dot(h,h.wzxy+19.19);
  return fract((h.xyzw+h.zwxy)*h.ywzx);
}
#endif
void main() {
  float t=uFlow.x, low=uFlow.y, curl=uFlow.z;
  float split=uBeat.y, lift=uBeat.z, busy=uBeat.w;
#ifdef SPRAY
  float id=float(gl_VertexID)+21.;
  vec4 h=random4(id), b=random4(4.789*id+73.);
  bool braid=h.w<.236;
  float life=fract(h.y+t*(.52+.34*b.g));
  float side=b.r<.5?-1.:1.;
  float jet=floor(11.*h.x);
  float root=2.96+.153*jet+.109*sin(1.2*t+jet);
  float s=braid?root-.29*life+(b.b-.5)*(.082+.32*life):.51+fract(h.x-.041*t)*11.34;
  float w=braid?.81+.13*b.b:side*(1.-.186*pow(b.b,3.));
#else
  float s=(position.x+.5)*13., w=position.y;
#endif
  float q=(.5+s*511./13.)/512.;
  vec3 p=texture(uChannel,vec2(q,.25)).xyz;
  vec3 bank=texture(uChannel,vec2(q,.75)).xyz;
  vec4 wave=s-uPulses;
  float surge=dot(exp2(-wave*wave*6.1),vec4(1.))*uBeat.x;
  vec2 st=vec2(s+.32*t,w);
  vec4 swell=texture(uNoise,(st*vec2(3.8,1.88)+vec2(.32*t,0.))/256.);
  vec4 rough=texture(uNoise,(st*vec2(19.,12.)+2.1*swell.rg)/256.);
  float edge=pow(abs(w),4.);
  float ramp=.092*sin(3.76*s+1.57*t+w*1.7)+.032*sin(8.31*s+3.07*t-w*3.);
  float width=.935+.203*low+.12*surge+.088*curl;
  float roll=ramp+(.097+.04*curl)*(swell.r-.5)+(.044+.044*edge)*(rough.g-.5);
  p+=bank*(w*width+edge*(.045*(rough.b-.5)+.19*ramp));
  p.y+=roll*(.74+.5*edge+.39*low)+.21*surge+.18*low;
  p.z+=.13*roll+(.067+.084*curl)*sin(3.17*s+t);
  float wake=0.;
  for(int j=0;j<4;j++) {
    vec2 delta=p.xz-uStems[j].xy;
    float r=length(delta)-uStems[j].z;
    float f=exp2(-4.14*abs(r));
    p.y+=.061*f*sin(22.*r-3.*t);
    wake=max(wake,f);
  }
#ifndef SPRAY
  vWater=vec4(s,w,wake,surge);
#else
  float flight=life*(1.-life);
  float strength=smoothstep(0.,.087,life)*(1.-smoothstep(.74,1.,life));
  float energy=.41+.69*busy+.41*split;
  float size=.004+.021*pow(b.g,8.);
  if(braid) {
    float a=jet*17.+1.71*t;
    p.x+=life*(-.39+.48*cos(a)+.34*(b.b-.5));
    p.z+=life*(1.17+.39*sin(a)+.38*b.a);
    p.y-=life*life*(3.4+1.94*b.r)*(.65+energy*.38);
    size+=.128*pow(b.a,186.);
    strength*=smoothstep(.079,.57,energy+.34*cos(2.4*jet+t)-.43*h.z);
  } else {
    float mist=h.z*h.z;
    p+=bank*side*(.33+.39*mist+split*.67)*flight;
    p.y+=flight*(.14+mist*(.68+1.12*lift+.42*surge));
    p.y-=life*life*mist*(.38+.82*busy);
    p.z+=life*(.13+b.a*mist*.52);
    strength*=smoothstep(.08,.4,.6+.7*busy-b.a);
  }
  vWater=vec4(strength,.61+.73*h.z,b.r,0.);
#endif
  vP=p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
#ifdef SPRAY
  float pixels=uHeight*size/gl_Position.w;
  gl_PointSize=clamp(pixels,1.,39.);
  vWater.w=gl_PointSize;
  vWater.x*=min(1.,pixels);
#endif
}
