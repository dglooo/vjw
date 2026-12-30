// КОРА · the lay of the land for this frame: how high the bark stands, how far each plate is thrown, where it has parted.
precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform vec4 uWave[4]; // x, z, age and force of a blow from inside
uniform float uSize, uGap, uMain, uShut, uEye, uSwell, uBreath, uAir, uTick, uTremble, uThrow;
out vec4 frag; // relief, throw of the plate, (slope, see slope.frag), relief without its cracks

vec4 hash(vec2 i) { return texelFetch(uNoise,ivec2(i+128.)&255,0); }
vec4 vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float arc(float t) { // thrown up, it falls back with its weight and knocks once more
    float x = t/1.05, y = (x-1.)/.4;
    return x < 0. ? 0. : x < 1. ? 4.*x*(1.-x) : y < 1. ? .5*y*(1.-y) : 0.;
}
void main() {
    vec2 p = toBark(gl_FragCoord.xy/uSize);
    // The front of a blow shoves the bark outwards and tears the cracks open as it passes.
    float heave = 0.;
    for (int k=0; k<4; k++) {
        vec2 to = p-uWave[k].xy;
        float r = length(to), t = arc(uWave[k].z-r/8.)*uWave[k].w*exp(-r*.13);
        p -= to/max(r,.5)*t*.32*sqrt(uThrow);
        heave += t;
    }
    float mid = seam(p.y), s = p.x-mid, side = s < 0. ? -1. : 1.;
    // What opens shoves the bark aside.
    float lid = uEye*max(0.,1.-pow(abs(p.y)/LID,2.)), hole = abs(s)-lid, away = max(hole,0.)+lid*(1.-exp(-max(hole,0.)/2.2));
    vec2 q = vec2(mid+side*away,p.y);
    vec2 g = q+vec2(.34,.7)*(2.*vn(q*vec2(.9,.45)+7.).xy-1.)+vec2(.07,.12)*(2.*vn(q*vec2(3.7,1.9)+31.).zw-1.);
    g = g*vec2(1.,.5)/1.8;
    vec2 i = floor(g), one = vec2(0.), id = i;
    float best = 1e9, edge = 1e9;
    for (int y=-2; y<3; y++) for (int x=-1; x<2; x++) {
        vec2 o = i+vec2(x,y), c = o+.5+.62*(hash(o).xy-.5)+vec2(0.,.5*mod(o.x,2.))-g;
        float d = dot(c,c);
        if (d<best) { best = d; one = c; id = o; }
    }
    for (int y=-2; y<3; y++) for (int x=-1; x<2; x++) {
        vec2 o = id+vec2(x,y), c = o+.5+.62*(hash(o).xy-.5)+vec2(0.,.5*mod(o.x,2.))-g, n = c-one;
        float l = length(n);
        if (l>1e-4) edge = min(edge,dot(.5*(one+c),n/l)/length(n/l*vec2(1.,.5)));
    }
    vec4 who = hash(id+vec2(side*17.,5.));
    vec2 centre = q+one*vec2(1.,2.)*1.8;

    // In the build the cracks close from the far ones to the seam.
    float gap = (uGap+.2*heave)*(1.-smoothstep(uShut-.9,uShut,away))*(.55+.9*who.y), e = edge*1.8-gap, m = away-uMain;
    float dip = max(exp(-max(e,0.)/.19)*smoothstep(0.,.09,gap),exp(-max(m,0.)/.24)*smoothstep(0.,.07,uMain+lid));
    float line = max(exp(-max(e,0.)/.05),exp(-max(m,0.)/.06)); // a closed crack is still a groove
    vec4 a = vn(q*vec2(1.4,.55)+3.), b = vn(q*vec2(4.1,1.5)+60.), c = vn(q*vec2(11.,3.6)+90.);
    float top = .34*(who.x-.5)+.62*(a.x-.5)+.24*(b.x-.5)+.09*(c.x-.5);
    top -= .34*exp(-abs(a.y-.5)/.028)*smoothstep(.25,.6,b.z); // old scars that never opened
    float h = top-(top+DEEP*(.7+.5*b.w))*dip-.16*line;
    if (hole<0.) h += 3.2*hole;

    vec2 lean = vec2(0.);
    float up = .1*uAir*sin(uBreath+centre.y*.55+who.z*1.6), dead = exp(-pow(away/1.4,2.))*uEye;
    for (int k=0; k<4; k++) {
        vec2 to = centre-uWave[k].xy;
        float r = length(to), t = arc(uWave[k].z-r/8.)*uWave[k].w*exp(-r*.16)*(.35+1.3*who.z*who.z);
        up += .42*uThrow*t;
        lean += t*(.3*(who.xw-.5)+.1*to/max(r,.3))*vec2(1.,.4);
    }
    // A hat shakes one plate in seven, in steps.
    up += .045*uTremble*step(.86,fract(who.x*7.3+uTick*.381))*sign(who.y-.5);
    up += dot(lean,q-centre);
    up += uSwell*(.42*exp(-pow((away-.34)/.3,2.))-.1*exp(-pow((away-1.1)/.35,2.)))-1.1*dead*.3;
    // The leaves are not level, they swell and sag inside the plate.
    float sag = .2*(a.z-.5)+.09*(b.y-.5)+DY*who.w;
    frag = vec4(h-sag,up+sag,1.,top-sag);
}
