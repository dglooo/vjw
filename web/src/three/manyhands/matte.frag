// МНОГОРУКОСТЬ · a clean outline. Where the mask is only a cloud (a quick hand) the colour decides: like him or like the wall.
// r: he is there; g: his own light against the light around it, .5 the same; b: how deep inside, wide and soft; a: his light.
precision highp float;
uniform sampler2D uImage, uMask, uHim, uWall;
uniform vec2 uRes;
uniform vec4 uBody; // head x, crown, half its width, known
uniform float uWide;
layout(location=0) out vec4 frag;
const vec3 L = vec3(.3,.55,.15);
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = 1./uRes;
    float m = 0.;
    vec3 c = vec3(0.);
    for (int y=-1; y<2; y++) for (int x=-1; x<2; x++) {
        vec2 q = uv+e*vec2(x,y)*.9;
        float w = float((2-abs(x))*(2-abs(y)))/16.;
        m += w*texture(uMask,q).r;
        c += w*texture(uImage,q).rgb;
    }
    vec4 b = textureLod(uWall,uv,4.)+textureLod(uWall,uv,5.5)*.35, f = vec4(0.);
    vec3 B = b.rgb/max(b.a,.01), F = B, d;
    // A late mask takes some of the wall with it: his colour is the one that is least like the wall, near here or further along the arm.
    float far = -1.;
    for (int i=0; i<3; i++) {
        vec4 near = textureLod(uHim,uv,i == 0 ? 2.8 : i == 1 ? 4. : 5.4);
        vec3 c = near.rgb/max(near.a,.01);
        if (near.a > .04 && dot(c-B,c-B) > far) { far = dot(c-B,c-B); F = c; }
        f += near;
    }
    d = F-B;
    far = max(far,0.);
    float like = clamp(dot(c-B,d)/max(far,1e-3),0.,1.);
    // A crisp edge is only a pixel or two of doubt and stays as it is; a cloud is doubt all around.
    float doubt = 1.-textureLod(uHim,uv,2.6).a-textureLod(uWall,uv,2.6).a, cloud = smoothstep(.3,.62,doubt)*smoothstep(.93,.8,m)*smoothstep(.02,.1,max(m,textureLod(uHim,uv,2.).a));
    // Beside his trunk and his head there are only arms: there the colour may also cut into a mask that is sure of itself and wrong.
    vec2 z = vec2(abs(uv.x*uWide-uBody.x),uv.y-uBody.y)/uBody.z;
    float limb = uBody.w*max(smoothstep(1.,1.2,length((z-vec2(0.,8.))/vec2(3.9,5.2))),smoothstep(3.2,2.8,z.y))*smoothstep(1.3,1.6,z.x);
    float over = limb*smoothstep(.25,.6,far)*smoothstep(.03,.12,max(m,textureLod(uHim,uv,3.).a));
    cloud *= smoothstep(.015,.07,far)*mix(1.,step(1.,z.y)*smoothstep(2.4,3.4,z.x),uBody.w);
    float sure = max(cloud,over)*smoothstep(.02,.1,f.a)*smoothstep(.02,.1,b.a);
    float s = mix(smoothstep(.36,.64,m),smoothstep(.34,.66,like),sure);
    vec4 skin = textureLod(uHim,uv,2.8);
    float y = dot(c,L), at = mix(dot(F,L),dot(skin.rgb,L)/max(skin.a,.02),.6*smoothstep(.1,.5,skin.a));
    float deep = .5*textureLod(uHim,uv,2.6).a+.5*textureLod(uHim,uv,3.8).a;
    frag = vec4(s*smoothstep(0.,.03,min(uv.x,1.-uv.x)),clamp(.5*y/max(at,.03),0.,1.),deep,y);
}
