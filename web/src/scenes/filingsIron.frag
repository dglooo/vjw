in vec3 vPos, vNormal, vLocal;
flat in int vMetal;
uniform sampler2D uNoise;
out vec4 pixel;

vec4 grit(vec2 p) {
  vec2 f = fract(p);
  return texture(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.);
}
void main() {
  vec3 see = normalize(vec3(0.,level,eye)-vPos), n = normalize(vNormal), l = vLocal;
  if (vMetal == 4) {
    float dirt = grit(l.xy*7.).x*grit(l.xy*2.3+9.).y;
    pixel = vec4(vec3(.105,.150,.215)*(.14+1.6*dirt)*exp(.09*vPos.z),1.);
    return;
  }
  // Unroll the turned faces so rust and scratches run around the rim.
  vec2 q = abs(n.y) > .7 ? vec2(atan(l.x,l.z)*1.4,length(l.xz)*2.2) : vMetal < 3 ? vec2(atan(l.x,l.z)*2.9,l.y) : vec2(l.x+l.z,l.y);
  vec4 a = grit(q*2.1), b = grit(q*8.+a.xy), c = grit(q*vec2(21.,23.)+b.zw), fine = grit(q*vec2(52.,55.));
  float worn = .20*b.x+.42*c.y+.38*fine.z+.55*(a.x-.5);
  float rust = smoothstep(.52,.72,worn);
  vec3 bent = normalize(n+.075*(vec3(b.z,c.x,c.w)-.5)+.06*(fine.xyw-.5));
  vec3 bounce = reflect(-see,bent);
  vec3 lamp = normalize(vec3(-.25,.42,.87));
  float face = max(dot(bent,lamp),0.), shine = pow(max(dot(bounce,lamp),0.),9.);
  float edge = pow(clamp(1.-dot(n,see),0.,1.),3.);
  if (vMetal == 3 || vMetal == 5) {
    float fog = 1.35*exp(.19*(vPos.z+3.))*smoothstep(-11.6,-6.,vPos.z);
    float side = pow(max(dot(bent,normalize(vec3(-sign(vPos.x),.35,.42))),0.),2.);
    vec3 base = vMetal == 5 ? vec3(.120,.068,.010) : mix(vec3(.050,.062,.080),vec3(.050,.030,.018),rust);
    pixel = vec4(base*(.06+.9*side*(.45+.8*b.x)+.55*edge*side)*fog*(.55+.45*uPower)
      *smoothstep(-2.2,.4,vPos.y),1.);
    return;
  }
  vec3 col;
  float shade = 1.;
  if (vMetal == 1) {
    // Eight turns of wire on every core.
    float turn = fract((l.y-.22)*8./.28), w = 2.*turn-1.;
    vec3 wire = normalize(vec3(n.x,1.15*w,n.z));
    float glow = pow(max(dot(reflect(-see,wire),normalize(vec3(-.12,.55,.83))),0.),7.);
    shade = smoothstep(.50,.40,l.y)*smoothstep(1.15,.75,abs(w));
    col = vec3(.60,.19,.075)*(.03+.34*max(wire.z,0.)*max(wire.z,0.))+vec3(1.,.56,.34)*glow*1.25;
    col *= shade*(.55+.45*uPower);
    col += vec3(1.,.16,.02)*uPower*(.018+.05*uSwell)*shade;
  } else {
    // Worn plate: rust eats it in patches, every turned edge is rubbed bright.
    vec3 steel = vec3(.165,.168,.172)*(.62+.55*c.w+.35*fine.x);
    vec3 oxide = vec3(.070,.030,.014)*(.30+1.6*fine.y*b.y);
    if (vMetal == 2) steel *= vec3(.72,.62,.55);
    vec3 base = mix(steel,oxide,rust*.92);
    // The coil gap and the underside sit in the magnet's own shadow.
    float under = smoothstep(-.35,-.85,n.y), rim = length(l.xz);
    shade = vMetal == 0 ? mix(1.,.30+.16*uPower,under) : .9;
    if (vMetal == 0 && l.y > .21 && l.y < .52) shade *= .35;
    col = base*(.05+1.05*face)*shade;
    float box = smoothstep(.80,.97,dot(bounce,normalize(vec3(.34,.40,.85))))+.6*smoothstep(.90,.99,dot(bounce,normalize(vec3(-.62,.30,.72))));
    col += vec3(.86,.91,1.)*(.55*shine+.80*box)*(1.-.90*rust)*(.40+.75*fine.x*c.w+.45*b.w)*shade;
    if (vMetal == 0 && rim > 2.8) {
      vec4 lip = exp(-abs(l.y-vec4(.200,.512,.592,.812))/.011);
      col += vec3(.80,.88,1.)*dot(lip,vec4(.5,.8,.5,.9))*smoothstep(.30,.70,.55*b.w+.45*c.w)*(.10+.75*face)*(1.-.5*rust);
    }
    col += vec3(.62,.75,1.)*edge*(.05+.20*uPower)*(1.-.6*rust)*(vMetal == 0 ? step(-.5,n.y) : 1.);
    // Light spilled by the rim lamps and the beam rolls over the underside. The core is a dark well.
    col += under*base*(vec3(.66,.64,.62)*exp(-sq((rim-2.45)/.62))*uPower+vec3(.02,.035,.0));
    col *= mix(1.,smoothstep(1.2,2.2,rim),under);
  }
  pixel = vec4(col,1.);
}
