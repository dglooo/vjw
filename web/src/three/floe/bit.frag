// ПОДО ЛЬДОМ · a drop of water, or a splinter of clear ice with one bright facet.
precision highp float;
flat in vec4 vTint;
flat in vec3 vSpan;
in vec3 vAt;
in vec2 vLocal;
in vec3 vRound;
layout(location=0) out vec4 outColor;
void main() {
#ifdef SPLINTER
    vec3 flat_ = normalize(cross(dFdx(vAt),dFdy(vAt))), v = normalize(vAt-uEyeAt);
    flat_ *= -sign(dot(flat_,v));
    // Clear and half melted: the dark shows through, the outline catches the cold light, here and there a facet flares.
    vec3 n = normalize(normalize(vRound)+.55*flat_), m = reflect(v,flat_);
    float rim = pow(1.-clamp(-dot(n,v),0.,1.),2.2), glint = pow(max(dot(m,normalize(MOON)),0.),10.);
    outColor = vec4(haze(refract(v,n,.763))*.9+haze(m)*.3+COLD*(.01+.75*rim+1.3*glint)+RED*vTint.x*(.06+.35*rim+.25*pow(max(-flat_.y,0.),2.)),seen(vAt).z);
#else
    float d = length(vec2(vLocal.x-clamp(vLocal.x,0.,vSpan.x),vLocal.y));
    outColor = vec4(vTint.rgb*smoothstep(vSpan.y+vSpan.z,vSpan.y-vSpan.z,d),0.);
#endif
}
