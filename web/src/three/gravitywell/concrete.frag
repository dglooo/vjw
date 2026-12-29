precision highp float;
in vec3 p,n,v;
uniform sampler2D uNoise;
uniform float uClock,uSnare,uFall,uHat,uStride;
out vec4 frag;
float grain(vec2 uv){
  vec4 a = texture(uNoise,uv/256.);
  return a.r+a.g-1.;
}
void main(){
  if(v.x>5.5&&v.x<6.5){frag=vec4(0.,0.,0.,1.);return;}
  float x=p.x,y=p.y,d=-p.z;
  float side=abs(n.x), end=abs(n.z);
  vec2 uv=side>.5?vec2(d,y):end>.5?vec2(x,y):vec2(x,d);
  if (d<63. && max(abs(x),abs(y))>7.999) uv+=side>.5?vec2(uFall,0.):vec2(0.,uFall);
  if(v.x>6.5) uv.y+=uFall;
  if(v.x>4.5&&v.x<5.5) uv.y-=uStride*(end>.5?.172:.51);
  vec2 aa=fwidth(uv)+.0001;
  float px=max(aa.x,aa.y);
  float broad=grain(uv*1.3), stain=grain(uv*vec2(17.,1.1));
  float pores=grain(uv*49.);
  vec4 grit=texture(uNoise,uv*.56);
  float value=.91+.27*broad+.245*stain+.14*grain(uv*vec2(77.,4.))+.22*pores
              +.47*(grit.x+grit.y-1.)-.58*smoothstep(.31,.67,pores);
  vec2 cell=vec2(2.68,1.63);
  vec2 q=mod(uv+vec2(.37,.11),cell);
  vec2 edge=min(q,cell-q);
  float joint=min(edge.x,edge.y)+.006*pores;
  float hole=length(edge-vec2(.46,.29))-.036+.008*pores;
  value*=1.-step(v.x,.5)*.91*(1.-smoothstep(-.004,.008+px,hole));
  value+=.22*step(v.x,.5)*exp(-abs(hole-.013)*84.);
  value-=.27*smoothstep(.36,.68,grain(uv*16.71));
  value+=.16*uHat*(grit.z-.5);
  float panel=grain(floor((uv+vec2(.37,.11))/cell)+.5);
  value+=.161*panel-.12*(.6+stain)*exp(-joint*12.);
  value*=.28+.72*smoothstep(-.002,.014+px*.3,joint);
  value+=.15*exp(-abs(joint-.024)*94.);

  float shift=1.17*sin(.53*uClock)+.08*uSnare;
  float split=smoothstep(-2.2,2.2,x+.26*y+.55*sin(.56*d)+.3*shift);
  vec3 dye=mix(vec3(.014,.96,.91), vec3(1.52,.456,.076), split);
  // Slashes of hard light from openings on opposite sides of the well.
  float ray=side>.5?d-.25*y-2.52:end>.5?x-.56*y:d+.63*x;
  if(y>7. && n.y<-.5) ray=d+.57*x-5.88;
  if(x>7.95) ray=d-.38*y-4.1;
  float window=mod(ray+.59*shift+1.,13.8);
  float sun=smoothstep(4.86,4.94,window)*(1.-smoothstep(12.08,12.18,window));
  float light=.182+.92*sun;
  if(x< -7.95) light*=.54+.46*smoothstep(4.8,7.9,d-.13*y);
  if(y>7.25 && abs(x)<2.52 && d>11.5 && d<17.) light=max(light,.88);
  if(v.x>.5){
    if(v.x<1.5) light*=n.y>.5?1.13:end>.5?.41:.63;
    else if(v.x<2.5) light=(side>.5?.46:end>.5?.4:1.24)*(.73+.27*sun);
    else if(v.x<3.5) light=side>.5?.18:end>.5?1.:.62;
    else if(v.x<4.5) light*=end>.5?.64:1.;
    else if(v.x<5.5) light=n.y>.5?.206+.74*smoothstep(6.25,10.3,d):(.163+.35*smoothstep(5.8,14.,d));
    else light=(side>.5?1.:end>.5?.32:.45)*(.56+.44*sun);
    float lip=n.y>.5?v.z:v.y;
    light*=1.-.46*exp(-lip*13.);
    if(v.x>4.5 && n.y>.5) light+=1.04*exp(-lip*19.);
    value+=.83*(1.-smoothstep(.0,.023,lip+.008*pores));
  }
  if(v.x<.5){
    if(x< -7.95) light*=1.-.73*exp(-max(0.,d-.93*y-11.57)*1.5)*step(11.57,d-.93*y);
    if(x>7.95) light*=1.-.67*exp(-max(0.,d+.41*y-8.4)*1.25)*step(8.4,d+.41*y);
  }
  float ao=1.-.54*exp(-max(0.,8.-min(abs(x),abs(y)))*2.);
  float fog=1.-smoothstep(17.,51.,d)*.7;
  vec3 colour=mix(vec3(.116,.102,.086),dye,.48+.52*min(1.,light));
  colour*=max(.04,value)*light*ao*fog;
  frag=vec4(colour,1.);
}
