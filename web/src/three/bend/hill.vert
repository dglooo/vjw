precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uClock,uFlow,uFlutter,uPressure,uStroke,uArches[8];
uniform vec2 uRoots[8];
in vec3 position,normal;
in vec4 growth;
out vec3 vP,vN,vLocal;
out float vShade;
flat out int vKind;

void main() {
  vec3 p=position, n=normal;
  int i=int(growth.z);
  float seed=float(i)*1.58;
  vKind=int(growth.w);
  vShade=fract(growth.w)*10.;
  float h=growth.y;
  if(h>0.) {
    vec2 root=uRoots[i];
    // Arc-length parameterisation keeps the bark, knots and forks together.
    float s=growth.x/h;
    float f=max(0.,s-.32);
    float bend=.036+.018*sin(.68*uClock-seed)+uArches[i];
    float curve=max(.012,bend)/.68;
    float a=f*curve;
    float sn=sin(a), cs=cos(a);
    vec2 tangent=vec2(-sn,cs), side=vec2(cs,sn);
    vec2 delta=p.xy-root-vec2(0.,growth.x);
    vec2 center=root+h*vec2((cs-1.)/curve,min(.32,s)+sn/curve);
    p.xy=center+delta.x*side+delta.y*tangent;
    n.xy=n.x*side+n.y*tangent;
  }
  if(vKind==2) {
    float phase=uFlow*1.3+4.51*p.x+6.*p.z;
    float reed=sin(phase)+.44*sin(11.*uClock+3.*p.x)*uFlutter*uStroke;
    p.x+=.009*reed;
    p.y+=.008*sin(phase+.52)*vShade;
  }
  vP=p;
  vLocal=position;
  vN=n;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
