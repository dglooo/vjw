precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uClock,uFlow,uSnare,uFlutter,uStroke;
uniform vec2 uRes;
out vec4 vRain;
void main() {
  float i=float(gl_VertexID);
  vec4 h=fract(i*vec4(.1031,.11369,.13787,.1099));
  h+=dot(h,h.wzxy+19.19);
  h=fract((h.xyzw+h.zwxy)*h.ywzx);
  float d=1.32+11.7*h.z*h.z;
  float speck=step(.847,h.w);
  float speed=(4.1+h.w*3.49)*(1.-.887*speck);
  float wind=.093+.044*sin(.84*uFlow)+.04*uSnare*uStroke;
  float phase=h.y-uClock*speed/(1.13*d);
  float fall=fract(phase)-.5;
  float drift=.107*sin(.42*uFlow+4.*h.y);
  vec3 p=vec3(1.83*d*(h.x-.5)+drift+fall*d*wind,fall*d*1.13,-d);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  float size=(.018+.046*h.w)*uRes.y/d*(1.-.939*speck);
  gl_PointSize=clamp(size,1.,34.);
  float width=mix(max(.038,1.61/gl_PointSize),.81,speck);
  float light=(.03+.274*pow(fract(i*.723),3.))*(.72+.32*h.z);
  light*=1.+uFlutter*uStroke*(.59+1.45*speck);
  vRain=vec4(width,wind,light,speck);
}
