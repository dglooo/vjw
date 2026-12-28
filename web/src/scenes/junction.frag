#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uFlow, uFast, uTraffic;
uniform int uPart;

in vec3 vRoad;
in vec3 vTrain;
flat in float vLane;
out vec4 color;

vec3 noiseCell(vec2 id) {
  vec3 p = fract(id.xyx*vec3(.1031,.11369,.13787));
  p += dot(p,p.yzx+19.19);
  return fract((p.xxy+p.yzz)*p.zyx);
}

void main() {
  // Local screen distance keeps the wire fine even on the compressed inside turn.
  float along = vRoad.z;
  float px = max(.7,uRes.y/941.);
  float d = abs(vRoad.x)/max(.001,length(vec2(dFdx(vRoad.x),dFdy(vRoad.x))));
  float r = d/px;
  float white = 1.-smoothstep(-.69,.69,d-.84*px);
  vec3 rail = vec3(.91*white+.108*exp2(-.26*r*r)+.029*exp2(-.027*r*r));

  float seed = fract((vLane+3.)*.618034);
  float fast = step(.74,seed);
  float cell = (along-uFlow*(.76+.42*seed+.19*fast))/(59.-21.*seed)+seed*23.;
  vec3 pick = noiseCell(vec2(floor(cell),vLane+5.));
  float pack = .5+.5*cos(along*.013-uFlow*.012+seed*2.);
  float fill = .043+.134*uTraffic+.123*pack*pack*pack+.46*fast*uFast;
  fill += (.16+.47*uTraffic)*vTrain.y+.64*vTrain.x;
  if (uPart==3) fill += .47;
  float occupied = smoothstep(pick.x-.09,pick.x+.09,fill);

  float x = fract(cell)-.24;
  float rush = uPart==3 ? 1. : vTrain.y*(.32+.68*uTraffic);
  float len = .13+.42*pick.y+.084*vTrain.x+.14*rush*(1.-pick.y);
  float tail = smoothstep(-.24,.04,x);
  float dash = mix(smoothstep(-.016,.016,x),tail,.4+.58*rush)*(1.-smoothstep(len-.018,len+.018,x));
  float width = (1.12+1.55*pick.z+.36*vTrain.x)*px*(.3+.7*tail);
  float stroke = 1.-smoothstep(-.7,.7,d-width);
  vec3 acid = vec3(.55+.20*pick.z,1.,.0);
  if (pick.y>.969) acid = vec3(.95,1.,.81);
  float halo = tail*(1.-smoothstep(len-.08,len+.12,x));
  float glow = .34*exp2(-.14*r*r)+.113*exp2(-.029*r*r);
  vec3 rgb = mix(rail,acid,dash*occupied*stroke)+acid*glow*halo*occupied*(1.-.82*stroke);
  // Thin, longer wakes run beside the traffic on the banked turns.
  float wake = fract(.43*cell+7.*seed);
  float streak = smoothstep(.0,.49,wake)*(1.-smoothstep(.55,.68,wake));
  float offset = sign(seed-.5)*(3.1+1.6*seed);
  float line = 1.-smoothstep(.16,1.15,abs(sign(vRoad.x)*r-offset));
  rgb += vec3(.62,1.,.01)*rush*streak*(.83*line+.19*exp2(-.037*r*r));
  color = vec4(rgb,(1.-smoothstep(5.,20.,vRoad.y))*vTrain.z);
}
