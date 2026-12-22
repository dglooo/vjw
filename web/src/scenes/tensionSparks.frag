#version 300 es
precision highp float;
precision highp int;
uniform int uPass;
in vec4 vSpark;
out vec4 pixel;

void main() {
  vec3 col;
  if (uPass == 0) {
    vec2 q = gl_PointCoord*2.-1.;
    col = vec3(.46,.57,.72)*exp(-4.*dot(q,q))*vSpark.z;
  } else if (uPass == 2) {
    float d = dot(vSpark.xy,vSpark.xy);
    col = vec3(1.,.28,.029)*vSpark.z*(.29*exp(-22.*d)+.072*exp(-5.*d));
  } else if (vSpark.w < 0.) {
    vec2 p = vSpark.xy;
    float rim = max(abs(p.x),abs(2.*p.y-1.));
    float crust = sin(8.*p.x+4.*p.y)*sin(17.*p.y+5.*vSpark.w);
    float temp = .37+.2*crust+.76*smoothstep(.43,.97,rim);
    col = vec3(1.94*temp,.64*temp*temp,.18*pow(temp,4.))*vSpark.z;
  } else {
    float x = vSpark.x, t = vSpark.y;
    float ragged = smoothstep(.18,.35,fract(2.48*t+vSpark.w*37.));
    float core = exp(-7.5*x*x);
    float ember = vSpark.z*(1.-t*t)*mix(1.,.22+.78*ragged,step(.77,vSpark.w));
    col = vec3(1.,.17,.009)*exp(-2.8*x*x)*ember*1.35;
    col += vec3(1.,.51,.128)*core*ember*(1.-.7*t);
    col += vec3(.27,.43,.62)*core*ember*ember*(1.-t);
  }
  pixel = vec4(col,0.);
}
