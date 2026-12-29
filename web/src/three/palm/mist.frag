uniform float uClock,uRise;
in vec2 vUv;
out vec4 color;

float band(float y,float halfWidth) {
    float a=y/halfWidth;
    return exp2(-a*a);
}

void main() {
#ifdef NEAR
    float ceiling=389.+179.*uRise;
#else
    float ceiling=242.;
#endif
    if(vUv.y<ceiling) discard;
    vec2 drift=vec2(.26*uClock,.014*uClock);
    float low=cloud(vUv*vec2(.0042,.009)-drift);
    float high=cloud(vUv*vec2(.018,.029)+drift*.82);
    float vapor=.67*low+.33*high;
    float y=vUv.y+156.*(low-.5)+58.*(high-.5);
    float x=vUv.x;
    float moon=.49+.54*band(x-381.,548.);
#ifdef NEAR
    float veil=smoothstep(556.+204.*uRise,837.+187.*uRise,y);
    float wisp=band(y-725.-40.*sin(.007*x),139.)*(1.-uRise);
    float weight=max(veil,.98*wisp)*(1.-.59*smoothstep(910.,1572.,x));
#else
    float ridge=band(y-438.-19.*sin(.004*x),28.)+band(y-542.,29.)*.27;
    float weight=.73*ridge+smoothstep(488.,757.,y)*1.12;
    moon+=.36*band(y-673.,95.);
#endif
    vec3 c=vec3(.161,.328,.537)*moon*(.34+.92*vapor+.3*(high-.5));
    float edge=smoothstep(ceiling,ceiling+139.,vUv.y);
    color=vec4(c,edge*min(1.,weight*(.51+.74*vapor)));
}
