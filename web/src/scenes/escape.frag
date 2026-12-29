#version 300 es
// ПОБЕГ. World-attached needles, water and height shadows.
// The video can only enter through the current segmentation mask.
precision highp float;
uniform vec2 uRes;
uniform sampler2D uTree, uNoise, uMask, uCam, uResidue;
uniform vec2 uOrigin;
uniform vec4 uFit;
uniform float uTime, uTravel, uWave, uPhase, uScale, uForce;
uniform bool uLive, uPlasma;
out vec4 color;

vec2 grain(vec2 p) {
  return textureLod(uNoise,(p+.5)/256.,0.).rg;
}
vec2 smoke(vec2 p) {
  vec2 f = fract(p);
  return grain(floor(p)+f*f*(3.-2.*f))-.5;
}
float matte(vec2 p) {
  vec2 uv = p*uFit.xy+uFit.zw;
  vec2 border = min(uv,1.-uv);
  return smoothstep(0.,.023,min(border.x,border.y)) * smoothstep(.29,.71,textureLod(uMask,uv,0.).r);
}
vec3 lava(vec2 p) {
  vec2 t = vec2(-.38,.65)*uTime;
  vec2 q = p+.078*smoke(8.*p+t);
  q += .032*smoke(q*19.-1.6*t)+.006*smoke(96.*q+t);
  vec2 a = q-vec2(.115,.38);
  vec2 b = q-vec2(-.16,.25);
  vec2 c = q-vec2(-.09,.7);
  vec2 d = q-vec2(.157,.78);
  float twist = atan(a.y*b.x-a.x*b.y,dot(a,b)+1e-9)
              + atan(c.y*d.x-c.x*d.y,dot(c,d)+1e-9);
  float n = length(a) - length(c);
  vec2 lines = grain(vec2(twist*40.743665+n*11.,n*6.-uTime));
  float hot = .29+.26*sin(5.*twist+n*21.+uTime)+.29*lines.x;
  hot += .46*smoothstep(.56,.9,lines.y)+.3*smoke(q*104.-t).y;
  hot += .5*(1.-smoothstep(0.,.108,abs(smoke(q*35.+t).r)));
  hot = max(.15,hot);
  return vec3(1.86*hot,.85*hot*hot,.194*hot*hot*hot*hot);
}

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 p = vec2((uv.x-.5)*uRes.x/uRes.y,1.-uv.y);
  vec2 world = p+vec2(uTravel,0.);
  vec4 tree = texture(uTree,uv);
  vec2 g = grain(world*820.);
  vec2 wind = vec2(-.47,.23)*uTime;
  vec2 mist = smoke(world*4.3+wind);
  vec2 n = smoke(world*19.+mist*1.88+wind);
  float beam = .5+.5*cos(world.x*6.2-p.y*4.4+1.8*uTime+mist.y*3.);
  float light = .59 + .37*beam + .52*mist.x+.17*n.x;
  light *= 1.-.35*dot(p-vec2(0.,.43),p-vec2(0.,.43));
  float reflection = .81+.22*cos(world.x*2.87)+.034*sin(world.x*15.)+.016*sin(world.x*37.)+.009*sin(world.x*82.);
  float river = abs(p.y-reflection+.005*smoke(world*82.).x+.002*g.y);
  float width = .013+.0036*sin(world.x*16.);
  float ribbons = 1.-smoothstep(width-.003,width+.003,river);
  float silver = pow(smoothstep(.06,.95,g.x),3.)*(.5+1.5*smoke(world*124.+wind*5.).x);
  vec3 water = ribbons*(vec3(.43,.06,.06)+silver*vec3(1.2,.86,.78));
  water *= 1.-smoothstep(.54,1.,river/width)*.52;
  float t = tree.b;
  float value = tree.r*(.29+1.13*t)+.021*tree.a;
  float x = value*(.64+.41*tree.g+.34*g.x);
  float base = (1.-tree.a)*(.046+.13*g.y);
  vec3 forest = vec3(1.,.009,.03)*(x+base)*light + water*(1.-tree.a);
  // Project the penumbra through the crown height and let individual
  // sprays of needles interrupt the projected contour.
  vec2 q = p + vec2(.012,.022)*(t-.58)*(.46+.54*smoothstep(.11,.26,p.y))+.003*(g-.5);
  float m = matte(uLive ? p : q);
  float halo = 0., rim = 0.;
  for (int i=0;i<8;i++) {
    vec2 v = vec2(cos(float(i)*.785398),sin(float(i)*.785398));
    halo += matte(q+v*(.038+.023*mist.y+.019*n.x))*.125;
    rim = max(rim,matte((uLive?p:q)+v*(uLive?.011:.008)));
  }
  // A rolling bank of vapour stays low over the departing heel.
  vec2 wake = p-vec2((uLive?.12:.16)*uScale,.891);
  vec2 w = wake + .162*mist + .08*n;
  w += .021*smoke(world*56.+n*2.3+wind*3.)+.006*smoke(world*146.+wind*4.);
  float lane = abs(w.y+.027*w.x+.248*w.x*w.x+.038*sin(12.*w.x+5.*uTime));
  float front = abs(w.x+.72+.14*cos(w.y*8.+uTime));
  float tube = 1.-smoothstep(.0,.126,lane);
  float tail = 1.-smoothstep(.07,.38,lane);
  float trail = smoothstep(.02,.43,-w.x)*(.64*tube+.24*tail);
  trail += (1.-smoothstep(.025,.14,front))*(1.-smoothstep(.0,.49,abs(w.y+.31)))*.27;
  float plume = max(0.,.55+mist.y+.68*n.y+.24*smoke(world*72.+wind).x);
  float wave = length(p-uOrigin+(w-wake)*.42)-.78*uWave;
  float pressure = (1.-smoothstep(.0,.082,abs(wave)))*(1.-uWave);
  float widthPulse = uLive ? .75 : .88+.12*cos(6.283*uPhase-3.*w.x);
  float heel = (widthPulse*trail+1.18*pressure)*(1.29-.79*t)*plume;
  vec3 red = vec3(1.,.008,.019);
  forest += red*(.024+.028*mist.y+.022*n.y);
  forest += uForce*heel*vec3(1.24,.045,.063);
  forest += red*(halo*(.28+1.23*value)+rim*(.063+.28*value));
  forest += vec3(.25,.056,.048)*smoothstep(.47,.89,heel);
  if (uLive && uFit.y>0.) {
    float hot = textureLod(uResidue,uv,0.).r;
    float ash = hot*(.47+.76*value+.35*n.x);
    forest += vec3(.88,.018,.025)*ash;
    vec3 image = vec3(0.);
    if (m>0.) {
      vec2 camUV = p*uFit.xy+uFit.zw;
      float mono = dot(textureLod(uCam,camUV,0.).rgb,vec3(.25,.64,.11));
      image = uPlasma ? lava(p) : vec3(smoothstep(.06,.91,mono)*.89+.16*mono);
    }
    forest = mix(forest,vec3(1.27,.058,.029)+vec3(.42,.14,.055)*x,rim);
    forest = mix(forest,image,m);
  } else {
    forest = mix(forest, (.009+.073*x)*vec3(.89,.49,.42),m);
  }
  color = vec4(forest,1.);
}
