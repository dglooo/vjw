
uniform vec3 uForm[132];

int bone(int g) {
  if(g<40) return g<25?0:(g<28?1:2);
  if(g<94) {
    int j=(g-40)%27;
    return 3+3*((g-40)/27)+(j<13?0:(j<22?1:2));
  }
  if(g<126) return 9+2*((g-94)/16)+int((g-94)%16>=10);
  if(g<152) {
    int hand=(g-126)%13;
    return 13+6*((g-126)/13)+max(0,hand-1)/2;
  }
  return 25+(g-152)/4;
}

void main() {
  int i=gl_VertexID, b=uShell?gl_InstanceID:bone(gl_InstanceID);
  uint id=uint(i)*14213u+uint(gl_InstanceID)*41u+727u;
  float t=hash(id), a=hash(id+1u);
  if(uShell) {
    int j=i%6;
    t=float(i/144+int(j==1||j==2||j==4))/24.;
    a=float(i/6%24+int(j==2||j==4||j==5))/24.;
  }
  vec3 p=uJoints[2*b], axis=uJoints[2*b+1]-p;
  vec3 x=normalize(axis), y=normalize(vec3(-x.y,x.x,0.)), z=cross(x,y);
  int kind=b<3?b:(b<9?3+(b-3)%3:(b<13?6+(b-9)%2:(b<25?8+int((b-13)%6!=0):(b==25?10:11))));
  vec2 span=vec2(-.105,1.10);
  if(b==0)span=vec2(-.23,1.17);
  if(kind==2||kind==5||kind==9)span=vec2(-.023,1.03);
  if(kind==6)span=vec2(-.31,1.14);
  if(kind==8)span=vec2(-.25,1.24);
  float u=mix(span.x,span.y,t), angle=TAU*a;
  int j=min(9,int(t*10.));
  int k=11*kind;
  vec3 v0=uForm[k+max(j-1,0)],v1=uForm[k+j],v2=uForm[k+j+1],v3=uForm[k+min(j+2,10)];
  float f=t*10.-float(j);
  vec3 a1=.5*(v2-v0), a2=v0-2.5*v1+2.*v2-.5*v3, a3=1.5*(v1-v2)+.5*(v3-v0);
  vec3 profile=v1+f*(a1+f*(a2+f*a3));
  vec3 slope=(a1+2.*f*a2+3.*f*f*a3)*(10./(length(axis)*(span.y-span.x)));
  vec2 r=vec2(cos(angle),sin(angle));
  float fiber=sin(3.*angle+4.*t)+.40*sin(6.*angle-7.*t);
  if(kind!=2&&kind!=9)profile.xy*=1.+.041*fiber;
  if(b==8)profile.x*=1.35;
  if(b==12)profile.xy*=.9;
  if(kind==8)profile.x*=.87;
  vec3 radial=y*r.x+z*r.y;
  vec3 normal=normalize(radial-x*(dot(r*r,slope.xy)+slope.z*r.x));
  p+=axis*u+y*(profile.x*r.x+profile.z)+z*profile.y*r.y;
  float yaw=b>=13&&b<19?0.:uYaw;
  vec3 pos=swivel(p,yaw);
  if(uShell){ grain(pos,1.,vec3(0.)); return; }
  float chance=hash(id+2u), shine=hash(id+3u), dust=hash(id+4u);
  float drift=sin(3.*uClock+TAU*hash(id+7u));
  float jitter=1.12*drift+sq(sq(dust))*sq(sq(dust))*(3.+18.*chance);
  pos=swivel(p+normal*jitter,yaw);
  vec3 n=normalize(swivel(p+normal,yaw)-swivel(p,yaw));
  float rim=pow(1.-abs(n.z),2.);
  float silver=smoothstep(-.53,.56,-.86*n.y-.52*n.x+.13*n.z+.26*fiber);
  vec3 metal=mix(vec3(1.,.267,.047),vec3(1.,.87,.78),kind==9?.87:silver);
  float spark=sq(sq(shine));
  // The outline should run across the hinge, never circle each cut end.
  float tip=min(t,1.-t);
  float joint=smoothstep(.005,.105,tip);
  if(kind==2||kind==9)joint=1.;
  if(kind==5)joint=smoothstep(.02,.22,t);
  float hot=(.085+1.27*spark)*(.42+2.28*rim+.26*silver);
  hot*=mix(.14,1.,joint);
  if(kind==9)hot*=.59;
  if(kind==11)hot*=.76;
  if(kind==3)hot*=mix(.18,1.,smoothstep(.035,.23,t));
  if(b==11)hot*=mix(.24,1.,smoothstep(.02,.23,t));
  if(kind==8)hot*=1.42;
  if(kind==0||kind==3||kind==4||kind==6) {
    float split=sin(3.*angle+2.*t+.49*sin(t*4.3));
    float line=exp(-120.*split*split);
    hot+=line*(.3+1.28*spark)*joint;
  }
  if(kind==2)hot*=1.2;
  float d=.74+1.66*chance+.76*spark;
  grain(pos+vec3(0.,0.,9.),d,metal*hot);
}
