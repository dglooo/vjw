precision highp float;
uniform mat4 modelMatrix;
uniform vec3 cameraPosition, uCore, uExtent, uRest;
uniform sampler2D uNoise;
uniform float uScale, uOpen, uSpark, uDrift, uWidth;
in vec3 vLocal, vWorld, vNormal;
in float vSlot;
out vec4 outColor;

const vec3 silver = vec3(.938,.968,1.);
const vec3 red = vec3(1.,.021,.031);
float fall(float x){ return 1./(1.+x*x); }
vec4 grain(vec2 p){ return textureLod(uNoise,p/256.,0.); }
float rim(vec3 g){ return max(min(g.x,g.y),min(max(g.x,g.y),g.z)); }

// A pair of banks on opposite studio walls, a narrow overhead strip and
// the silver flags behind the lens. Spread each by the milling roughness.
vec3 room(vec3 p, vec3 r, float rough){
    float wall = smoothstep(.28,.88,abs(r.x));
    vec2 q = p.zy + r.zy*((3.7-sign(r.x)*p.x)/max(abs(r.x),.2));
    float h = q.y-2.05;
    float x = q.x-.21*h + (r.x>0. ? .42 : -.87) + .29*sin(.53*uDrift);
    float pane = fall(x/(.57+2.6*rough))*fall(h/(.33+1.73*rough));
    float strip = fall((x+1.83)/(.04+rough))*fall((h+.44)*.65);
    float bar = 1.-.73*fall((x-.58)/(.03+.43*rough));
    float top = fall((r.y-.84)/(.018+.23*rough))*fall((r.z-.39)*3.);
    float flag = fall((abs(r.x-.24*r.y)-.44)/(.015+.27*rough))*smoothstep(.27,.93,r.z);
    return vec3(.006,.0065,.0076)
      + silver*(wall*(.174*pane*bar+.086*strip)+.76*top+1.14*flag)*(.45/rough);
}

void main(){
    vec3 n = normalize(vNormal), a = abs(n);
    vec3 q = vLocal+uRest;
    bool cap = a.y>max(a.x,a.z);
    vec3 tangent = cap ? vec3(1.,0.,0.) :
      (a.x>a.z ? vec3(0.,0.,-sign(n.x)) : vec3(sign(n.z),0.,0.));
    vec2 uv = vec2(dot(q,tangent),cap ? q.z : q.y);
    float px = 1./(gl_FragCoord.w*uScale);
    float footprint = max(length(dFdx(uv)),length(dFdy(uv)));
    vec4 oxide = grain(uv*4.6), wear = grain(uv*19.+.32*oxide.xy);
    vec4 mill = grain(vec2(uv.x+.007*uv.y,.039*uv.y)*247.);
    vec4 scratches = grain(vec2(.101*uv.x,uv.y-.014*uv.x)*281.);
    float brush = (mill.r-.5)*(1.-smoothstep(.35,1.6,footprint*230.));
    float scratch = smoothstep(.77,.99,scratches.x)*wear.x*(1.-smoothstep(.4,1.9,footprint*281.));
    float grit = (grain(uv*191.).x-.5)*(1.-smoothstep(.48,1.9,footprint*191.));
    float grainK = .83+.18*oxide.x+.17*wear.z+.32*brush+.24*grit+.76*scratch;
    // Narrow longitudinal tool passes. Fade before their spacing aliases.
    float rib = sin(uv.x*344.)*(1.-smoothstep(.21,.55,footprint*54.75));
    float polish = smoothstep(.005,.155,1.-max(max(a.x,a.y),a.z));
    vec3 N = mat3(modelMatrix)*normalize(n+tangent*(.018*rib+.046*brush)*(1.-polish));
    vec3 flank = normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    N = normalize(mix(N,flank,smoothstep(.02,.32,vSlot)));
    vec3 V = normalize(cameraPosition-vWorld);
    vec3 R = reflect(-V,N);
    float rough = mix(.264,.093,polish)+.041*(wear.x+oxide.z-1.)+.045*brush+.12*scratch;
    vec3 f0 = vec3(.56,.57,.58);
    vec3 fresnel = mix(f0,vec3(1.),pow(1.-clamp(dot(N,V),0.,1.),5.));
    vec3 steel = sqrt(fresnel*room(vWorld,R,rough));
    vec3 gap = uExtent-abs(vLocal);
    float edge = rim(gap);
    float outer = 1.-smoothstep(.018,.057,rim(1.-abs(q)));
    float free = max(outer,uOpen);
    float crown = smoothstep(-.44,1.,q.y);
    float skim = .5+.5*sin(4.5*R.x+2.8*R.y+1.2*vWorld.x+.52*uDrift);
    float contact = smoothstep(.0,.044,edge);
    vec3 toCore = uCore-vWorld;
    vec3 dir = normalize(toCore);
    float inside = max(0.,dot(N,dir));
    float pool = fall((length(toCore)-.68)*1.65);
    float shadow = 1.-.66*inside*pool;
    float joint = mix(.12+.88*free,1.,contact);
    float grainLight = grainK*(.984+.043*rib);
    vec3 c = steel*joint*shadow*grainLight*(.55+.39*crown+.19*polish);
    // Wiped lip and a sharp return just inside the chamfer.
    float rimLight = fall((edge-.009)/(.00135+.42*px));
    c += silver*free*grainK*((.096+.26*skim+.15*crown)*rimLight
       + polish*(.068+.19*skim+.23*crown));
    c += silver*.076*free*fall((edge-.018)/(.00078+.32*px));

    // The closed groove runs around the entire shell at the same level.
    // As it separates, the light falls across the backs and undersides.
    float d = abs(q.y-.08);
    float laser = 1.-smoothstep(.0017,.0032+.63*px,d);
    float wash = .37*fall(95.*d/uWidth)+.14*fall(14.*d)*grainLight;
    float pressure = abs(d-.067-.074*(uWidth-1.));
    float pulse = .082*fall(pressure*29.)*(.38+.62*skim);
    float glint = .96+.21*uSpark;
    // The light stays inside the lip. The whole underside shares its height.
    float lip = 1.-smoothstep(.004,.018,edge)*smoothstep(.52,.98,a.y);
    c += lip*(1.-uOpen)*glint*(red*(wash+pulse)+vec3(1.86,.32,.37)*laser);

    float line = fall(gap.y*68./uWidth);
    float flare = .46*line+.092*fall(gap.y*9.)+.076*fall(edge*18.);
    float spec = pow(max(0.,dot(R,dir)),10.);
    float sheen = fall((vLocal.x-.48*vLocal.z+.27)*3.8);
    float bounce = inside*(.09+pool*(.37+.22*sheen)+.45*spec);
    float cut = cap ? .19*fall(edge*19./uWidth) : flare;
    if (n.y<0. && d<.017) {
        vec2 rail = vLocal.xz/uExtent.xz;
        if (uExtent.z<uExtent.x) rail = -rail.yx;
        float bank = fall((rail.x-.16*rail.y)*1.92)*fall((rail.y-.16)*1.68);
        float streak = fall((rail.x+.21*rail.y+.2+.07*skim)*9./sqrt(uWidth));
        float finish = .46+.57*wear.x+.5*grain(rail*vec2(41.,63.)).g;
        cut += -n.y*(.076+.4*bank+.153*streak)*finish;
    }
    float heat = glint*uOpen*(cut+.17*polish+.09*rimLight+bounce)*grainLight;
    c += red*heat+vec3(.29,.095,.082)*max(heat-.54,0.);
    c *= 1.-.94*smoothstep(.18,.83,vSlot);
    outColor = vec4(c,1.);
}
