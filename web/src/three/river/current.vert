precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform sampler2D uNoise,uChannel;
uniform vec4 uFlow,uBeat,uPulses;
uniform vec4 uStems[4];
uniform float uHeight;
out vec4 vWater;
out vec3 vWhirl,vCollar;

#ifndef SPRAY
in vec3 position;
#else
vec4 random4(float i) {
  vec4 h=fract(i*vec4(.1031,.11369,.13787,.1099));
  h+=dot(h,h.wzxy+19.19);
  return fract((h.xyzw+h.zwxy)*h.ywzx);
}
#endif

// The breaking line crosses the channel and goes over the near lip.
float lip(float s, float t) {
  return (s-3.34)*.855+.053*sin(4.2*s+1.76*t)+.131*sin(1.35*t);
}

float wakeLip(float s,float t) {
  return .034+.723*sin(1.442*(s-4.96))+.081*cos(t*1.6-s*2.63);
}

void main() {
  float t=uFlow.x, low=uFlow.y, curl=uFlow.z;
  float split=uBeat.y, lift=uBeat.z, busy=uBeat.w;
#ifdef JET
  float jet=float(gl_InstanceID);
  float life=position.y+.5;
#elif defined(SPRAY)
  float id=float(gl_VertexID)+21.;
  vec4 h=random4(id), b=random4(4.789*id+73.);
  bool braid=h.w<.218;
  bool breaking=h.w>=.218 && h.w<.39;
  bool inside=h.w>=.39 && h.w<.487;
  float life=fract(h.y+t*(.54+.43*b.g));
  float jet=floor(8.*h.x);
  float side=b.r<.5?-1.:1.;
#endif

#if defined(JET) || defined(SPRAY)
  float lane=jet/7.;
  float phase=1.53*t-3.1*life+jet*2.411;
  float s=3.86+.61*lane+.076*sin(phase);
  float w=.758+.063*sin(jet+phase);
#ifdef SPRAY
  if(breaking) {
    s=2.36+2.04*h.x-.247*life;
    w=clamp(lip(s,t)+.19*(b.b-.5),-.99,.99);
  } else if(inside) {
    s=5.23+1.89*h.x-.28*life;
    w=wakeLip(s,t)+.179*(b.b-.5);
  } else if(!braid) {
    s=.56+fract(h.x-.037*t)*11.94;
    w=side*(1.-.28*pow(b.b,2.));
  }
#endif
#else
  float s=(position.x+.5)*13., w=position.y;
#endif
  float q=(.5+s*511./13.)/512.;
  vec3 p=texture(uChannel,vec2(q,.25)).xyz;
  vec3 bank=texture(uChannel,vec2(q,.75)).xyz;
  vec4 wave=s-uPulses;
  float surge=dot(exp2(-wave*wave*5.67),vec4(1.))*uBeat.x;
  vec2 st=vec2(s+.34*t,w);
  vec4 swell=texture(uNoise,(st*vec2(2.65,2.24)+vec2(.31*t,0.))/256.);
  vec4 rough=texture(uNoise,(st*vec2(13.,6.)+1.8*swell.rg)/256.);
  float edge=pow(abs(w),4.);
  float ramp=.047*sin(3.37*s+1.54*t+w*1.7)+.031*sin(6.5*s+2.19*t-w*3.);
  float width=.963+.126*low+.127*surge+.065*curl;
  float crest=w-lip(s,t);
  float curlUp=exp2(-12.*crest*crest)*smoothstep(2.51,3.36,s);
  float bow=abs(w-wakeLip(s,t))+max(0.,abs(s-6.09)-.94);
  float rise=exp2(-21.*bow*bow)*smoothstep(4.94,5.36,s)*(1.-smoothstep(6.97,7.21,s));
  float roll=ramp+(.059+.071*curl)*(swell.r-.5)+(.057+.103*edge)*(rough.g-.5);
  p+=bank*(w*width+edge*(.042*(rough.b-.5)+.19*ramp));
  p.y+=roll*(.66+.36*edge+.35*low)+.179*surge+.16*low;
  p.y+=(curlUp+.7*rise)*(.081+.087*curl+.072*low+.033*rough.b);
  p.z+=curlUp*.112+(.037+.067*curl)*sin(3.17*s+t);
  vWhirl=vec3(0.,0.,0.);
  vCollar=vec3(0.);
  float best=4.2;
  // Hollow the stream around the wood. In this collar rotate both the
  // geometry and its flow coordinates into a moving, spiral standing wave.
  for(int j=0;j<4;j++) {
    vec4 stem=uStems[j];
    vec2 delta=p.xz-stem.xz;
    float r=length(delta)/stem.w;
    if(r<best) {
      best=r;
      float a=atan(delta.y,delta.x+.0001), wave=a-8.5*r+3.6*t;
      float fall=1.-smoothstep(1.06,2.91,r);
      float turn=fall*(.112+.067*sin(wave*.68)+.043*curl);
      delta=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*delta;
      p.xz=stem.xz+delta;
      float level=stem.y-.73*delta.y-.04*delta.x;
      if(j==0) level=stem.y-1.02*delta.y-.37*delta.x;
      level+=stem.w*(.082*sin(wave)+.029*sin(wave*2.41))+.099*low+.137*surge;
      p.y=mix(p.y,level,fall*(j==0?.087:j==1?.28:.49));
      vWhirl=vec3(delta/stem.w,fall*(j==0?.43:1.));
      // The raised rings follow the waterline round the stem, including its far side.
      vec2 contact=p.xy-stem.xy*(p.z/stem.z);
      contact.y-=.103*low+.136*surge;
      vCollar=vec3(contact*vec2(.94,2.49)/stem.w,j==0?0.:j==1?.72:1.);
    }
  }

#if defined(JET) || defined(SPRAY)
  float flight=life*(1.-life);
  float toss=sin(phase-.84*life);
  vec3 stream=vec3(-1.18+lane+.29*toss,-.421+.27*cos(phase),.88+.21*cos(phase));
  stream=life*stream-vec3(0.,life*life*(2.67+.49*lane),0.);
  stream+=.063*flight*vec3(sin(phase*7.),sin(phase*8.),cos(phase*6.));
#endif
#ifdef JET
  p+=stream;
  float u=life*11.-1.68*t+jet;
  vec4 detail=texture(uNoise,(vec2(u,jet)+.5)/256.);
  float neck=.67+.31*sin(6.16*u)+.23*cos(22.*u);
  float trail=.58+.21*detail.r+.17*busy+.122*cos(phase);
  float r=max(0.,neck)*(.038+.027*detail.g+.031*split);
  r*=1.-smoothstep(.12,trail,life);
  p+=r*vec3(position.x,.27*position.z,position.z);
  vWater=vec4(position.xz,life,detail.g);
#elif defined(SPRAY)
  float strength=smoothstep(0.,.09,life)*(1.-smoothstep(.69,1.,life));
  float size=.0049+.021*pow(b.g,7.);
  if(braid) {
    p+=stream;
    float spread=(.039+.15*life+pow(h.z,3.)*(.31+.62*life));
    p+=(vec3(b.r,b.b,h.y)-.5)*spread;
    size+=.153*pow(b.a,321.);
    strength*=smoothstep(.025,.57,.58+.71*busy+.34*cos(2.4*jet+t)-.38*h.z);
  } else {
    float mist=h.z*h.z;
    float angle=b.r*6.28;
    p+=bank*side*(.24+.47*mist+split*.72)*flight;
    p.y+=flight*(.25+mist*(.77+1.46*lift+.46*surge));
    p.y-=life*life*mist*(.43+.84*busy);
    p.z+=life*(.16+b.a*mist*.76);
    p.x+=flight*cos(angle)*(.32+.34*split);
    if(breaking || inside) {
      p.y+=flight*(.31+.83*b.b);
      p.z+=.112+flight*1.29;
    } else {
      size*=min(2.17,.69+.146*s);
    }
    strength*=smoothstep(.03,.59,.61+.69*busy-b.a+.33*(swell.b-.5));
  }
  vWater=vec4(strength,.42+.84*h.z,b.r,0.);
#else
  vWater=vec4(s,w,crest,rise);
#endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
#ifdef SPRAY
  float pixels=uHeight*size/gl_Position.w;
  gl_PointSize=clamp(pixels,1.,42.);
  vWater.w=gl_PointSize;
  vWater.x*=min(1.,pixels);
#endif
}
