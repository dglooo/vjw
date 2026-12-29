precision highp float;
uniform sampler2D shade;
uniform vec4 flow,ride;
in vec3 p,n,ball,cell;
in vec2 light;
in float track,chart,stripe;
flat in int part;
out vec4 frag;

float sq(float v){return v*v;}
float visibility(){
  float occ=0.;
  for(int j=-1;j<=1;j++)
  for(int i=-1;i<=1;i++){
    float z=texture(shade,light+.0018*vec2(i,j)).r;
    occ+=smoothstep(.0016,.005,z-(.5+p.z*.08));
  }
  return 1.-occ/9.;
}
float square(vec2 q){
  vec2 w=max(fwidth(q),vec2(.0001));
  vec2 k=abs(fract(q*.5)*2.-1.)-.5;
  vec2 b=clamp(k*2./w,-1.,1.)*(1.-smoothstep(.6,1.75,w));
  return .5-.5*b.x*b.y;
}
float panel(vec3 r,vec3 axis,vec2 size){
  vec3 aim=normalize(axis);
  vec3 x=normalize(cross(vec3(.0,1.,.0),aim));
  vec2 d=abs(vec2(dot(r,x),dot(r,cross(aim,x))))/size;
  float m=max(d.x,d.y);
  return max(0.,dot(r,aim))*(1.-smoothstep(.68,1.1,m)+.21*exp(-m*m*.48));
}
void main(){
  if(chart<.13) discard;
  vec3 N=normalize(n)*(n.z<0.?-1.:1.);
  vec3 r=reflect(vec3(0.,0.,-1.),N);
  float lit=visibility();
  float key=max(0.,dot(N,normalize(vec3(-.19,.32,1.))));
  float spec=.81*panel(r,vec3(.19,.77,.67),vec2(.31,.176))
           +.34*panel(r,vec3(-.81,.5,.18),vec2(.061,.42))
           +.46*panel(r,vec3(.9,-.26,-.48),vec2(.052,.41))
           +.40*panel(r,vec3(-.63,.59,-.67),vec2(.16,.073));
  float fine=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  vec3 color;
  float white=square(cell.xy+.5);
  if(part==0){
    float cheek=(.21+.79*smoothstep(-4.1,-.71,cell.z))
      *(1.-.95*smoothstep(2.87,4.15,cell.z));
    cheek*=1.-.29*exp(-sq((track-.038)*8.))*(1.-smoothstep(.42,1.,p.x));
    cheek*=1.-.42*exp(-sq((cell.z-2.04)*2.));
    vec3 paper=vec3(1.,.957,.962)*(.33+.45*key+.16*lit);
    float gloss=.34+.47*pow(1.-N.z,3.);
    float stem=smoothstep(2.67,2.80,cell.z)*(1.-smoothstep(3.05,3.36,cell.z));
    spec+=.65*stem*exp(-sq((r.x+.48)*6.))*(.8+.19*fine);
    color=mix(vec3(.013+.014*key),paper,white)+spec*gloss*(.45+.55*lit);
    color*=cheek*(.80+.20*lit);
    vec2 offset=p.xy-ball.xy;
    float contact=exp(-sq((offset.x+.05*offset.y)*8.)-sq((offset.y+.155+ride.y)*25.));
    color*=1.-.69*contact*exp(-ride.y*12.);
    float pink=exp(-sq((track+.029)*27.))*.26;
    vec2 ground=vec2(offset.x+.47*(track+.09),track+.078+ride.y*.42);
    pink+=.35*(1.-smoothstep(.68,1.15,length(ground*vec2(7.,16.))))
              *exp(-8.*ride.y);
    vec3 mirror=ball-p;
    float hit=length(mirror-r*max(dot(r,mirror),0.));
    pink+=.24*(1.-smoothstep(.112,.18,hit))*(1.-smoothstep(.21,.36,length(mirror)));
    if(cell.z<1.6) color=mix(color,vec3(.88,.002,.315),pink);
    color+=fine*.026*(.27+white);
  }else{
    float fresnel=pow(1.-N.z,2.);
    float glaze=.67+.25*r.y+.075*sin(8.*r.y+3.*r.x)+.12*key;
    if(part==3){
      float floorTiles=sin(12.*r.x+3.*r.z+4.*ball.x)*sin(12.*r.z-5.*r.y);
      glaze+=.075*tanh(floorTiles*5.)*(1.-smoothstep(-.62,.09,r.y));
      glaze-=.17*exp(-sq(3.*(r.y+.68)));
      spec+=.51*panel(r,vec3(-.47,.91,-.33),vec2(.19,.067))
           +.41*panel(r,vec3(-.24,.09,1.),vec2(.073,.098))
           +.52*panel(r,vec3(.59,.016,1.),vec2(.066,.089));
    }else{
      glaze+=.16*stripe;
      float aim=.38+.18*sin(3.3*p.x+2.*p.y+flow.x+.18*ride.z);
      spec+=.98*exp(-sq((stripe-aim)*8.));
    }
    color=vec3(1.18,.008,.515)*glaze*(.65+.35*lit)+vec3(.24,.04,.11)*fresnel;
    color+=spec*vec3(.95,.94,.92);
  }
  frag=vec4(clamp(color,0.,1.),1.);
}
