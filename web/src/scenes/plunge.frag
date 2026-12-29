#version 300 es
precision highp float;

in vec4 vLight, vGrain;
in float vSize;
out vec4 grain;

void main() {
  vec2 q = (gl_PointCoord-.5)*vec2(vSize,-vSize);
  float along = dot(q,vGrain.xy);
  float tail = vGrain.w;
  float t = clamp((tail-along)/(2.*tail+1.),0.,1.);
  float radius = vGrain.z*(1.-.51*t);
  float d = length(q-vGrain.xy*clamp(along,-tail,tail));
  float blur = .62+.29*radius;
  float head = 1.-smoothstep(radius-blur,radius+blur,d);
  float halo = 1.-smoothstep(.0,radius*1.63+.79,d);
  float a = vLight.a*(1.-.69*t)*(.88*head+.43*halo);
  grain = vec4(vLight.rgb*a,min(1.,.66*a));
}
