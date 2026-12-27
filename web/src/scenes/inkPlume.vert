#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uNoise;
uniform int uPart, uRows;
uniform float uSteps, uClock, uFlow, uBass, uOpen, uPunch;
uniform vec2 uWave;
uniform vec4 uSnares;

out vec2 vRest;
out vec3 vInk;

vec2 normal;
float span, layer, t;

vec4 current(vec2 p) {
  vec2 f = fract(p);
  return 2.*textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.)-1.;
}

// Joined cubic axes. The third coordinate carries the local radius of the jet.
vec3 path(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, vec3 f, vec3 g) {
  vec2 handle = .5*(e.xy-c.xy);
  c.xy = d.xy-handle;
  e.xy = d.xy+handle;
  float h = 2.*t;
  if (h > 1.) {
    a = d; b = e; c = f; d = g;
    h -= 1.;
  }
  vec3 m = mix(b,c,h);
  vec3 u = mix(mix(a,b,h),m,h), v = mix(m,mix(c,d,h),h);
  vec2 tangent = v.xy-u.xy;
  normal = vec2(-tangent.y,tangent.x)/max(.00001,length(tangent));
  return mix(u,v,h);
}

vec3 loadInk() {
  float low = min(1.,uBass);
  float time = uClock;
  if (uPart == 0) {
    span = 2.14;
    float tip = .26+.064*sin(time*.84)+.054*low;
    float slope = .056+.043*sin(time*.53)-.028*low;
    return path(
      vec3(-1.11,-.275,.12), vec3(-.535,-.362,.149), vec3(-.458,-.01,.056),
      vec3(-.047,slope,.061), vec3(.328,.138,.081), vec3(.61,.114,.041), vec3(1.01,tip,.007));
  }
  if (uPart == 1) {
    span = 1.66;
    float sag = .073*uOpen+.035*sin(time*1.15)-.083*low;
    vec3 jet = path(
      vec3(-1.06,-.256,.065), vec3(-.632,-.349,.097), vec3(-.471,-.296-sag,.044),
      vec3(-.201,-.228-sag,.033), vec3(.095,-.154-sag,.028), vec3(.302,-.084,.034),
      vec3(.521,.143,.011));
    jet.z *= 1.-.45*low;
    return jet;
  }

  if (uPart < 5) {
    int j = uPart-2;
    float k = float(j);
    float phase = .95*time+2.43*k;
    // The three currents share one curling lip until the impact pulls their roots apart.
    vec2 base = vec2(-.35+.067*k,-.095+.023*k);
    vec2 head = vec2(-.625,-.189);
    vec2 size = vec2(.527,.562);
    if (j==1) { head = vec2(-.027,.041); size = vec2(.437,.362); }
    if (j==2) { head = vec2(.463,.135); size = vec2(.302,.254); }
    base = mix(base,head,uOpen);
    size = mix(vec2(.69-.096*k,.412-.026*k),size,uOpen);
    size *= vec2(1.+.113*sin(phase)+.048*layer, .98+.079*cos(phase*.87)+.041*layer);
    span = 1.06-.175*k;
    float hook = .19*sin(.87*phase+.73*layer)+.113*low;
    float crest = .816+.143*cos(phase*1.37)-.122*low;
    float end = .46+.157*sin(.88*phase)+.41*(1.-uOpen);
    vec3 jet = path(
      vec3(-.55,-.14,.201), vec3(.052,-.047,.169), vec3(.404+hook,.54,.166),
      vec3(-.026,.449,.138), vec3(-.53-.12*k,.351,.149), vec3(-.109+hook,1.367,.133),
      vec3(end,crest,.009));
    jet.xy = base + jet.xy*size;
    jet.z *= .5*(size.x+size.y);
    normal *= size.yx;
    normal /= max(.00001,length(normal));
    return jet;
  }

  span = .913;
  float pull = .087*low, lift = .064*sin(.83*time);
  if (uPart == 5) {
    return path(
      vec3(.025,-.163,.017), vec3(.243,-.066,.033), vec3(.358,.032+lift,.019),
      vec3(.478,-.048+pull,.019), vec3(.617,-.114+pull,.012), vec3(.596,.139,.007),
      vec3(.94,.025+lift,.002));
  }
  if (uPart == 6) {
    return path(
      vec3(-.721,-.357,.035), vec3(-.483,-.283,.05), vec3(-.309,-.413,.027),
      vec3(-.064,-.349+pull,.016), vec3(.224,-.276+pull,.022), vec3(.097,-.203+lift,.009),
      vec3(.396,-.367+pull,.001));
  }
  span = .743;
  return path(
    vec3(.272,.084,.014), vec3(.47,.238,.028), vec3(.61,.142,.019),
    vec3(.719,.29+pull,.015), vec3(.85,.47+pull,.007), vec3(.683,.495,.007),
    vec3(.648,.261+lift,.001));
}

void main() {
  t = float(gl_VertexID/2)/uSteps;
  layer = float(gl_InstanceID/uRows);
  float s = 2.*float(gl_InstanceID%uRows+(gl_VertexID&1))/float(uRows)-1.;
  vec3 jet = loadInk();
  bool wisp = uPart >= 5;
  float edge = abs(s);
  float width = jet.z*(1.68+.35*layer);
  float seed = 3.67*float(uPart)+12.3*layer;

  // Carry each fold along its own stream. Slower outer sheets peel away from the core.
  vRest = vec2(t*span-uFlow*(.18-.03*layer),s*width);
  vec2 q = vRest+vec2(seed,.032*uClock+.12*seed);
  vec4 a = current(q*vec2(3.18,6.4));
  vec4 b = current(q*vec2(10.4,17.3)+.58*a.zw);
  vec4 c = current(q*vec2(25.1,36.8)+.39*b.zw);
  vec4 d = current(q*vec2(56.8,73.4)+.33*c.zw);
  vec2 fold = a.xy+.53*b.xy+.23*c.xy+.1*d.xy;
  float loose = wisp ? .76-.26*uBass : 1.;
  vec2 axis = vec2(normal.y,-normal.x);
  float ripple = a.z+.61*b.w+.24*c.z;
  vec2 p = jet.xy+normal*s*width*(1.+.23*ripple);
  p += mat2(axis,normal)*fold*(.022+.021*layer+.052*s*s)*loose;

  // A compression travels the whole blade. Snare fronts catch only the exposed rims.
  float drum = (p.x+.914-3.93*uWave.x)*7.;
  float kick = uWave.y*exp2(-drum*drum);
  vec4 arrival = (p.x+.946+.31*p.y-3.08*uSnares)*7.;
  float roll = dot(exp2(-arrival*arrival),vec4(.94))*smoothstep(.08,.77,edge+.24*layer);
  p += normal*(.037*kick+.046*roll)*(s+.32*ripple);
  p += axis*(.041*roll+.016*kick);
  p.x += .042*sin(.72*uClock+4.*p.y)+.024*sin(7.3*p.y-.84*uClock);
  p.y += .029*sin(6.8*p.x-1.19*uClock)+.021*sin(2.6*p.x+.83*uClock)+.011*uPunch;

  float fade = 1.-smoothstep(.81,1.,t);
  fade *= smoothstep(.0,.18,t);
  float depth = layer==0. ? 6.15 : layer==1. ? .98 : .312;
  if (uPart!=0) depth *= fade;
  if (wisp) depth *= .275;
  vInk = vec3(s,depth*(1.+.235*ripple),layer);
  gl_Position = vec4(2.*p*vec2(uRes.y/uRes.x,1.),0.,1.);
}
