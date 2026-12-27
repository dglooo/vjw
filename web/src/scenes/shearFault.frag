// РАЗЛОМ · original VeeJay Wizard opposing long exposures.
uniform vec2 uRes;
uniform float uClock, uFlow, uBass, uPunch, uOpen, uGap;
uniform vec4 uSnares;
out vec4 color;

// The same broken cut runs through both emulsions. Pulling them apart
// vertically as well as laterally leaves black ledges between the steps.
float cut(float y) {
  float coarse = floor(9.*y+.52+.24*sin(14.*y));
  float fine = floor(23.*y+.5+.23*sin(42.*y));
  float axis = .22*y+.51*coarse/9.+.20*fine/23.+.07*floor(57.*y+.5)/57.;
  return mix(.69,.913,uOpen) - mix(.38,.891,uOpen)*axis;
}

// A soft tail and a steep leading edge on each travelling streak.
float trail(float x) {
  float a = fract(x);
  return smoothstep(0.,.73,a)*(1.-smoothstep(.78,.93,a));
}

float filament(float y) {
  float d = abs(y);
  float core = max(.0014,.85/uRes.y);
  return exp2(-d/core)*(.0014/core) + .32*exp2(-d*94.);
}

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  uv.y = 1.-uv.y;
  float film = hash(uint(gl_FragCoord.x)+65536u*uint(gl_FragCoord.y));
  float scratch = hash(uint(gl_FragCoord.y)+4096u);
  float level = 13.*uv.y+.31*sin(26.*uv.y);
  float terrace = floor(level)+smoothstep(.92,1.,fract(level));
  vec4 slip = smoothstep(vec4(0.),vec4(.038),uSnares)*exp2(-12.*uSnares);
  float snare = dot(slip,sin(terrace*2.41+vec4(0.,1.7,3.1,4.9)));
  float push = .047*uBass+.013*uPunch;
  float x = uv.x-.046*snare-.018*sin(.8*uClock+terrace*.85)
    -.021*sin(.43*uClock)-push*sin(.98*terrace)-.003*(scratch-.5);
  float shift = .014*uOpen, gap = .002+.057*uGap;
  float left = cut(uv.y+shift)-gap, right = cut(uv.y-shift)+gap;
  float bank = step(left+right,2.*x);
  float margin = mix(left-x,x-right,bank);

  // Measure travel from the outside in, reversing the second tape.
  vec2 p = mix(uv,1.-uv,bank);
  float t = .19*uClock+.203*uFlow+bank*2.37;
  float y = p.y+.009*sin(.79*uClock+4.*bank);
  float row = p.y*min(200.,.25*uRes.y);
  float id = floor(row)+bank*211.;
  float seed = hash(uint(id)+521u);
  float stroke = trail(1.35*(p.x-t*(.74+.67*seed))+31.*seed);
  float bunch = trail(p.x-.73*t+5.*hash(uint(id*.21)+131u));
  float scan = .71+.29*smoothstep(0.,.35,abs(fract(row)-.5));

  // Two unequal blocks of hot stock leave a pair of deep trenches.
  float incline = smoothstep(.17,.41,y);
  float back = mix(.33-.43*incline,-.19,bank)+.095*sin(3.4*t-11.*y);
  float front = mix(.84-.39*incline,.55+.25*incline,bank)+.078*sin(4.3*t-4.*y);
  float run = p.x-push+.044*(seed-.5)-.089*bunch;
  float block = smoothstep(back-.17,back+.03,run)*(1.-smoothstep(front-.065,front+.05,run));
  float top = mix(.174,.204,bank);
  float sheet = smoothstep(top-.003,top+.002,y)*(1.-smoothstep(.409,.415,y));
  float trench = smoothstep(.018,.043,abs(y-mix(.56,.535,bank)));
  float light = .014 + trench*(.17*bunch*bunch+.58*seed*seed*stroke*stroke);
  light += block*sheet*(1.02+.16*trail(p.x-t+.14*incline));
  light += .74*trail(p.x-.83*t+.34)*exp2(-63.*abs(y-.123));
  light += .63*trail(p.x-1.13*t+.17)*exp2(-86.*abs(y-.492));
  light *= scan*(.82+.23*scratch+.12*film);

  // Narrow tungsten cores and their wider halation travel independently.
  light += filament(y-.341-bank*.143)*(.42+1.25*trail(p.x-.91*t+.19));
  light += filament(y-.509-bank*.152)*(.16+1.71*trail(1.42*p.x-t+.81));
  light += filament(y-.069)*(.08+1.08*trail(p.x-.83*t+.27));
  light += filament(y-.875)*(.03+1.44*trail(1.5*p.x-1.28*t));
  float lip = x-cut(uv.y+shift+max(.002,1./uRes.y))+gap;
  float ledge = smoothstep(-.003,.003,lip);
  float edge = exp2(-abs(margin)*92.);
  light += mix(.94*edge+1.47*ledge,.23*edge,bank)*(.62+.47*seed);
  light *= smoothstep(.018,.39,light)*smoothstep(-.95/uRes.x,.95/uRes.x,margin);
  vec3 amber = vec3(1.54*pow(light,.78),.45*light,.027*light+.73*smoothstep(1.65,2.83,light));
  color = vec4(min(amber,vec3(1.)),1.);
}
