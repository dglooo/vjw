precision highp float;
uniform vec3 cameraPosition;
in vec3 vLocal, vWorld, vNormal;
flat in vec4 vGaps;
flat in float vRed, vShaft, vTilt;
out vec4 colour;

float sq(float a) { return a * a; }

void main() {
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(cameraPosition - vWorld);
  vec2 p = vLocal.xz;
  float spill = exp2(-4. * max(0.,max(abs(vWorld.x),abs(vWorld.z))-1.42));
  vec3 c;
  if (vShaft > .5) {
    float edge = pow(max(0.,dot(n,eye)),4.);
    float plate = .022 + .06 * abs(n.x) + .06 * edge;
    c = vec3(plate * exp2(1.6*vLocal.y)) + vec3(.24,.035,.024)*spill;
  } else {
    vec4 d = .5 - vec4(p.x, -p.x, p.y, -p.y);
    vec4 occlusion = exp2(-d * 5.8) * smoothstep(.01,.58,vGaps);
    float shade = max(.38, 1. - dot(occlusion, vec4(.52,.64,.51,.74)));
    float depth = dot(max(vGaps,0.),vec4(.5));
    shade *= 1. - .93*smoothstep(.16,.66,depth);

    // A slight crown spreads the reflection of the overhead strip across the glaze.
    n.xz += (.043 + .08*vRed) * p * max(0., n.y);
    n = normalize(n);
    vec3 ray = reflect(-eye,n);
    float roll = 4. * abs(n.y) * (1.-abs(n.y));
    float strip = exp2(-1050.*sq(ray.y-.937)) * smoothstep(-.32,.07,ray.z);
    float side = exp2(-150.*sq(abs(ray.x)-.85));
    float glint = .38*strip + .12*roll + .27*side;
    if (vRed > .5) {
      float panel = exp2(-3350.*sq(ray.y-.463)) * (1.-smoothstep(.077,.144,abs(ray.x)));
      float thin = smoothstep(.33,.93,panel);
      float rim = max(abs(p.x),abs(p.y));
      float red = .96-.28*smoothstep(.19,.51,rim);
      c = vec3(red, .025, .016) + .14*glint + .17*panel + .75*thin;
      c += .18 * exp2(-15000.*sq(abs(ray.x)-.135));
    } else {
      float rear = 1.-smoothstep(-11.,5.,vWorld.z);
      float face = dot(n,vec3(0.,cos(vTilt),sin(vTilt)));
      float lip = exp2(-95.*sq(face-.81));
      float light = .855 + .063*rear - .08*n.x + .04*exp2(-86.*sq(ray.x));
      float curl = smoothstep(.04,1.6,vTilt);
      light -= .112 * exp2(-7.5*sq(vTilt-1.29));
      float shoulder = smoothstep(6.9,8.7,abs(vWorld.x));
      light -= curl*shoulder*(.085+.24*exp2(-3.6*(.5+p.x*sign(vWorld.x))));
      float falloff = max(.43, 1. + 2.6*vLocal.y) * (.62+.38*max(0.,face));
      c = vec3((light*falloff+mix(glint,.16*lip,curl))*shade);
      c += vec3(.15,.013,.01) * spill * (1.-max(0.,n.y));
    }
  }
  colour = vec4(c,1.);
}
