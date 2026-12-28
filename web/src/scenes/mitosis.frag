#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform vec2 uRes, uOrigin, uAxis, uCores;
uniform float uFlow, uStream, uGap, uSub, uKick, uHats, uReese, uMid, uCrowd;
out vec4 color;

float sq(float x) { return x*x; }
float peak(float x) { return 1. / (1.+x*x); }

vec4 current(vec2 p) {
  vec2 f = fract(p);
  return textureLod(uNoise,(floor(p) + f*f*(3.-2.*f) + .5) / 256.,0.);
}

float join(float a, float b, float k) {
  return min(a,b) - .25*k*sq(max(0.,1.-abs(a-b)/k));
}

float press(float a, float b, float k) { return -join(-a,-b,k); }

float chamber(vec2 p, vec2 size) {
  vec2 q = p / size;
  return (mix(length(q),sqrt(length(q*q)),.27)-1.) * min(size.x,size.y);
}

// Smaller pockets pack into the space left by the five principal chambers.
// At a contact both films retreat half the overlap, with a rounded meniscus.
float foam(vec2 p, float scale, float buds) {
  p /= scale;
  vec2 id = floor(p);
  float a = 3., b = 3.;
  for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
    vec2 cell = id + vec2(x,y);
    vec4 seed = texelFetch(uNoise,ivec2(cell) & ivec2(255),0);
    vec2 offset = .1 + .8*seed.xy;
    float radius = .21 + .44*seed.z;
    radius *= mix(1.,.27 + .79*smoothstep(seed.w-.25,seed.w+.2,.12+.6*uCrowd+.56*uHats),buds);
    float d = length(p-cell-offset)-radius;
    b = min(b,max(a,d));
    a = min(a,d);
  }
  return scale * press(a, .5*(a-b)+.023, .14);
}

vec3 skin(float d, float size, vec4 grain, vec4 ripple, float px) {
  vec2 grad = vec2(dFdx(d),dFdy(d));
  vec2 normal = grad * inversesqrt(.0001 + dot(grad,grad));
  float facing = sq(dot(normal,vec2(-.605,.796)));
  float gleam = sq(facing)*facing;
  float shine = smoothstep(.13,.88,.57*ripple.z+.43*grain.z);
  float width = max(px*.59,.82*size);
  float edge = peak((d+.35*size)/width);
  float inner = peak((d+size*(4.4+4.3*ripple.x))/width);
  float fold = d + size * (8.+15.*ripple.y+4.*grain.x);
  float caustic = peak(fold/width) + .36*peak(fold/(4.6*width));
  float ghost = peak((d + size*(18.+32.*ripple.w+17.*grain.z))/width);
  vec3 c = vec3(.089,.83,.85)*edge*(.34+.79*shine);
  c += vec3(.019,.44,.42)*inner*(.26+.93*ripple.z);
  c += vec3(.012,.102,.092)*peak(d/(4.5*size))*(.38+grain.w);
  c += vec3(.59,1.,.76)*gleam*(.54*inner + .16*edge)*(.29+shine);
  c += vec3(1.,.935,.46)*gleam*caustic*smoothstep(.19,.73,ripple.w+.17*grain.x);
  c += vec3(.15,.54,.41)*(.38*ghost + .24*caustic)*grain.y;
  c += vec3(.006,.061,.057)*peak((d+12.*size)/(24.*size))*(.1+gleam+grain.z);
  return c;
}

