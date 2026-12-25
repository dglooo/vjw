precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uClock, uFlow, uPressure, uWake, uFlutter, uStroke, uMirror;
in vec3 position, normal;
in float part;
out vec3 vP, vN, vLocal;
flat out float vPart, vCentre;

mat2 tilt(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}

void main() {
  vec3 p = position, n = normal;
  float bank = 1.-uMirror;
  float seed = modelMatrix[3].x*.019;
  float wind = sin(1.47*uFlow+seed);
  float breath = sin(1.55*uClock+.3*uFlow+seed);
  float lean = smoothstep(.52,1.,uWake)*bank;
  float weight = uPressure*uStroke;
  if (part == 1.) {
    float hem = 1.-smoothstep(.32,1.12,p.y);
    p.x += hem*(.045*wind+.015*uFlutter*sin(21.*p.z-13.*uClock));
    p.y += hem*.023*sin(14.*p.x+9.*p.z+2.3*uFlow);
    p.z += hem*(.019+.024*weight)*sin(32.*p.x+4.*uFlow);
    p.z += .014*breath*smoothstep(1.,1.34,p.y);
  }
  if (part == 2. || part == 3.) {
    // The hand closest to the lantern reaches a little past the coat.
    float s = sign(p.x);
    float reach = lean*(.19+.17*s+.065*wind+.074*weight);
    float elbow = smoothstep(.96,1.14,2.13-p.y);
    mat2 joint = tilt(elbow*(-reach-.065+.043*sin(uFlow*1.74+s)));
    p.yz = joint*(p.yz-vec2(1.11,.007))+vec2(1.11,.007);
    n.yz = joint*n.yz;
    mat2 arm = tilt(-.48*reach+.043*sin(seed+s+uFlow));
    p.yz = arm*(p.yz-vec2(1.43,0.))+vec2(1.43,0.);
    n.yz = arm*n.yz;
    p.x += s*(1.-smoothstep(.69,1.44,p.y))*(.026+.011*wind+.027*lean);
  }
  if (part >= 4.) {
    float neck = smoothstep(1.43,1.62,p.y);
    mat2 yaw = tilt(neck*(bank*(-.77+.81*lean)+.11*wind));
    mat2 nod = tilt(neck*(bank*(.33-.31*lean)+.033*breath+.036*weight));
    p -= vec3(0.,1.51,.01);
    p.yz = nod*p.yz;
    n.yz = nod*n.yz;
    p.xz = yaw*p.xz;
    n.xz = yaw*n.xz;
    p += vec3(0.,1.51,.01);
  }
  float upright = smoothstep(.66,1.13,p.y);
  mat2 bend = tilt(upright*(.025*breath+bank*(.29-.141*lean+.035*weight)));
  p.yz = bend*(p.yz-vec2(.72,0.))+vec2(.72,0.);
  n.yz = bend*n.yz;
  p.y += upright*(.008*breath-.009*weight);
  p.x += upright*(.012*wind+bank*(.038+.019*sin(.81*uClock)));
  vCentre = float(modelMatrix[3].x > 0. && modelMatrix[3].x < 150.);
  vP = (modelMatrix*vec4(p,1.)).xyz;
  vLocal = position;
  vN = mat3(modelMatrix)*n;
  vPart = part;
  gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.);
}
