#version 300 es
// КОПИР · VeeJay Wizard. Plate coordinates follow the paper, y down.
precision highp float;
uniform sampler2D uNoise;
uniform vec2 uRes, uShift;
uniform vec4 uRoll;
uniform float uFan, uLoad, uMid, uDrag, uFlow;
out vec4 color;

vec4 noiseAt(vec2 p) { return textureLod(uNoise, p / 256., 0.) - .5; }
float strip(float x, float a, float b) { return max(a-x, x-b); }

// Sheared guillotine cuts. The broken heel carries the coarse screen.
float carbon(vec2 p) {
  float x = p.x, y = p.y, s = x + .26*(y-470.);
  float t = y + .48*x, u = y + .345*x, r = x + .16*(y-470.);
  float d = min(max(s-247., 728.-t), max(strip(s,267.,608.), 724.-t));
  d = min(d, max(s-249., max(683.-y-.63*x, y+.36*x-666.)));
  d = min(d, max(strip(s,262.,502.), max(637.-y-.42*x, y+.30*x-658.)));
  d = min(d, max(strip(s,456.,891.), max(666.-t, y+.57*x-1033.)));
  d = min(d, max(strip(s,634.,675.), max(1044.-t, y+1.28*x-1596.)));
  d = min(d, max(strip(s,650.,755.), strip(t,605.,660.)));
  d = min(d, max(strip(s,597.,994.), strip(u,623.,703.)));
  d = min(d, max(strip(s,713.,1007.), max(720.-u, min(t-924.,y+1.02*x-1365.))));
  d = min(d, max(strip(s,930.,1022.), strip(u,809.,856.)));
  d = min(d, max(strip(r,827.,1220.), strip(u,498.,604.)));
  d = min(d, max(max(1018.-s, r-1220.), max(528.-u, y+.49*x-943.)));
  d = min(d, max(1251.-r, max(478.-u, y+.61*x-1072.)));
  d = min(d, max(626.-y-.49*x, y+.26*x-362.));
  return d;
}

float cobalt(vec2 p) {
  float x = p.x, y = p.y, s = x + .35*(y-470.);
  float t = y - .61*x, u = y + .30*x, v = y + .353*x;
  float d = max(strip(s,212.,447.), strip(t,-306.,-85.));
  d = min(d, max(strip(s,471.,850.), min(strip(t,-302.,-291.), strip(t,-265.,-85.))));
  d = min(d, max(s-151., strip(u,518.,719.)));
  d = min(d, max(s-495., strip(u,518.,548.)));
  d = min(d, max(350.-s, strip(v,577.,620.)));
  d = min(d, max(strip(s,593.,1070.), strip(v,707.,878.)));
  d = min(d, max(815.-s, strip(v,705.,809.)));
  d = min(d, max(strip(s,1104.,1404.), strip(v,665.,806.)));
  d = min(d, max(strip(s,646.,829.), strip(u,966.,1098.)));
  d = min(d, max(strip(s,852.,1239.), strip(u,910.,1097.)));
  d = min(d, max(1154.-s, strip(u,946.,1073.)));
  d = min(d, max(1303.-s, strip(y+.24*x,852.,868.)));
  return d;
}

// Pitch contracts into the bend. The screen closes into solid toner on both sides.
float screenInk(vec2 p, float px) {
  float x = p.x;
  float h = p.y + .66*x - 838. - .00106*pow(max(x-560.,0.),2.)
                          - .00064*pow(max(370.-x,0.),2.);
  float width = max(12., 111. - .105*x) + 47.*uFan + 20.*uLoad;
  vec2 g = vec2(x*(.031+.000039*x), (p.y+.54*x-824.)*(.031+.000071*x));
  g = mat2(.9397,-.342,.342,.9397)*g;
  g.y += 1.13*uFan + .22*uFlow;
  float r = .395 + .37*smoothstep(.46,1.,abs(h)/width);
  float w = clamp(px*(.024+.000046*x), .012, .22);
  return 1. - smoothstep(r-w,r+w,length(fract(g)-.5));
}

