// Blended by MAX: a dense knot of strands has one hot core and one halo. The core is always white, the air around it has the colour.
precision highp float;
in vec2 vLocal;
flat in vec4 vChannel;
flat in vec3 vBright, vTint;
out vec4 frag;
void main() {
    float d = length(vLocal-vec2(clamp(vLocal.x,0.,vChannel.x),0.)), a = d/vChannel.y, out_ = clamp((vChannel.w-.5)/vChannel.y,0.,1.);
    // Sharp it is a wire, out of focus a soft dome.
    float core = mix(smoothstep(vChannel.y+.8,vChannel.y-.8,d),1.35*pow(max(0.,1.-a*a),.8),out_);
    float edge = exp(-max(0.,d-vChannel.y*.6)/vChannel.z*1.7)*smoothstep(vChannel.y+2.6*vChannel.z,vChannel.y+1.4*vChannel.z,d);
    float white = smoothstep(.25,2.2,vBright.x)*smoothstep(.1,.45,vBright.z);
    frag = vec4(vBright.x*core*mix(vTint*1.15+.12,vec3(1.,.97,1.),white)+vBright.y*edge*vTint,1.);
}
