
uniform vec2 uGrid;
out vec3 vPanel, vNormal;

// Continuous outer stamping across the door, quarter and bumper. Roll the
// shoulder back into the glass, then turn the lower edge under the rocker.
float stamping(vec2 p) {
  float x = p.x, y = p.y;
  float s = y - shoulder(x);
  float archRoll = band(arch(p),.025,.076);
  float quarter = band(x,.04,1.07);
  float waist = .167*quarter + .073*band(s,-.118,.297);
  float scallop = .057*band(y,.316+.078*x,.362)*smoothstep(1.03,2.91,-x);
  float crease = .032*band(y,-.29+.066*band(x,-1.66,.574),.092);
  float recess = .093 * band(x,-1.77,.466)*band(y,.143,.433);
  float sill = .054*band(y,-.489,.094)-.087*smoothstep(.48,.719,-y);
  float wrap = max(0.,x-1.13);
  return .343 + waist + sill + crease - scallop + .024*archRoll - recess - .48*wrap*wrap
    - .31*smoothstep(-.073,.76,s) - .064*band(y,.65,.16)*smoothstep(1.16,1.68,x);
}

void panel() {
  vec2 uv = vec2(gl_VertexID>>1,gl_InstanceID+(gl_VertexID&1))/uGrid;
  vec2 p = mix(vec2(-3.77,-.82),vec2(1.95,2.19),uv);
  vPanel = vec3(p,stamping(p));
  vec2 e = vec2(.008,0.);
  float dx = stamping(p-e.xy)-stamping(p+e.xy);
  float dy = stamping(p-e.yx)-stamping(p+e.yx);
  vNormal = normalize(vec3(dx-.145*uSquat*dy,dy,2.*e.x));
  vec3 pos = vPanel + vec3(uRock,-uSquat*(.84+.145*p.x),0.);
  float w = 1.-dot(pos.xz,vec2(-uYaw.y,uYaw.x))/eye;
  vec2 q = vec2(dot(pos.xz,uYaw),pos.y);
  gl_Position = vec4(2.*(framing()*w+q*scale())/uRes-w,0.,w);
}

uniform vec4 uChips;
out vec2 vLocal;
out vec4 vGrain;

void main() {
  vec2 uv = vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vPanel = vNormal = vec3(0.);
  vLocal = uv;
  vGrain = vec4(0.);
  gl_Position = vec4(uv,0.,1.);
  if (uPart==0) return;
  if (uPart==2) { panel(); return; }

  int id = gl_InstanceID;
  vec4 seed = texelFetch(uNoise,ivec2(id&255,id>>8),0);
  bool burst = id%6==0;
  float life = .65 + 1.1*seed.w;
  float age = burst ? uChips[(id/6)&3]*1.48 : uFlow/life + seed.x;
  if (burst && age>=1.) {
    gl_Position = vec4(2.,2.,0.,1.);
    return;
  }
  vec4 r = texelFetch(uNoise,(ivec2(id>>8,id) + int(floor(age))*37 + 83)&255,0);
  float t = fract(age);
  bool chip = r.z < (burst ? .48 : .026);
  bool spark = !chip && r.z>.905;

  // Ballistic strips, rolling dust and desiccated droplets. Every kick bank
  // keeps its own phase so a second throw cannot rewind debris in flight.
  float speed = (.56+2.4*r.y) * (1.02 + .78*uOpen);
  // Keep the short spray on the tyre. Longer-lived sparks cross the
  // rest of the stage independently of the car's apparent size.
  vec2 room = runway();
  float reach = smoothstep(.19,.86,seed.w);
  speed *= mix(1.,room.x*.316,reach);
  float side = seed.z<.039 ? -.55 : 1.;
  float lift = pow(seed.y,2.3) * (.97+(1.15+.38*reach)*uOpen);
  lift = lift*mix(1.,.54*uOpen+room.y*.262,reach)+.035;
  float drag = 1.-.3*t;
  float x = .1 + (r.w-.5)*.7 + side*speed*t*drag;
  float h = t*(lift*(1.5-.86*t) - .31*t);
  float wind = (chip ? .01 : .044+.047*uDust)*t;
  float z = .27 + t*(4.4*seed.z*seed.z-1.84) + (r.x-.5)*.26;
  float y = -1.+uLoad + abs(h) + wind*sin(t*11.+r.y*6.);
  vec2 pos = vec2(dot(vec2(x,z),uYaw),y)*eye/(eye-z*uYaw.x+x*uYaw.y);
  float alpha = smoothstep(0.,.034,t) * (1.-smoothstep(.57,1.,t));
  if (z<.72) alpha *= smoothstep(.74,1.08,length(pos*vec2(1.,1.06)));
  float foreground = smoothstep(1.25,2.5,z);
  float width = (chip ? .005+.021*r.x*r.x : .001+.0021*r.w) * eye/(eye-z);
  float w = max(spark ? .86 : .44,width*scale());
  if (chip && r.z<.012) w *= 1.36;
  float tail = chip ? 1.4+1.4*seed.x : 1.1+(spark ? 4.+9.*uOpen : uDust)*min(3.36,.31*speed);
  float direction = chip ? seed.x*6.28+t*9. : atan(lift*(1.5-1.72*t)-.62*t,side*speed*(1.-.6*t));
  vec2 q = turn(direction)*(uv*vec2(tail,1.))*w*(1.+foreground*1.3);
  gl_Position.xy = (framing()+pos*scale()+q)/uRes*2.-1.;
  vGrain = vec4(alpha * (chip ? .97 : spark ? .85 : .12+.25*r.x),chip ? 1. : 0.,foreground,r.y);
}
