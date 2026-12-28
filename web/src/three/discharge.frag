precision highp float;
in vec2 vLocal;
flat in vec4 vChannel;
out vec4 color;

// Rounded segments, MAX blended. Even a dense junction has one hot core.
void main() {
  float d = length(vLocal - vec2(clamp(vLocal.x,0.,vChannel.x),0.));
  float r = vChannel.y, q = vChannel.z;
  float core = smoothstep(.25,.61,q) * clamp(.69+.67*r-d,0.,1.);
  float cyan = smoothstep(.168,.58,q) * clamp(.69+r-d,0.,1.);
  float blue = smoothstep(.025,.239,q) * clamp(.81+r-d,0.,1.);
  float corona = clamp((1.85+r-d)*.46,0.,1.);
  color = vec4(core, cyan, blue*(.81+.19*corona)+.14*corona*corona*q, vChannel.w*cyan);
}
