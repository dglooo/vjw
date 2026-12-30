// ОПОЗДАВШИЕ ЗЕРКАЛА · one picture of him, ready for the tape: r lit from the left, g there or not, b lit from the right, a from the front.
precision highp float;
uniform sampler2D uImage, uMask, uNow, uRelief, uWave;
uniform vec2 uRes;
uniform vec4 uCard; // metres = picture × xy + zw
uniform vec4 uHem;  // where the picture of the camera ends below him, the middle of him there, half his width there, how far up the dark reaches
uniform float uLive, uWide, uDrift;
layout(location=0) out vec4 frag;
const vec2 STAGE = vec2(2.4,2.1);
float limb(vec2 p, vec2 a, vec2 b, float r, float q) {
    vec2 d = b-a;
    float t = clamp(dot(p-a,d)/dot(d,d),0.,1.);
    return length(p-a-d*t)-mix(r,q,t);
}
/** Metres to the outline of somebody who stands there, 1.72 m tall: shoulders, waist, hips, two legs apart. For all that the camera does not see. */
float body(vec2 p) {
    float w = .235*sqrt(clamp((1.45-p.y)/.1,0.,1.))*mix(.78,1.,smoothstep(.92,1.28,p.y));
    float trunk = max(abs(p.x)-max(w,uHem.z*smoothstep(uHem.x-mix(.32,.62,smoothstep(1.,1.25,uHem.x)),uHem.x,p.y)),.8-p.y);
    vec2 q = vec2(abs(p.x)*(p.x < 0. ? 1. : .93),p.y), knee = vec2(.105,.47);
    float leg = min(limb(q,vec2(.085,.86),knee,.1,.082),limb(q,knee,vec2(.155,-.08),.082,.092)), h = max(.07-abs(trunk-leg),0.)/.07;
    return min(trunk,leg)-h*h*.0175;
}
void main() {
    vec2 m = (gl_FragCoord.xy/uRes-vec2(.5,0.))*STAGE, uv = (m-uCard.zw)/uCard.xy, rim = min(uv,1.-uv);
    float in_ = step(0.,min(rim.x,rim.y)), cut = smoothstep(.02,.1,uHem.x);
    float s = uLive > .5 ? smoothstep(.36,.74,texture(uMask,uv).r) : smoothstep(.3,.7,textureLod(uNow,uv,0.).r);
    vec2 q = 10./vec2(textureSize(uNow,0));
    if (uLive > .5) {
        // The mask comes a moment later than a quick arm. Where it is not sure and the picture looks like the wall beside, there is nobody.
        vec2 to = vec2(textureLod(uNow,uv+vec2(q.x,0.),4.).r-textureLod(uNow,uv-vec2(q.x,0.),4.).r,textureLod(uNow,uv+vec2(0.,q.y),4.).r-textureLod(uNow,uv-vec2(0.,q.y),4.).r);
        vec2 beside = uv-to/max(length(to),.01)*vec2(.06,.1);
        s *= 1.-smoothstep(.985,.9,texture(uMask,uv).r)*smoothstep(.26,.12,length(texture(uImage,uv).rgb-texture(uImage,beside).rgb))*smoothstep(.3,.1,texture(uMask,beside).r);
    }
    s *= in_*smoothstep(0.,.045,rim.x);
    vec2 e = 1.5/vec2(textureSize(uRelief,0));
    vec2 g = vec2(textureLod(uNow,uv+vec2(e.x,0.),1.5).r-textureLod(uNow,uv-vec2(e.x,0.),1.5).r,textureLod(uNow,uv+vec2(0.,e.y),1.5).r-textureLod(uNow,uv-vec2(0.,e.y),1.5).r);
    float near = textureLod(uNow,uv,1.5).r;
    // The colour of the wall clings to the edge: there the picture is taken from further inside.
    vec2 at = uv+g/max(length(g),.02)*e*3.2*(1.-smoothstep(.55,1.,near));
    float y = uLive > .5 ? dot(texture(uImage,at).rgb,vec3(.25,.64,.11)) : .16;
    vec4 R = textureLod(uRelief,uv,0.);
    // A dark face over a bright shirt: every part gets its own exposure, as a lamp in the studio would give it. His clothes go black and wet.
    vec4 close = textureLod(uNow,uv,3.2);
    float face = smoothstep(1.36,1.47,m.y), ratio = clamp(y/(mix(close.g/max(.08,close.r),R.b,.25+.6*face)+.03),0.,2.2);
    y = uLive > .5 ? mix(.19,.44,face)*pow(ratio,mix(1.3,1.9,face)) : .08;
    y /= 1.+.35*y;
    vec2 fine = 1.5/vec2(textureSize(uImage,0));
    float lx = 0., ly = 0.;
    if (uLive > .5) {
        lx = dot(texture(uImage,at+vec2(fine.x,0.)).rgb-texture(uImage,at-vec2(fine.x,0.)).rgb,vec3(.33));
        ly = dot(texture(uImage,at+vec2(0.,fine.y)).rgb-texture(uImage,at-vec2(0.,fine.y)).rgb,vec3(.33));
    }
    float zx = textureLod(uRelief,uv+vec2(e.x,0.),0.).r-textureLod(uRelief,uv-vec2(e.x,0.),0.).r, zy = textureLod(uRelief,uv+vec2(0.,e.y),0.).r-textureLod(uRelief,uv-vec2(0.,e.y),0.).r;
    vec3 n = normalize(vec3(-zx/(2.*e.x*uWide)*sign(uCard.x)-.55*lx*sign(uCard.x),zy/(2.*e.y)+.55*ly,1.));
    // Below the picture of the camera the light has left him: he goes on black, on two legs, and the mist takes his feet. When he leans they stay.
    float low = uHem.x;
    vec2 p = vec2(m.x-uHem.y*(1.-.75*clamp(1.-m.y/max(low,.3),0.,1.)),m.y);
    float d = body(p), there = smoothstep(.15,.5,textureLod(uNow,(vec2(uHem.y,low+.06)-uCard.zw)/uCard.xy,3.5).r);
    // An arm that the camera cuts off beside him goes back to him on a slant, as from an elbow, never on a line.
    vec2 row = (vec2(m.x,low+.06)-uCard.zw)/uCard.xy;
    float deep = (low+.05-m.y)/mix(.08,.17,smoothstep(1.,1.3,low)), elbow = step(m.y,low+.06)*smoothstep(0.,.03,min(row.x,1.-row.x))*smoothstep(-.04,.04,textureLod(uNow,row,log2(40./abs(uCard.x))).r-mix(.5,1.05,deep));
    // A lens so close that it sees only a face and hands: the hands come out of the dark.
    float loose = cut*smoothstep(1.3,1.4,low)*smoothstep(.2,.27,abs(p.x));
    elbow *= 1.-loose;
    float mine = cut*max(there*smoothstep(.012,-.012,d)*smoothstep(low+.06,low+.02,m.y),elbow), hem = cut*smoothstep(low+uHem.w,low+.1*uHem.w,m.y);
    s *= (1.-cut*smoothstep(low+.05,low-.01,m.y))*(1.-loose*smoothstep(low+.2,low+.05,m.y));
    // The water closes around him, never on a straight line.
    float smoke = texture(uWave,vec2(m.x*.33+.011*uDrift,m.y*.4-.035*uDrift)).g-.5;
    float line = mix(smoothstep(.02,.07,m.y+.05*(texture(uWave,vec2(m.x*.6,.3)).g-.5)),smoothstep(.04,.5,m.y+.35*smoke),cut);
    float inside = line*(1.-(1.-s)*(1.-mine));
    // A cold lamp from the side, the wet that answers it, and a little of the room.
    vec3 lamp = normalize(vec3(-.86,.36,.22)), away = lamp*vec3(-1.,1.,1.);
    vec2 key = vec2(max(0.,dot(n,lamp)*.85+.15),max(0.,dot(n,away)*.85+.15)), wet = vec2(max(0.,dot(n,normalize(lamp+vec3(0.,0.,1.)))),max(0.,dot(n,normalize(away+vec3(0.,0.,1.)))));
    float edge = 1.-smoothstep(.35,1.,textureLod(uNow,uv,2.5).r), turned = pow(1.-n.z,2.);
    vec2 rimmed = edge*vec2(max(0.,g.x*sign(uCard.x)),max(0.,-g.x*sign(uCard.x)))*2.4+turned*key*.5;
    vec2 lit = (.03+1.15*y)*pow(key,vec2(1.5))+pow(wet,vec2(26.))*(.05+.4*y)+rimmed*(.16+.6*y+1.1*(1.-uLive));
    // In the dark only what stands towards the lamp catches a little of it, in patches.
    float lip = smoothstep(-.035,-.004,d)*smoothstep(.3,1.,m.y/max(low,.3))*smoothstep(.4,.75,texture(uWave,vec2(m.x*.4+.1,m.y*.6)).g), turn = (body(p+vec2(.012,0.))-d)/.012;
    lit = mix(lit,lip*vec2(max(0.,-turn)*.13,max(0.,turn)*.05),hem);
    float front = y*(.55+.45*n.z)*(1.-hem);
    frag = vec4(vec3(lit.x,inside,lit.y),front);
    frag.rba *= smoothstep(.0,.03,inside)*mix(1.,smoothstep(-.05,.5,m.y),.75);
}
