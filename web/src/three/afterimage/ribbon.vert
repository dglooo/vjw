// Streaks link a point on the sleeve, neck, wrist or hem across successive
// samples of its own movement. Local eddies fray each strand as it leaves.
out vec3 vCol;
float rand(float n) { return fract(sin(n)*43758.5453); }
vec2 point(int joint, int i, int side, vec2 offset) {
  int row=i>0 && side>0?i+COUNT:i;
  vec4 b=texelFetch(uPose,ivec2(joint,row),0);
  vec2 p=b.xy+mat2(b.zw,vec2(-b.w,b.z))*offset;
  return expose(p,float(side*i)/float(COUNT));
}
void main() {
  float id=float(gl_InstanceID);
  vec4 seed=vec4(rand(id*7.+141.),rand(id*37.+9.),rand(id+109.),rand(id*21.+41.));
  int side=(gl_InstanceID&1)==0?-1:1;
  int which=(gl_InstanceID/2)%8;
  int j=which==0?5:which==1?7:which==2?9:which==3?10:which==4?13:which==5?12:which==6?3:8;
  float stepT=float(gl_VertexID/2)/float(SEGS);
  float age=stepT*(.69+.31*seed.r);
  float t=age*float(COUNT);
  int i=min(int(t),COUNT-1);
  float signY=seed.g>.5?1.:-1.;
  float radius=j<7?55.:j==7?29.:j==8?48.:23.;
  float height=signY*radius*(.81+.28*seed.b);
  vec2 offset=vec2((j>8?118.:j==7?69.:32.)*seed.r,height);
  vec2 p=mix(point(j,i,side,offset),point(j,i+1,side,offset),t-float(i));
  float phase=1.64*uMotion.y-19.*age+float(j)+seed.a*.97;
  float energy=1.+.27*uBeat.z;
  float turbulence=sin(phase)+.38*cos(2.3*phase+seed.a)+.31*sin(8.7*phase+id);
  p.y+=energy*(4.6+age*17.)*turbulence+age*(seed.b-.5)*52.;
  p.x+=energy*(9.+age*18.)*cos(phase*.93+id*.5);
  float w=(gl_VertexID%2==0?-.5:.5)*(.71+4.*pow(seed.g,4.));
  p.y+=w*(.79+.29*cos(phase));
  float light=pow(max(0.,sin(3.14159*stepT)),.57)*(.075+.174*seed.a);
  light*=.72+.58*sin(phase*.82);
  vCol=light*(side<0?vec3(1.,.031,.079):vec3(.085,.39,1.));
  gl_Position=vec4((p-vec2(836.,470.5))*vec2(2.,-2.)/uSize,.39,1.);
}
