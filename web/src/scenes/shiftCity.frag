#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uStone;
uniform float uTravel;
in vec2 vTex, vEdge;
in vec3 vWorld;
in float vChannel;
flat in vec4 vInfo;
flat in int vKind;
out vec4 outColor;

float bell(float x) { return 1./(1.+x*x); }
float stroke(float x, float size, float px) {
  return (1.-smoothstep(size-.55*px,size+.55*px,abs(x)))*min(1.,size*1.66/px);
}
float hash(vec2 v) {
  vec3 q = fract(v.xyx * vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

vec3 stone() {
  float seed = vInfo.y;
  vec2 q = vTex+seed*vec2(19.3,42.1);
  vec2 px = max(fwidth(vTex),vec2(.0001));
  vec4 grains = texture(uStone,q*.421);
  vec4 pores = texture(uStone,q*.15);
  vec4 stain = texture(uStone,q*.025);
  vec4 runs = texture(uStone,q*vec2(.142,.0026));
  float wet = texture(uStone,q*vec2(.021,.0018)).g;
  float salt = texture(uStone,q*.0093).r;
  float rough = .5*(grains.g-.5) + .36*(pores.r-.5) + .32*(stain.b-.5);
  float casting = 1.+rough+.54*(runs.r-.5)+.39*(wet-.5)+.43*(salt-.5);
  casting *= 1.-.59*smoothstep(.74,.92,pores.b)-.48*smoothstep(.73,.91,grains.r);
  casting *= .67+.42*smoothstep(.21,.68,wet*.55+runs.b*.45);

  // Staggered shuttering boards, wet runoff, chipped edges and recessed tie holes.
  vec2 span = vec2(.475+.32*seed,1.19);
  vec2 panel = q/span + .005*(pores.gb-.5);
  panel.x += floor(panel.y)*.35;
  vec2 uv = fract(panel)*span;
  vec2 rim = min(uv,span-uv);
  float joint = max(stroke(rim.x,.007,px.x),stroke(rim.y,.009,px.y));
  float chip = max(stroke(uv.x-.016,.007,px.x),stroke(uv.y-.019,.008,px.y));
  float pin = length(rim-vec2(.102,.157));
  float tie = stroke(pin,.015,max(px.x,px.y));
  float board = hash(floor(panel));
  casting *= .84+.28*board-.74*joint-.64*tie+.22*chip;
  casting *= .76+.24*smoothstep(.004,.056,rim.x+.045*runs.b);

  float key = vInfo.x;
  float edge = max(stroke(vEdge.x,.012,px.x),stroke(vEdge.y,.008,px.y));
  float high = vWorld.y-vInfo.w;
  float recess = 0.;
  if (vKind==4) {
    float pitch = .31+.24*seed;
    float width = abs(fract(vTex.x/pitch)-.5);
    recess = smoothstep(.17,.25,width)*smoothstep(.46,.49,high);
    key += .21*stroke(width-.18,.023,px.x/pitch);
  }
  if (vKind==7) {
    float edgeWidth = .39+.24*seed;
    float fade = smoothstep(.29,1.,fwidth(vChannel));
    recess = mix(step(edgeWidth,fract(vChannel)),1.-edgeWidth,fade)*step(.38+.32*seed,high);
  }

  vec3 color;
  if (vKind==5) {
    color = vec3(.053,.032,.015)+vec3(.56,.33,.13)*key;
    return color*(.86+2.3*rough);
  }

  // Broken sunlight enters from the transverse slots between lots.
  // Surface texture and light planes stay in the same world space on the dolly.
  float worldZ = vWorld.z+uTravel;
  float slot = mod(worldZ+.54*vWorld.y+.16*vWorld.x-.62,16.)-8.;
  float sunlight = .73*bell(slot*1.32)+.23*bell((slot-1.67)*2.46)+.23*bell((slot+.62)*4.63);
  float height = max(0.,high);
  float occlusion = .48+.52*bell(.48*height);
  bool hanging = vInfo.z>0.;
  float sky = vKind==1 ? (hanging ? .049 : .159) : .038*occlusion;
  float reflectance = vKind==1 ? (hanging ? .13 : .43) : .88;
  float scrape = edge*(.14+.61*sunlight)*(.21+.98*grains.r);
  float sparkle = max(grains.b+.34*pores.r-.84,0.)*(.11+sunlight);
  color = vec3(.021,.019,.017)+key*(.091+sky)*vec3(1.,.68,.41);
  color += key*reflectance*sunlight*vec3(1.,.54,.14);
  color *= max(.05,casting);
  color += key*vec3(1.,.71,.39)*(sparkle+scrape);
  color *= (1.-.39*smoothstep(3.,14.,height))*(1.-.87*recess);
  if (vKind==2) color *= .53;
  if (vKind==0 || vKind==4) {
    // One short service grille per selected face. No repeating office floors.
    float dy = high-(1.4+3.5*seed);
    float dx = mod(vTex.x+32.*seed+6.,12.)-6.;
    float slit = stroke(dy,.076,px.y)*stroke(dx,.59,px.x);
    slit *= stroke(fract(dx*7.4)-.5,.215,px.x*7.4);
    color += vec3(1.,.63,.13)*(slit+.24*bell(dy*8.)*bell(dx*2.4));
  }
  return color;
}

void main() {
  vec3 c = vKind==6 ? vec3(1.,.69,.26)*(.48+vInfo.x*.65) : stone();
  outColor = vec4(c,max(0.,1.-vWorld.z/150.));
}
