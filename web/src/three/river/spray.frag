precision highp float;
in vec4 vWater;
out vec4 frag;
void main() {
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  float a=1.-smoothstep(.65,1.,r);
  float foam=1.-smoothstep(2.,7.,vWater.w);
  vec2 glint=p+vec2(.44,.41);
  float rim=smoothstep(.48,.71,r);
  float ice=.022+rim*(.94+.32*p.y)+.61*smoothstep(.44,.61,p.y);
  ice+=2.34*exp2(-23.*dot(glint,glint));
  ice+=.83*exp2(-43.*abs(p.y-.26*p.x-.51+.65*r));
  vec3 tint=mix(vec3(.014,.102,.291),vec3(.83,.932,1.),ice);
  vec3 col=mix(tint,vec3(.79,.916,1.)*vWater.y,foam);
  frag=vec4(col,a*vWater.x*(.71+.28*vWater.z));
}
