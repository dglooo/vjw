precision highp float;
uniform mat4 projectionMatrix, modelViewMatrix;
uniform vec2 uStormRes;
uniform sampler2D uRim;
in vec3 position;
in vec4 aStart, aEnd, aCharge;
out vec2 p;
flat out vec3 rod;
flat out int kind;

vec2 anchor(float index) {
  if (index < 0.) return vec2(0.,1.);
  vec3 d = texelFetch(uRim,ivec2(int(index),0),0).rgb;
  return vec2(2.*(d.r+d.g/255.)-1., d.b);
}

vec3 projectPoint(vec4 end, vec2 shift) {
  vec3 point = end.xyz;
  point.x += mix(shift.x, shift.y, end.w);
  vec4 c = projectionMatrix * modelViewMatrix * vec4(point,1.);
  return vec3(.5*uStormRes*c.xy/max(.12,c.w), c.w);
}

void main() {
  vec2 start = anchor(aCharge.z), finish = anchor(aCharge.w);
  vec2 shift = vec2(start.x, finish.x);
  vec3 a = projectPoint(aStart,shift), b = projectPoint(aEnd,shift);
  float depth = .5*(a.z+b.z);
  float power = aCharge.x*start.y*finish.y*smoothstep(.14,.31,depth);
  if (power < .008) {
    gl_Position = vec4(2.,2.,2.,1.);
    return;
  }
  vec2 axis = b.xy-a.xy;
  float len = length(axis);
  vec2 dir = len>.001 ? axis/len : vec2(1.,0.);
  float scale = uStormRes.y/max(.23,depth);
  kind = int(aCharge.y);
  float r = max(.35, scale*(.00018+.00289*power*power));
  if (kind == 3) r = max(.36,scale*(.00016+.00204*power*power));
  if (kind == 4) r = max(.46,scale*(.00023+.00116*power));
  if (kind == 5) r = max(1.,scale*.069*power);
  rod = vec3(len,r,power);
  p = (r+1.)*position.xy + vec2(len*(.5+.5*position.x),0.);
  vec2 pixel = a.xy + mat2(dir,vec2(-dir.y,dir.x))*p;
  gl_Position = vec4(2.*pixel/uStormRes,0.,1.);
}
