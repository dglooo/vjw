precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uClock, uFlow, uPressure, uWake, uFlutter, uStroke, uMirror;
uniform float uDance;
uniform mat4 uBones[15];
uniform vec4 uDrape;
in vec3 position, normal;
in vec2 section;
out vec3 vP, vN, vLocal;
flat out float vPart, vCentre;

mat2 tilt(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}

mat4 joint(int a, int b, float t) {
  return uBones[a]*(1.-t)+uBones[b]*t;
}

mat4 skin(float part) {
  float y = position.y;
  int upper = section.y<0. ? 3 : 9;
  if (part == 0.) {
    if (y<.24) return joint(upper+5,upper+4,smoothstep(.08,.217,y));
    return joint(upper+4,upper+3,smoothstep(.393,.585,y));
  }
  if (part == 1.) return joint(0,1,smoothstep(.87,1.24,y));
  if (part == 2. || part == 3.) {
    if (y<.91) return joint(upper+2,upper+1,smoothstep(.684,.814,y));
    if (y<1.25) return joint(upper+1,upper,smoothstep(1.032,1.183,y));
    return joint(upper,1,smoothstep(1.398,1.53,y));
  }
  return joint(1,2,smoothstep(1.46,1.565,y));
}

void main() {
  vec3 p = position, n = normal;
  float part = section.x;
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
  if (uDance>0.) {
    mat4 bone = skin(part);
    p = (bone*vec4(mix(p,position,uDance),1.)).xyz;
    n = mat3(bone)*mix(n,normal,uDance);
    if (part == 1.) {
      // The skirt lags the turn and folds over the leading knee.
      float skirt = uDance*(1.-smoothstep(.52,.91,position.y));
      vec2 knee = mix(uDrape.xy,uDrape.zw,smoothstep(-.17,.17,position.x));
      float front = smoothstep(-.186,.101,position.z);
      p.x = mix(p.x,knee.x+.65*position.x+.024*wind,skirt);
      p.z += skirt*front*(knee.y+.105);
      p.y += skirt*(.02*wind+.28*front*knee.y);
    }
  }
  vCentre = float(modelMatrix[3].x > 0. && modelMatrix[3].x < 150.);
  vP = (modelMatrix*vec4(p,1.)).xyz;
  vLocal = position;
  vN = mat3(modelMatrix)*n;
  vPart = part;
  gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.);
}
