precision highp float;
uniform sampler2D uAtlas,uNoise;
in vec2 vMask,vP;
flat in float vAge;
out vec4 frag;

void main() {
  vec2 size=vec2(textureSize(uAtlas,0));
  vec2 smoke=textureLod(uNoise,(vP+vAge*431.)/3800.,0.).rg;
  vec2 q=vMask+(smoke-.5)*vec2(1.3,2.2)/size;
  vec2 body=textureLod(uAtlas,q,0.).rg;
  if(body.x<.008) discard;
  vec2 x=vec2(1.7/size.x,0.),y=vec2(0.,1.7/size.y);
  float edge=4.*body.x-textureLod(uAtlas,q-x,0.).r-textureLod(uAtlas,q+x,0.).r
    -textureLod(uAtlas,q-y,0.).r-textureLod(uAtlas,q+y,0.).r;
  float age=abs(vAge);
  float gain=(.47+.53*cos(18.849556*age))*.71+.29;
  float grain=textureLod(uNoise,vP/260.,0.).r;
  float w=(.117*body.x+.16*body.y*body.y+.56*clamp(edge,0.,1.04))
    *gain*(1.-.59*age)*(.26+.80*grain+.53*smoke.g);
  w*=1.-smoothstep(352.,645.,vP.y);
  vec3 tint=vAge<0.?vec3(1.,.042,.091):vec3(.113,.448,1.);
  frag=vec4(w*(tint+.32*w),0.);
}
