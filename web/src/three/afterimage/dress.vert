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
  row=3+3*gl_InstanceID;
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
    float blend=clamp(.5+.5*(local.x-len)/span,0.,1.);
    vec4 next=joint(i+1,row);
    mat2 nextAxis=axes(next);
    if(blend>0.&&blend<1.) {
      // Quadratic fillet tangent to both bones. Keep volume at the bend.
      vec2 start=next.xy-span*axis[0];
      vec2 end=next.xy+span*nextAxis[0];
      vec2 middle=mix(mix(start,next.xy,blend),mix(next.xy,end,blend),blend);
      p=middle+local.y*normalize(mix(axis[1],nextAxis[1],blend));
    } else if(blend>=1.) p=next.xy+nextAxis*vec2(local.x-len,local.y);
    axis=axis*(1.-blend)+nextAxis*blend;
  }
  float z=position.z;
  if(i>=9&&i<15) {
    float side=i<12?-1.:1.;
    float turn=(1.-bend)*(.39+.33*movement.w)+.51*movement.z;
    float reach=i==11||i==14?134.:min(local.x,134.);
    z+=side*(reach*sin(turn*(side>0.?.47:.63))-24.*turn);
  }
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
      vec2 comb=vec2(-.64-.28*bend,.21+.18*bend+.27*sin(id*.67));
      vec2 gravity=vec2(-.38-.51*bend+.25*sin(id*.41),.87-.52*bend+.22*cos(id*.74));
      fall=mix(comb,gravity,f)+vec2(.097*wave,.081*cos(.68*id+time-.04*h));
      fall.y+=.144*bend*smoothstep(48.,201.,h);
      curl+=1.32*sin(.119*h-2.*time+.31*id);
      drag=.21;
    } else if(vKind==3.) {
      // A tightly wrapped belt splits into panels. Each front pleat
      // rolls over the loaded thigh. The longest ends sag toward the water.
      float panel=floor(id), fray=fract(id)-.29;
      float u=h/425.;
      float loose=smoothstep(0.,142.,h);
      float skirt=smoothstep(3.,13.,panel);
      float phase=1.77*time-.014*h+2.35*panel;
      float twist=sin(phase+fray*.9);
      float ripple=sin(2.1*phase-.017*h+id);
      float curlEnd=cos(phase*.73+id);
      float extension=mix(.77,1.05,bend)-skirt*.81+.15*cos(panel*.97);
      float drop=mix(.32,.75,skirt)+.1*sin(panel)+.11*(1.-bend);
      vec2 pin=vec2(mix(-.65,.18,skirt),.82);
      fall=mix(pin,vec2(-extension,drop),smoothstep(-80.,194.,h));
      fall+=vec2(.14*skirt*sin(phase*.71),.25*u*u+.1*fray+.042*bend*(1.-skirt)*loose);
      p+=loose*vec2(17.*curlEnd+9.*twist,26.*twist+7.*ripple+7.*sin(2.*phase+id));
      p+=normalize(vec2(fall.y,-fall.x))*position.z*loose*(1.09+.57*twist);
      z=(mod(panel,4.)==0.?-85.:98.)+16.*cos(id)+18.*ripple;
      drag=.48;
    } else {
      fall=vec2(-.32-.19*bend+.13*sin(id)-.12*wave,.93+.15*cos(id)+.07*wave);
      drag=.36;
    }
    float f=smoothstep(0.,74.,h);
    p+=fall*h+f*(old*drag+vec2(3.,3.4)*(curl+uBeat.z*wave));
    z+=h*.11*sin(id)+3.*curl;
    vN=vec3(sin(id),cos(id),cos(id+wave));
    if(vKind==3.) p.y=min(p.y,759.+8.*sin(id*.48));
  }
  vP=vec3(p,z);
#ifdef EXPOSURE
  vec2 cell=vec2(gl_InstanceID%4,gl_InstanceID/4);
  vec2 clip=(cell+(p-vec2(301.,-22.))/vec2(1070.,796.))*vec2(.5,2./3.)-1.;
#else
  vec2 clip=(p-vec2(836.,470.5))*vec2(2.,-2.)/uSize;
#endif
  gl_Position=vec4(clip,-z/1000.,1.);
}
