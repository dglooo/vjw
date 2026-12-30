// ОПОЗДАВШИЕ ЗЕРКАЛА · one picture of him, ready for the tape: r lit from the left, g there or not, b lit from the right, a from the front.
precision highp float;
uniform sampler2D uImage, uMask, uNow, uRelief, uWave;
uniform vec2 uRes;
uniform vec4 uCard; // metres = picture × xy + zw
uniform vec4 uHem;  // where the picture of the camera ends below him, the middle of him there, half his width there and lower down
uniform float uLive, uWide, uClose;
layout(location=0) out vec4 frag;
const vec2 STAGE = vec2(2.4,2.1);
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
    // Below the picture of the camera he goes on as black wet cloth, down to the water.
    float high = mix(1.,.24,uClose), fall = clamp(1.-m.y/max(uHem.x,.05),-1.,1.), half_ = mix(uHem.z,uHem.w,smoothstep(-.02,.17,uHem.x-m.y))*(.95+.3*max(0.,fall)*max(0.,fall)+.04*sin(5.*fall+1.)), x = (m.x-uHem.y)/max(half_,.01);
    float there = smoothstep(.15,.5,textureLod(uNow,(vec2(uHem.y,uHem.x+.06)-uCard.zw)/uCard.xy,3.5).r), robe = there*cut*smoothstep(1.,.95,abs(x))*smoothstep(uHem.x+.34*high,uHem.x+.2*high,m.y);
    vec2 cloth = vec2(x*.09+.012*sin(m.y*4.),m.y*.16), D = vec2(.004,0.);
    vec2 crease = vec2(texture(uWave,cloth+D).a-texture(uWave,cloth-D).a,texture(uWave,cloth+D.yx).a-texture(uWave,cloth-D.yx).a)*vec2(5.5,3.)+vec2(texture(uWave,cloth*2.6+D).r-texture(uWave,cloth*2.6-D).r,texture(uWave,cloth*2.6+D.yx).r-texture(uWave,cloth*2.6-D.yx).r)*1.6;
    vec3 k = normalize(vec3(.85*x-crease.x,-crease.y,.62));
    float hem = cut*smoothstep(uHem.x+.36*high,uHem.x+.04*high,m.y);
    y = mix(y,.02,hem);
    n = normalize(mix(n,k,hem));
    // The water closes around him, never on a straight line.
    float line = smoothstep(.02,.07,m.y+.05*(texture(uWave,vec2(m.x*.6,.3)).g-.5)+.03*x*x*cut);
    float inside = line*max(s*(1.-cut*smoothstep(uHem.x+.05,uHem.x-.01,m.y)),robe);
    // A cold lamp from the side, the wet that answers it, and a little of the room.
    vec3 lamp = normalize(vec3(-.86,.36,.22)), away = lamp*vec3(-1.,1.,1.);
    vec2 key = vec2(max(0.,dot(n,lamp)*.85+.15),max(0.,dot(n,away)*.85+.15)), wet = vec2(max(0.,dot(n,normalize(lamp+vec3(0.,0.,1.)))),max(0.,dot(n,normalize(away+vec3(0.,0.,1.)))));
    float edge = 1.-smoothstep(.35,1.,textureLod(uNow,uv,2.5).r), turned = pow(1.-n.z,2.);
    vec2 rimmed = (1.-hem)*edge*vec2(max(0.,g.x*sign(uCard.x)),max(0.,-g.x*sign(uCard.x)))*2.4+turned*key*.5;
    vec2 lit = (.03+1.15*y)*pow(key,vec2(1.5))+pow(wet,vec2(mix(26.,34.,hem)))*(.05+.4*y+.06*hem)+rimmed*(.16+.6*y+1.1*(1.-uLive));
    float front = y*(.55+.45*n.z);
    frag = vec4(vec3(lit.x,inside,lit.y),front);
    frag.rba *= smoothstep(.0,.03,inside)*mix(1.,smoothstep(-.05,.5,m.y),.75);
}
