// РАЗРЯД · one column is one field line, one row is one step along it: where, and how far; negative = it has hit the metal.
precision highp float;
precision highp int;
uniform float uRope; // the build: all lines crowd between the two poles
out vec4 frag;
void main() {
    int line = int(gl_FragCoord.x), k = int(gl_FragCoord.y), j = line/2;
    bool left = (line&1) == 0;
    vec4 S = left ? uA : uB, O = left ? uB : uA;
    // In the build eleven lines twist into one strand of the rope.
    float turn = float(j), knot = floor(turn/11.)*11.;
    vec2 loose = fract(sin(knot*vec2(12.9898,78.233))*43758.5453)-.5, own = fract(sin(turn*vec2(12.9898,78.233))*43758.5453)-.5; // no comb is this even
    loose = mix(own,loose+.06*own,uRope);
    turn = mix(turn,knot,uRope);
    float f = clamp((turn+.5+loose.x*float(LINES)*.03)/float(LINES/2),.001,1.), phi = turn*2.399963+loose.y*1.3, theta = mix(1.75*pow(f,.62),.34*sqrt(f),uRope);
    vec3 n = vec3((left ? 1. : -1.)*cos(theta),sin(theta)*cos(phi),sin(theta)*sin(phi)), p = S.xyz+n*S.w*1.003;
    float way = dot(field(p),n) < 0. ? -1. : 1., far = 0.;
    float reach = 1.25+1.9*fract(own.x*7.3+.5);
    reach *= reach; // what is pushed away stays near: the iron does not leave the picture
    bool alive = true;
    for (int i=0; i<k && alive; i++) {
        float air = min(length(p-S.xyz)-S.w,length(p-O.xyz)-O.w), h = clamp(.3*air+.012,.012,.17);
        vec3 q = p+h*way*normalize(field(p+.5*h*way*normalize(field(p))));
        alive = length(q-O.xyz) > O.w && length(q-S.xyz) > S.w*.999 && dot(q,q) < max(reach,dot(S.xyz,S.xyz));
        if (alive) { p = q; far += h; }
    }
    frag = vec4(p,alive ? far : -far-.001);
}
