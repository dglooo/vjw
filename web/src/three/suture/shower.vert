precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uClock,uWave,uFlow,uPressure,uFlutter,uStroke,uOpen,uSnare;
uniform vec2 uRes;
out vec2 vDrop;
void main(){
  float id=float(gl_VertexID);
  vec4 h=fract((id+.1)*vec4(.1031,.11369,.13787,.1099));
  h+=dot(h,h.wzxy+19.19);
  h=fract((h.xyzw+h.zwxy)*h.ywzx);
  float side=sign(h.x-.5);
  float d=5.+18.*h.z*h.z;
  float wind=uStroke*(.057*uFlutter+.086*uSnare);
  vec3 p=vec3(d*1.83*(h.x-.5)+(.17+wind)*sin(h.z*7.+.93*uFlow),
    fract(h.y-uClock*(5.+h.w*8.)/(1.24*d))*1.24*d,-d);
  float spray=step(.47,h.w);
  float scale=uRes.y/950.;
  float size=scale*(.083+wind*.31)*570./d*(.63+h.w);
  float light=.15+.129*h.y;
  if(spray>.5){
    float t=fract(h.y+uClock*(.96+1.24*h.z));
    float vx=sin(8.*id);
    float burst=(.032+.91*uOpen)*(.57+.38*uPressure*uStroke);
    float span=(.036+.86*pow(h.z,3.)+.32*fract(id*.311))*burst;
    p.x=side*(2.57+.84*(h.w-.7)+1.51*span*vx*t);
    p.y=t*(1.-t)*4.*span;
    p.z=-9.66+1.01*cos(id)+.79*t;
    light=(.31+1.21*h.z)*(.22+uOpen);
    if(h.w>.86){
      float age=clamp(2.2*uWave-h.y*.27,0.,1.);
      p.x=side*(.16+age*(2.+5.*h.z));
      p.y=2.25+2.71*h.y+age*sin(id)*2.-age*age*6.;
      p.z=-10.43+age*4.;
      light*=step(.005,age)*(1.-age);
    }
    size=scale*(1.11+2.23*fract(id*.412));
    light*=.41+.68*fract(id*.729);
  }
  vDrop=vec2(light*min(size,1.),spray);
  gl_PointSize=clamp(size,1.,15.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
