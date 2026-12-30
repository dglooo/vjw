precision highp float;
flat in vec4 vInto;
in float vThick;
in vec4 vRay; // from the lamp to here; a robe?
out vec4 frag;
void main() {
    // A robe is mist: where one sees it edge on, there is hardly any of it, so its outline has no edge.
    vec3 n = cross(dFdx(vRay.xyz),dFdy(vRay.xyz));
    float face = abs(dot(n,vRay.xyz))/max(1e-9,length(n)*length(vRay.xyz));
    frag = vInto*vThick*mix(1.,.12+.88*smoothstep(0.,.5,face),vRay.w);
}
