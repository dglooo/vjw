precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec2 uRes;
uniform float uClock, uFlow, uRain, uFlutter, uSnare, uStroke, uPressure;
out vec3 vDrop;
void main() {
    float id = float(gl_VertexID)+1.;
    vec4 h = fract(id*vec4(.1031,.11369,.13787,.1099));
    h += dot(h,h.wzxy+19.19);
    h = fract((h.xyzw+h.ywzx)*h.zwxy);
    float d = 471.+4650.*h.z;
    float height = 181.+.438*d;
    float y = fract(h.y-uClock*(721.+380.*h.x)/height);
    float angle = .079+.058*h.z+.041*sin(.84*uFlow+id);
    float x = (h.w-.5)*(1.16*d+1280.)+201.+angle*(y-.51)*height;
    float near = 1.-smoothstep(580.,3490.,d);
    float impact = .49+.38*uFlutter+.13*uSnare+.11*uPressure*uStroke;
    vDrop = vec3(angle,uRain*impact*(.28+.44*near)*(.31+.69*h.y),near);
    gl_PointSize = max(1.,(8.+11.*h.x+26.*near)*uRes.y/941.);
    gl_Position = projectionMatrix*viewMatrix*vec4(x,y*height,-d,1.);
}
