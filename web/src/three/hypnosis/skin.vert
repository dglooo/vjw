precision highp float;
in vec3 position;
in vec2 uv;
uniform vec4 flow,ride;
out vec3 p,n,ball,cell;
out vec2 light;
out float track,chart,stripe;
flat out int part;
const float tau=6.2831853;
float sq(float x){return x*x;}

float rail(float x){
  return -.22-.19*exp(-sq(1.84*(x+.63)))+.97*smoothstep(-.72,1.18,x)
       +.045*sin(3.2*x-flow.x)+.035*flow.z*sin(4.*x+.4)
       +.014*flow.w*sin(14.*x-5.*flow.x)*exp(-sq(2.*x));
}
float height(vec2 q){
  float d=length(q-vec2(-1.39,.08));
  float r=q.y-rail(q.x);
  float channel=(.19+.026*flow.z)*exp(-13.*r*r)+.26*smoothstep(.02,.75,-r);
  return .103*sin(4.*q.x+3.*q.y+flow.x)+.11*sin(5.31*q.y-flow.x)
      +channel-.8*log(1.+.55/(d+.005))-.36*exp(-sq((q.x-.94)*1.3));
}
vec3 edge(float x){
  vec2 q=vec2(x,rail(x));
  return vec3(q,height(q)+.016);
}
vec2 polar(float a){return vec2(cos(a),sin(a));}
vec3 lip(float a){
  vec2 d=polar(a);
  float r=1.+.039*sin(3.*a+flow.x)+.017*flow.z*cos(a*2.)
         +.006*flow.w*sin(7.*a-flow.x*4.);
  return vec3(1.12+.622*d.x*r+.095*d.y,.027+.948*d.y*r,1.43-.49*d.x*r+.09*d.y);
}

// Bipolar coordinates cover both wells with one chart. Turn the last rings
// outward along the horn, then back under the lip to form its inner wall.
vec3 skin(float a,float s){
  float b=min(s,1.75);
  vec2 q=vec2(-.217,.08)+1.173*vec2(sinh(b),sin(a))/max(.001,cosh(b)-cos(a));
  float d=length(q-vec2(-1.39,.08));
  float pulse=smoothstep(.04,1.02,d)*(1.-smoothstep(-1.,1.6,b));
  q+=pulse*vec2(.36+.10*sin(2.*a+.77*flow.x),.09+.087*sin(a+flow.x)+.03*flow.z);
  q.x+=.62*(q.y-.08)*(1.-smoothstep(.5,1.75,b))*smoothstep(.11,.91,d);
  float bank=smoothstep(.12,.48,d)*(1.-smoothstep(.94,1.65,b));
  float wall=q.y-rail(q.x);
  q.y-=bank*wall*.93*exp(-sq((wall-.06)/.49));
  vec3 base=vec3(q,height(q)-bank*.11*tanh(wall*5.)*exp(-wall*wall));
  if(s<=1.75) return base;
  float t=s-1.75;
  vec3 mouth=lip(a);
  if(t<1.) {
    vec3 waist=vec3(.28,.051,.36)+vec3(.16*cos(a),.23*sin(a),.0);
    // Pull the far wall back under the bell so it cannot pierce the inner glaze.
    waist.z-=.62*smoothstep(-.65,.25,cos(a));
    return mix(mix(base,waist,t),mix(waist,mouth,t),t);
  }
  float r=1.-pow(clamp((t-1.)/1.45,0.,1.),.71);
  return mix(vec3(.562,.074,.789),mouth,r)+vec3(-.039,.04,-.099)*(r*(1.-r)*4.);
}

vec3 point(float u,float v){
  float a=tau*u;
  if(part==0) return skin(a,8.4*v-4.2);
  if(part==3) return ball+.14*vec3(polar(a)*sin(3.14159265*v),cos(3.14159265*v));
  float x=-3.3+4.3*u;
  vec3 c=part==1?edge(x):lip(a);
  vec3 tangent=part==1?edge(x+.002)-c:lip(a+.002)-c;
  vec3 up=normalize(cross(vec3(0.,0.,1.),tangent));
  float radius=part==1?.017:.016;
  return c+radius*(up*cos(tau*v)+normalize(cross(tangent,up))*sin(tau*v));
}

void main(){
  part=int(position.z+.5);
  float x=ride.x;
  vec2 normal=normalize(vec2(rail(x-.002)-rail(x+.002),.004));
  ball=edge(x)+vec3(normal*(.146+ride.y),.139);
  float u=uv.x,v=uv.y;
  // Exclude the pole at infinity and its adjacent triangles from both passes.
  chart=part==0?cosh(8.4*v-4.2)-cos(tau*u):1.;
  p=point(u,v);
  light=(p.xy-vec2(-.19,.32)*p.z)/5.+.5;
#ifdef CAST
  gl_Position=vec4(light*2.-1.,-p.z/6.,1.);
#else
  float ring=min(v,.9998);
  vec3 du=point(u+.0002,ring)-point(u-.0002,ring);
  vec3 dv=point(u,v+.0002)-point(u,v-.0002);
  n=part==3?(p-ball)/.14:normalize(cross(du,dv));
  track=p.y-rail(p.x);
  stripe=cos(tau*v);
  float a=tau*u,s=v*8.4-4.2;
  float twist=2.48*min(s,1.35)-.42*max(0.,s-1.35);
  float left=1.-smoothstep(-.6,1.6,s);
  float warp=sin(2.*a+s-.74*flow.x)*left;
  cell=vec3(22.*u+twist+.31*warp+flow.y+flow.z*(.16*left-.09),
            s*3.86-2.73*sin(a)*exp(-sq(s/1.4))+.22*sin(2.*a+.52*flow.x)*left
              +.92*min(0.,s+1.3)-1.51*max(0.,s-2.75)+.24*flow.y,s);
  vec2 frame=vec2(max(1.78,ride.w),max(1.,1.78/ride.w));
  gl_Position=vec4(p.xy/frame,-p.z/6.,1.);
#endif
}