float plume(vec2 d) { return 1. - smoothstep(.06,1.,dot(d,d)); }

void main() {
  float px = 941./min(uRes.y, .72*uRes.x);
  vec2 page = vec2(836.,470.5) + (gl_FragCoord.xy-.5*uRes)*vec2(px,-px);
  vec2 p = page - uRoll.xy;
  float lever = p.x-694.;
  p.y += lever*(uRoll.z + .001*lever*uRoll.w);
  vec2 q = p-uShift;
  q.y += (.088*uDrag-.061*uMid)*(q.x-730.);

  vec4 grain = texelFetch(uNoise, ivec2(gl_FragCoord.xy) & 255, 0) - .5;
  vec4 fibres = noiseAt(mat2(.26,-.6,.18,.84)*page);
  vec4 chips = noiseAt(p*.51);
  vec4 tooth = noiseAt(p*.17 + .41*chips.xy);
  vec4 clump = noiseAt(p*.044 + .46*tooth.zw);
  vec4 lines = noiseAt(vec2(.024*p.x, .63*(p.y+.368*p.x)) + .21*chips.xy);
  vec2 torn = 1.85*grain.xy + 3.8*chips.xy + 3.3*tooth.xy;
  float dry = .82*grain.z + 1.08*chips.z + .87*tooth.z + .52*clump.y;
  float rake = lines.g + .52*lines.r + .52*chips.x;

  // Roller scars cut straight through the print. The grain stays fixed to the stock.
  float scuff = plume(vec2((p.x-450.)/176., (p.y+.369*p.x-934.)/35.))
              + plume(vec2((p.x+.41*p.y-1520.)/23., (p.y-102.)/145.));
  float shatter = plume((p-vec2(793.,279.))/vec2(202.,207.))*(.65+.48*uLoad);
  float dk = carbon(p+torn) + (2. + 92.*shatter)*dry;
  float black = (1.-smoothstep(-.57*px,.57*px,dk))*screenInk(p+.33*torn,px);
  black *= 1. - smoothstep(.94,1.04,dry + .85*shatter + scuff*(1.13+1.64*rake));

  float end = smoothstep(1010.,1100.,q.y+.3*q.x);
  float spray = max(plume((q-vec2(836.,673.))/vec2(346.,335.)),
                    plume((q-vec2(431.,243.))/vec2(230.,294.)));
  spray = max(spray, .83*plume((q-vec2(1165.,455.))/vec2(232.,170.)));
  spray *= .75+.53*uLoad;
  float grit = .88*grain.w + chips.w + .88*tooth.w + .71*clump.w;
  float db = cobalt(q + 1.3*torn) + (5.+118.*spray)*grit + (3.+91.*end)*rake;
  float blue = 1. - smoothstep(-.58*px,.58*px,db);
  blue *= 1. - smoothstep(.86,.96,grit + .83*spray + end*(.52+1.18*rake));

  // A weak second impression drags behind the quick plate under pressure.
  float ghost = cobalt(q + .56*uShift + vec2(-46.,26.+21.*uMid) + 3.*torn);
  blue = max(blue, step(ghost,0.)*smoothstep(.69,.8,grit + .61*rake + .27*uMid + .18*uLoad));
  float flecks = .035*grain.x + .043*fibres.y - .095*smoothstep(.33,.51,fibres.x);
  vec3 paper = vec3(1.,.94,.844) + flecks;
  vec3 pigment = vec3(.009,.175,.815) + .058*grain.z + .081*chips.y + .042*clump.x;
  vec3 toner = vec3(.065,.06,.062) + .038*grain.z + .046*chips.w + .028*clump.z;
  color = vec4(mix(mix(paper,pigment,blue),toner,black),1.);
}
