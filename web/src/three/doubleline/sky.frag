uniform sampler2D uNoise;
uniform vec2 uRes;
uniform float uSim;
out vec4 frag;
void main() {
    vec2 uv=gl_FragCoord.xy/uRes, p=vec2((uv.x-.28)*uRes.x/uRes.y,uv.y-.54);
    vec2 q = p*vec2(4.,6.)-vec2(-.34,.21)*uSim;
    vec2 curl = texture(uNoise,q*.0027).rg-.5;
    q += 1.83*curl;
    float n = 0., f = .60;
    for (int i=0;i<6;i++) {
        n += f*(texture(uNoise,q/256.).b-.5);
        q = mat2(1.78,-1.26,1.26,1.78)*q+17.1;
        f *= .64;
    }
    float halo = exp(-2.1*dot(p,p)-.68*p.x)*max(.08,.65+.76*n+.21*curl.x);
    vec3 fog = vec3(.096,.043,.036)+vec3(1.03,.262,.077)*halo+vec3(.03,.16,.068)*halo*halo*halo;
    frag = vec4(fog,.032);
}
