precision highp float;
in vec3 vSpeck;
out vec4 frag;
void main() {
  vec2 p = gl_PointCoord-.5;
  float d = length(p);
  float glow = exp(-dot(p,p)*16.);
  if (vSpeck.y > .5) {
    p.x *= 1.26;
    float r = length(p);
    glow = .72*exp(-330.*(r-.347)*(r-.347))+1.23*exp(-103.*dot(p-.16,p-.16));
    glow += .63*exp(-84.*dot(p+.155,p+.155));
  } else if (vSpeck.z > 4.) {
    glow = .36*glow+.24*(1.-smoothstep(.28,.48,d));
  }
  frag = vec4(vec3(.93,1.,.72)*(glow*vSpeck.x),0.);
}
