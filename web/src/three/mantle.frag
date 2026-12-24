precision highp float;
in vec2 p;
flat in vec3 rod;
flat in highp int kind;
out vec4 color;

// Separate the blue sheath, cyan wire, white core and hot metal. MAX
// blending keeps a junction at the same exposure as the channel feeding it.
void main() {
  float d = length(p-vec2(clamp(p.x,0.,rod.x),0.));
  float body = clamp(rod.y+.67-d,0.,1.)*rod.z;
  float core = clamp(.68+min(rod.y,.33+.256*rod.y)-d,0.,1.)*rod.z;
  if (kind == 5) {
    float r = d/rod.y;
    float hot = rod.z*max(0.,1.-r)/(1.+24.*r*r);
    color = vec4(0.,0.,hot*hot,hot);
  } else if (kind == 4) {
    float head = clamp(p.x/max(.01,rod.x),0.,1.);
    color = vec4(0.,0.,0.,body*(.18+.94*head));
  } else if (kind == 3) {
    color = vec4(0.,0.,0.,.41*body+.59*core);
  } else if (kind == 2) {
    color = vec4(.22*body,body,.41*core,0.);
  } else if (kind == 1) {
    color = vec4(.68*body,0.,.31*body+.77*core,0.);
  } else {
    color = vec4(body,0.,.32*core,0.);
  }
}
