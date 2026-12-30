in vec3 position,normal;
in vec4 seam;
out vec3 vN, vP;
flat out float vKind, vStep;
vec4 joint(int i,int row){ return texelFetch(uPose,ivec2(i,row),0); }
mat2 axes(vec4 b) { return mat2(b.zw,normalize(vec2(-b.w,b.z))); }
void main(){
  int row=0;
  vStep=0.;
#ifdef EXPOSURE
  row=1+gl_InstanceID;
  vStep=float((row-1)%COUNT+1)*(row<=COUNT?-1.:1.)/float(COUNT);
#endif
  int i=int(seam.x);
  vec4 bone=mix(joint(i,row),joint(min(i+1,20),row),fract(seam.x));
  vec4 movement=joint(21,row);
  float bend=movement.x;
  vec2 local=position.xy;
  if(i<7) local.x-=37.*seam.x;
  vKind=seam.y;
  float time=uMotion.y+1.4*vStep;
  if(vKind==5.) {
    // The little finger curls first. The index stays extended through
    // the air, trailing the wrist as the arm gathers again.
    float f=seam.w;
    float tip=smoothstep(34.,80.-6.*f,local.x);
    float curl=(1.-movement.y)*.37+.09*movement.z+.08*sin(time*1.3-f*.31);
    float size=f==5.?3.:1.24*f;
    local+=vec2(-1.4,i==11?1.:-1.)*curl*size*tip;
    local.y+=uBeat.z*tip*.95*sin(2.2*time+f);
  }
  mat2 axis=axes(bone);
  vec2 p=bone.xy+axis*local;
  if(i==9||i==12||i==15||i==18) {
    // Skin through the elbow and knee. Each garment is a single surface.
    float len=i<15?134.:250.;
    float span=i<15?29.:52.;
    float blend=smoothstep(len-span,len+span,local.x);
    vec4 next=joint(i+1,row);
    p=mix(p,next.xy+axes(next)*vec2(local.x-len,local.y),blend);
    axis=axis*(1.-blend)+axes(next)*blend;
  }
  float z=position.z;
  vN=vec3(axis*normal.xy,normal.z);
  if(vKind>=2.&&vKind<=4.) {
    float h=seam.z,id=seam.w;
    float wave=sin(2.4*time-.023*h+.7*sin(id*.53));
    float curl=sin(4.9*time-.056*h+id)+.48*sin(7.1*time-.16*h+id*3.);
    float drag=0.;
    vec2 old=vec2(0.);
#ifndef EXPOSURE
    // Hair and tails carry momentum when the shoulder and head change direction.
    float lag=min(9.,h/31.);
    int behind=int(lag);
    old=mix(joint(i,behind),joint(i,behind+1),fract(lag)).xy-bone.xy;
#endif
    vec2 fall;
    if(vKind==2.) {
      float f=smoothstep(-5.,141.,h);
      vec2 comb=vec2(-.74-.31*bend,.18+.11*bend+.21*sin(id*.67));
      vec2 gravity=vec2(-.38-.51*bend+.25*sin(id*.41),.91-.54*bend+.24*cos(id*.74));
      fall=mix(comb,gravity,f)+vec2(.097*wave,.081*cos(.68*id+time-.04*h));
      curl+=1.32*sin(.119*h-2.*time+.31*id);
      drag=.21;
    } else if(vKind==3.) {
      float twist=sin(1.94*time+.84*id-.018*h);
      float ripple=sin(3.7*time+id-.046*h);
      float spread=.144*sin(id)+.068*sin(.6*id);
      float rise=.42+.046*cos(1.4*time+id);
      fall=vec2(-.83-.21*bend+.031*wave,rise+spread+.19*(1.-bend));
      p+=smoothstep(0.,112.,h)*vec2(7.*twist,21.*twist+8.*ripple+5.*sin(h*.09-id*.53));
      p+=vec2(.31,.89)*position.z*(.91+.53*twist);
      z=44.+19.*cos(id)+15.*ripple;
      drag=.43;
    } else {
      fall=vec2(-.32-.19*bend+.13*sin(id)-.12*wave,.93+.15*cos(id)+.07*wave);
      drag=.36;
    }
    float f=smoothstep(0.,74.,h);
    p+=fall*h+f*(old*drag+vec2(3.,3.4)*(curl+uBeat.z*wave));
    z+=h*.11*sin(id)+3.*curl;
    vN=vec3(sin(id),cos(id),cos(id+wave));
  }
#ifdef EXPOSURE
  p=expose(p,vStep);
  z=-420.;
#endif
  vP=vec3(p,z);
  vec2 clip=(p-vec2(836.,470.5))*vec2(2.,-2.)/uSize;
  gl_Position=vec4(clip,-z/1000.,1.);
}
