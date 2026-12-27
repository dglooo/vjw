#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform int uPart;
uniform float uOpen, uFlow, uFlutter, uRed, uSnare, uMid;
in vec3 vWorld, vNormal;
in vec2 vUv;
flat in float vId;
flat in vec2 vFocus;
out vec4 color;

const vec3 ice = vec3(.006,.94,1.98);
const vec3 pink = vec3(1.52,.006,1.27);
const vec3 violet = vec3(.33,.026,1.56);
const vec3 white = vec3(.95,.87,1.);
float bell(float x) { return exp2(-x*x); }

vec3 spark() {
  vec2 p = vUv;
  float y = abs(p.y-.222*p.x);
  float px = max(1.,941./uRes.y);
  float beam = 6.*(1.-smoothstep(1.94-.6*px,1.94+.6*px,y))/px;
  beam += .31*bell(y/6.)+.066*bell(y/16.);
  float r = length(p);
  float halo = 4.8*bell(r/10.)+.84*bell(r/22.)+.18*bell(r/44.);
  float crossRay = bell((p.y+.41*p.x)/2.)+bell((p.x-.15*p.y)/2.);
  return white*(halo+crossRay*bell(r/33.)+(1.-smoothstep(-4.,3.,p.x))*beam);
}

vec3 ray() {
  float x = vUv.x, t = vUv.y;
  vec3 tint = mix(ice,pink,smoothstep(.1,.87,abs((vId-5.)/4.)));
  tint = mix(tint,violet,.79*bell(vId-3.)+.77*bell(vId-8.));
  float strand = 1.77*bell(x*19.)+.41*bell(x*6.8)+.14*bell(x*3.6);
  strand += .47*bell((x-.29)*21.)+.19*bell((x+.155)*19.);
  float primary = bell((vId-1.)*3.)+bell((vId-5.)*3.)+.61*bell((vId-12.)*3.);
  float strength = mix(.018+.83*primary,.26+.19*primary,uOpen);
  float scatter = 1.-smoothstep(.11+.18*uOpen,.74+.23*uOpen,t);
  return tint*strength*scatter*strand;
}

// Light from a pair of narrow softboxes refracts at slightly different angles.
// Sharp second images flank each broader coloured reflection.
vec3 studio(float a, float b) {
  vec3 cool = ice*(.43*bell(a*9.)+1.24*bell((a-.055)*39.));
  vec3 warm = pink*(.29*bell(b*11.)+.87*bell((b+.046)*52.));
  vec3 blue = violet*(.19*bell((a+.18)*15.)+.58*bell((b-.093)*42.));
  vec3 hot = vec3(1.,.56,.23)*.62*bell((a-.087)*45.);
  return cool+warm+blue+hot;
}

