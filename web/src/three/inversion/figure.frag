precision highp float;
uniform sampler2D uPlate;
uniform float uClock, uFlutter;
in vec3 vPaint, vPoint;
out vec4 frag;

void main() {
  vec3 dye=texture(uPlate,vPaint.xy/vec2(1672.,941.)).rgb;
  float pigment=mix(dye.r,.048,smoothstep(.16,.43,dye.r));
  vec3 n=normalize(cross(dFdx(vPoint),dFdy(vPoint)));
  float rim=pow(1.-abs(n.z),3.);
  float silk=sin(vPaint.x*.633+vPaint.y*.27+1.4*sin(.18*vPaint.y));
  float wet=pow(.5+.5*silk,7.)*(.55+.45*sin(.61*vPaint.y+uClock*3.));
  float red=.007+pigment*.81+.012*wet+( .069+.095*wet+.06*uFlutter)*rim;
  frag=vec4(red*(1.-.48*vPaint.z),.002,.004,1.);
}
