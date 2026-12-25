precision highp float;
uniform sampler2D uPlate, uNoise;
uniform float uFlutter;
in vec2 vFilm;
out vec4 frag;

void main() {
    vec2 p = vFilm;
    #ifdef RUSHES
        float edge = smoothstep(.58,.96,-p.x);
        float bead = texture(uNoise,vec2(p.y*.38,.52)).r;
        float wet = .085+pow(bead,8.)*(.84+.28*uFlutter);
        frag = vec4(.009+wet*edge,0.,0.,1.);
    #else
        vec2 coord = vec2(abs(p.x),min(p.y,940.));
        vec3 c = texture(uPlate,coord/vec2(1672.,941.)).rgb;
        float x = max(p.x,0.);
        float upper = min(230.-x,p.y-599.-.00151*x*x);
        float lower = min(376.-x,p.y-705.-.00066*x*x);
        float floorLine = min(404.-x,p.y-834.-.00048*x*x);
        float under = max(max(upper,lower),floorLine);
        float mask = smoothstep(-6.,37.,under);
        float leaf = 1.-smoothstep(.024,.13,c.r);
        float alpha = mix(mask,1.,leaf*smoothstep(-41.,7.,under));
        c *= 1.-.91*smoothstep(874.,939.,p.y);
        frag = vec4(c,alpha);
    #endif
}
