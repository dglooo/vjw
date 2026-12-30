#version 300 es
precision highp float;
in vec3 vColor;
uniform bool uShell;
out vec4 color;
void main() {
  if(uShell){color=vec4(0.,0.,0.,1.);return;}
  vec2 p=2.*gl_PointCoord-1.;
  color=vec4(vColor*(1.-smoothstep(.06,1.,dot(p,p))),0.);
}
