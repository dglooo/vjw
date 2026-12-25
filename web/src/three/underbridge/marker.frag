precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
in vec3 vP, vCloth;
out vec4 frag;
void main() {
  vec3 n = normalize(cross(dFdx(vP),dFdy(vP)));
  vec3 eye = normalize(cameraPosition-vP);
  float rim = pow(max(0.,1.-abs(dot(n,eye))),3.);
  vec3 sun = normalize(vec3(-.68,.77,-.32));
  vec2 grain = texture(uNoise,vP.xy*.47).rg;
  vec3 rough = normalize(n+.32*(grain.xyx-.5));
  float key = max(0.,dot(rough,sun));
  float wet = pow(max(0.,dot(rough,normalize(sun+eye))),11.);
  vec3 cold = vec3(.66,.83,.94);
  vec3 c;
  if (vCloth.x<.5) {
    float bark = texture(uNoise,vP.xy*vec2(.139,.052)).y;
    float lichen = smoothstep(.51,.93,bark*.64+grain.y*.36);
    float edge = smoothstep(.43,.97,-sin(vCloth.y));
    c = mix(vec3(.113,.084,.057),vec3(.289,.281,.181),lichen)*(.33+key+.32*edge);
    c += cold*(key*rim*.68+wet*.84+.47*edge)*(bark+.1)*grain.x;
  } else {
    float hem = abs(2.*vCloth.y-1.);
    float edge = vCloth.x>1.5 ? smoothstep(.88,1.,hem) : .07;
    float fibre = .6+.7*grain.x+grain.y*.2;
    vec3 red = vec3(.31,.054,.077);
    c = red*fibre*(.39+key+.36*edge);
    c += vec3(.51,.22,.21)*(.27*wet+.24*key*rim)*fibre;
    c += cold*(rim*.068+.106*wet*grain.y);
  }
  frag = vec4(c,1.);
}
