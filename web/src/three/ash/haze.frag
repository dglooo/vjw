// The smoke between the trunks, and the light that comes round them. Out: silver, ember, signed blur, 1/z.
precision highp float;
uniform sampler2D uWood;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform vec3 uFocus; // distance, aperture, largest radius
uniform float uBeam, uLean, uLow;
out vec4 frag;
// Smoke without an end, with the light somewhere behind it. Nothing in it has an outline. It moves with the clock of the wood.
float smoke(vec3 d) {
    float side = dot(d,uKey), wide = max(0.,.5+.5*side), zoom = sqrt(uBeam/7.);
    vec2 round_ = vec2(atan(d.x,-d.z)*2.1+uLean*(d.y+.4),d.y*3.1), flat_ = d.xz/(.3+abs(d.y))*2.4;
    vec2 q = mix(round_,flat_,smoothstep(.5,.8,abs(d.y)))*zoom+vec2(21.,43.);
    vec4 bank = noiseAt(q+vec2(.02,-.07)*uAge), wisp = noiseAt(q*vec2(2.7,2.1)+1.7*bank.rg+vec2(-.05,-.13)*uAge), fine = noiseAt(q*vec2(7.3,5.1)+2.1*wisp.gb+vec2(.04,-.2)*uAge);
    float cloud = .5*bank.b+.33*wisp.r+.17*fine.g, up = d.y-uKey.y, core = pow(max(side,0.),uBeam);
    float level = exp2(-(up > 0. ? .28 : .8)*uBeam*up*up*(1.-uKey.y*uKey.y));
    return uGlow*level*(.025+.2*pow(wide,1.+.3*uBeam)+.95*core)*(.1+2.1*smoothstep(.26,.8,cloud)*cloud);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, span = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec4 wood = textureLod(uWood,uv,0.);
    vec3 d = normalize(transpose(mat3(viewMatrix))*vec3((2.*uv-1.+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/span,-1.)), k = mat3(viewMatrix)*uKey;
    float z = 1./max(wood.b,.0025), veil = 1.-through(z);
    // The light bends round the trunks from the brightest bank towards the lens.
    float shaft = 0., power = smoothstep(.1,.45,-k.z);
    if (power > 0.) {
        vec2 source = clamp(.5+.5*span*k.xy/max(.05,-k.z),vec2(-.6),vec2(1.6));
        float seed = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        for (int i=0; i<14; i++) shaft += step(textureLod(uWood,mix(uv,source,(float(i)+seed)*.055),0.).b,.03);
        shaft /= 14.;
    }
    vec4 low = noiseAt(vec2(atan(d.x,-d.z)*4.-.06*uAge,d.y*11.+.05*uAge)+3.);
    float mist = uLow*exp(-8.*abs(d.y+.03))*low.r*low.r*(1.-exp(-.035*z));
    float silver = wood.r+veil*smoke(d)*(.72+.75*shaft*power)+(1.-veil)*uGlow*(.05*shaft*power*(1.-exp(-.12*z))+.12*mist);
    // A covered edge pixel averages two depths. Keep the sharper of its neighbours.
    vec2 e = 1./uRes;
    float radius = 1.-uFocus.x*wood.b;
    for (int i=0; i<4; i++) {
        float near = 1.-uFocus.x*textureLod(uWood,uv+(i<2 ? vec2(e.x,0.) : vec2(0.,e.y))*(i%2==0 ? 1. : -1.),0.).b;
        if (abs(near) < abs(radius)) radius = near;
    }
    frag = vec4(silver,wood.g,clamp(-uFocus.y*radius,-uFocus.z,uFocus.z),wood.b);
}
