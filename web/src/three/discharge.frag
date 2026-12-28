precision highp float;
in vec2 vLocal;
flat in vec4 vChannel;
out vec4 color;

// Rounded segments, MAX blended. Even a dense junction has one hot core.
void main() {
  float d = length(vLocal - vec2(clamp(vLocal.x,0.,vChannel.x),0.));
  float r = vChannel.y, q = vChannel.z;
  float core = smoothstep(.31,.604,q) * clamp(.64+.88*r-d,0.,1.);
  float cyan = smoothstep(.19,.60,q) * clamp(.69+r-d,0.,1.);
  float blue = smoothstep(.018,.302,q) * clamp(.79+r-d,0.,1.);
  float corona = clamp((1.85+r-d)*.46,0.,1.);
  color = vec4(core, cyan, blue*(.81+.19*corona)+.14*corona*corona*q, vChannel.w*cyan);
}
