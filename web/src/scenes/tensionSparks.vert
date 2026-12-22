
uniform int uPass;
uniform vec4 uSnares;
uniform float uBurst, uFlow;
out vec4 vSpark;

void main() {
  uint id = uint(uPass == 0 ? gl_VertexID : gl_InstanceID);
  float a = hash(id), b = hash(id+17091u), c = hash(id+32323u);
  float bright = hash(id+8415u);
  if (uPass == 0) {
    // Cool, drifting mill scale in several focal planes.
    float t = fract(c+.034*uClock+.013*uFlow);
    vec3 p = vec3(a*13.-6.5,3.7-t*7.4,3.1-10.*b);
    p.x += .31*sin(17.*b+.6*uClock)+.5*t;
    gl_Position = project(p);
    gl_PointSize = max(1.3,uRes.y*.003*(.45+bright+abs(p.z)*.19));
    vSpark = vec4(0.,0.,(.03+.27*pow(bright,5.))*sin(pi*t),0.);
    return;
  }
  float side = id%2u == 0u ? -1. : 1.;
  float railSide = id%4u < 2u ? -1. : 1.;
  if (uPass == 2) {
    vec2 q = vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
    vec3 p = mount(vec3(0.,railSide*bend,.052),0.,side);
    p.xy += q*1.19;
    gl_Position = project(p);
    vSpark = vec4(q,uOpen,0.);
    return;
  }
  int bank = int((id/4u)%16u);
  float life = .35 + .56*hash(id+6403u);
  float age = fract(a+uFlow/life)*life;
  float gain = uOpen;
  if (bank >= 12) {
    age = uSnares[bank-12] - .103*a;
    gain = .72;
  } else if (bank >= 8) {
    age = uBurst - .12*a;
    gain = .91*uOpen;
  }
  if (age < 0. || age >= life || gain < .001) {
    vSpark = vec4(0.);
    gl_Position = vec4(2.,2.,2.,1.);
    return;
  }
  float theta = b*2.*pi;
  float spinA = hash(id+32778u)*2.*pi;
  vec3 start = mount(vec3(.042*(a-.5),railSide*bend+.238*cos(spinA),.24*sin(spinA)),0.,side);
  float heat = pow(bright,9.);
  float speed = 1.1+6.4*c*c;
  vec3 velocity = vec3(cos(theta),sin(theta)+.25,1.06*hash(id+69143u)-.45)*speed;
  vec3 gravity = vec3(-.47,-4.3,0.);
  // A six-triangle strip samples the same ballistic arc at four shutter
  // times. The two boundaries are offset in pixels across the velocity.
  float along = float(gl_VertexID/2)/3., signV = float(gl_VertexID%2)*2.-1.;
  float shutter = .004+.057*pow(hash(id+126u),8.)+.139*heat*heat;
  float fade = smoothstep(0.,.05,age)*(1.-smoothstep(.17,1.,age/life));
  if (id%137u == 11u) {
    // Spalling flakes tumble independently. The four sections taper to
    // irregular points so even a close pass breaks up the outline.
    float spinT = spinA + age*(5.+6.*b);
    float height = .16+.79*sin(pi*along)+.14*sin(11.*along+theta);
    vec3 flake = vec3((along-.5)*2.7,signV*height,.23*height);
    flake.yz = spin(.8*sin(spinT*2.))*flake.yz;
    flake.xy = spin(spinT)*flake.xy;
    vec3 center = start + age*(.72*velocity+.41*age*gravity);
    gl_Position = project(center + (.018+.043*bright)*flake);
    vSpark = vec4(signV,along,gain*fade,-1.-b);
    return;
  }
  float t = max(0.,age-along*shutter);
  vec3 p = start + t*(velocity + .5*t*gravity);
  vec3 v = velocity + gravity*t;
  vec2 direction = normalize(v.xy*(camera-p.z)+p.xy*v.z+vec2(.0001));
  gl_Position = project(p);
  float width = max(1.2,uRes.y*(.0014+.0053*heat*heat))*(1.-.56*along);
  gl_Position.xy += (vec2(-direction.y,direction.x)*signV+direction*(1.-2.*along)*.39)*width*gl_Position.w*2./uRes;
  vSpark = vec4(signV,along,gain*fade*(.119+2.38*heat),a);
}
