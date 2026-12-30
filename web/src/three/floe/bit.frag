// ПОДО ЛЬДОМ · a drop of water, or a splinter of clear ice with one bright facet.
precision highp float;
flat in vec4 vTint;
flat in vec3 vSpan;
in vec3 vAt;
in vec2 vLocal;
in vec3 vCorner;
layout(location=0) out vec4 outColor;
void main() {
#ifdef SPLINTER
    vec3 n = normalize(cross(dFdx(vAt),dFdy(vAt))), v = normalize(vAt-uEyeAt);
    n *= -sign(dot(n,v));
    float chance = fract(sin(dot(floor(n*5.),vec3(12.99,78.23,37.72)))*43758.5), near = min(vCorner.x,min(vCorner.y,vCorner.z)), line = smoothstep(1.6*fwidth(near)+.02,0.,near), rim = pow(1.-abs(dot(n,v)),3.);
    vec3 m = reflect(v,n);
    // Clear: it shows the dark behind it, one facet in five flares, the edges catch the cold light.
    outColor = vec4(haze(refract(v,n,.763))*.8+haze(m)*.4+COLD*(.012+.42*line*(.3+chance)+.3*rim+.3*smoothstep(.7,1.,chance)+1.2*pow(max(dot(m,normalize(MOON)),0.),12.))+RED*vTint.x*(.05+.22*smoothstep(.5,1.,fract(chance*7.))+.35*line),seen(vAt).z);
#else
    float d = length(vec2(vLocal.x-clamp(vLocal.x,0.,vSpan.x),vLocal.y));
    outColor = vec4(vTint.rgb*smoothstep(vSpan.y+vSpan.z,vSpan.y-vSpan.z,d),0.);
#endif
}
