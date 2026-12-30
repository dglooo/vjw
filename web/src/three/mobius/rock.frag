in vec3 vPos,vN;
in vec4 vData;
uniform vec3 cameraPosition;
uniform sampler2D uMask;
uniform vec4 uStrokes;
uniform float uTravel;
void main(){
  float x=vData.x,s=vData.y,tone=vData.w;
  int kind=int(vData.z+.5);
  vec3 key=tint(s), eye=cameraPosition-vPos;
  float d=length(eye);
  eye/=d;
  vec3 n=vN*inversesqrt(max(1e-8,dot(vN,vN)));
  if(dot(n,eye)<0.) n=-n;
  float edge=1.-dot(n,eye);
  vec3 L=normalize(vec3(.66,.79,-.74));
  vec3 ice=vec3(.68,.79,1.);
  vec3 color=vec3(.008);
  if(kind==0){
    vec2 q=abs(x)>7.2 ? vec2(vPos.y+.45*vPos.z,s) : vec2(x,s);
    vec4 a=noiseAt(q*vec2(1.38,3.4));
    vec4 b=noiseAt(q*vec2(5.,11.)+1.78*a.gb);
    vec4 c=noiseAt(q*vec2(17.,32.)+1.06*b.rg);
    vec4 grit=noiseAt(q*87.+c.rg);
    float ridge=.29*a.b+.27*b.a+.31*c.r+.13*grit.g;
    float path=1.-smoothstep(.76,1.68,abs(x+.51*(a.g-.5)+.36*(b.r-.5)));
    vec3 normal=normalize(n+.66*(c.bag-.5)+.62*(grit.gbr-.5));
    float relief=smoothstep(.2,.77,ridge);
    float shine=pow(max(0.,dot(normal,normalize(L+eye))),16.);
    float lit=max(0.,dot(normal,L));
    vec3 moss=mix(vec3(.083,.053,.035),vec3(.3,.295,.072),smoothstep(.52,.78,b.g));
    color+=relief*relief*(moss*(.29+1.41*lit)+ice*(.029+.18*lit*lit)+key*.093);
    color+=ice*shine*relief*.51;
    float wet=smoothstep(.36,.71,.48*b.b+.32*c.g+.2*grit.g);
    vec4 w=uStrokes*23.-vec4(mod(s-uTravel+12.,21.));
    float wave=dot(exp(-.24*w*w),vec4(1.))*uStroke;
    color=mix(color,vec3(.042,.023,.022)+(.13+.78*wet)*wet*(.59*ice+.34*key)
      +key*(.058+.52*wave)*(.09+wet),path);
  }else if(kind==2){
    vec2 q=vec2(tone*2.45,x*22.);
    vec4 a=noiseAt(q*vec2(7.,2.));
    vec4 b=noiseAt(q*vec2(46.,9.)+1.62*a.gr);
    vec4 c=noiseAt(q*vec2(147.,55.)+1.4*b.br);
    float grain=smoothstep(.29,.81,.2*a.r+.44*b.g+.36*c.b);
    float lip=max(0.,dot(n,L));
    float rim=pow(max(0.,edge),2.5);
    color+=grain*grain*(vec3(.078,.059,.031)+ice*(.61*lip*lip+.63*rim)+key*(.095+.63*lip+.64*rim));
  }else if(kind==3){
    vec4 tip=texture(uMask,vec2(x,tone));
    if(tip.a<.32) discard;
    float rim=tip.r*tip.r;
    color+=(.42*rim+.06*tip.r)*(.31+1.4*max(0.,dot(n,L)))*(.8*ice+.28*key+vec3(.12,.187,.035));
  }else if(kind==8){
    float lip=max(0.,dot(n,L));
    color+=vec3(.19,.109,.049)*(.25+.7*tone)+ice*lip*lip*.65;
  }else if(kind>=5){
    vec3 facet=normalize(cross(dFdx(vPos),dFdy(vPos)));
    vec3 face=abs(facet);
    vec2 q=face.y>max(face.x,face.z)?vPos.xz:face.x>face.z?vPos.zy:vPos.xy;
    vec4 a=noiseAt(q*vec2(2.1,4.6));
    vec4 b=noiseAt(q*vec2(9.,17.)+1.4*a.ga);
    vec4 fleck=noiseAt(q*49.+b.br);
    vec3 normal=normalize(facet+.28*(b.bag-.5)+.41*(fleck.rgb-.5));
    vec3 sun=normalize(vec3(.47,.78,.43));
    float shine=pow(max(0.,dot(normal,normalize(sun+eye))),13.);
    float lambert=max(0.,dot(normal,sun));
    float wear=.28+.21*a.b+.26*b.a+.36*fleck.g;
    float rim=pow(1.-abs(dot(normal,eye)),2.);
    float slate=(.056+.34*lambert*lambert+.36*rim+.54*shine)*wear*(.49+.58*tone);
    float lime=smoothstep(.37,.85,.24*b.g+.46*a.r+.3*fleck.g);
    float lip=smoothstep(-.09,.79,x);
    vec3 wet=ice*(slate+.33*lip*lambert*wear)+.073*key*wear;
    vec3 moss=vec3(.32,.307,.096)*lime*lime*(.26+.68*lambert+.72*lip);
    if(kind==6) wet=wet*.37+moss*(.48+tone);
    wet*=mix(.46,1.24,smoothstep(.08,.73,b.b*.47+fleck.g*.53));
    color+=wet;
  }else{
    color+=.11*key*pow(max(0.,edge),3.);
  }
  // Soft scattered light deep in the ceiling forest.
  float glow=smoothstep(79.,105.,d)*(1.-uOpen);
  color+=ice*glow*(.031+.057*max(n.y,0.));
  float fog=uOpen*smoothstep(6.,33.,d);
  color=mix(color,tint(uTravel+17.)*.61,fog);
  frag=vec4(color,1.);
}
