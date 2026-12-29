precision highp float;
uniform sampler2D uLeaves;
uniform mat4 viewMatrix;
in vec2 vUv, vCell;
in vec3 vN, vV;
in float vBlur, vShow;
out vec4 frag;
void main() {
    vec3 n = normalize(vN), k = mat3(viewMatrix)*uKey;
    if (dot(n,vV)<0.) n = -n;
    #ifdef HERO
        vec3 leaf = lace(vCell);
        float a = leaf.y*(1.-smoothstep(.03,.4,vBlur)), tissue = leaf.x;
        if (a<.004) discard;
        // The relief of the veins catches the fog. Rain sits between them, each bead a small lens.
        vec3 dx = dFdx(-vV), dy = dFdy(-vV);
        n = normalize(n+.9*(dFdx(leaf.z)*normalize(dx+1e-7)+dFdy(leaf.z)*normalize(dy+1e-7)));
        vec2 q = vCell*13.;
        vec4 bead = noiseAt(floor(q)+.5);
        vec2 o = fract(q)-.3-.4*bead.xy;
        float has = step(.6,bead.w), size = .1+.17*bead.z, r = length(o)/size, ball = has*(1.-smoothstep(.88,1.,r));
        float lens = ball*(.35+1.1*smoothstep(-.7,.8,-o.y/size)*(1.-.5*r))*(1.-.75*smoothstep(.7,1.,r));
        vec2 s = o-vec2(-.3,.42)*size;
        float back = .5-.5*dot(n,k), film = pow(max(0.,dot(reflect(-vV,n),k)),9.);
        float value = uGlow*(mix(tissue*(.3+1.7*back*back),.9*lens,ball)+.16*film*(1.-ball)+1.6*has*exp(-dot(s,s)/(size*size*.02))+.012);
    #else
        vec2 cell = clamp(vCell,-.49,.49);
        vec4 leaf = texture(uLeaves,(vUv+.5+cell*.98)/vec2(4.,2.));
        float w = max(fwidth(leaf.r),.05), sharp = clamp((leaf.r-.5)/w+.5,0.,1.);
        float soft = smoothstep(.12,.8,leaf.b), wide = smoothstep(.06,.62,leaf.a);
        float a = mix(mix(sharp,soft,smoothstep(.015,.06,vBlur)),wide,smoothstep(.06,.2,vBlur));
        // Far out of focus only the iris is left of it.
        float disc = 1.-smoothstep(.35*vBlur,.3+vBlur,length(vCell*vec2(1.25,1.)));
        a *= 1.-smoothstep(.42,.49,max(abs(vCell.x),abs(vCell.y)));
        a = mix(a,disc,smoothstep(.2,.5,vBlur))*(1.-.62*smoothstep(.15,1.2,vBlur));
        if (a<.004) discard;
        float back = .5-.5*dot(n,k), tissue = mix(leaf.g*leaf.g,.1,smoothstep(.02,.16,vBlur));
        float film = pow(max(0.,dot(reflect(-vV,n),k)),12.), value = uGlow*(tissue*(.06+1.15*back*back)+.07*film);
    #endif
    frag = vec4(vec3(value)*a,a);
}