void main() {
  float px = 941./uRes.y;
  vec2 p = (gl_FragCoord.xy-.5*uRes)*px-uOrigin;
  mat2 frame = mat2(uAxis,vec2(-uAxis.y,uAxis.x));
  vec2 q = p * frame;
  vec2 tide = uFlow * vec2(.26,-.18);
  vec4 swell = current(p/149.+tide);
  vec4 eddy = current(p/63.-tide);
  vec2 warp = (swell.xy-.5)*(32.+19.*uReese) + (eddy.zw-.5)*(9.+6.*uMid);
  vec2 w = p + warp * smoothstep(0.,170.,length(p));
  vec2 v = w * frame;

  // The pressure of each lobe changes its outer wall. Only the snare can
  // pull the inner walls beyond the reach of the connecting meniscus.
  float pinch = uGap * (1.-smoothstep(0.,260.,abs(v.x)));
  vec2 left = vec2(256.+39.*uSub+21.*uKick,223.+44.*uSub-12.*uKick);
  vec2 right = vec2(211.+25.*uSub+26.*uReese,201.+36.*uSub+21.*uKick);
  float a = chamber(v+vec2(left.x+pinch,0.),left);
  float b = chamber(v-vec2(right.x+pinch,0.),right);
  float central = join(a,b,24.);
  float north = chamber((w-vec2(554.,283.))*frame,vec2(157.+20.*uMid,134.+22.*uSub));
  float south = chamber((w-vec2(345.,-410.))*frame,vec2(243.+45.*uSub,210.+43.*uKick));
  float west = chamber((w-vec2(-751.,-444.))*transpose(frame),vec2(319.+26.*uKick,266.+58.*uSub));
  float nearSide = min(north,min(south,west));
  float first = min(central,nearSide);
  float second = min(max(central,nearSide),min(max(south,west),max(north,min(south,west))));
  float wall = press(first,.5*(first-second)+3.6,22.);

  float raft = join(central-72.,nearSide-59.,140.);
  raft = join(raft,length(w+vec2(546.,-84.))-131.,103.);
  raft = join(raft,length(w+vec2(660.,12.))-85.,78.);
  raft -= 32.*uCrowd + (swell.z-.5)*55. + (eddy.x-.5)*32.;
  vec4 ripple = current(w/42. + swell.zw - tide*2.);
  vec4 grain = current(w/14. + ripple.yz*.58 + tide*3.);
  float small = 140., tiny = 140.;
  if (wall > -14. && raft < 34.) {
    vec2 web = w + (ripple.xy-.5)*9.;
    float cut = press(4.6-wall,raft+10.,16.);
    small = press(foam(web,109.,0.),cut,20.);
    float room = press(2.7-min(small,wall),raft-3.,5.);
    tiny = press(foam(web+vec2(59.,-35.)+4.*grain.xy,32.,1.),room,5.);
  }

  vec3 rgb = skin(wall,1.,grain,ripple,px);
  rgb += skin(small,.43,grain,ripple,px)*.78 + skin(tiny,.23,grain,ripple,px)*.61;
  float liquid = 1.-smoothstep(-8.,13.,raft);
  float contact = peak(max(0.,-min(wall,small))/22.);
  rgb += liquid*(vec3(.001,.023,.02) + vec3(.003,.099,.089)*contact*ripple.w);

  // Suspended flecks drift in a second plane, with fine beads on the outer skin.
  vec2 dust = (p + .6*warp + 6.*ripple.xy + vec2(-17.,8.)*uStream)/4.6;
  vec4 bead = texelFetch(uNoise,ivec2(floor(dust)) & ivec2(255),0);
  float r = length(fract(dust)-.19-.62*bead.xy);
  float fleck = 1.-smoothstep(.02,.17+.24*sq(bead.z),r);
  float spray = 1.-smoothstep(0.,12.+32.*bead.z,raft);
  float seed = smoothstep(.68-.28*contact,.98,bead.w);
  rgb += vec3(.098,.89,.71)*spray*seed*fleck*(.24+.76*bead.z);
  rgb += vec3(.031,.23,.19)*liquid*contact*sq(grain.y)*peak(raft/12.);

  float x = q.x < 0. ? q.x-uCores.x : q.x-uCores.y;
  float core = length(vec2(x,1.16*q.y));
  rgb += vec3(.066,.66,.29) * peak(core/32.) * (.58+.68*grain.w);
  if (abs(q.y)<65. && q.x>uCores.x && q.x<uCores.y && uGap<9.) {
    float s = abs(q.x / (q.x<0. ? uCores.x : uCores.y));
    float tether = (1.-smoothstep(-4.,9.,uGap))*(1.-smoothstep(.73,1.,s));
    float fan = .91 + 10.*s*s + 2.4*s;
    float curve = q.y - 2.7*sin(.023*q.x + uFlow);
    float threads = .16*peak(curve/5.);
    for (int i=-3; i<=3; i++) {
      float strand = float(i);
      float y = strand*fan + (1.+6.*s)*sin(strand*2.6 + .026*q.x + .9*uFlow);
      threads += peak((curve-y)/max(.54,.52*px))*(.84-.13*abs(strand));
    }
    rgb += vec3(.39,.94,.57)*tether*threads;
  }
  color = vec4(rgb,1.);
}
