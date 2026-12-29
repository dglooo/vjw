uniform float uLevels[19],uFraction;
float release(float age) {
    float t=min(16.9,10.*age-uFraction);
    if(t<0.) return mix(uLevels[0],uLevels[1],10.*age/max(.00001,uFraction));
    int i=1+int(t);
    return mix(uLevels[i],uLevels[i+1],fract(t));
}

vec3 pour(vec3 origin,float finger,float age) {
    vec3 src=vec3((origin.xy-vec2(836.,470.5))*vec2(1.,-1.)*(1.-origin.z/2600.),origin.z);
    float height=release(age);
    vec3 water=liftAt(src,vec3(finger,1.,1.),height);
    float launch=(height-release(age+.1))*1820.;
    return water+vec3(-14.*age,(.76*launch-42.-393.*age)*age,38.*age);
}

// Distinct origins tuck under each curled lip, from little finger to forefinger.
const vec4 vents[10]=vec4[10](
    vec4(256.,279.,99.,1.),vec4(282.,298.,112.,1.),vec4(293.,304.,115.,1.),
    vec4(349.,211.,-38.,2.),vec4(389.,272.,-24.,2.),
    vec4(460.,153.,-191.,3.),vec4(487.,179.,-186.,3.),
    vec4(645.,125.,-344.,4.),vec4(447.,452.,127.,0.),vec4(681.,449.,154.,0.));
