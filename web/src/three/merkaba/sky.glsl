/** True black over one low band of cobalt mist, thicker to the right. */
vec3 sky(vec3 d) {
    float e = max(d.y,0.), a = atan(d.x,-d.z);
    vec4 n = texture(uNoise,vec3(a*.16+uTime*.004,e*.5-uTime*.003,.3)), k = texture(uNoise,vec3(a*.6-uTime*.007,e*1.7,.7+uTime*.004));
    float puff = smoothstep(.38,.75,n.x*.55+n.y*.2+k.x*.35), side = .45+.75*smoothstep(-.35,.55,a)+.35*smoothstep(-.1,-.5,a);
    return vec3(.002,.11,1.)*(.75*exp(-e*90.)+(.85*puff*side+.03)*exp(-e*(17.+12.*n.z)));
}
