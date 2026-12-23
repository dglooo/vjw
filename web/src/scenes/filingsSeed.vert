// Runs once per grain when the scene is built. Rays from the audience, the sides and
// above land on the fist, so the visible faces get an even coat of steel.
uniform int uSeams;
out vec4 vSpot, vFace, vGrain;

float march(vec3 o, vec3 d) {
  float t = 0.;
  for (int i=0; i<72; i++) {
    float h = hand(o+t*d);
    if (h < .004) return t;
    t += .85*h;
    if (t > 8.) break;
  }
  return -1.;
}
vec3 slope(vec3 p) {
  vec2 e = vec2(.006,0.);
  return normalize(vec3(hand(p+e.xyy)-hand(p-e.xyy),hand(p+e.yxy)-hand(p-e.yxy),hand(p+e.yyx)-hand(p-e.yyx)));
}
// Grains lie combed along the bones. On the palm they arch over from the thumb and then
// wring down into the wrist. Doubled angles, because a strand has no head or tail.
vec3 comb(vec3 p) {
  float over = radians(32.-150.*smoothstep(-.45,.8,p.x)), wring = radians(mix(48.,64.,smoothstep(1.2,.1,p.y)));
  vec2 turn = mix(vec2(cos(2.*over),sin(2.*over)),vec2(cos(2.*wring),sin(2.*wring)),smoothstep(1.5,.95,p.y));
  float a = .5*atan(turn.y,turn.x);
  float dp = palm(p), dt = thumb(p), near = min(min(dp,dt),fingers(p));
  vec3 sum = exp(-26.*(dp-near))*vec3(cos(a)*normalize(vec2(p.z,-p.x)),sin(a)).xzy;
  sum += exp(-26.*(dt-near))*normalize(mix(THUMB[1]-THUMB[0],THUMB[2]-THUMB[1],smoothstep(-1.2,-.95,p.x)));
  for (int i=0; i<4; i++) {
    float front = smoothstep(.30,.75,p.z);
    vec3 bone = mix(JOINT[i]-KNUCKLE[i],JOINT[i]-LAST[i],front);
    sum += exp(-26.*(finger(p,i)-near))*normalize(bone);
  }
  return sum;
}
void main() {
  uint id = uint(gl_VertexID)*31u;
  bool seam = gl_VertexID < uSeams;
  vec3 p = vec3(0.);
  float t = -1., along = hash(id+1u);
  if (seam) {
    int i = gl_VertexID%3;
    p = mix(.5*(JOINT[i]+JOINT[i+1])+vec3(0.,.02,0.),.5*(LAST[i]+LAST[i+1])-vec3(0.,.06,0.),along);
    p.x += .035*sin(5.*along+2.*float(i));
    p.xz += vec2(.010*(hash(id+2u)-.5),2.);
    t = march(p,vec3(0.,0.,-1.));
    p.z -= max(t,0.);
    // The thumb hides the lower half of the first one.
    if (thumb(p) < .06) p.z -= .7;
  } else for (uint k=0u; k<9u && t<0.; k++) {
    uint r = id+k*7u;
    float a = 2.*hash(r+1u)-1., b = hash(r+2u);
    a = 1.8*sign(a)*pow(abs(a),1.8);
    b = 1.05*b*b;
    vec3 d = vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));
    vec3 right = normalize(vec3(d.z,0.,-d.x));
    vec2 q = 2.*vec2(hash(r+3u),hash(r+4u))-1.;
    vec3 o = vec3(0.,1.,0.)+2.25*q.x*right+2.35*q.y*cross(d,right)+4.*d;
    t = march(o,-d);
    p = o-t*d;
    if (p.y < -1.15) t = -1.;
  }
  if (t < 0.) {
    float a = 6.2832*hash(id+5u);
    p = vec3(girth(-.95)*sin(a),-.95,.74*girth(-.95)*cos(a));
  }
  vec3 n = slope(p);
  float ao = 1.;
  for (int i=1; i<5; i++) ao -= .25*(1.-clamp(hand(p+n*.1*float(i))/(.1*float(i)),0.,1.));
  ao *= mix(1.,smoothstep(-1.1,.1,folds(p)),(.42+.38*smoothstep(-.1,-.7,p.y))*wrung(p.y));
  // The seam between two pressed fingers glows from inside.
  float first = 9., second = 9.;
  for (int i=0; i<4; i++) {
    float d = finger(p,i);
    if (d < first) { second = first; first = d; }
    else second = min(second,d);
  }
  float gap = second-first;
  ao *= 1.-.80*exp(-gap*gap/.022)*smoothstep(.10,.40,p.z)*smoothstep(.12,.03,first);
  float seat = smoothstep(.35,.6,p.z)*smoothstep(1.98,2.12,p.y)*smoothstep(3.0,2.8,p.y)*smoothstep(.1,.02,first);
  float heat = seat*(.34*exp(-gap*gap/.0008)+.07*exp(-gap*gap/.02));
  float plate = 1.-smoothstep(.0,.03,nail(p));
  // Few grains lie on top. The rest fill the depth between them, out of the light.
  float sink = .105*pow(hash(id+6u),.85)*(1.-plate);
  vec3 flow = comb(p);
  vSpot = vec4(seam ? p+vec3(0.,0.,.03) : p-n*sink,ao*exp(-31.*sink));
  vFace = vec4(n,seam ? .8+1.5*hash(id+9u)*sqrt(along*(1.-along)*4.) : heat);
  float mat1 = smoothstep(.10,.02,min(first,thumb(p)));
  vGrain = vec4(normalize(flow-n*dot(flow,n)),seam ? 2. : max(plate,.5*mat1));
  gl_Position = vec4(0.);
}
