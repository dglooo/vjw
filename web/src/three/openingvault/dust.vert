// White mineral dust: it falls past the lens. In the shaft every grain is a streak.
in vec3 position;
in vec4 aSeed;
uniform vec2 uRes;
uniform vec3 uDust; // way travelled, length of a streak, hats
out vec3 vD;
void main() {
    float a = aSeed.x*2.*PI, r = .06+1.25*sqrt(aSeed.y), z = -mod(aSeed.z*9.-uDust.x,9.)*1.+.4;
    z = mod(aSeed.z*9.+uDust.x,9.)-8.6;
    vec3 p = vec3(cos(a)*r,sin(a)*r,z)+.05*sin(uTime*(.3+aSeed.w)+aSeed.xyz*40.);
    vec3 q = p-vec3(0.,0.,uDust.y*(.5+aSeed.w));
    vec3 A = (p-uEyeAt)*uLook, B = (q-uEyeAt)*uLook;
    float size = (.0016+.0042*aSeed.w*aSeed.w*aSeed.w);
    vec2 sa = A.xy/max(A.z,.02)/uTan, sb = B.xy/max(B.z,.02)/uTan, asp = vec2(uRes.x/uRes.y,1.), dir = (sb-sa)*asp;
    dir = length(dir) > 1e-4 ? normalize(dir) : vec2(1.,0.);
    float end = position.x*.5+.5, w = mix(A.z,B.z,end), thick = max(size/max(w,.05)/uTan.y,1.1/uRes.y);
    vec2 s = mix(sa,sb,end)+(dir*position.x+vec2(-dir.y,dir.x)*position.y)*thick/asp;
    vec2 l = through(p,.03);
    float spark = step(.72,fract(aSeed.w*7.3+floor(uTime*9.)*.377))*uDust.z;
    vD = vec3(position.xy,min(size/max(w,.05)/uTan.y*uRes.y/1.1,1.)*(.12+l.x*.5+2.2*l.y)*(.5+2.4*spark)*smoothstep(.12,.5,A.z)*smoothstep(8.6,5.,A.z)/(1.+12.*uDust.y));
    gl_Position = min(A.z,B.z) < .04 ? vec4(2.,2.,2.,1.) : vec4(s,0.,1.)*w;
    gl_Position.z = (w*(60.+.03)-2.*60.*.03)/(60.-.03);
}
