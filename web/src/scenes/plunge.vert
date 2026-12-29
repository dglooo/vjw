
// ПРОЛЁТ · VeeJay Wizard. Each chamber is a hollow, fluted, truncated pyramid.
uniform vec2 uRes, uWave;
uniform bool uTile;
uniform int uLip;
uniform float uDepth, uCount, uDive, uSpeed, uFlow, uPush, uBass, uHats, uVoices, uGrowl;

out vec4 vLight, vGrain;
out float vSize;

void main() {
  uint i = uint(gl_VertexID)*29u + uint(uLip+2)*7281307u;
  // The lower left face sweeps closest to the lens. Give it the most samples.
  float sx = hash(i) < .57 ? -1. : 1.;
  float sy = hash(i+1u) < .61 ? -1. : 1.;
  float a = hash(i+2u), seed = hash(i+3u);
  float salt = hash(i+4u);
  float u = fract(hash(i+5u) + uFlow*(.5+floor(seed*32.)/32.));
  bool edge = salt < .068;
  if (edge) u = .005 + .029*(1.-cos(6.283185*u));
  float rim = 1.-smoothstep(.0,.115,u);
  float wall = smoothstep(.0,.22,u);
  float loose = pow(hash(i+6u),9.);
  float lift = hash(i+7u)-.5;

  // Long ripples run along each side, meeting at the four creases. A
  // snare sends one corrugation outwards, starting at the silver edge.
  float pulse = u-1.55*uWave.x;
  float snap = (1.-smoothstep(.0,.28,abs(pulse)))*uWave.y;
  float lane = a + .024*wall*sin(15.*a+5.*u+sx+sy+uGrowl);
  float wave = 62.*lane + 2.7*sy*u + 2.4*sin(16.*lane+sx+3.*u);
  float ridges = .63*sin(wave) + .37*sin(2.43*wave+4.*u);
  float crest = smoothstep(.27,.95,ridges);
  float grain = .46*sin(3.8*wave-4.5*u) + .54*sin(189.*lane+5.1*u);
  float relief = (.034+.032*uBass)*ridges + (.007+.016*uVoices)*grain;
  float slope = .85 + .118*u + wall*relief;
  slope += .042*snap + (.008+.041*loose)*lift;
  slope *= 1.-.064*uBass*(1.-u);
  vec2 q = vec2(sx*a,sy*(1.-a))*slope;

  // Axial spacing grows with distance. The oblique camera projects all
  // mouths to the same vanishing point, with the closest one cropped.
  float previous = (uDepth+.52)/1.59-.52;
  float front = previous*mix(1.01,1.29,smoothstep(1.,1.86,uDepth));
  float z = mix(uDepth,front,u);
  z *= 1.-.091*uPush*(1.-.48*u);
  z += .109*q.x - .029*q.y + (.008+.078*loose)*(hash(i+8u)-.5);
  vec2 vp = mix(vec2(.798,.315),vec2(.268,.117),uDive);
  vp += vec2(-.061,.031)*uBass + vec2(.014,-.034)*uPush;
  vec2 offset = mix(vec2(-.145,.077),vec2(-.045,.036),uDive);
  vec2 p = q+vec2(.182*q.y,.021*q.x)+offset;
  vec2 screen = vp*z+p;
  float aspect = clamp(uRes.x/uRes.y,1.52,2.);
  gl_Position = vec4(screen.x/aspect,screen.y,z-.15,z);

  float scale = uRes.y/941., zoom = 1./max(z,.23);
  float size = hash(i+9u), chip = pow(size,21.);
  float fleck = pow(hash(i+10u),670.) * smoothstep(1.3,2.42,zoom);
  float diameter = (.93+1.08*size+1.61*chip)*(.45+.73*zoom) + 24.*fleck;
  float streak = (1.-.85*rim)*(1.08+4.41*seed*seed+1.21*uHats+.42*uSpeed);
  float trail = (streak+.17)*zoom;
  if (uTile) { diameter *= 2.5; trail *= 1.76; }
  diameter = max(.91,diameter*scale);
  trail *= scale;
  vSize = min(58.,ceil(1.54*diameter+trail+1.45));
  gl_PointSize = vSize;
  vGrain = vec4(normalize(p),diameter*.5,trail*.5);

  float key = sy < 0. ? (sx < 0. ? 1. : .84) : (sx < 0. ? .83 : .52);
  float silver = .019+.188*crest*key+.73*rim*rim;
  float metal = max(fleck,step(hash(i+11u),silver));
  vec3 blue = mix(vec3(.014,.056,.34),vec3(.068,.251,1.),size*size);
  vec3 ice = mix(vec3(.53,.64,.92),vec3(.96,.98,1.1),.42*size+.58*chip);
  vec3 tint = mix(blue,ice,metal);
  float shading = .77+.39*ridges+.21*grain+.38*crest;
  float light = key*mix(shading,1.13,rim)*(.36+.76*seed*seed+.43*chip);
  if (!edge) light *= smoothstep(.0,.012,u)*(1.-smoothstep(.9,1.,u));
  light *= 1.-smoothstep(.86,1.,float(gl_VertexID)/uCount);
  light *= (1.-smoothstep(9.3,14.,uDepth))*(1.-.14*smoothstep(1.9,8.,uDepth));
  vLight = vec4(tint,light);
}
