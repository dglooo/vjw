
uniform sampler2D uNoise;
uniform vec4 uChips;
out vec2 vLocal;
out vec4 vGrain;

void main() {
  vec2 uv = vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vLocal = uv;
  vGrain = vec4(0.);
  gl_Position = vec4(uv,0.,1.);
  if (uPart==0) return;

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
  bool spark = !chip && r.z>.928;

  // Ballistic strips, rolling dust and desiccated droplets. Every kick bank
  // keeps its own phase so a second throw cannot rewind debris in flight.
  float speed = (.56+2.4*r.y) * (1.02 + .78*uOpen);
  float side = seed.z<.083 ? -.55 : 1.;
  float lift = pow(seed.y,2.7) * (.92+1.15*uOpen) + .035;
  float drag = 1.-.3*t;
  float x = .1 + (r.w-.5)*.7 + side*speed*t*drag;
  float h = t*(lift*(1.5-.86*t) - .31*t);
  float wind = (chip ? .01 : .044+.047*uDust)*t;
  float z = .27 + t*(4.4*seed.z*seed.z-1.84) + (r.x-.5)*.26;
  float y = -1.+uLoad + abs(h) + wind*sin(t*11.+r.y*6.);
  float dz = z*(uYaw.y-.68);
  vec2 pos = vec2(x+dz,y)*eye/(eye-z);
  float alpha = smoothstep(0.,.034,t) * (1.-smoothstep(.57,1.,t));
  if (z<.72) alpha *= smoothstep(.74,1.08,length(pos*vec2(1.,1.06)));
  float foreground = smoothstep(1.25,2.5,z);
  float width = (chip ? .003+.012*r.x*r.x : .001+.0017*r.w) * eye/(eye-z);
  float w = max(.43,width*scale());
  float tail = chip ? 1.4+1.4*seed.x : 1.1+(spark ? 6.+15.*uOpen : uDust)*speed*.41;
  float direction = chip ? seed.x*6.28+t*9. : atan(lift*(1.5-1.72*t)-.62*t,side*speed*(1.-.6*t));
  vec2 q = turn(direction)*(uv*vec2(tail,1.))*w*(1.+foreground*1.3);
  gl_Position.xy = (framing()+pos*scale()+q)/uRes*2.-1.;
  vGrain = vec4(alpha * (chip ? .97 : spark ? .85 : .12+.25*r.x),chip ? 1. : 0.,foreground,r.y);
}
