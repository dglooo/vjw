precision highp float;
in vec4 vWood;
out vec4 surface;
void main() {
  float dew = vWood.y;
#ifdef CLOSE
  surface = vec4(.012 + .79 * dew, 0., 0., 1.);
#else
  // Keep the actual distance and the neighbouring ridge top at every visible needle.
  dew *= 1.+1.67*(1.-smoothstep(20.,68.,vWood.w));
  float light = vWood.x * .089 + (.091+.84*dew)*dew;
  surface = vec4(.009 + light, vWood.z, vWood.w/500., 1.);
#endif
}