void main() {
  if (uPart==3) { color = vec4(spark(),0.); return; }
  if (uPart==4) { color = vec4(ray(),0.); return; }

  bool silk = uPart==0;
  bool rear = uPart==1;
  vec3 eye = normalize(vWorld-vec3(0.,0.,2650.));
  vec3 normal = normalize(vNormal);
  normal = faceforward(normal,eye,normal);
  vec3 R = reflect(eye,normal), T = refract(eye,normal,.659);
  float grazing = 1.-abs(dot(normal,eye));
  float fresnel = .046+.954*pow(max(0.,grazing),4.);
  vec2 uv = vUv;
  vec2 pt = vWorld.xy/(1.-vWorld.z/2650.)+vec2(836.,470.5);
  vec2 p = pt-vFocus;
  float theta = .039269908*vId;
  float hue = .5+.5*sin(.81*uRed+.005*pt.x+.011*pt.y+.23*vId+1.53*uSnare);
  float sweep = sin(3.*theta-1.57*uFlow+.013*pt.y);

  float facet = sin(vId*14.71+.9*cos(vId*7.4));
  float lens = sin(8.*T.x+3.*R.y+2.4*uv.y-.54*uFlow);
  float lobe = sin(6.*T.y+4.*T.z+.41*uFlow+2.*facet);
  float a = R.y+.37*R.x+.29*lens+.22*lobe+.18*facet*uv.x;
  float b = T.x-.62*R.z+.38*R.y-.28*lens+.2*cos(.005*pt.x+.67*uFlow+facet);
  vec3 body = vec3(.029,.018,.069)+vec3(.005,.058,.054)*(.5+.5*sweep);
  body += (.17+.45*fresnel+.24*hue)*studio(a,b);
  float arc = uv.y-.68+.19*sin(2.*theta+.013*pt.x-.49*uFlow+.24*R.y)+.094*R.x;
  arc += .055*facet+.06*lobe*(uv.x-.5)+.07*sin(9.*uv.x+7.*uv.y+lens)*abs(uv.x-.5);
  float shift = .057*sin(uRed+9.*theta)+.046*uFlutter*sin(.08*pt.y);
  if (silk) {
    arc = uv.x-.63+.32*cos(.006*pt.x-.81*uFlow+vId)+.08*lens;
    body += (.31+.4*hue)*studio(2.*arc+shift,1.64*arc-.42);
  } else {
    // Internal reflection concentrated in a hairpin just inside the free edge.
    float band = .28+.77*bell((uv.y-.76)*4.)+.43*fresnel;
    float vent = .5+.5*cos(5.*theta+.48*uFlow+facet+1.6*lens);
    body += band*studio(2.5*arc+shift,-2.1*arc+.26*R.z-.13);
    body *= (.34+.82*vent*vent)*(.46+.54*uv.x)*(1.-.19*uOpen);
    float rim = .1+.76*bell((theta-3.04)*1.9);
    body += mix(ice,pink,hue)*(.19+vent)*rim*bell((uv.y-.95+.037*lens+.067*facet)*38.);
    float spread = uOpen*.69;
    float travel = .17+.038*sin(.94*uFlow)+.029*uMid;
    float dy = p.y+travel*p.x + (11.*R.y+4.*lens+facet*(8.+18.*uv.x))*smoothstep(0.,155.,length(p));
    float line = dy/(7.+abs(p.x)*.034);
    float range = smoothstep(-80.,46.,p.x)*(1.-smoothstep(357.,932.,p.x));
    vec3 split = ice*(bell((line-spread)*1.5)+.61*bell((line+.38)*6.));
    split += pink*(.73*bell((dy+p.x*(.236+spread))/(6.+.041*abs(p.x)))
      +.48*bell((dy-p.x*(.347+spread))/(7.+.033*abs(p.x))));
    body += split*range*(.54+.76*vent+.24*fresnel)*(1.-.63*uOpen);
    if (!rear && vId>135.) {
      // Two near folds catch a wide image of the key and its warm displaced rim.
      float drift = sin(.82*uFlow);
      float catchLight = bell((vId-143.8-1.46*drift)*.81)
        + .79*bell((vId-152.3+.93*drift)*.95);
      float arc0 = uv.y-.62+.096*R.x+.09*sin(3.*uv.x+theta+.51*uFlow)+.036*lens;
      vec3 pool = ice*(.73*bell(arc0*6.)+1.41*bell((arc0+.04)*19.));
      pool += vec3(2.1,.91,.38)*bell((arc0-.047)*34.);
      pool += white*.61*bell((arc0-.017)*47.);
      body += pool*catchLight*(1.-.54*uOpen);
    }
  }

  // Distances to a polished bevel in design pixels. Limit its optical weight
  // on a small tile where several neighbouring ridges share one pixel.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  vec2 dd = max(sqrt(dx*dx+dy*dy),vec2(.00001));
  float pixel = uRes.y/941.;
  vec2 dist = min(uv,1.-uv)/dd;
  float coverage = min(1.,pixel*1.5);
  dist /= max(.66,pixel);
  float shoulder = silk ? 0. : dist.y;
  float width = silk ? 1.04 : mix(.89,.54,uv.x);
  float weight = silk ? 1. : mix(1.,.32,uv.x);
  float line = bell(dist.x/width)*weight;
  float bevel = bell((dist.x-1.91*width)/(.82*width))*weight;
  float cap = silk ? 0. : bell(shoulder/.93);
  float glint = bell((sweep+.56*cos(6.*theta+.022*pt.x+uRed+facet)+.43*uFlutter)*8.);
  float shine = .5+.5*sin(3.*lens+.029*pt.x+.044*pt.y+2.*facet);
  vec3 edge = mix(ice,pink,hue);
  vec3 rim = (edge*(.15+.31*shine)+white*(.22+2.25*glint+.33*fresnel))*(line+.76*cap);
  rim += (.036*white+(.04+.45*shine)*mix(violet,ice,1.-hue))*bevel;
  rim += (white+edge)*(2.+5.*shine)*line*cap;
  float depth = silk ? smoothstep(0.,.15,uv.y) : (rear ? .66 : 1.);
  color = vec4(depth*(body+coverage*rim),depth*(.5+.29*fresnel));
}
