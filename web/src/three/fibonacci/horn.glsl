precision highp float;
precision highp int;
// ФИБОНАЧЧИ · the vortex as one function: a scale is a whole number on a golden-angle spiral, the funnel is where that number lies.
uniform vec4 uHorn; // radius of the throat, how densely the throat is packed, slope of the flare, 0 funnel .. 1 flower
uniform vec4 uCoil; // index: growth per scale, part of a step flown, angle, twist
uniform vec4 uArm;  // the lit arm: angle, winding, width, light
uniform vec4 uGlint; // two glints on the arms: where, how bright
uniform vec4 uRidge; // two ridges: where, how high
uniform vec4 uOpen; // the front of the drop, how far it bristles, how flat everything lies, light on all arms
uniform vec4 uSnap; // which arms stand up, how far, a slow breath, seconds since the drop
uniform float uDeep; // how far down the light reaches
uniform float uShift;
uniform vec3 uEye;
uniform mat3 uLook;
uniform vec2 uTan;
const float TAU = 6.2831853, N0 = 2300.; // N0: the number at radius 1
float ridge(float t) { // the kick: a swell in the porcelain itself; close to the lens it only rocks the blades
    vec2 d = (vec2(t)-uRidge.xz)/.5;
    return dot(exp(-d*d),uRidge.yw)*mix(.3,1.,smoothstep(.5,-1.1,t));
}
vec2 horn(float t) { // radius, height; the throat lies far below, the rim passes the lens
    float e = exp(min(t,2.4)), deep = uHorn.y*log(1.+.3*exp(-t));
    vec2 inside = vec2(uHorn.x+e,uHorn.z*e-deep);
    float push = ridge(t), d = (t-uOpen.x)/.7;
    push += 1.6*exp(-d*d)*step(uSnap.w,.6); // the front of the drop squeezes the wall as it runs
    inside *= vec2(1.-.15*push,1.);
    inside.y += .07*push*e;
    float c = exp(min(t,2.4)*.62);
    vec2 outside = vec2(.03+1.02*c/(1.+.1*c),.95-.62*c*c/(1.+.42*c));
    outside.y += .07*push*min(1.,c);
    return mix(inside,outside,uHorn.w);
}
vec4 lens(vec3 p) {
    vec3 c = (p-uEye)*uLook;
    return vec4(c.xy/uTan,c.z*1.0006-.03,c.z);
}
float lamp(float z) { return smoothstep(-.75,.5,z+1.6*uHorn.w+uDeep); }
float arm(float angle, float t, float ways) { // 1 on the lit spiral
    float d = angle/TAU-uArm.x-uArm.y*t;
    d = abs(fract(d*ways+.5)-.5)/ways;
    return exp(-d*d/(uArm.z*uArm.z));
}
