precision highp float;
uniform sampler2D uForest;
in vec4 vWater;
out vec4 frag;
void main() {
  vec2 screen=gl_FragCoord.xy/vec2(textureSize(uForest,0));
  vec3 through=texture(uForest,screen+.061*vWater.xy).rgb;
  float edge=pow(abs(vWater.x),4.);
  float flash=exp2(-13.*abs(vWater.x+.48));
  float ridge=exp2(-24.*abs(vWater.x-.27-.28*vWater.w));
  vec3 silver=vec3(.77,.91,1.)*(.81*edge+.62*flash+.43*ridge);
  frag=vec4(vec3(.018,.102,.227)+.67*through+silver,1.);
}
