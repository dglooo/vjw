precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec2 uRes;
uniform float uClock, uFlow, uFlutter, uSnare, uRain, uRunoff;
out vec3 vDrop;

void main() {
    float i = float(gl_VertexID)+1.;
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099));
    h += dot(h,h.wzxy+19.19);
    h = fract((h.xyzw+h.ywzx)*h.zwxy);
    float d = 419.+4240.*h.z;
    float y = fract(h.y-uClock*(.44+.66*h.x)*min(1.93,2290./d));
    float x = h.w-.5+.015*sin(.63*uFlow+i)-.041*(1.-y);
    vec3 p = vec3(x*d*1.25,.39*d*y,-d);
    float near = 1.-smoothstep(320.,3120.,d);
    float power = (.14+.23*near)*(.56+.38*uFlutter+.29*uSnare+.15*uRunoff)*uRain;
    vDrop = vec3(.058+.144*h.z,power*(.29+.71*h.y)*smoothstep(0.,.065,y),near);
    gl_PointSize = max(1.,(6.+7.*h.x+19.*near)*uRes.y/941.);
    gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
