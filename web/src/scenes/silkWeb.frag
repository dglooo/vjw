#version 300 es
precision highp float;
in vec3 vP, vN, vQ;
flat in float vKind, vSeed;
uniform float uLens, uFocus;
uniform sampler2D uArt;
out vec4 pixel;

vec3 plate(vec2 xy) {
  return texture(uArt, xy/vec2(1672.,941.)).rgb;
}
float beam(vec3 n, vec3 axis, vec3 tilt, vec2 extent) {
  vec3 p = n - normalize(axis);
  vec2 d = vec2(dot(p,tilt),length(p - tilt*dot(p,tilt))) / extent;
  return 1.-smoothstep(.65,1.2,length(d));
}
void main() {
  vec3 eye = normalize(vec3(0.,0.,uLens) - vP);
  vec3 n = normalize(vN);
  if (dot(n,eye) < 0.) n = -n;
  float rim = pow(1.-clamp(dot(n,eye),0.,1.), 3.);
  vec3 base = vec3(.032,.026,.031);
  vec3 key = vec3(1.,.949,1.);
  vec3 citrus = vec3(.85,.975,.05);
  float chaos = 0.;
  float rough = .7;
  if (vKind == 2.) {
    // Only the smooth abdomen within the study. Fade out the joint under
    // the carapace and fold the cropped upper edge back over the dome.
    vec2 xy = vec2(1036.,216.) + mat2(253.,-203.,142.,180.)*vQ.xy;
    xy.y = abs(xy.y);
    float seam = smoothstep(339.,372.,xy.y-.15*(xy.x-970.));
    vec3 ink = plate(xy);
    base += ink * (.94-.81*seam);
    chaos = (ink.g-ink.r)*.18 + ink.b*.055;
    rough = .54;
  } else if (vKind == 3.) {
    vec3 ink = plate(vec2(902.,402.) + mat2(109.,15.,-7.,27.)*vQ.xy);
    base += ink*.62;
    chaos = ink.g*.082;
  } else if (vKind == 0.) {
    float u = mix(.06,.94,vQ.x);
    vec2 xy = mix(vec2(167.,365.),vec2(416.,194.),u);
    vec3 ink = plate(xy + vec2(7.,10.)*vQ.y);
    base += ink * .51;
    chaos = .062*ink.g + .018*sin(106.*vQ.y+3.*vQ.x+vSeed*31.);
  } else if (vKind == 5.) {
    vec2 xy = vec2(854.,604.) + mat2(-12.,46.,-20.,-6.)*vQ.xy;
    vec3 ink = plate(xy);
    base += .77*ink;
    chaos = ink.r*.109;
  } else if (vKind == 4.) {
    vec3 R = reflect(-eye,n);
    vec3 col = vec3(.021,.014,.022) + citrus*(.037+.095*rim)*smoothstep(.05,.56,R.y);
    float light = beam(R,vec3(-.32,-.66,.58),vec3(.96,.28,0.),vec2(.41,.27));
    light += beam(R,vec3(.66,-.18,.4),vec3(.2,.98,0.),vec2(.24,.12));
    col += key*(light+rim*.38 + .14*smoothstep(.4,.8,-R.y));
    pixel = vec4(col,0.);
    return;
  } else if (vKind == 6.) {
    base += vec3(.079,.047,.015);
    rough = .42;
  } else if (vKind == 7.) {
    float white = smoothstep(.90,.99,vQ.z)*max(0.,dot(n,vec3(.6,-.5,.6)));
    float edge = (1.-abs(vQ.x))/max(.0001,fwidth(vQ.x));
    float coverage = clamp(edge-.22,0.,1.)*(1.-vQ.y*vQ.y);
    pixel = vec4(vec3(.029,.019,.024) + white*key, coverage);
    return;
  }
  // Streaks in the cuticle break up the softbox edges. Use the same
  // material coordinates as the shell so the fine scratches follow it.
  vec2 grit = vKind == 0. ? vec2(vQ.x*.56,vQ.y+vQ.z*.33) : vQ.xy;
  vec2 uv = abs(fract(grit*.855 + vSeed*.53)*2.-1.);
  vec2 cell = vec2(950.,64.)+uv*vec2(161.,173.);
  float scratch = plate(cell).g - plate(cell+vec2(1.,1.5)).g;
  chaos += .15*scratch + .019*sin(grit.y*153.+grit.x*21.);
  vec3 N = normalize(n + vec3(1.,-.87,.22)*chaos);
  vec3 R = reflect(-eye,N);
  float glint = beam(R,vec3(-.58,-.81,.42),vec3(.89,-.456,0.),vec2(.68,.153));
  glint += beam(R,vec3(.96,-.3,-.04),vec3(.21,.978,0.),vec2(.55,.127))*.86;
  glint += beam(R,vec3(.76,.28,.6),vec3(.35,.936,0.),vec2(.38,.04))*.51;
  float soft = max(-R.y,0.);
  vec3 col = base*(.78+.28*abs(R.z)) + key*rough*(glint+.17*soft*soft*soft);
  col += (.027+.31*soft)*abs(scratch)*key;
  col += rim*(.057+soft*.29)*key + citrus*(.17*rim+.079)*smoothstep(.18,.91,R.y);
  float blur = smoothstep(45.,173.,vP.z-uFocus);
  pixel = vec4(col,blur);
}
