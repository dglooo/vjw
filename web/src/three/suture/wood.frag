uniform vec3 cameraPosition;
uniform float uOpen;
in vec3 vP,vN;
in float vKind;

void main(){
  vec3 eye=normalize(cameraPosition-vP);
  vec3 n=normalize(vN);
  float side=-sign(vP.x);
  float d=cameraPosition.z-vP.z;
  float edge=max(0.,1.-abs(dot(n,eye)));
  vec3 L=normalize(vec3(side,.28,-.64));
  float red=.013;
  if(vKind>3.5){
    float fibre=noiseAt(vP.xy*vec2(131.,9.)).g;
    float rim=clamp(.74*abs(n.x)+.71*n.y-.21*n.z,0.,1.);
    float satin=pow(clamp(.5*abs(n.x)+.87*n.y,0.,1.),17.);
    red+=.028*fibre+.28*rim*rim*(.14+fibre)+1.46*satin*(.22+fibre);
    float shoulder=exp2(-7400.*pow(abs(vP.y-1.505+.28*abs(vP.x)),2.));
    red+=.262*pow(max(0.,n.y),4.)+.17*pow(edge,4.);
    red+=.44*smoothstep(1.741,1.775,vP.y)+shoulder*(.1+.37*fibre);
  } else if(vKind>2.5) {
    vec2 p=vP.xz;
    vec4 wave=noiseAt(p*vec2(2.8,9.)+.13*uClock);
    vec4 bark=noiseAt(p*vec2(9.7,34.)+2.4*wave.ga);
    vec4 grain=noiseAt(p*vec2(31.,124.)+bark.ga);
    float ridge=dot(vec3(wave.a,bark.b,grain.g),vec3(.29,.32,.39));
    float h=smoothstep(.48,.78,ridge);
    float puddle=smoothstep(.38,.61,wave.r+.16*grain.g);
    float x=abs(vP.x+.31*(bark.r-.5));
    float shade=smoothstep(.15,.49,x)*exp2(-.3*x*x)+.57*exp2(-5.*(x-2.74)*(x-2.74));
    float wet=(.057+.36*puddle+.77*h*h)*(.09+.91*shade);
    float run=smoothstep(.34,.78,grain.b+.19*bark.r);
    float reflected=exp2(-2.6*(x-2.52)*(x-2.52)-.33*(d-8.2)*(d-8.2));
    red+=wet+1.34*run*h*h+.16*wave.g*run+uOpen*reflected*(.13+.63*grain.r);
    red=mix(red,mist(),smoothstep(12.,28.,d));
  } else if(vKind>1.5){
    vec4 yarn=noiseAt(vP.xy*vec2(152.,36.)+.7*vP.z);
    float lip=max(0.,dot(n,normalize(vec3(side*.61,.8,.08))));
    red+=.17+.72*lip*(.57+yarn.r)+.36*edge*edge;
    red+=1.1*pow(max(0.,dot(n,normalize(vec3(side*.52,.75,.51)))),12.)*yarn.g;
  } else {
    if(d<14.5 && vKind<.5){
      vec2 p=vec2(vP.x-.92*side*vP.z,vP.y);
      vec4 warp=noiseAt(p*vec2(5.2,1.2));
      vec4 split=noiseAt(p*vec2(25.,2.7)+1.17*warp.gb);
      vec4 flake=noiseAt(p*vec2(71.,13.)+1.3*split.rb);
      vec4 grit=noiseAt(p*vec2(163.,78.)+1.38*flake.ga);
      float relief=.13*warp.r+.27*split.a+.32*flake.g+.28*grit.b;
      float wet=smoothstep(.44,.785,relief);
      vec3 normal=normalize(n+.68*(flake.rgb-.5)+.47*(grit.gba-.5));
      float lip=max(0.,dot(normal,L));
      float shine=pow(max(0.,dot(normal,normalize(L+eye))),32.);
      float edgeLight=max(0.,side*normal.x);
      float key=(.089+1.27*lip*lip+.77*edge*edge*edgeLight)*wet*wet;
      red+=.073*relief*relief+key+2.01*shine*wet;
      red+=1.27*pow(grit.r,7.)*max(0.,.49+.51*normal.x*side)*wet;
    }
    float leaves=smoothstep(2.3,7.6,vP.y);
    float fog=1.-exp(-(.06+.021*leaves)*max(0.,d-9.36));
    fog=mix(fog,1.,smoothstep(18.,34.,d)*(1.-smoothstep(.0,4.,vP.y)));
    float light=exp2(-3.5*(abs(vP.x)-2.57)*(abs(vP.x)-2.57));
    red+=uOpen*.31*light*exp(-2.8*max(0.,vP.y));
    red=mix(red,mist(),fog);
  }
  frag=vec4(red,0.,0.,1.);
}
