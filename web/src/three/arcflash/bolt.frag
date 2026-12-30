// Blended by MAX: a dense knot of forks has one hot core and one halo.
precision highp float;
uniform float uGlow; // the light of the channel, 0 … 1 at the blow
in vec2 vLocal;
flat in vec4 vChannel;
flat in vec2 vBright;
out vec4 frag;
void main() {
    float d = length(vLocal-vec2(clamp(vLocal.x,0.,vChannel.x),0.)), a = d/vChannel.y, out_ = clamp((vChannel.w-.5)/vChannel.y,0.,1.);
    // Sharp it is a wire, out of focus a soft dome.
    float core = mix(smoothstep(vChannel.y+.8,vChannel.y-.8,d),1.35*pow(max(0.,1.-a*a),.8),out_);
    float edge = exp(-max(0.,d-vChannel.y*.6)/vChannel.z*1.7)*smoothstep(vChannel.y+2.6*vChannel.z,vChannel.y+1.4*vChannel.z,d);
    // Only a strong current is white. A weak branch, and the thread before the drop, are violet.
    float white = smoothstep(.05,1.1,uGlow*vBright.x)*smoothstep(.02,.24,uGlow);
    frag = vec4(uGlow*(vBright.x*core*mix(vec3(.8,.52,1.15),vec3(.97,.86,1.),white)+vBright.y*edge*vec3(.74,.46,1.)),1.);
}
