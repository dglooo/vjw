precision highp float;
uniform sampler2D uNoise;
in vec3 vPoint;
in vec2 vFace, vCast;
flat in vec3 vNormal, vAxis;
flat in vec2 vBlock;
out vec4 colour;

// The same grazing sheet reaches the back of the chasm and the oblique left wall.
vec3 scarlet(float depth) {
    float dist = 1000.*abs(vPoint.y/depth+.014);
    float core = 1.-smoothstep(1.96,2.78,dist);
    float air = .27*exp2(-.218*dist)+.079*exp2(-.043*dist);
    return vec3(1.37,.007,.023)*(core+air);
}

void main() {
    int kind = int(vBlock.x+.5);
    float d = max(.01,-vPoint.z), y = vPoint.y;
    if (kind == 10) {
        vec3 ash = texture(uNoise,vPoint.xy*.059).rgb;
        float dust = .145*smoothstep(.896,.995,ash.r)*ash.g;
        colour = vec4(vec3(.011+.013*ash.b+dust)+scarlet(d),1.);
        return;
    }

    // The cast extends across the wall panels. Individual treads carry their own pits and formwork.
    bool wall = kind == 6 || kind == 7;
    vec2 st = wall && abs(vAxis.x)>.5 ? vPoint.zy : vCast;
    vec3 fine = texture(uNoise,st*.38,-.74).rgb;
    vec3 pit = texture(uNoise,st*.082,-.41).rgb;
    vec3 stain = texture(uNoise,st*.021).rgb;
    float drag = texture(uNoise,st*vec2(.184,.009)).b;
    float hole = smoothstep(.745,.924,pit.r+.11*(fine.b-.5));
    float nick = smoothstep(.752,.93,texture(uNoise,st*.082+vec2(.00027,.00039),-.41).r);
    float grit = 1.+.46*(fine.g-.5)+.23*(fine.b-.5)+.31*(pit.g-.5)+.23*(stain.r-.5);
    grit += (drag-.5)*(wall ? .41 : .145);
    grit += .52*max(0.,nick-hole);
    grit *= 1.-.862*max(hole,.72*smoothstep(.82,.966,fine.r));
    vec2 px = max(fwidth(vFace),vec2(.00001));
    vec2 edge = exp2(-1.65*min(vFace,1.-vFace)/px);
    float bevel = max(edge.x,edge.y);
    float top = max(0.,vAxis.y), side = abs(vAxis.x), under = max(0.,-vAxis.y);
    float key = max(0.,dot(vNormal,normalize(vec3(.82,.53,.31))));
    float wash = smoothstep(.072,.98,vFace.x);
    float light = .092;
    vec3 red = vec3(0.);

    if (kind == 0) {
        // Facing risers lose the skylight at the foot of the next step.
        light = (.55+.42*wash)*(.78+.22*smoothstep(.48,.95,vFace.y));
        light = mix(light,1.28-.29*(1.-vFace.y),top);
        light = mix(light,.23+.31*key,side);
        bevel *= .54+.35*wash;
    } else if (kind == 1) {
        light = .078+.94*top+.19*key;
        bevel *= .35;
    } else if (kind == 2) {
        light = .072+.86*side+1.04*top+.12*key;
        bevel *= .13+.62*side+.76*top;
    } else if (kind == 3) {
        light = .13+.16*wash+under*(.36+.24*wash)+side*(.09+.85*key);
        light += .48*smoothstep(.79,1.,vFace.x)*max(0.,vAxis.z);
        light *= .64+.42*(1.-vFace.y);
        bevel *= .093+.48*wash;
    } else if (kind == 4) {
        light = .39+.55*wash+.27*key;
        light = mix(light,1.18,top);
        light = mix(light,.116+.12*wash,under);
        light = mix(light,.55+.56*key,side);
        bevel *= .42;
    } else if (kind == 5) {
        colour = vec4(vec3(1.32,.013,.037)*(.72+.31*grit)+bevel*vec3(.41,.082,.062),1.);
        return;
    } else if (kind == 6) {
        float cut = smoothstep(-.038,.06,y+.25*d-3.07);
        float shaft = 1.-smoothstep(-.74,.96,y-.94*d+5.87);
        float bounce = smoothstep(1.6,3.42,-y)*(1.-smoothstep(9.72,12.2,d));
        light = .079+.817*cut*shaft+.64*bounce;
        light *= .17+.83*side;
        bevel *= .035;
        red = scarlet(d);
    } else if (kind == 7) {
        float slit = y+.64*d-7.68;
        float shaft = smoothstep(-.47,.52,slit)*(1.-smoothstep(1.49,3.9,slit));
        float shade = 1.-smoothstep(15.,23.,d);
        float spill = exp2(-.84*abs(y-.44))*.23;
        light = (.046+(.089+.74*shaft+spill)*shade)*(.37+.63*side);
        light *= .41+.59*smoothstep(-.68,.02,y);
        bevel *= .04;
        red = scarlet(d)*smoothstep(16.,18.6,d);
    } else if (kind == 8) {
        light = .26+.56*side+.74*top;
        bevel *= .36;
    } else {
        light = .063+.19*under+.13*wash;
        bevel *= .066;
    }

    float chalk = light*grit*vBlock.y+bevel*(.48+.65*fine.g);
    vec3 stone = chalk*vec3(1.008,.997,.986)+vec3(0.,.001,.005);
    colour = vec4(stone+red,1.);
}
