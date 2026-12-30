// One row of skin matrices for every moment: the middle row is now, the past lies before it, the future after it.
uniform highp sampler2D uTime;
uniform float uNow, uTurn, uReach, uWrap; // rows on each side; the great gesture: how far the times swing around the body and stretch
uniform vec3 uPivot, uSlide, uBehind; // the body; how far the times drift apart in depth; away from the lens, so that the body covers them

vec3 carry(vec3 p, float bone, float row, float w) {
    int i = 3*int(bone+.5), r = int(clamp(floor(row),0.,2.*uNow-1.));
    float f = clamp(row-float(r),0.,1.);
    vec4 q = vec4(p,w);
    return vec3(dot(mix(texelFetch(uTime,ivec2(i,r),0),texelFetch(uTime,ivec2(i,r+1),0),f),q),
                dot(mix(texelFetch(uTime,ivec2(i+1,r),0),texelFetch(uTime,ivec2(i+1,r+1),0),f),q),
                dot(mix(texelFetch(uTime,ivec2(i+2,r),0),texelFetch(uTime,ivec2(i+2,r+1),0),f),q));
}
vec3 skin(vec3 p, vec3 bones, float row, float w) {
    vec3 a = carry(p,bones.x,row,w);
    return bones.z > 0. ? mix(a,carry(p,bones.y,row,w),bones.z) : a;
}
// Matter that has left the body: it swings around it and stretches through the forest.
vec3 thrown(vec3 p, float side, float u, float seed) {
    float a = uTurn*smoothstep(0.,.7,u), k = 1.+uReach*u*u;
    vec3 q = p-uPivot;
    q = vec3(q.x*cos(a)+q.z*sin(a),q.y,q.z*cos(a)-q.x*sin(a))*vec3(k,1.+.45*(k-1.),k);
    return uPivot+q+side*uSlide*u+uBehind*smoothstep(0.,.1,u)*(seed > uWrap ? -1.15 : 1.);
}
