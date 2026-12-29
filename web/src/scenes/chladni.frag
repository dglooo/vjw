#version 300 es
precision highp float;
in vec4 vSand;
in vec3 vLens;
out vec4 color;
void main() {
  vec2 p = 2.*gl_PointCoord-1.;
  vec2 q = abs(vec2(dot(p,vLens.xy),dot(p,vec2(-vLens.y,vLens.x))));
  float facet = max(max(q.x,q.y),dot(q,vec2(.82,.71)));
  float radial = length(p);
  float edge = mix(radial,facet,vSand.z);
  float width = clamp(1.2/vLens.z + .48*(1.-vSand.z),.12,.78);
  float alpha = vSand.y*(1.-smoothstep(1.-width,1.,edge));
  float rim = smoothstep(.22,.76,radial) - .43*p.y;
  float sun = vSand.x + (rim-.18)*vSand.z*.37;
  vec3 dye = vec3(.738,1.07,.002)*sun;
  dye.b += .21*smoothstep(1.21,1.48,sun);
  color = vec4(clamp(dye,0.,1.)*alpha,alpha);
}
