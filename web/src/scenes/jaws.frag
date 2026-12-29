#version 300 es
precision highp float;
in vec4 vMetal, vCut;
in float vSize;
out vec4 grain;

void main() {
  vec2 q = (gl_PointCoord-.5)*vec2(2.,-2.)*vCut.z;
  vec2 p = vec2(dot(q,vCut.xy),dot(q,vec2(-vCut.y,vCut.x))*vCut.w);
  vec2 a = abs(p);
  float d = max(max(.98*a.x,a.y),dot(a,vec2(.61,.83)));
  float coverage = 1.-smoothstep(-.57,.57,(d-1.)*vSize/(2.*vCut.z));
  float alpha = vMetal.a*coverage;

  // Distinct facets on each chip, including a narrow white reflection.
  float plane = q.y-.43*q.x+.21*p.y;
  float lobe = 1.-smoothstep(.07,.38,abs(plane-.36));
  float key = .53+.45*smoothstep(-.44,-.21,plane)+.45*lobe;
  float spec = smoothstep(1.04,1.85,vMetal.g)*lobe;
  vec3 rgb = min(vec3(1.),vMetal.rgb*key+vec3(.76*spec));
  grain = vec4(rgb*alpha,alpha);
}
