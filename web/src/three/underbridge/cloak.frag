precision highp float;
uniform vec3 cameraPosition;
uniform sampler2D uNoise;
uniform float uMirror, uClock, uFog;
in vec3 vP, vN, vLocal;
flat in float vPart, vCentre;
out vec4 frag;

void main() {
  if (uMirror>.5) {
    frag = vec4(1.-vCentre,vCentre,0.,1.);
    return;
  }
  vec3 eye = normalize(cameraPosition-vP), n = normalize(vN);
  if (dot(n,eye)<0.) n = -n;
  vec2 uv = vLocal.xy+vLocal.z*vec2(.37,.21);
  vec3 thread = texture(uNoise,uv*vec2(2.9,1.24)).rbg;
  vec3 wet = texture(uNoise,uv*vec2(.53,.224)+.006*thread.xy).rgb;
  vec3 cloth = texture(uNoise,uv*vec2(.062,.041)).rgb;
  float h = .41*thread.x+.33*wet.x+.26*cloth.x;
  float facing = clamp(dot(eye,n),0.,1.);
  float rim = pow(1.-facing,3.4);
  vec3 sky = normalize(vec3(.81,.74,-.54));
  vec3 amber = normalize(vec3(.86,-.24,-.43));
  vec3 rough = normalize(n+.39*(thread-.5)+.42*(wet-.5));
  float blue = max(0.,dot(sky,rough)), fire = max(0.,dot(amber,n));
  float sheen = pow(max(0.,dot(rough,normalize(eye+sky))),19.);
  float glint = pow(max(0.,dot(rough,normalize(eye+amber))),32.);
  float dew = smoothstep(.42,.87,h);
  float wrap = smoothstep(-.03,.12,vLocal.x);
  float cowl = smoothstep(1.48,1.76,vLocal.y);
  float shade = .55+.45*smoothstep(-.15,.14,vLocal.z);
  vec3 moon = vec3(.49,.7,.8), lamp = vec3(1.,.45,.143);
  vec3 c = vec3(.004,.009,.011)+moon*(.006+.026*h)*shade;
  c += moon*(blue*(.048+.15*dew)+.24*sheen*dew+rim*(.041+.18*blue));
  float bounce = fire*(.054+.073*cloth.y+.19*rim)+.31*glint*dew;
  c += lamp*wrap*(1.-.47*cowl)*bounce*smoothstep(.36,.74,vLocal.y);
  if (vPart>=5.) {
    // The hood hides the eyes. Reserve just a sliver of light for the ridge of the nose.
    float nose = smoothstep(.179,.199,vLocal.z);
    c = moon*(.009 + .033*nose*blue + .021*h*rim);
  }
  float mist = texture(uNoise,vP.xy*vec2(.00009,.00026)+vec2(-.009*uClock,0.)).r;
  c += moon*uFog*.113*mist*(1.-smoothstep(-92.,9.,vP.y));
  frag = vec4(c,1.);
}
