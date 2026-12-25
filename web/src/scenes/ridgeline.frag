#version 300 es
// ЗА КРОМКОЙ · VeeJay Wizard. Stage coordinates are measured in frame
// heights, y down. Keep all portrait operations inside the live matte.
precision highp float;
uniform sampler2D uForest, uBoughs, uForks, uNoise, uCamera, uMask;
uniform vec2 uRes;
uniform vec4 uFit;
uniform float uClock, uFall, uRain, uKick, uHats, uBass, uSub;
uniform float uReveal, uBolt, uChannels, uSeed;
out vec4 color;

vec4 hash(vec2 cell) {
  return textureLod(uNoise,(cell+.5)/256.,0.);
}

vec2 wind(vec2 p) {
  vec2 f = fract(p);
  return hash(floor(p)+f*f*(3.-2.*f)).rg-.5;
}

vec2 vapour(vec2 p) {
  const mat2 rot = mat2(1.76,1.09,-1.09,1.76);
  vec2 q = p*vec2(6.5,9.1) + vec2(-.098,.037)*uClock;
  q += .97*wind(q*.46+vec2(.103,.048)*uClock);
  q += .37*wind(q*1.36+vec2(-.023,.071)*uClock);
  vec2 f = .44*wind(q);
  q = rot*q+.91*f;
  f += .263*wind(q+uClock*.047);
  q = rot*q+f;
  f += .165*wind(q);
  q = rot*q;
  f += .094*wind(q);
  q = rot*q;
  f += .057*wind(q);
  return 2.07*(f + .034*wind(rot*q)) + .166*wind(p*vec2(32.,47.)+vec2(.22,.19)*uClock);
}

// Through the breaks in a low ceiling. Each slope samples the drifting
// columns at a different depth, so the scarves on opposite sides separate.
float shafts(vec2 p, float depth) {
  float x = (p.x-.12) / (1.68-p.y) + depth*.21 + .006*uClock;
  vec2 s = wind(vec2(x*23.,.038*uClock));
  return .64*s.x + .42*s.y + .32*wind(vec2(x*81.,depth)).x;
}

vec3 steel(float l) {
  return l * mix(vec3(.48,.765,.893),vec3(.89,1.,1.04),smoothstep(.04,.97,l));
}

// The smaller forks die in the cloud. The same filament illuminates four
// progressively wider cones of scattered light.
vec3 discharge(vec2 p, float side, float id, vec2 fog) {
  float r = fract(id*.739);
  float x = side*p.x - (.293+.149*r) - (.39-p.y)*(.19+.34*r);
  vec2 q = vec2(.5+x/.61, (p.y+.063)/.632);
  float channel = floor(mod(id,8.));
  vec2 uv = (vec2(mod(channel,4.),floor(channel/4.)) + clamp(q,.001,.999)) / vec2(4.,2.);
  float wire = textureLod(uForks,uv,0.).r;
  float corona = textureLod(uForks,uv,1.45).r;
  float haze = textureLod(uForks,uv,3.3).r;
  float scatter = textureLod(uForks,uv,5.3).r;
  float edge = 1.-smoothstep(.28,.305,abs(x));
  float cloud = exp(-10.*abs(x))*(1.+.46*fog.x);
  float light = .41*cloud + edge*(2.3*scatter + 1.37*haze + .98*corona);
  return uBolt*(light*vec3(.71,.83,1.) + vec3(1.21*wire*edge));
}

vec3 sky(vec2 p, vec2 fog) {
  float halo = exp(-p.x*p.x*2.61);
  float ray = shafts(p,1.);
  float y = p.y + .096*fog.x + .034*fog.y;
  float bank = smoothstep(.177,.536,y) * (.31+.72*halo);
  float l = .044+.068*fog.y + .078*halo;
  l += .104*exp(-7.4*abs(y-.129))*halo;
  l += bank*(.787+.18*ray+.29*fog.y);
  vec3 c = steel(max(.009,l));
  if (uBolt>0.) {
    float side = fract(uSeed)>.5 ? 1. : -1.;
    c += discharge(p,side,uSeed,fog);
    if (uChannels>1.) c += discharge(p,-side,uSeed+3.71,fog)*.92;
  }
  return c;
}

float grey(vec2 uv) {
  return dot(textureLod(uCamera,uv,0.).rgb,vec3(.232,.658,.11));
}

float matte(vec2 uv) {
  return smoothstep(.33,.72,textureLod(uMask,uv,0.).r);
}

