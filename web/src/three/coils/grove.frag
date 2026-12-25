precision highp float;
uniform sampler2D uPlate, uNoise;
uniform float uClock, uFlow, uOpen;
in vec3 vPoint;
out vec4 frag;
const vec2 film = vec2(1672.,941.);
void main() {
  vec2 p = film*.5 + vec2(vPoint.x,-vPoint.y)*(-1190./vPoint.z);
  vec3 c = texture(uPlate,p/film).rgb;
  if (vPoint.z < -5000.) {
    float x = p.x, y = p.y;
    vec2 drift = vec2(3.9*uClock,1.3*uFlow);
    vec2 mist = texture(uNoise,(p+drift)*.000083).rg;
    float ray = (.718*(x-1236.) + y-52.)/(32.+.26*y);
    float beam = exp(-ray*ray)*smoothstep(758.,1020.,x)*(1.-smoothstep(1210.,1320.,x));
    // Continue the stand behind the moving skull. Keep its trees aligned at
    // ground level. Higher up in the beam, mix in light from the canopy.
    float top = max(139.-.34*(x-1260.),244.-.56*(x-1080.));
    top = min(top,max(83.-.59*(x-1360.),11.-.25*(x-1550.)));
    float base = min(481.-.246*max(0.,x-1122.),414.+1.56*(x-989.));
    float cavity = smoothstep(-26.,14.,min(min(x-967.,1622.-x),min(y-top,base-y)));
    if (cavity > 0.) {
      float depth = 1.-smoothstep(1230.,1500.,x);
      float tree = x-1.87*max(0.,x-1330.)+4.*mist.y;
      float fog = 1.-smoothstep(190.,463.,y);
      vec2 stand = vec2(tree,473.+.16*abs(471.-y));
      vec3 behind = textureLod(uPlate,stand/film,2.13+fog*1.42).rgb;
      vec3 canopy = textureLod(uPlate,vec2(x,max(9.,top-42.))/film,2.8).rgb;
      behind *= .91+.28*mist.x+.06*depth;
      behind += vec3(.59,.84,.46)*depth*(.035+beam*(.11+.097*mist.y));
      behind = mix(behind,canopy,.43*fog*depth);
      c = mix(c,behind*(.12+.88*depth),cavity);
    }
    // Extend the existing forest colours through the narrow disocclusions.
    // Preserve the moss, fern and root silhouettes below the moving coils.
    if (x < 1060.) {
      float rear = 249.+.00034*(x-215.)*(x-215.);
      float ground = 531.-.28*(x-665.);
      float border = smoothstep(985.,1060.,x);
      float bend = smoothstep(rear-46.,rear-7.,y)*(1.-smoothstep(ground-18.,ground+38.,y));
      float fore = (1.-smoothstep(502.,610.,x))*smoothstep(392.,458.,y);
      float tree = smoothstep(320.,368.,x)*(1.-smoothstep(545.,585.,x));
      float veil = (1.-border)*max(max(bend,fore),tree);
      vec3 fill = textureLod(uPlate,p/film,3.65).rgb;
      float upper = 1.-smoothstep(rear+2.,rear+25.,y);
      fill = mix(fill,textureLod(uPlate,(p-vec2(0.,43.))/film,1.9).rgb,upper*bend);
      fill += vec3(.56,.79,.51)*smoothstep(535.,889.,x)*(.012+.035*mist.x);
      c = mix(c,fill,veil);
    }
    c += vec3(.81,1.,.53)*beam*((mist.x-.33)*.077+.024*uOpen);
  }
  frag = vec4(c,1.);
}
