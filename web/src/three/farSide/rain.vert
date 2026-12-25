precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform float uFlow, uWind, uRain, uFlutter, uClock, uSnare;
uniform vec2 uRes;
out vec4 vDrop;
void main() {
  float i = float(gl_VertexID);
  vec4 h = fract((i+.17)*vec4(.1031,.11369,.13787,.1099));
  h += dot(h,h.wzxy+19.19);
  h = fract((h.xyzw+h.zwxy)*h.ywzx);
  float d = 490.+2350.*h.z;
  float z = 1320.-d;
  float x = (h.x-.5)*2.27*d;
  float nearLens = 1.-smoothstep(510.,1040.,d);
  float speed = 630.+860.*h.w;
  float y = -323.+(420.+d*.57)*fract(h.y-uClock*speed/(420.+d*.57));
  float breeze = (.48+.52*sin(i+uFlow*2.34));
  x += 22.*sin(i+uFlow*.92)+.081*y-8.*breeze*uWind;
  float ray = exp(-pow(abs((x+.61*y-45.)/284.),2.));
  float size = (10.+12.*h.w)*uRes.y/d;
  float shine = (.36+.8*ray)*(.032+.16*pow(h.y,3.))*(.71+.72*uFlutter+.34*uSnare);
  shine *= uRain*smoothstep(-316.,-210.,y)*(1.-nearLens*.42);
  gl_PointSize = clamp(size,1.,48.);
  gl_Position = projectionMatrix*viewMatrix*vec4(x,y,z,1.);
  vDrop = vec4(shine,1.45/gl_PointSize+.062*nearLens,.076+.024*breeze+.032*uWind,ray);
}
