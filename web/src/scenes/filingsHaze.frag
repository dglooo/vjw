uniform sampler2D uNoise;
out vec4 pixel;

void main() {
  vec2 p = (gl_FragCoord.xy/uRes*2.-1.)*vec2(halfWidth(),tall/fit());
  p.y += level;
  vec4 a = texture(uNoise,p*.0042+vec2(.0016,-.0023)*uClock), b = texture(uNoise,p*.0093-vec2(.002,.0031)*uClock);
  float smoke = .55+.5*a.x+.4*b.y;
  // Backlight: a cold lamp behind the wrist, wide and low before the drop.
  float up = uPower*smoothstep(0.,.5,uOpen);
  vec2 q = (p-vec2(0.,mix(-.25,1.45,up)))/vec2(mix(3.4,1.95,up),mix(1.4,1.85,up));
  float halo = exp(-1.5*dot(q,q));
  vec3 col = vec3(.058,.071,.094)*halo*(.55+.85*up)*smoke;
  col += vec3(.0012,.0016,.0024)*(.4+smoke);
  pixel = vec4(col,1.);
}
