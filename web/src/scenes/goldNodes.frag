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
  float key = clamp(.64*z+side+.26*grain,0.,1.);
  vec2 offset = xy + vec2(.21,.31) + vec2(c,s)*.21;
  float shine = exp(-dot(offset,offset)*(4.2 + 8.*grain));
  float glaze = smoothstep(.87,1.,key) * (.12+.39*grain);
  vec3 metal = vec3(.21,.073,.024) + vec3(.84,.52,.25)*key;
  metal += vec3(1.18,1.07,.87)*(shine + glaze);
  float coc = clamp(soft/(vChip.x+.16),.0,1.);
  metal = mix(metal,vec3(.86,.44,.17)+.32*shine,.63*coc*coc);
  float opacity = alpha * clamp(1.13-.49*coc + .25*vFacet.z,.3,1.);
  pixel = vec4(opacity*vFacet.x*metal,opacity*.9);
}
