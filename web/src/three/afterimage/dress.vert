in vec3 position,normal;
in vec4 seam;
out vec3 vN, vP;
flat out float vKind, vStep;
vec4 joint(int i,int row){ return texelFetch(uPose,ivec2(i,row),0); }
void main(){
  int row=0;
  vStep=0.;
#ifdef EXPOSURE
  row=1+gl_InstanceID;
  vStep=float((row-1)%COUNT+1)*(row<=COUNT?-1.:1.)/float(COUNT);
#endif
  int i=int(seam.x);
  vec4 bone=mix(joint(i,row),joint(min(i+1,20),row),fract(seam.x));
  mat2 axis=mat2(bone.zw, vec2(-bone.w,bone.z)/length(bone.zw));
  vec2 p=position.xy;
  if(i<7) p.x-=37.*seam.x;
  p=bone.xy+axis*p;
  float z=position.z;
  vN=vec3(axis*normal.xy,normal.z);
  float time=uMotion.y+1.4*vStep;
  vKind=seam.y;
  if(vKind>=2.) {
    float h=seam.z, id=seam.w;
    float phase=3.7*time-.029*h+id*.41;
    float whip=sin(2.4*time-.014*h)+.5*sin(1.6*time-.029*h+id*.71);
    float hair=vKind==2.?1.:0.;
    float sweep=.75+.32*cos(id)+.15*whip+.11*uMotion.z;
    if(vKind==4.) sweep*=.54;
    sweep+=.23*hair;
    p.x-=h*sweep;
    p.y+=h*(.76+.23*sin(id*.97)+.19*whip-.14*uBeat.y-.22*hair);
    float f=sin(phase*2.)*4.+sin(phase*4.)*2.+uBeat.z*8.*sin(phase);
    p+=vec2(.7,1.)*f;
    z+=h*.16*sin(id)+f;
    vN=vec3(sin(id+phase),cos(id-phase),cos(id));
  }
#ifdef EXPOSURE
  p=expose(p,vStep);
  z=-420.;
#endif
  vP=vec3(p,z);
  vec2 clip=(p-vec2(836.,470.5))*vec2(2.,-2.)/uSize;
  gl_Position=vec4(clip,-z/1000.,1.);
}
