precision highp float;
in vec4 vWater;
out vec4 frag;
void main() {
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  float a=1.-smoothstep(.72,1.,r);
  float foam=1.-smoothstep(2.,7.,vWater.w);
  float offset=vWater.z-.5;
  vec2 glint=p+vec2(.47+.49*offset,.41-.47*offset);
  float rim=smoothstep(.52,.83,r);
  float ice=.017+rim*(.88+.42*p.y)+.36*smoothstep(.44,.61,p.y);
  ice+=2.18*exp2(-36.*dot(glint,glint));
  ice+=.89*exp2(-49.*abs(p.y-.26*p.x-.53+.64*r+.23*offset));
  vec3 tint=mix(vec3(.013,.073,.223),vec3(.79,.914,1.),ice);
  vec3 col=mix(tint,vec3(.723,.857,1.)*vWater.y,foam);
  frag=vec4(col,a*vWater.x*(.744+.25*vWater.z));
}
