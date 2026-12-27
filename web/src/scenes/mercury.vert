
// Reach in x and y, terminal radius. Threads start and break at the moving apex.
const vec3 ends[13] = vec3[](
  vec3(-.015,.035,.004), vec3(-.152,.189,.026), vec3( .011,.059,.005),
  vec3(-.089,.207,.061), vec3( .008,.029,.014), vec3( .085,.106,.017),
  vec3( .014,.057,.011), vec3( .008,.023,.005), vec3( .140,.149,.026),
  vec3( .135,.132,.023), vec3( .153,.074,.025), vec3( .028,.030,.005),
  vec3( .022,.060,.008));

vec3 thread(int id,vec2 uv,out float size,out vec2 axis) {
  int i=id%13;
  vec3 d=pull(i,0);
  vec3 tip=vec3(peaks[i].x,pool(peaks[i].x,0).x,0.)+d;
  vec3 bead=ends[i];
  float k=float(i);
  vec2 swing=vec2(.19*sin(1.72*uClock+k*3.),.101*cos(2.39*uClock+k));
  float flight=uPins[i].z;
  vec2 span=bead.xy*(1.-uOpen*.32)+length(bead.xy)*swing;
  span+=flight*vec2(.052*sin(k*7.4+uPins[i].w*2.),.096+.035*cos(k));
  span.y=mix(span.y,min(span.y+.016,max(.021,.948-tip.y)),uOpen);
  vec2 bend=vec2(-span.x,.6*span.y)*(.36+.14*sin(k*6.8+uFlow));
  size=bead.z*uBeads;
  float t=1.;
  if (uPart==3) t=uv.x*(1.-.78*smoothstep(.08,.61,flight));
  else if (id>=26) {
    t=.062+flight*.17;
    size*=.44;
  } else if (id>=13) {
    t=.26+.18*sin(k*1.2)+.22*flight;
    size*=.34;
  }
  vec2 tangent=span+bend*(1.-2.*t);
  axis=normalize(tangent);
  vec3 p=tip+vec3(t*span+bend*t*(1.-t),.034*t);
  if (uPart==3) {
    float side=2.*uv.y-1.;
    vec2 across=vec2(-axis.y,axis.x)*side;
    float radius=.00046+.0025*exp(-18.*t)+.17*size*exp(-17.*(1.-t));
    radius*=1.-.85*flight;
    float spread=radius+1./uRes.y;
    p.xy+=across*spread;
    vFilm=vec2(side*spread,radius)*uRes.y;
    if (uv.x==0.) p-=.013*d;
    vN=vec3(across,.24);
  }
  return p;
}

const vec3 foreground[7]=vec3[](
  vec3(-.776,-.065,.382),vec3(.608,-.055,.204),vec3(-.331,.09,.078),
  vec3(.014,.022,.041),vec3(.349,-.017,.026),vec3(-.775,.364,.031),vec3(.845,-.031,.092));

vec3 droplet(int id,vec2 uv) {
  float size;
  vec2 axis;
  float k=float(id), ratio=1.;
  vec3 p;
  if (id<39) {
    p=thread(id,uv,size,axis);
    ratio=id<13 && id!=3 ? 1.17+.094*cos(k+uClock) : 1.04;
    if (id==3) vBlur=.24;
  } else if (id<65) {
    float a=uClock*(.64+hash(k));
    p=vec3((hash(k*3.)-.5)*1.86,.472+.442*hash(k*5.),.16-.36*hash(k));
    p.xy+=.025*vec2(cos(a+k*1.5),sin(a+k*4.));
    p.y+=.061*uPins[id%13].z+.02*uSub;
    size=(.0016+.0057*sq(hash(k+9.)))*uBeads;
    axis=vec2(sin(a+k),cos(a+k));
    ratio=1.16;
  } else {
    vec3 b=foreground[id-65];
    float a=k*7.5+uFlow*.38;
    p=vec3(b.xy,.86);
    p.xy+=vec2(.04*cos(a*2.),.031*sin(a*3.)+.042*uSub);
    size=b.z*(1.+.095*uBass);
    axis=vec2(1.,0.);
    vBlur=id==65 ? 1. : id==70 ? .19 : .59;
  }
  float polar=uv.y*tau*.25, phi=uv.x*tau;
  vec3 n=vec3(sin(polar)*vec2(cos(phi),sin(phi)),cos(polar));
  vec2 across=vec2(-axis.y,axis.x);
  vN=vec3(axis*n.x/ratio+across*n.y,n.z);
  return p+size*vec3(axis*n.x*ratio+across*n.y,n.z);
}

void main() {
  int id=gl_InstanceID/uRows;
  int row=gl_InstanceID%uRows;
  vec2 uv=vec2(gl_VertexID/2,row+gl_VertexID%2)/vec2(uSteps,uRows);
  vBlur=0.;
  vFilm=vec2(0.);
  vec3 p;
  if (uPart<=2) p=liquid(id,uv);
  else if (uPart==3) {
    float size;
    vec2 axis;
    p=thread(id,uv,size,axis);
  } else p=droplet(id,uv);
  vPoint=p;
  float width=clamp(.5*uRes.x/uRes.y,.655,1.22);
  gl_Position=vec4(p.x/width,2.*p.y-1.,.18-.76*p.z,1.);
}
