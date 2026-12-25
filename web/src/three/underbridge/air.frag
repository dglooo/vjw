precision highp float;
uniform sampler2D uNoise;
uniform float uClock;
in vec4 vAir;
out vec4 frag;
void main() {
  vec2 p = gl_PointCoord-.5;
  vec3 c = mix(vec3(.59,.83,.94),vec3(.97,.75,.36),smoothstep(.8,1.,vAir.z));
  float a;
  if (vAir.y>.5) {
    p.y *= 3.64;
    float rr = dot(p,p);
    if (rr>.25) discard;
    vec2 uv = p*vec2(.016,.009)+vAir.zw;
    vec2 flow = texture(uNoise,uv+vec2(-.003*uClock,0.)).rg;
    float veil = texture(uNoise,uv*3.3+flow*.014+vec2(-.007,.001)*uClock).r;
    a = (1.-smoothstep(.0,.25,rr))*(.68*flow.y+.32*veil);
    c = vec3(.58,.79,.91);
  } else {
    a = exp(-15.*dot(p,p));
  }
  frag = vec4(c*vAir.x*a,0.);
}
