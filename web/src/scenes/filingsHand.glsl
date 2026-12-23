// A raised fist, palm side to the viewer, thumb crossed over the front.
// One unit is a third of the fist's width. The wrist meets the laser at y = 0.
float smin(float a, float b, float k) {
  float h = max(k-abs(a-b),0.)/k;
  return min(a,b)-h*h*k*.25;
}
float limb(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 d = b-a;
  float h = clamp(dot(p-a,d)/dot(d,d),0.,1.);
  return length(p-a-h*d)-mix(ra,rb,h);
}
// Clenched fingers press flat against each other: a higher norm squares the section a little.
float block(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 d = b-a;
  float h = clamp(dot(p-a,d)/dot(d,d),0.,1.);
  return pow(dot(pow(abs(p-a-h*d)+1e-5,vec3(2.4)),vec3(1.)),1./2.4)-mix(ra,rb,h);
}
// Index to little finger: big knuckle, middle joint, last joint, tucked tip.
const vec3 KNUCKLE[4] = vec3[4](vec3(-.72,2.70,-.55),vec3(-.12,2.79,-.58),vec3(.48,2.71,-.56),vec3(1.03,2.48,-.5));
const vec3 JOINT[4] = vec3[4](vec3(-.63,2.87,.50),vec3(-.03,2.90,.62),vec3(.55,2.79,.58),vec3(1.10,2.51,.46));
const vec3 LAST[4] = vec3[4](vec3(-.55,2.22,.70),vec3(-.16,2.17,.75),vec3(.29,2.10,.73),vec3(.80,2.03,.62));
const vec3 TUCK[4] = vec3[4](vec3(-.42,2.05,.24),vec3(-.16,1.98,.28),vec3(.22,1.93,.26),vec3(.64,1.90,.20));
const float GIRTH[4] = float[4](.315,.315,.302,.300);
const vec3 THUMB[3] = vec3[3](vec3(-1.2,2.02,.45),vec3(-1.05,2.42,.90),vec3(-.43,2.37,1.13));
// The nail: centre, along the thumb, across it, out of it.
const vec3 NAIL = vec3(-.53,2.565,1.325);
const mat3 PLATE = mat3(.929,-.044,.369, .2736,.7534,-.5989, -.2516,.6566,.7111);

float finger(vec3 p, int i) {
  float r = GIRTH[i];
  float d = block(p,KNUCKLE[i],JOINT[i],r*1.02,r);
  d = smin(d,block(p,JOINT[i],LAST[i],r,r*.93),.08);
  return smin(d,block(p,LAST[i],TUCK[i],r*.92,r*.8),.06);
}
float nail(vec3 p) {
  vec3 q = (p-NAIL)*PLATE;
  q.z += 1.5*q.y*q.y+.35*q.x*q.x;
  q = abs(q)-vec3(.165,.085,.004);
  return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.034;
}
float thumb(vec3 p) {
  float d = smin(limb(p,THUMB[0],THUMB[1],.43,.335),limb(p,THUMB[1],THUMB[2],.325,.262),.06);
  return min(d,nail(p));
}
float girth(float y) { return 1.02+.46*smoothstep(.35,-1.1,y)+.95*exp(-3.6*(y+1.2)); }
const float WRING = .62;
// Uneven strands, wrung like wet cloth: broad folds first, then cords between them.
float folds(vec3 p) {
  float turn = atan(p.x+.05,p.z)-WRING*p.y;
  float wide = sin(5.*turn+.9*sin(1.3*p.y+2.*turn)), cord = sin(8.5*turn+1.1*wide+.6*p.y);
  return .34*wide+.62*(1.-2.*abs(cord))+.20*sin(27.*turn-1.6*p.y);
}
float wrung(float y) { return 1.-smoothstep(1.05,1.95,y); }
float palm(vec3 p) {
  vec3 q = abs(p-vec3(-.02,1.9,-.12))-vec3(.93,.42,.10);
  float d = length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.52;
  d = smin(d,(length((p-vec3(-.04,1.46,.20))/vec3(1.12,.94,.78))-1.)*.78,.24);
  d = smin(d,limb(p,vec3(-.50,.80,.28),vec3(-1.17,1.92,.50),.46,.52),.22);
  d = smin(d,limb(p,vec3(.42,.80,.20),vec3(.90,1.86,.30),.46,.53),.24);
  float w = girth(p.y);
  float arm = (length(vec2(p.x+.05,p.z/.74)/w)-1.)*w*.74;
  return smin(d,-smin(-arm,1.35-p.y,.9),.34)-.055*wrung(p.y)*folds(p);
}
float fingers(vec3 p) {
  float d = 9.;
  for (int i=0; i<4; i++) d = smin(d,finger(p,i),.045);
  return d;
}
float hand(vec3 p) { return smin(smin(palm(p),fingers(p),.05),thumb(p),.04); }