vec3 portrait(vec2 p, vec2 fog, vec3 behind) {
  if (uFit.y <= 0.) return behind;
  vec2 uv = p*uFit.xy + uFit.zw, border = min(uv,1.-uv);
  if (min(border.x,border.y) <= 0.) return behind;
  float m = matte(uv);
  if (m <= 0.) return behind;
  vec2 stepUV = uFit.xy * .0023;
  vec2 across = vec2(-stepUV.x,stepUV.y)*.76;
  float rim = max(0.,m-.5*(matte(uv-stepUV+across)+matte(uv-stepUV-across)));
  float ice = max(0.,m-matte(uv-3.7*stepUV));
  float highlight = (.325*rim + .123*ice) * (1.-smoothstep(.05,.31,p.y));
  vec3 body = steel(.015 + .037*smoothstep(.21,.452,p.y) + highlight);
  if (uReveal>0.) {
    float g = grey(uv);
    vec2 d = stepUV * 1.4;
    float local = .25*(grey(uv-d) + grey(uv+d) + grey(uv+vec2(d.x,-d.y)) + grey(uv+vec2(-d.x,d.y)));
    float print = .92*smoothstep(.029,.862,g) + .09*g + 1.31*(g-local);
    body = mix(body,vec3(clamp(print,.008,1.)),uReveal*smoothstep(.12,.99,m));
  }
  float crop = smoothstep(0.,.039,border.x)*smoothstep(0.,.017,border.y);
  vec3 c = mix(behind,body,crop*m);
  float scarf = smoothstep(.369,.532,p.y+.067*fog.y+.041*fog.x);
  return mix(c,steel(.451 + .144*fog.y),m*scarf);
}

vec3 slope(vec2 uv, vec2 p, vec4 pin, vec2 fog) {
  float z = pin.b;
  float distanceFog = smoothstep(.021,.67,z);
  float r = shafts(p,z);
  float depth = smoothstep(.024,.23,z);
  // Cold air pools below each crown. The kick lifts the front edge, and
  // low frequencies shear the moving stratum sideways along each valley.
  float offset = .026*uSub + .014*uKick;
  vec2 q = vec2(6.2*p.x + .113*uClock + 5.*z - offset, p.y*23. - .056*uClock);
  vec2 wisps = wind(q + 1.7*fog);
  vec2 curls = wind(q*2.53+1.85*wisps+fog);
  float base = p.y - pin.g + .046*fog.x + .033*wisps.y + .019*curls.x;
  float rise = base + .015*uBass*wisps.x + .006*uKick*(.5+fog.y);
  float mist = smoothstep(.012,.128,rise)*(.29+.133*r+.129*fog.y+.088*wisps.x);
  float far = .021 + .062*distanceFog + .061*smoothstep(.61,.835,z);
  float scatter = (.19+.81*depth) * mist;
  float lustre = pin.r;
  vec2 texel = .81/uRes;
  lustre = .62*lustre + .095*(
      textureLod(uForest,uv+vec2(texel.x,0.),0.).r + textureLod(uForest,uv-vec2(texel.x,0.),0.).r
    + textureLod(uForest,uv+vec2(0.,texel.y),0.).r + textureLod(uForest,uv-vec2(0.,texel.y),0.).r);
  float l = far + lustre*(1.23-.52*depth) + scatter;
  l += uBolt * (.096*distanceFog+.51*scatter+.83*lustre);
  return steel(l);
}

vec3 boughs(vec2 uv, vec3 behind) {
  // Disc-shaped depth blur for the extremely close needles and water beads.
  vec2 sum = textureLod(uBoughs,uv,0.).ra;
  vec2 v = vec2(.0052*uRes.y/uRes.x,.0052);
  vec2 d = vec2(1.,0.);
  for (int i=1;i<=16;i++) {
    d = mat2(-.73737,.67549,-.67549,-.73737)*d;
    sum += textureLod(uBoughs,uv+v*d*sqrt(float(i)/16.),0.).ra;
  }
  sum *= 1./17.;
  return behind*(1.-sum.y) + steel(sum.x*(1.+.47*uBolt));
}

float rain(vec2 p, float scale, float speed) {
  p.x += p.y*(.025+.007*uHats) + .0018*sin(5.2*p.y+uClock*.71);
  vec2 f = (p-vec2(0.,speed*uFall))*vec2(92.,5.7)*scale;
  vec4 h = hash(floor(f));
  vec2 drop = fract(f)-vec2(.17,.21)-vec2(.66,.58)*h.xy;
  float width = .058 + .056*h.w;
  float d = .061 + .152*h.z;
  float coverage = 1.-smoothstep(0.,width,abs(drop.x));
  float line = 1.-smoothstep(0.,d,abs(drop.y));
  return coverage*line*(.46+.46*drop.y/d) * h.w*h.w;
}

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 p = vec2((gl_FragCoord.x-.5*uRes.x)/uRes.y,1.-uv.y);
  vec4 pin = textureLod(uForest,uv,0.);
  vec2 fog = vapour(p + vec2(.009*uBass,.006*uSub));
  vec3 c;
  if (pin.a<.5) {
    c = portrait(p,fog,sky(p,fog));
  } else {
    c = slope(uv,p,pin,fog);
  }
  if (uRain>0.) {
    float water = .347*rain(p,.79,1.39) + .185*rain(p,1.48,.84) + .112*rain(p,2.49,.58);
    c += vec3(.62,.85,1.)*water*uRain*(.93+.86*uBolt);
  }
  if (min(uv.x,1.-uv.x)*uRes.x/uRes.y < .449 && p.y>.4) c = boughs(uv,c);
  vec2 lens = (uv-.5)*vec2(1.43,1.17);
  float vignette = 1.-.84*smoothstep(.168,.938,dot(lens,lens));
  float grain = hash(gl_FragCoord.xy + floor(uClock*22.)*vec2(12.,61.)).a-.5;
  color = vec4(max(vec3(0.),c*vignette+grain*.013),1.);
}
