#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes, uLens;
uniform float uFrame, uGrain;
out vec4 outColor;
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*.1031);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
void main(){
    float px=uRes.y/1080.;
    vec2 uv=.5+.995*(gl_FragCoord.xy/uRes-.5)+px*.8*sin(uFrame*vec2(2.26,.92))/uRes;
    vec4 src=texture(uSrc,uv);
    float coc=clamp((uLens.x*src.a-1.)*uLens.y,-13.,16.)*px;
    vec3 col=src.rgb;
    if(abs(coc)>.65){
        float turn=hash(gl_FragCoord.xy)*6.28, weight=1.;
        for(int i=0;i<19;i++){
            float a=turn+float(i)*2.4;
            vec2 dir=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/19.);
            vec4 tap=textureLod(uSrc,uv+dir*coc/uRes,0.);
            float w=step(.92*src.a,tap.a)+.08;
            col+=w*tap.rgb;
            weight+=w;
        }
        col/=weight;
    }
    vec2 p=(uv-.5)*vec2(1.,.9);
    float vignette=1.-.74*dot(p,p);
    float g=hash(gl_FragCoord.xy+vec2(3.,15.)*uFrame)-.5;
    col*=vignette;
    col+=g*uGrain*(.019+.066*sqrt(max(col,vec3(0.))));
    outColor=vec4(col,1.);
}
