precision highp float;
uniform mat4 modelMatrix;
uniform vec3 cameraPosition;
uniform sampler2D uVideo, uNoise;
uniform vec4 uXf;
uniform int uLayer;
uniform bool uBack;
uniform float uScale, uCrop, uDrift, uSpark;
in vec3 vLocal, vWorld, vNormal;
out vec4 outColor;
const vec3 red = vec3(1.,.026,.044);
const vec3 silver = vec3(.98,.975,1.);
float fall(float x){ return 1./(1.+x*x); }
void main(){
    float h = uLayer == 3 ? .545 : .205+.119*float(uLayer);
    vec3 gap = max(h-abs(vLocal),0.);
    float edge = max(min(gap.x,gap.y),min(max(gap.x,gap.y),gap.z));
    float pixel = 1./(gl_FragCoord.w*uScale);
    float width = .0013+.45*pixel;
    float glint = fall((edge-.003)/width);
    float lip = fall((edge-.015)/width);
    float haze = fall(edge*29.);
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition-vWorld);
    vec3 R = reflect(-V,mat3(modelMatrix)*N);
    float flag = fall((abs(R.x-.17*R.y)-.94)*37.);
    float panel = fall((R.z-.13)*8.)*fall((R.y-.32)*8.);
    float skim = .5+.5*sin(6.*dot(vLocal,vec3(1.,.64,1.))-1.45*uDrift+float(uLayer)*1.7);
    float pool = fall((vLocal.y+.51)*14.);

    if (uXf.x != 0.) {
        vec3 c;
        if (abs(N.y)>.7) {
            c = red*(.12+.41*fall(length(vLocal.xz)*3.)+.25*haze);
        } else {
            float x = abs(N.z)>abs(N.x) ? sign(N.z)*vLocal.x : -sign(N.x)*vLocal.z;
            vec2 uv = .5+vec2(x,-vLocal.y)/(2.*h*uCrop);
            vec3 rgb = textureLod(uVideo,uv*uXf.xy+uXf.zw,0.).rgb;
            float luma = dot(rgb,vec3(.2126,.7152,.0722));
            float scan = sin(vLocal.y*716.)*smoothstep(160.,440.,1./pixel);
            float ink = (.037+.89*luma+.029*scan*luma)*mix(.91,1.,abs(N.x));
            c = silver*(ink*(1.-.19*haze)+.036*flag+.055*panel)+red*.065*pool;
        }
        outColor = vec4(c+silver*(.48*glint+.08*lip),1.);
        return;
    }

    if (uBack) {
        float line = .36*glint+.077*haze;
        vec3 c = vec3(.006,.008,.013)+red*(line+.14*pool);
        outColor = uLayer == 3 ? vec4(c,1.) : vec4(1.,.16,.12,line);
    } else if (uLayer == 0) {
        vec2 uv = vec2(vLocal.x+vLocal.z,vLocal.y);
        float wear = textureLod(uNoise,uv*vec2(.92,.11),0.).x;
        float d = abs(vLocal.y-.016);
        vec3 c = silver*(.042+.24*fall((vLocal.y-.18)*16.))*(.64+.82*wear);
        c += red*(.52*fall(68.*d)+.35*lip)+silver*.46*glint;
        outColor = vec4(c+(red+.39*silver)*fall(d/width),1.);
    } else {
        float top = float(uLayer==3);
        float hot = mix(.35+.47*skim,.16+.16*skim,top);
        float reflected = (.054*flag+.13*panel)*(.27+.73*top);
        float light = (.25+.14*top)*haze+hot*lip+top*.156*pool;
        vec3 c = red*light*(1.+.12*uSpark)+silver*(reflected+(.36+.31*skim)*glint);
        float alpha = min(.95,.027+.28*haze+.68*glint+.66*lip);
        outColor = vec4(c/alpha,alpha);
    }
}
