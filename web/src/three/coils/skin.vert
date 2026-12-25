precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix, uSkull;
uniform float uClock, uOpen, uWave, uFlow, uPressure, uStroke;
uniform vec4 uStrokes;
in vec3 position, normal;
in vec4 rib;
out vec3 vRest, vNormal, vPoint;
out vec4 vWet;
out vec2 vCrown;

void main() {
  float s = rib.w;
  vec3 delta = position-rib.xyz;
  float edge = 1.-smoothstep(0.,34.,abs(delta.z));
  vRest = mix(position,rib.xyz,edge*(s>.87 ? .012 : .023));
  vCrown = vec2(delta.z,delta.y);

  // Each kick has its own advancing front. The low frequencies also drive a
  // slower alternating bend between neighbouring rings of the spine.
  vec4 age = (uStrokes-.98*s)*12.;
  float beat = min(1., dot(exp2(-age*age),vec4(1.)));
  float phase = 1.6*uFlow - s*26.;
  float diagonal = .5+.5*sin(phase);
  float load = uStroke*(uPressure*(.24+.76*diagonal)+.88*beat);
  float front = (uWave*2.36-s)*4.6;
  float coil = uOpen*(.35+.47*diagonal+.76*exp2(-front*front));
  float pulse = load + coil;
  float grip = 1.-.49*step(.32,s);
  float skull = smoothstep(.882,.913,s);
  vec3 bent = position + delta*grip*(.078*pulse+.008*sin(.75*uClock-33.*s));
  float sway = sin(1.01*uFlow-19.*s);
  float heave = cos(1.36*uFlow-17.*s);
  bent.x += grip*((6.+11.*uOpen+4.*load)*sway+7.*pulse);
  bent.y += grip*((7.+13.*uOpen)*heave + 8.*pulse);
  bent.z += grip*((12.+14.*uOpen)*sin(phase*.71)+10.*pulse);

  vec3 head = (uSkull*vec4(position,1.)).xyz;
  vPoint = mix(bent,head,skull);
  vNormal = mix(normal,mat3(uSkull)*normal,skull);
  vWet = vec4(s, pulse, .5+.5*sin(.9*uFlow-s*37.+.6*heave), edge);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(vPoint,1.);
}
