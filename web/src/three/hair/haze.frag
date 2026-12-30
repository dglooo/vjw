// Red fog between the locks, the light in it, and all of that again in the black water. Out: red, cold, signed blur, 1/z.
precision highp float;
uniform sampler2D uWood;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform vec2 uRes;
uniform vec3 uFocus; // distance, aperture, largest radius
uniform vec2 uFog; // how narrow the light is, how much of it hangs everywhere
out vec4 frag;
// Fog without an end, with the light somewhere in it. Nothing in it has an outline.
float fog(vec3 d) {
    float side = dot(d,uKey), wide = max(0.,.5+.5*side), zoom = sqrt(uFog.x/7.);
    vec2 round_ = vec2(atan(d.x,-d.z)*2.1,d.y*3.1), flat_ = d.xz/(.3+abs(d.y))*2.4;
    vec2 q = mix(round_,flat_,smoothstep(.5,.8,abs(d.y)))*zoom+vec2(21.,43.);
    vec4 bank = noiseAt(q+vec2(.02,-.05)*uAge), wisp = noiseAt(q*vec2(2.7,2.1)+1.7*bank.rg+vec2(-.05,-.09)*uAge);
    float cloud = .62*bank.b+.38*wisp.r, core = pow(max(side,0.),uFog.x);
    return (uFog.y+.1*pow(wide,1.+.3*uFog.x)+1.1*core)*(.42+1.1*smoothstep(.15,.9,cloud)*cloud);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, span = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec4 wood = textureLod(uWood,uv,0.);
    vec3 d = normalize(transpose(mat3(viewMatrix))*vec3((2.*uv-1.+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/span,-1.)), k = mat3(viewMatrix)*uKey;
    float z = 1./max(wood.b,.0025), keep = 1., before = 0., dry = 1., deep = z, ahead = -(viewMatrix*vec4(d,0.)).z;
    if (d.y < -.0004) {
        // Below the horizon there is only what the water gives back.
        float far = -cameraPosition.y/d.y;
        if (far*ahead < z) {
            deep = far*ahead;
            dry = through(deep);
            before = (1.-dry)*fog(d); // this side of the water
            vec3 n = normalize(vec3(ripple(cameraPosition.xz+d.xz*far)/(1.+.05*far*uSwell.y),1.)).xzy;
            float face = max(0.,-dot(d,n));
            d = reflect(d,n);
            d.y = abs(d.y);
            keep = .03+.97*pow(1.-face,4.);
        }
    }
    float veil = dry-through(z), shaft = 0., power = smoothstep(.1,.45,-k.z);
    // The light bends round the locks towards the lens.
    if (power > 0.) {
        vec2 source = clamp(.5+.5*span*k.xy/max(.05,-k.z),vec2(-.6),vec2(1.6));
        float seed = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        for (int i=0; i<14; i++) shaft += step(textureLod(uWood,mix(uv,source,(float(i)+seed)*.055),0.).b,.03);
        shaft /= 14.;
    }
    float low = noiseAt(vec2(atan(d.x,-d.z)*4.-.05*uAge,d.y*11.+.04*uAge)+3.).r, mist = .5*exp(-9.*abs(d.y))*low*low*(1.-exp(-.03*z));
    float lit = .72+.75*shaft*power, red = before*lit+keep*(wood.r+veil*fog(d)*lit)+through(deep)*(.045*shaft*power*(1.-exp(-.12*deep))+.1*mist);
    // A covered edge pixel averages two depths. Keep the sharper of its neighbours.
    vec2 e = 1./uRes;
    float radius = 1.-uFocus.x*wood.b;
    for (int i=0; i<4; i++) {
        float near = 1.-uFocus.x*textureLod(uWood,uv+(i<2 ? vec2(e.x,0.) : vec2(0.,e.y))*(i%2==0 ? 1. : -1.),0.).b;
        if (abs(near) < abs(radius)) radius = near;
    }
    frag = vec4(red,keep*wood.g,clamp(-uFocus.y*radius,-uFocus.z,uFocus.z),wood.b);
}
