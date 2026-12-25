precision highp float;
uniform mat4 modelMatrix, projectionMatrix, viewMatrix;
uniform float uFlow, uClock, uWind, uSnare, uStep, uCast;
uniform vec2 uSun;
in vec3 position, normal;
in float part;
out vec3 vLocal, vNormal, vWorld;
flat out int vPart;
void main() {
  vPart = int(part);
  vLocal = position;
  vec3 p = position;
  float t = uFlow, l = max(0.,(437.-p.y)/345.);
  if (part == 0.) {
    // The yoke follows the shoulders. Hold the waist over the planted leg.
    float x = smoothstep(0.,.9,l);
    float a = .59*uStep*x;
    p.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
  }
  if (part == 6.) {
    float loose = max(0.,(-p.y-82.)/175.);
    float w = sin(4.7*loose-3.75*t+position.z*.13);
    p.z += loose*(22.+31.*uWind+17.*w+21.*uSnare);
    p.x += loose*(17.*w-42.*uWind+8.*cos(.72*p.x+7.*t));
    p.y += loose*loose*(13.+19.*uWind+6.*w);
  }
  vec3 q = (modelMatrix*vec4(p,1.)).xyz;
  if (part == 8.) {
    // Bring the shin under the turning hip, leaving the ankle and sole planted.
    vec2 ankle = modelMatrix[3].xz;
    vec2 knee = vec2(47.-19.*uStep+46.*sign(ankle.x),7.+35.*uStep);
    q.xz += (knee-ankle)*smoothstep(50.,177.,p.y);
    vPart = 7;
  }
  if (part == 0.) {
    float frill = sin(.04*p.x+4.2*t+.022*p.y)+sin(.097*p.z-5.*t+.03*p.y);
    float speed = sin(1.86*t+.012*p.y-.008*p.x);
    q.x += l*l*(16.*speed-12.-43.*uWind+6.*frill);
    q.z += l*(9.*frill+17.*uWind+7.*speed);
    q.y += l*l*(4.*frill+11.*speed+9.*uWind);
  }
  vNormal = mat3(modelMatrix)*normal;
  vWorld = q;
  if (uCast > .5) {
    vec2 stone = q.xz + uSun*(q.y+323.5);
    gl_Position = vec4((stone-vec2(0.,212.))/vec2(525.,378.),0.,1.);
  } else gl_Position = projectionMatrix*viewMatrix*vec4(q,1.);
}
