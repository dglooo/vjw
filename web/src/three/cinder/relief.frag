// A body blown up from its own outline: wide parts are deep, fingers are thin rolls. The light of the picture adds the folds.
// r: depth in heights of the picture, g: light and shade without the lamp, b: inside, a: how thick the body is here.
precision highp float;
uniform sampler2D uNow, uFlow;
uniform vec2 uRes, uHeart;
uniform float uWide, uFolds, uUnit;
out vec4 frag;
// Smooth reading of a coarse mip (cubic B-spline, four taps).
vec4 soft(vec2 uv, float level) {
    vec2 size = vec2(textureSize(uNow,int(level))), p = uv*size-.5, f = fract(p);
    p -= f;
    vec2 g = 1.-f, w0 = g*g*g/6., w1 = 2./3.-.5*f*f*(2.-f), w2 = 2./3.-.5*g*g*(2.-g), w3 = f*f*f/6., s = w0+w1, t = w2+w3;
    vec4 at = vec4(p-.5+w1/s,p+1.5+w3/t)/size.xyxy;
    return mix(mix(textureLod(uNow,at.zw,level),textureLod(uNow,at.xw,level),s.x),mix(textureLod(uNow,at.zy,level),textureLod(uNow,at.xy,level),s.x),s.y);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    float swell = 0.;
    vec4 fold = vec4(0.), edge = vec4(0.), wide = vec4(0.), broad = vec4(0.);
    for (int k=1; k<7; k++) {
        vec4 s = soft(uv,float(k));
        float r = .65*exp2(float(k))/uRes.y;
        swell += r*r*max(0.,2.*s.r-1.);
        if (k == 2) fold = s;
        if (k == 3) edge = s;
        if (k == 4) wide = s;
        if (k == 6) broad = s;
    }
    float z = 1.2*sqrt(swell), thick = z;
    z = z/(1.+z/(.34*uUnit)); // no chest is as deep as it is wide
    float light = fold.g/max(.08,fold.r), near = wide.g/max(.08,wide.r), all = broad.g/max(.05,broad.r), part = edge.g/max(.08,edge.r);
    // Where light and dark meet inside the outline there is a chin, an arm over the chest, a hand: a crease, and small flakes.
    float crease = smoothstep(.08,.34,length(vec2(dFdx(part),dFdy(part)))*9./(near+.1))*smoothstep(.75,.95,wide.r);
    z += uFolds*uUnit*clamp(light-near,-.22,.22)*smoothstep(.02,.07,thick/uUnit)*.11;
    // A hand that moves, or that reaches out to the side, is nearer to the lens than the chest.
    float aside = abs(uv.x-uHeart.x)*uWide/uUnit, moved = texture(uFlow,uv).z/uUnit;
    z += uUnit*(.52*smoothstep(.2,.64,aside)+.1*smoothstep(.01,.05,moved));
    float out_ = smoothstep(.2,.5,aside), shade = clamp(mix(.8,1.15,out_)+.7*(light-near)/(near+.16)+.55*(near-all)/(all+.2),.5,1.3)*(1.-.35*crease); // the arm that reaches out is in the light
    frag = vec4(z,shade,textureLod(uNow,uv,0.).r,thick*(1.-.55*crease));
}
