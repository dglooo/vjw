#version 300 es
precision highp float;
uniform sampler2D uGrain;
uniform float uOpen, uClock, uHats;
in vec3 vPos, vNormal, vTangent, vMetal;
in vec2 vUV;
in vec2 vFace;
in float vRim;
out vec4 pixel;

float strip(float x, float width) {
  float q = x/width;
  return 1./(1.+q*q);
}
void main() {
  vec2 uv = vUV;
  vec2 a = vec2(3.141593,6.283185)*uv;
  vec2 patchUV = .072*(sin(a)+cos(a.yx));
  vec4 oxide = texture(uGrain,patchUV);
  vec4 pits = texture(uGrain,uv+.006*oxide.rg);
  vec4 tooth = texture(uGrain,uv*vec2(2.,3.));
  // The long strokes follow the forming die. A second family of sharp
  // nicks cuts across it. Mip levels remove shimmer on the receding links.
  vec2 scratchUV = vec2(.105*uv.x,1.92*uv.y-.088*uv.x);
  vec4 scuff = texture(uGrain,scratchUV+.008*oxide.ag);
  vec4 nick = texture(uGrain,vec2(.036*uv.x,1.18*uv.y+.376*uv.x));
  float trench = smoothstep(.76,.965,nick.b)*smoothstep(.37,.77,pits.x);
  float score = smoothstep(.78,.975,scuff.x);
  float hammer = smoothstep(.61,.94,oxide.g);
  float chip = smoothstep(.65,.91,pits.b+hammer*.186);
  float flaw = max(chip,max(trench,score));
  vec2 slope = (.15+.19*hammer)*(oxide.rg-.5) + (.109+.53*chip)*(pits.ga-.5)
             + .085*(tooth.rb-.5) + vec2(.042,.155+.33*flaw)*(scuff.ag-.5);
  vec3 n = normalize(vNormal);
  vec3 T = normalize(vTangent);
  vec3 N = normalize(n + slope.x*T + slope.y*cross(T,n));
  vec3 eye = vec3(0.,0.,4.6)-vPos;
  vec3 V = normalize(eye);
  vec3 R = reflect(-V,N);
  float rim = pow(1.-clamp(dot(V,N),0.,1.),3.);
  float ao = (.15+.85*smoothstep(.0,.44,vMetal.y))*(.67+.33*smoothstep(-.97,.1,vMetal.z));
  float wear = clamp(.88+.24*(tooth.a-.5)-.31*hammer-.64*chip-.32*trench+.35*score,.1,1.4);
  float rough = .77 + .84*oxide.r + .41*flaw;
  vec3 steel = mix(vec3(.76,.87,1.),vec3(1.,.84,.73),smoothstep(.36,.85,oxide.a+.23*chip));
  float slide = .073*sin(.75*uClock)+.04*vPos.x;
  float key = R.z-.39*R.y+.014*R.x+slide;
  float edge = R.z+.69+slide;
  float band = R.x+.62*R.z+.17*R.y+.084*sin(.9*uClock);
  float sky = smoothstep(.08,.63,R.y);
  vec3 light = vec3(.08,.09,.115) * (.66+sky*.81);
  light += sky*vec3(.84,.91,1.)*(.58*strip(key,.144*rough)+.58*strip(key+.11,.025*rough)
         + .75*strip(edge,.081*rough)+.32*strip(edge-.117,.023*rough));
  light += vec3(1.,.94,.87)*(.59*strip(band,.064*rough)+.20*strip(band,.26)) * smoothstep(-.56,.48,R.z);
  light += vec3(.64,.78,1.)*strip(R.y+.79-.16*R.x,.067*rough)*.22;
  light += rim*vec3(.34,.46,.62)*(.38+sky);
  vec3 col = light*steel*wear*ao;
  col += .18*trench*strip(R.y-.35+.21*uHats,.35);

  float d = vMetal.x;
  float crust = 1. - smoothstep(.03,.35,d);
  float split = smoothstep(0.,.23,uOpen);
  float inside = smoothstep(-.7,.86,-vMetal.z);
  float fire = (.07+.28*inside+.68*strip(R.y+.54,.32)) * strip(d,.74);
  float bounced = (.14+.45*rim+.39*strip(R.x,.4))*strip(length(vPos),1.5);
  col += vec3(1.,.24,.023)*split*(fire+.56*bounced)*wear*ao;
  // Oxide scale breaks into a white-hot torn edge and dark islands.
  float crustNoise = .42*oxide.r+.34*pits.r+.24*tooth.g;
  float seam = 1.-smoothstep(.0,.067,d);
  float glow = max(0.,crust*(crustNoise*.95+.48*flaw)-.30)+seam*.32;
  vec4 plate = texture(uGrain,vFace*.015);
  vec4 ash = texture(uGrain,vFace*.107);
  vec3 facet = cross(dFdx(vPos),dFdy(vPos));
  float glint = dot(facet,vec3(-.54,.4,.74))/max(.000001,length(facet));
  float veins = smoothstep(.48,.93,plate.r+.24*ash.b);
  float lava = .34+.22*vRim+.42*veins+.19*glint+.31*(ash.x-.5);
  float slag = mix(glow,lava,smoothstep(.0,.046,vRim))*split;
  vec3 hot = vec3(1.93*slag,.76*slag*slag,.72*pow(max(0.,slag),5.));
  col = mix(col,col*.32,crust*split)+hot;
  col += vec3(.36,.065,.007)*seam*crustNoise*(1.-split);
  float focus = smoothstep(.83,2.59,abs(eye.z-4.6));
  pixel = vec4(col,focus);
}
