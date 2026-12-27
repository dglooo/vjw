#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 color;

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  float lod = log2(uRes.y/940.);
  vec3 line = textureLod(uImage,uv,0.).rgb;
  vec3 edge = textureLod(uImage,uv,lod+1.83).rgb;
  vec3 glow = textureLod(uImage,uv,lod+3.79).rgb;
  vec3 air = textureLod(uImage,uv,lod+5.32).rgb;
  float halo = textureLod(uImage,uv,lod+6.42).r;
  // Keep the violet ends dry. Scatter cyan only from hot channels.
  vec3 c = vec3(.98,.36,.06)*line.r + vec3(.03,.67,.30)*line.g + vec3(.099,.10,1.18)*line.b;
  c += vec3(.087,.33,1.13)*(edge.g+.54*edge.b);
  c += vec3(.04,.16,1.07)*(.71*glow.b+.72*air.g+1.34*halo);
  c += vec3(.24,.68,.91)*(.79*glow.r+.71*air.r);
  color = vec4(min(c,.82)+.18*(1.-exp(-max(c-.82,vec3(0.))/.18)),1.);
}
