// ОПОЗДАВШИЕ ЗЕРКАЛА · the air between the mirrors: the cold beam, the mist on the water, the lamp behind him when it all breaks.
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform sampler2D uRoom;
uniform vec2 uRes, uTan;
uniform vec3 uEyeAt, uHeart;
uniform mat3 uLook;
uniform float uMist, uHalo;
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
    // The lamp far behind him.
    vec3 lamp = uHeart+vec3(0.,1.5,-7.)-uEyeAt;
    float at = length(lamp), x = length(cross(d,lamp/at))*at;
    air += uHalo*(.5*exp(-x*x*.55)+.16*exp(-x*.7))*(.55+.45*smoke)*smoothstep(.45,.85,far/at);
    frag = vec4(c.rgb*exp(-.012*min(far,30.))+COLD*air,far);
}
