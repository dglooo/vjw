precision highp float;
uniform mat4 projectionMatrix;
uniform vec4 uMotion; // tape position, seconds, sustained low end, moving bass
uniform float uCrowd;
in vec2 uv;
out vec3 vPosition, vNormal;
out vec2 vGrid;
flat out float vKind;

vec3 front(float t, float side, float phase) {
    float s = sin(t), c = cos(t);
    float roll = sin(phase + 2.8*t);
    float bow = exp(-2.7*t*t);
    return vec3(
        2.71*s + .16*c*side + .027*roll,
        .411*t + .321*t*t*t - .035 + (.46+.16*(1.-c))*side
            + (.038+.055*uMotion.w)*roll + .054*bow*uMotion.z,
        -3.85 - 2.96*(1.-c) + .44*bow*uMotion.z
            + (.045+.115*uMotion.w)*sin(phase+4.*t)*side
    );
}

#ifdef BLANK
in vec3 position, normal;
in vec4 cut;
uniform sampler2D uNoise;

mat2 spin(float a) {
    float c=cos(a), s=sin(a);
    return mat2(c,s,-s,c);
}

void main() {
    float age = uMotion.y - cut.z;
    if (cut.w == 0. || age > 1.24) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    vec4 r = texelFetch(uNoise,ivec2(gl_InstanceID,17),0);
    float scale = (1.-smoothstep(.94,1.24,age))*(.85+.23*r.y);
    vec3 p = position*vec3(.032+.019*cut.w,.029+.068*cut.w,.014)*scale;
    vec3 n = normal;
    mat2 a=spin(age*(r.x-.5)*17.), b=spin(age*(r.y-.5)*21.), c=spin(age*(r.z-.5)*14.);
    p.xz = a*p.xz; n.xz = a*n.xz;
    p.yz = b*p.yz; n.yz = b*n.yz;
    p.xy = c*p.xy; n.xy = c*n.xy;
    float t = cut.x/40.;
    vec3 origin = front(t,cut.y/4.5-1.,uMotion.x*.049087385);
    float close = smoothstep(.74,.99,r.w)*(1.-smoothstep(.17,.47,abs(t)));
    vec3 velocity = vec3((r.y-.57)*1.56 - .16, (r.z-.46)*.89, 1.06+1.34*r.w+1.31*close);
    velocity.xy *= .66+.38*uCrowd;
    velocity.xy = mix(velocity.xy,vec2((r.y-.5)*.49,.338)-.65*origin.xy,close);
    p += origin + velocity*age;
    p.z += .027;
    p.y -= .62*age*age;
    vPosition = p;
    vGrid = uv;
    vNormal = n;
    vKind = abs(normal.z);
    gl_Position = projectionMatrix * vec4(p,1.);
}
#else
void main() {
    float side = uv.y*2.-1.;
    float phase = uMotion.x*.049087385;
    vec3 p;
    float column;
    int id = gl_InstanceID;
    if (id == 0) {
        float t = (uv.x-.5)*5.;
        p = front(t,side,phase);
        vec3 u = front(t+.001,side,phase) - p;
        vNormal = normalize(cross(u,front(t,side+.01,phase)-p));
        column = t*40.;
    } else if (id == 1) {
        float t = mix(-2.95,9.6,uv.x);
        float c = cos(t), s = sin(t);
        float depth = 9.9+3.24*s;
        vec2 arc = vec2(-.56-1.094*c + .056*side*c, .5-.218*t+.2*(1.-c)+(.155-.079*s)*side);
        arc.y += (.025+.052*uMotion.w)*sin(phase+t);
        p = vec3(arc*depth/3.85,-depth);
        vNormal = vec3(-c,0.,-s);
        column = (3.2-t)*19.;
    } else if (id == 2) {
        float t = (uv.x-.5)*3.86;
        float depth = 14.6 + 1.6*cos(t);
        vec2 arc = vec2(1.58*sin(t),.655-1.21*t*t+.091*side+.043*sin(t*5.-phase));
        p = vec3(arc*depth/3.85,-depth);
        vNormal = vec3(.5*t,.15,1.);
        column = t*51.;
    } else {
        // Foreshortened pool of rectangular projections under the near tape.
        float t = uv.x*2.-1.;
        vec2 arc = vec2(t*(2.45-.68*side)+.68-.49*side, -.545+.435*side+.18*t);
        p = vec3(arc*4.92,-18.94);
        vNormal = vec3(0.,1.,0.);
        column = t*25.;
    }
    vPosition = p;
    vKind = float(id);
    vGrid = vec2(column+uMotion.x,uv.y*9.);
    gl_Position = projectionMatrix * vec4(p,1.);
}
#endif
