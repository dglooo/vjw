// ОПОЗДАВШИЕ ЗЕРКАЛА · the air between the mirrors: the cold beam, the mist on the water, the lamp behind him when it all breaks.
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform sampler2D uRoom;
uniform vec2 uRes, uTan;
uniform vec3 uEyeAt, uHeart;
uniform mat3 uLook;
uniform float uMist, uHalo, uBank;
layout(location=0) out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, s = uv*2.-1.;
    vec4 c = texture(uRoom,uv);
    vec3 d = normalize(uLook*vec3(s*uTan,1.));
    float far = c.a, air = 0.;
    air += shaft(uBeam[0],uBeam[1],uEyeAt,d,far)+shaft(uBeam[2],uBeam[3],uEyeAt,d,far);
    // Mist lies on the water. How much of it the eye looks through, layer by layer.
    float low = d.y*far, k = abs(low) < 1e-3 ? 1. : (1.-exp(-low/.22))/(low/.22), sheet = .5*far*exp(-uEyeAt.y/.22)*k;
    vec3 p = uEyeAt+d*min(far,9.);
    float smoke = textureLod(uWave,p.xz*.08+vec2(.011,.004)*uDrift,0.).g*textureLod(uWave,p.xy*vec2(.1,.23)+vec2(-.017,.006)*uDrift,0.).g*4.;
    air += uMist*.068*exp(-.06*far)*min(1.5,sheet)*smoke; // thin far away: no line where the water ends
    // It gathers before his legs and rises in wisps.
    vec3 fit = 1./vec3(.95,.25,.6), o = (uHeart+vec3(0.,.1,0.)-uEyeAt)*fit, e = d*fit;
    float along = length(e), t = dot(o,e)/(along*along), before = smoothstep(-1.4,-.1,(far-t)*along);
    vec3 w = uEyeAt+d*t;
    float wisp = textureLod(uWave,vec2(w.x*.42+.021*uDrift,w.y*.6-.05*uDrift),0.).g*textureLod(uWave,vec2(w.x*.93-.03*uDrift,w.y*1.1-.09*uDrift),0.).g*4.;
    air += uBank*min(1.,uMist)*(.23+.28*min(uHalo,1.4))*exp(-dot(o-e*t,o-e*t))*before*smoothstep(.1,1.2,wisp)*smoothstep(1.2,-.8,w.x-uHeart.x);
    // The lamp far behind him.
    vec3 lamp = uHeart+vec3(0.,1.5,-7.)-uEyeAt;
    float at = length(lamp), x = length(cross(d,lamp/at))*at;
    air += uHalo*(.5*exp(-x*x*.55)+.16*exp(-x*.7))*(.55+.45*smoke)*smoothstep(.45,.85,far/at);
    frag = vec4(c.rgb*exp(-.012*min(far,30.))+COLD*air,far);
}
