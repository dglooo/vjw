precision highp float;
uniform sampler2D uPlate, uNoise;
uniform vec3 cameraPosition;
uniform mat4 modelMatrix;
uniform float uFlow, uClock, uSwing, uFlutter, uForce, uCast, uSnare;
in vec3 vWorld, vNormal, vLocal;
flat in int vPart;
out vec4 frag;
float sq(float x) { return x*x; }
vec3 timber(vec3 p) {
  float u = p.x/407.;
  float q = u/(1.43-.43*u);
  float x = 1118.+204.*q, y = 470.5+(323.5-p.y)*(1.+.42*q);
  float crown = 512.+207.*sqrt(max(0.,4.*u*(1.-u)));
  // Use the clean lengths of stave on either side of the old knocker and arm.
  y = clamp(y,max(6.,160.-1.68*(x-1118.)),906.);
  const vec2 film = vec2(1672.,941.);
  vec3 wood = texture(uPlate,vec2(x,y)/film).rgb;
  float palm = (1.-smoothstep(1149.,1177.,x))*(1.-smoothstep(342.,391.,y))*smoothstep(185.,221.,y);
  float iron = smoothstep(1182.,1217.,x)*(1.-smoothstep(1288.,1314.,x))
      *smoothstep(253.,298.,y)*(1.-smoothstep(688.,720.,y));
  wood = mix(wood,texture(uPlate,vec2(1169.+(x-1118.)*.56,y-3.)/film).rgb,palm);
  wood = mix(wood,texture(uPlate,vec2(1159.+(x-1182.)*.43,y)/film).rgb,iron);
  if (p.z < -.015) {
    vec3 side = texture(uPlate,vec2(1296.-.73*p.z,y)/film).rgb;
    return vec3(.008,.008,.006)+side*.35+exp(p.z*.9)*.12;
  }
  float planks = abs(fract(p.x/50.9)-.5);
  float groove = 1.-smoothstep(.456,.496,planks);
  vec2 grain = texture(uNoise,p.xy*vec2(.017,.00061)).rg;
  float glint = smoothstep(.85,1.,grain.x);
  float light = exp(-sq((p.x-132.-94.*sin(.76*uFlow)-172.*uSwing)/105.));
  float drop = smoothstep(.83,1.,texture(uNoise,vec2(p.x*.009,p.y*.0014+uClock*.073)).r);
  float shine = (.18+.64*light+uForce*.13)*smoothstep(140.,650.,p.y);
  wood *= vec3(1.23,1.09,.97)*(.71+shine)*(.74+.4*grain.y);
  wood += vec3(.53,.7,.94)*(drop+glint)*(.26+shine)*.32;
  wood *= mix(.56,1.,groove);
  wood *= 1.-.72*exp(-sq((p.x-54.)/52.)-sq((p.y-493.)/58.));
  wood *= 1.-.62*exp(-sq((p.x-303.)/49.)-sq((p.y-381.)/86.));
  wood *= 1.-.42*exp(-sq((p.x-297.)/48.)-sq((p.y-306.)/133.));
  float rim = 1.-smoothstep(.5,4.,min(crown-p.y,min(p.x,407.-p.x)));
  return wood+rim*(.068+.24*grain.y)*vec3(.43,.3,.16);
}

void main() {
  if (uCast > .5) { frag = vec4(1.); return; }
  vec3 p = vLocal;
  if (vPart == 4) { frag = vec4(timber(p),1.); return; }
  vec3 n = normalize(vNormal), eye = normalize(cameraPosition-vWorld);
  if (vPart==3) {
    // Average the response of the loose ends into the crown to keep the
    // tiny overlapping curls from turning into separate specular points.
    vec3 radial = normalize(mat3(modelMatrix)*(p-vec3(0.,48.,-6.)));
    n = normalize(mix(n,radial,.88));
  }
  if (dot(n,eye)<0.) n = -n;
  vec3 lamp = normalize(vec3(.75,.47,-.56));
  vec3 moon = normalize(vec3(-.74,.47,-.61));
  vec2 grain = texture(uNoise,p.xy*.009+p.z*.0012).rg;
  float fresnel = 1.-max(0.,dot(n,eye));
  float warm = max(0.,dot(lamp,n)), cool = max(0.,dot(moon,n));
  vec3 gold = vec3(1.,.605,.26), blue = vec3(.53,.75,1.);
  float damp = .38+.72*grain.x;
  vec3 color;
  if (vPart == 5) {
    float spark = max(0.,dot(n,normalize(eye+moon)));
    color = vec3(.012,.018,.024)+damp*(warm*gold+cool*blue)*(.24+.53*fresnel);
    color = .68*color+pow(spark,71.)*blue*1.05;
  } else if (vPart == 6) {
    vec3 silk = normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    float silkLight = abs(dot(silk,moon));
    color = vec3(.54,.044,.023)*(.11+.41*silkLight+.12*grain.x+.15*uSnare);
    color += vec3(.26,.135,.084)*sq(silkLight)*damp;
  } else {
    float wet = pow(grain.r,4.)*(.32+.15*uFlutter);
    float sky = smoothstep(-260.,325.,vWorld.y);
    vec3 edge = warm*gold*(.76+.5*uSwing)+cool*blue*.87;
    float shine = .11+fresnel*fresnel*.8;
    color = vec3(.012,.018,.021)*(.53+.42*grain.y+.18*sky);
    color += (edge*shine*(.31+.69*sky)+wet*blue*.032)*damp;
    if (vPart==2) {
      color = vec3(.015,.013,.012)+gold*.025*max(n.x,0.);
      color += edge*pow(fresnel,3.6)*(.42+.63*sky);
    }
    if (vPart==3) {
      color = vec3(.013,.017,.018)+edge*(.026+1.23*pow(fresnel,2.2))*(.65+.34*grain.g);
    }
    if (vPart==0 || vPart==7) {
      // The wet twill is deepest in the underfolds.
      float pleat = .5+.5*cos(14.*atan(p.z,p.x)+p.y*.003);
      color *= .75+.36*pleat;
      color += edge*pow(fresnel,3.)*(.14+.31*sky);
      color += blue*(.014+.017*pleat)*sq(max(0.,dot(n,normalize(vec3(-.62,.76,.16)))));
    }
    if ((vPart==7 || vPart==2) && p.y>577.) {
      color = mix(color,vec3(.016,.017,.018),.98*smoothstep(577.,598.,p.y));
    }
    if (vPart==1) color *= .78;
  }
  frag = vec4(color,1.);
}
