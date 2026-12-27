#version 300 es
precision highp float;
in vec4 vChip;
in vec3 vFacet;
out vec4 pixel;

void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float s = sin(vFacet.y), c = cos(vFacet.y);
  vec2 facet = mat2(c,s,-s,c)*p;
  facet.x *= vChip.z;
  vec2 q = abs(facet);
  float r = max(max(q.x,q.y),.72*q.x+.81*q.y);
  float soft = vChip.y;
  float alpha = 1.-smoothstep(vChip.x-.52*soft,vChip.x+.57*soft,r);

  // Rounded, chipped brass. Key from upper left, copper on the unlit face.
  vec2 xy = p/max(.02,vChip.x);
  float z = sqrt(max(0.,1.-dot(xy,xy)));
  float side = dot(xy,vec2(-.48,-.68));
  float grain = vChip.w;
  float key = clamp(.60*z+side+.20*grain,0.,1.);
  vec2 offset = xy + vec2(.24,.32) + vec2(c,s)*.21;
  float shine = exp(-dot(offset,offset)*(5.9 + 10.*grain));
  float glaze = smoothstep(.87,1.,key) * (.12+.39*grain);
  vec3 metal = vec3(.16,.059,.025) + vec3(.85,.58,.32)*key*(.5+.5*key);
  metal += vec3(1.,1.04,.90)*(shine + glaze);
  float coc = clamp(soft/(vChip.x+.16),.0,1.);
  float front = smoothstep(.055,.48,vFacet.z);
  metal = mix(metal,vec3(.88,.56,.30)+.29*shine,.49*coc*coc);
  metal *= mix(1.,.44+.24*grain,front);
  float opacity = alpha * clamp(1.15-.46*coc - .21*front*coc,.35,1.);
  pixel = vec4(opacity*vFacet.x*metal,opacity*.9);
}
