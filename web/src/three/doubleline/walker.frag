uniform sampler2D uNoise;
in vec3 vP, vN, vLocal;
out vec4 frag;
void main() {
    vec3 v = normalize(cameraPosition-vP);
    vec2 q = vLocal.zy+vLocal.x*vec2(.84,.26);
    vec3 fine = texture(uNoise,q*1.68).rgb-.5;
    vec3 folds = texture(uNoise,q*vec2(.078,.226)).rgb-.5;
    vec3 n = normalize(vN);
    if (dot(n,v)<0.) n=-n;
    float rim = pow(1.-max(0.,dot(n,v)),3.);
    #ifdef SKIN
    n = normalize(n+.13*fine);
    vec3 col = vec3(.104,.054,.046);
    #else
    n = normalize(n+.63*folds+.19*fine);
    vec3 col = vec3(.062,.048,.041)*(.87+.36*folds.y+.33*fine.x);
    #endif
    #ifdef HAIR
    col*=.62;
    n = normalize(n + .38*fine);
    #endif
    vec3 r = reflect(-v,n);
    float shine = pow(max(dot(r,normalize(vec3(.52,.71,.54))),0.),17.);
    float rust = pow(max(dot(r,normalize(vec3(.75,.45,-.47))),0.),8.);
    float rough = .5+.65*fine.x;
    col += vec3(.56,.75,.94)*(shine*1.57*rough+max(0.,r.y)*.16+.36*rim*max(0.,n.y+.5*n.z));
    col += vec3(.84,.192,.026)*(.76*rust*rough+rim*max(0.,.36-n.z)*.64);
    #ifdef HAIR
    col*=.51+.33*fine.z;
    #endif
    frag=vec4(col,gl_FragCoord.w);
}
