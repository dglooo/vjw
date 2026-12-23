uniform sampler2D uImage;
out vec4 pixel;

// Shards on the lens side of the heap, out of focus. Four per lower corner: distance from the
// side, height, angle and light, then half length and half width. One unit is the frame height.
const vec4 AT[8] = vec4[8](vec4(.115,.105,1.52,.16),vec4(.170,.034,.28,.55),vec4(.330,.010,-.22,.70),vec4(.028,.165,1.03,1.),
  vec4(.300,.072,1.60,.22),vec4(.062,.110,2.26,.34),vec4(.080,.016,2.93,.60),vec4(.262,.052,2.55,.95));
const vec2 CUT[8] = vec2[8](vec2(.070,.017),vec2(.045,.011),vec2(.070,.013),vec2(.098,.018),
  vec2(.040,.009),vec2(.110,.026),vec2(.090,.015),vec2(.112,.019));
vec4 blade(vec2 p, vec4 at, vec2 cut) {
  const float blur = .0045;
  p = spin(-at.z)*(p-at.xy);
  float along = clamp(.5+.5*p.x/cut.x,0.,1.), wide = cut.y*(1.-.9*pow(along,1.8));
  float body = smoothstep(blur,-blur,abs(p.y)-wide)*smoothstep(blur,-blur,abs(p.x)-cut.x);
  float face = smoothstep(-blur,blur,p.y-.25*wide), shine = exp(-sq((along-.62)/.36));
  return vec4(at.w*mix(vec3(.14,.16,.19),vec3(1.35,1.45,1.60)*(.10+shine),face),1.)*body;
}
void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec3 col = texture(uImage,uv).rgb;
  // The beam grazes the front of the wrist, in the same camera as the steel.
  vec4 beam = project(vec3(0.,0.,.95));
  float d = (uv.y-.5-.5*beam.y/beam.w)*720.;
  float x = (2.*uv.x-1.)*halfWidth();
  float grip = exp(-sq(x/1.5));
  float core = 1./(1.+pow(abs(d)/1.05,2.6));
  float haze = .055/(1.+d*d/60.)+.02*exp(-abs(d)/34.);
  float wrist = uOpen*uOpen*exp(-sq((abs(x)-1.12-.05*uSwell)/.10)-sq(d/9.));
  float air = .84+.16*sin(3.1*x+1.7*uClock)*sin(1.3*x-.9*uClock);
  col += vec3(.74,1.,.02)*(core*(1.+.7*grip)+haze*(1.+1.2*grip))*air;
  col += vec3(.7,.8,.4)*pow(core,3.)*(.45+.9*grip)+vec3(.60,.95,.10)*wrist*.75;
  // Anchored to the lower corners of any stage, with the camera's own slow parallax.
  vec2 lens = vec2((uv.x-.5)*uRes.x/uRes.y,uv.y-.5), drift = .010*vec2(sin(.21*uClock),sin(.17*uClock+2.));
  float side = lens.x < 0. ? -1. : 1.;
  vec2 c = vec2(.5*uRes.x/uRes.y-side*lens.x,lens.y+.5)/fit()+vec2(-side,1.)*drift;
  vec4 near = vec4(0.);
  if (c.x < .45 && c.y < .30) for (int i = 0; i < 4; i++) {
    int k = side < 0. ? i : i+4;
    vec4 b = blade(c,AT[k],CUT[k]);
    near = b+near*(1.-b.a);
  }
  near.rgb *= .55+.45*uPower;
  col = near.rgb+col*(1.-near.a);
  vec2 q = uv-.5;
  col *= 1.-.9*dot(q,q);
  col = max(col,0.);
  col = col*(1.+.18*col)/(1.+.82*col);
  pixel = vec4(pow(col,vec3(1./1.35)),1.);
}
