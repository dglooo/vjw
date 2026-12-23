uniform sampler2D uPlumage, uNoise;
in vec4 vSurface;
in vec3 vPosition;
flat in int vBone;
out vec4 pixel;

vec3 vane(vec3 n) {
  float u=vSurface.x, t=vSurface.y, seed=vSurface.z, len=vSurface.w;
  float edge=abs(u);
  float side=step(0.,u);
  float arc=pow(max(.001,4.*t*(1.-t)),.53);
  // Barbules follow the centre line and sweep out towards the tip.
  float q=t*len-edge*(.99-.18*edge)*arc*min(37.,len*(.32-.1*side));
  vec2 uv=vec2(q,127.*seed+46.*side);
  vec3 barbs=texture(uNoise,(uv+vec2(0.,edge*1.5))/256.).rgb;
  vec3 groups=texture(uNoise,(uv*vec2(.28,1.)+vec2(.36*edge,0.))/256.).rgb;
  float split=smoothstep(.56,.92,groups.r)*smoothstep(.39,.85,barbs.g);
  float trim=(.031+.32*t*t)*barbs.r+split*(.34+.44*t);
  float shaft=1.-smoothstep(.005,.021+fwidth(u),edge);
  if (edge+trim>1. || t>.998-.046*split) discard;
  float tooth=(barbs.b-.5)*.79+(groups.g-.5)*.47;
  float tilt=dot(n.xy,vec2(.58,-.82));
  float sheen=exp(-16.*pow(abs(tilt+.31*u-.18+.28*seed+.091*tooth),2.));
  float wash=.5+.5*sin(.013*abs(vPosition.x)+.009*vPosition.y+uTime*1.2+seed*1.8);
  float sky=clamp(.46-.0011*vPosition.y+.2*n.z,0.,1.)+(vBone==2 ? .25 : 0.);
  float gloss=(.37+.63*wash)*sky*(.22+.78*seed);
  float hollow=.39+.61*smoothstep(.05,.75,t);
  float textureLight=hollow*(.86+tooth)*(.58+.42*arc);
  vec3 black=vec3(.038,.031,.04)+vec3(.068,.062,.075)*(.23+.77*seed);
  vec3 c=black*textureLight*(1.22-edge*.41);
  vec3 steel=mix(vec3(.39,.38,.41),vec3(.49,.71,.94),wash);
  c+=steel*textureLight*sheen*gloss*(.17+.63*arc);
  c+=vec3(.18,.185,.20)*shaft*(.13+.87*gloss)*(.38+arc);
  float rim=smoothstep(.78,1.,edge+trim)*(.18+.82*groups.b);
  c+=vec3(.55,.036,.013)*rim*max(.06,.17+1.3*t*t-.46*n.z);
  return c;
}

void main() {
  vec3 n=cross(dFdx(vPosition),dFdy(vPosition));
  n*=sign(n.z)*inversesqrt(max(.000001,dot(n,n)));
  vec3 color;
  if (vSurface.w>0.) {
    color=vane(n);
  } else {
    vec2 xy=vSurface.xy*vec2(480.,576.);
    float glint=pow(max(0.,dot(n,normalize(vec3(-.44+.23*sin(uTime),-.68,1.)))),16.);
    if (vBone==3) {
      float ring=.5+.5*cos(1.74*xy.y+.21*xy.x);
      color=vec3(.1,.091,.098)*(.24+.86*n.z+.57*ring);
      color+=vec3(.29,.33,.42)*glint*(.56+.86*ring);
      color+=vec3(.19,.021,.018)*(1.-abs(n.z));
    } else {
      color=texture(uPlumage,vSurface.xy).rgb;
      // The back of the ruff and the mouth seam turn into shadow.
      color.r=min(color.r,color.b*1.26+.054);
      color*=.61+.46*n.z;
      color+=vec3(.062,.089,.125)*glint;
      if (vBone==0) {
        vec2 h=xy-vec2(160.7+1.4*sin(uTime),32.);
        color+=vec3(.66,.72,.8)*exp(-dot(h,h)*.56);
      }
    }
  }
  pixel=vec4(color,.6+vPosition.z/2020.);
}
