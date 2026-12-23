
out vec3 vPoint, vLocal, vN;
out vec4 vData;

vec3 bend(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  float r=1.-t;
  return a*r*r*r+3.*t*r*(b*r+c*t)+d*t*t*t;
}

// Two sides of a breaker. The pulled tracks fold from the contact to
// the lip. Further tracks sweep around the back, rolling over the first.
vec3 groove(float t, float s, float scatter, bool back) {
  float phi = 4.3*s - uFlow*1.15;
  float flutter = sin(phi+5.*t)+.31*sin(2.1*phi+9.*t);
  float depth = .32*s + .024*flutter;
  float pull = .058*sin(uFlow*1.38)+.071*uSub;
  float a = -.724 - .095*s + .016*sin(phi) + .024*scatter;
  float b = .483 + .057*s + .019*sin(phi) + pull*.28 + .024*scatter;
  vec3 base = contact()+vec3(.005,0.,.041*s);
  vec3 wall = vec3(a-pull, .278 + .026*sin(phi), depth);
  vec3 lip = vec3(-.562-.034*s - pull*.56, b, depth*.84+.04);
  vec3 tip = vec3(-.435+.034*cos(phi*.61)+.019*s,.306+.026*sin(phi+uFlow*.32),depth*.64+.11);
  vec3 p;
  if (back) {
    base=vec3(-1.96,.014,depth);
    lip+=vec3(-.192-.046*s,.063+.027*sin(uFlow+s*3.),-.19);
    if (t<.6) {
      p=bend(base,vec3(-1.14,.011,depth),lip-vec3(.41+.16*s,0.,.07),lip,t/.6);
    } else {
      p=bend(lip,lip+vec3(.28,0.,.038),tip+vec3(.012,.215,-.084),tip,(t-.6)*2.5);
    }
  } else if (t<.48) {
    p=bend(base,base+vec3(-.265,.008,.024*s),wall-vec3(.018,.181,.03*s),wall,t/.48);
  } else if (t<.77) {
    p=bend(wall,wall+vec3(.018,.14,.026*s),lip-vec3(.166,.0,.025),lip,(t-.48)/.29);
  } else {
    p=bend(lip,lip+vec3(.107,0.,.014),tip+vec3(.016,.112,0.),tip,(t-.77)/.23);
  }
  // Each resting track sits on a concentric arc. Kick ripples run out
  // below the suspended lip, then travel up the threads on the drop.
  float x = back ? mix(-1.25,-.01,t) : -1.07*t;
  float z = sqrt(max(.012,sq(.758+.07*s)-sq(x+.435)))-.62;
  vec3 track = vec3(x,.001,z);
  float front = pulse(t*1.57);
  float swell = .014+.015*uSub+.018*front;
  track.y += (swell+.008*flutter)*sin(t*3.14);
  p.y *= uLift*(.94+.043*uBass+.055*sin(9.*t-uFlow*2.1+s*3.));
  p.y += t*(.011*flutter+.031*front);
  p.x += t*(.011*sin(14.*t-uFlow*2.8+s*6.)+.024*front);
  return mix(track,p,uOpen);
}

void filament(float u, float side, uint id) {
  bool back = id%3u==0u;
  float s = 2.*float(id)/uRows-1.;
  float seed = hash(id+1963u), width = hash(id+837u);
  float end = .73+.27*sqrt(seed);
  float t = u*end;
  vPoint = groove(t,s,seed-.5,back);
  vec4 q = project(vPoint);
  vec4 r = project(groove(t+.002,s,seed-.5,back));
  vec2 d = (r.xy*q.w-q.xy*r.w)*uRes;
  vec2 n = vec2(d.y,-d.x)*inversesqrt(max(dot(d,d),1e-12));
  float radius = max(1.52,scale()*(.00133+.00216*width*width));
  q.xy += side*2.*n*radius/uRes;
  gl_Position=q;
  vData=vec4(side,t,seed,s);
  vLocal=vec3(u,width,back?1.:0.);
}

void dust(uint id) {
  float seed=hash(id+520u), life=hash(id+52161u);
  float blink=hash(id+8396u), s=hash(id+991u);
  float age=fract(seed+.51*uFlow*(.62+life));
  bool thrown = id%4u!=0u;
  if (thrown) {
    float t=.075+.91*s;
    vPoint=groove(t,2.*blink-1.,life-.5,id%3u==0u);
    float fly = age*(.04+uOpen*.86);
    vPoint+=vec3((life-.52)*.72,.72*sq(1.-life)+.32-.86*age,(seed-.5)*.94)*fly;
  } else {
    float reach = age*(.5+s);
    vPoint = contact()+vec3(-reach,(.16+.37*life)*(1.-age)*reach,(blink-.4)*reach);
  }
  float pulseAge=uWakes[int(id%3u)];
  if (id%7u==0u && pulseAge<.62) {
    age = pulseAge/.62;
    vPoint = contact()+vec3(-age*(.21+life),(.19+.49*s)*age*(1.-age),(blink-.5)*age);
  }
  float blur = smoothstep(.24,.8,abs(vPoint.z));
  float radius = (.0014+.005*sq(s)+.019*blur);
  float spec = cos(tau*seed+5.*uFlow+uHats*(s-.5)*5.);
  float finish = .31+1.53*sq(sq(spec));
  float fade = min(1.,age*10.)*smoothstep(0.,.43,1.-age)*smoothstep(0.,.016,vPoint.y);
  float weight = thrown ? .039+1.21*uOpen : .43+.83*uOpen;
  vData=vec4(finish*weight*fade,.24+.79*life,blur,blink);
  gl_Position=project(vPoint);
  gl_PointSize=max(1.3,radius*scale()/gl_Position.w);
}

void shaving(float u, float side, uint id) {
  float size=hash(id+408u);
  float seed=hash(id+922u);
  float age=fract(hash(id+196u)+uFlow*(.149+.12*size));
  float phase = tau*seed+uFlow*1.9;
  float angle=phase+u*(3.2+3.*seed);
  float r=.004+.022*sq(size);
  float w=r*(.076+.056*seed)*side;
  vec3 coil=vec3(cos(angle)*r,sin(angle)*r,.53*r*u)+vec3(w*cos(angle),w*sin(angle),.8*w);
  coil.xz=turn(phase*1.2)*coil.xz;
  coil.yz=turn(phase*.52)*coil.yz;
  vPoint=groove(.1+.78*hash(id+101u),2.*seed-1.,.2,id%3u==0u)
    +vec3((size-.37)*.47,.83-.94*age,(seed-.45)*.36)*age+coil;
  gl_Position=project(vPoint);
  float weight = uOpen*smoothstep(.0,.21,age)*smoothstep(.0,.24,1.-age);
  vData=vec4(weight,abs(sin(angle*1.13+phase)),side,u);
}
