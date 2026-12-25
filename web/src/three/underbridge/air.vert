precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform float uOpen, uWake, uFlow, uClock, uFlutter, uFog, uSnare;
out vec4 vAir;

void main() {
  float i = float(gl_VertexID)+1.;
  vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099));
  h += dot(h,h.wzxy+19.19);
  h = fract((h.xyzw+h.ywzx)*h.zwxy);
  vec3 p;
  float size, power, mist = float(i<=37.);
  if (mist>0.) {
    float near = float(i<20.);
    float d = mix(1372.+1304.*h.z,367.+211.*h.z,near);
    float u = fract(h.x+uFlow*(.011+.011*h.w));
    float y = -112.+70.*h.y+11.*sin(uClock*.64+i);
    float x = mix((u-.5)*.54,-.47+u*.6,near);
    p = vec3(x*d,y,-d);
    size = uRes.y*(.22+h.y*.21);
    power = uFog*.087*sin(3.14159*u)*mix(.64,.13+1.47*uWake,near);
  } else {
    float d = 222.+2600.*h.z*h.z;
    float gust = sin(.82*uFlow+i);
    float u = fract(h.x+uFlow*(.009+.017*h.w));
    float v = fract(h.y+uClock*(.018+.031*h.x));
    float y = -.34+.69*v;
    p = vec3((u-.5)*1.68*d+11.*gust+3.21*uFlutter*sin(i),y*d+8.*sin(i+uFlow),-d);
    float bloom = .18+.79*pow(h.w,5.);
    size = (1.+1.67*h.y+7.1*pow(251./d,2.))*uRes.y/941.;
    float shaft = exp2(-17.*(u-.58)*(u-.58));
    power = bloom*(.41+shaft)*(.46+uFlutter*.49+.23*uSnare+.07*uOpen);
    power *= sin(3.14159*v)*smoothstep(212.,512.,d);
  }
  vAir = vec4(power,mist,h.w,h.z);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize = max(size,1.);
}
