#version 300 es
precision highp float;
uniform highp sampler2D uPortrait, uCamera;
uniform vec4 uXf;
uniform vec2 uSize;
uniform float uTime, uLive, uSlider, uAngle, uOpen, uHeat, uBass;
out vec4 pixel;

void main() {
  vec2 uv = gl_FragCoord.xy/uSize;
  uv.y = 1.-uv.y;
  vec2 p = (uv-vec2(.5,0.))*uSize*941./uSize.y;
  vec2 q = p-vec2(0.,217.);
  q = mat2(1.,.006*sin(.7*uTime),-.006*sin(.7*uTime),1.)*q;
  q *= 1.-.019-.011*sin(2.2*uTime) + uOpen*(.108-.029*uBass);
  q += vec2(836.+(5.+7.*uOpen)*sin(1.46*uTime),216.+32.*uOpen+4.*cos(1.17*uTime));
  vec3 face = texture(uPortrait,q/vec2(1672.,941.)).rgb;
  if (uLive > 0.) {
    vec2 st = (uv-.5)*.94+vec2(.5,.565);
    vec3 film = textureLod(uCamera,st*uXf.xy+uXf.zw,0.).rgb;
    float luma = dot(film,vec3(.299,.587,.114));
    float value = smoothstep(.033,.85,pow(luma,.77));
    vec3 ruby = vec3(1.,.037,.024)*(.025+.98*value)
               + vec3(.03,.29,.12)*smoothstep(.58,.98,luma);
    face = mix(face,ruby,uLive);
  }

  // Light leaking through the gaps at the roots of the teeth. Only the
  // admitted drop adds energy to the fixed orange backlight.
  vec2 n = vec2(cos(uAngle),sin(uAngle));
  float d = -220.-dot(vec2(abs(p.x)-209.,p.y-uSlider-55.),n);
  float rim = exp2(-max(0.,d)*.04);
  float pool = exp2(-pow(abs(p.x)/130.,2.)-pow(abs(p.y-uSlider+132.)/52.,2.));
  vec3 orange = vec3(1.,.142,.017);
  pixel = vec4(face+orange*(rim*.66+pool*.26)*(1.+uHeat*.55),1.);
}
