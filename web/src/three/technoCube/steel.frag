uniform vec3 cameraPosition;
centroid in vec3 vPoint, vNormal, vStock;
flat in float vFinish;
out vec4 outColor;

// Reflection cards in a dark room. Broaden their edges on rough stock.
float band(float d,float w,float r) { return 1.-smoothstep(w,w+r,abs(d)); }
void main() {
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(cameraPosition-vPoint);
    float scan = cut(vPoint.y);
    float lit = red(vPoint);
    vec3 hue = mix(ice,ruby,lit);
    float chase = .5+.5*cos(6.*vStock.x+vPoint.y*3.-1.8*uFlow);
    if (vFinish>=4.) {
        vec3 lamp = vFinish==4. ? ice*(.59+.35*chase)
            : vFinish==5. ? hue*(.52+1.39*chase)
            : vFinish==6. ? mix(hue,ice,.57)*(2.7+1.8*uSpark)
            : hue*mix(1.32+.43*chase,2.6+.9*chase,lit)+hue*.77*uSpark;
        outColor = vec4(lamp + scan*ruby,1.);
        return;
    }
    vec3 ray = reflect(-eye,n);
    vec3 p = vPoint + ray*2.7;
    float brushing = 570.*(vStock.y+vStock.z+.023*vStock.x);
    float marks = sin(brushing)*sin(.17*brushing)*(1.-smoothstep(1.2,5.8,fwidth(brushing)));
    vec2 cells = vec2(vStock.x*76.,brushing*.34);
    float grain = (hash(floor(cells))-.5)*(1.-smoothstep(.73,1.94,length(fwidth(cells))));
    float bevel = smoothstep(.14,.88,length(fwidth(n)));
    float rough = clamp(.39-.09*vFinish+.048*marks+.051*grain+.13*bevel,.06,.5);
    float x = p.x-.47*p.z+.22*p.y+.58*sin(uClock*.44);
    float y = p.y+.29*p.x-.52*p.z;
    float w = 1.52*rough;
    float key = band(x+1.07,.4,w)*band(y-.14,2.1,w);
    float grille = mix(.27+.73*band(fract(y*1.32)-.5,.34,.086+w*.16),.82,smoothstep(.12,.6,fwidth(y)));
    float side = band(x-2.21,.27,w)+.59*band(x-2.91,.052,w);
    float strip = band(y+1.54,.13,w)+.47*band(y+1.27,.05,w);
    float roof = band(p.y-.24*p.z-2.1,.45,w);
    float bounce = .21*bell((p.y+2.6)*.91)+.018;
    vec3 room = ice*bounce+vec3(1.,.99,.95)*(2.86*key*grille+2.03*strip);
    room += vec3(.57,.78,1.)*(side*1.44+roof*1.03);
    room += hue*(.055+.72*band(p.z+.38*p.x,.13,w));
    // The rotor and illuminated cables are reflected inside the milled lips.
    float inner = max(0.,dot(ray,-normalize(vPoint)));
    room += hue*(.17+1.48*pow(inner,7.))*bell(4.8*(p.y-.21*p.x));
    room += ruby*lit*(.35+.36*inner)*band(p.x+p.z,.7,w);
    float coat = vFinish==0. ? .005 : vFinish==1. ? .15 : vFinish==2. ? .58 : .92;
    float grazing = pow(1.-clamp(dot(n,eye),0.,1.),4.);
    vec3 f0 = vec3(.56,.57,.58);
    vec3 steel = sqrt(room*mix(f0,vec3(1.),grazing)*coat);
    steel *= (.94-.61*rough)*(1.+.062*marks+.029*grain);
    steel += ice*(.12*grazing+.035*vFinish)*min(1.,vFinish);
    steel *= 1.-.51*smoothstep(4.9,6.5,length(cameraPosition-vPoint));
    steel = min(steel,.48)+.37*(1.-exp(-max(steel-.48,0.)/.37));
    steel += ruby*(1.3*scan+.35*cut(vPoint.y+.135*ray.y));
    steel += vec3(1.,.42,.28)*uLaser*uOpen*bell(214.*(vPoint.y-uSlice));
    outColor = vec4(steel,1.);
}
