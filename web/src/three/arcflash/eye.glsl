uniform vec3 uEyeAt;
uniform mat3 uLook; // right, up, ahead
uniform vec2 uTan, uFocus; // half the picture; distance in focus, size of the blur in pixels
vec3 seen(vec3 p) { return (p-uEyeAt)*uLook; } // z = how far ahead
vec2 onto(vec3 v) { return v.xy/(uTan*v.z); }
float blur(float z) { return uFocus.y*abs(z-uFocus.x)/max(z,.03); }
/** 1 = the disc of the sphere is right behind it. */
float face(vec3 p, vec4 ball) {
    vec3 d = normalize(p-uEyeAt), o = ball.xyz-uEyeAt;
    float along = dot(o,d);
    return along < 0. ? 0. : smoothstep(.03,-.03,length(o-d*along)-ball.w);
}
/** 0 behind a sphere, 1 in the open. */
float open(vec3 p, vec4 ball) {
    vec3 d = p-uEyeAt, o = ball.xyz-uEyeAt;
    float far = length(d), along = dot(o,d/far);
    return along < 0. || far < along ? smoothstep(-.012,.0,length(p-ball.xyz)-ball.w) : smoothstep(-.006,.004,length(o-d/far*along)-ball.w);
}
