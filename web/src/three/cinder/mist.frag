// Cold grey mist between the trunks, and the dark between the flakes. Out: silver, ember, signed blur, 1/z.
precision highp float;
uniform sampler2D uWood;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform vec3 uFocus;
uniform float uBank, uLow, uCave, uWall, uSpread;
out vec4 frag;
float mist(vec3 d) {
    float side = max(0.,.5+.5*dot(d,uKey)), up = d.y;
    vec2 q = vec2(atan(d.x,-d.z)*1.7,up*2.3)+vec2(21.,43.);
    vec4 bank = noiseAt(q+vec2(.02,-.03)*uAge), wisp = noiseAt(q*vec2(2.7,3.1)+1.2*bank.rg+vec2(-.04,-.05)*uAge), fine = noiseAt(q*vec2(6.3,8.1)+1.6*wisp.gb+vec2(.03,-.07)*uAge);
    float cloud = .5*bank.b+.33*wisp.r+.17*fine.g;
    return uGlow*uBank*(.05+.3*pow(side,5.)+.12*side*side)*(.35+1.3*cloud)*smoothstep(-.45,.3,up+.12*(wisp.g-.5));
}
// On the torn side the storm is a wall of smoke: long folds, lit from above, that run with the wind.
vec2 wall(vec3 d) {
    float a = atan(d.x*uTorn.x,-d.z), side = max(smoothstep(-.17,.2,a+.2*d.y),.5*uSpread);
    vec2 q = vec2(a*1.1-.1*uAge,d.y*1.7+a*.35)+31.;
    vec4 wide = noiseAt(q), roll = noiseAt(q*vec2(1.7,2.1)+1.6*wide.rg-vec2(.08,0.)*uAge);
    vec2 s = q*vec2(2.6,3.4)+2.2*roll.gb+.8*wide.br-vec2(.16,0.)*uAge;
    vec4 curl = noiseAt(s), above = noiseAt(s+vec2(.07,.4)), fine = noiseAt(s*2.3+2.1*curl.rg-vec2(.3,0.)*uAge);
    float lit = clamp(.42+.95*(curl.r-above.r)+.3*(fine.r-.5)+.25*(wide.a-.5),0.,1.), body = smoothstep(.34,.72,.45*roll.b+.35*curl.b+.2*wide.r);
    // Its edge is torn, its depth is closed: no trunk shows through.
    return vec2(smoothstep(.05,.7,1.3*side-.45*(1.-body)*(1.-side)),uGlow*(.012+.1*lit*lit*body)*smoothstep(-.7,.3,d.y));
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, span = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec4 wood = textureLod(uWood,uv,0.);
    vec3 d = normalize(transpose(mat3(viewMatrix))*vec3((2.*uv-1.+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/span,-1.));
    float z = 1./max(wood.b,.0025), veil = 1.-through(z);
    // What lies deeper than its neighbours lies in the dark, most of all under the sheet above it.
    float cave = 0., reach = .5*span.y*uRes.y*wood.b*uStand.z;
    if (uCave > 0. && reach > 60.) for (int i=0; i<14; i++) {
        float a = float(i)*2.39996, r = reach*(i<5 ? .009 : .026)*(.75+.5*fract(float(i)*.618));
        vec2 q = uv+(r*vec2(cos(a),sin(a))+vec2(-.2*uTorn.x,.8)*r)/uRes;
        float gap = (textureLod(uWood,q,max(0.,log2(r)-1.6)).b-wood.b)*z*z/uStand.z;
        cave += smoothstep(.0015,.013,gap)*smoothstep(.2,.06,gap);
    }
    float shade = 1.-uCave*smoothstep(.0,.8,cave/14.);
    vec4 low = noiseAt(vec2(atan(d.x,-d.z)*4.-.06*uAge,d.y*11.+.05*uAge)+3.);
    float floor_ = uLow*exp(-9.*abs(d.y+.05))*(.3+low.r)*(1.-exp(-.05*z));
    vec2 storm = uWall > 0. ? wall(d)*vec2(uWall*smoothstep(1.2*uFocus.x,1.7*uFocus.x,z),1.) : vec2(0.);
    float silver = mix(wood.r*shade*shade+veil*mist(d)+(1.-veil)*uGlow*.12*floor_,storm.y,storm.x);
    vec2 e = 2./uRes;
    // A covered edge pixel averages two depths: it takes the sharper side. The mean of a near flake and the far mist would pass for sharp.
    float low_ = 1.-uFocus.x*wood.b, high = low_;
    for (int i=0; i<4; i++) {
        float next = 1.-uFocus.x*textureLod(uWood,uv+(i<2 ? vec2(e.x,0.) : vec2(0.,e.y))*(i%2==0 ? 1. : -1.),0.).b;
        low_ = min(low_,next);
        high = max(high,next);
    }
    float blur = clamp(-uFocus.y*(abs(low_) < abs(high) ? low_ : high),-uFocus.z,uFocus.z);
    // An ember that the mist and the blur would thin to a brown stain does not show. What marks burnt paper (flake.frag) stays.
    float mark = min(wood.g,.07*wood.r), glow = textureLod(uWood,uv,log2(1.+2.*abs(blur))).g;
    frag = vec4(silver,(mark+(wood.g-mark)*smoothstep(.06,.2,glow/(glow+silver+.001)))*(1.-.8*storm.x),blur,wood.b);
}
