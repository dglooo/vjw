#version 300 es
precision highp float;
in vec4 vLight, vGrain;
in float vSize;
out vec4 grain;

void main() {
  vec2 q = (gl_PointCoord-.5)*vec2(vSize,-vSize);
  float radius = vGrain.z, tail = vGrain.w;
  float along = dot(q,vGrain.xy);
  float t = clamp((tail-along)/(2.*tail+1.),0.,1.);
  radius *= 1.-.74*t;
  float d = length(q-vGrain.xy*clamp(along,-tail,tail));
  float core = 1.-smoothstep(radius-.65,radius+.65,d);
  float falloff = 1.-smoothstep(0.,radius*1.64+.75,d);
  float head = smoothstep(.0,3.,tail)*(1.-smoothstep(.0,.37,t));
  float a = vLight.a*(1.-.85*t)*(.91*core+.42*falloff+.49*head*core);
  grain = vec4((vLight.rgb+.23*head)*a,min(1.,.69*a));
}
