precision highp float;
in vec3 vWorld, vLocal, vN, vFace;
flat in float vLean;
out vec4 color;
void main() {
  vec2 uv = vLocal.xy;
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5;
  float pearl = (1. - smoothstep(.18, .4, abs(vLean - .55))) * smoothstep(.06,.28,vLean);
  float heat = smoothstep(.08, .47, vLean);
#ifdef FLOOR
  vec2 q = vWorld.xz * vec2(.085,.049);
  float matte = .021 + .057 * exp2(-1.56 * dot(q,q));
  color = vec4(vec3(1.,.949,.925) * matte + .013 * grain, 1.);
#elif defined(SHADOW)
  color = vec4(vec3(.009 + .029 * smoothstep(.03,1.,vLocal.y+.52) + .01 * grain), 1.);
#elif defined(FOOT)
  float ao = exp2(-22. * uv.x*uv.x - 35. * uv.y*uv.y);
  color = vec4(vec3(.087,.016,.002) * heat, .91 * ao);
#elif defined(GLINT)
  color = vec4(1., .58, .28, .18 * pearl * exp2(-77. * dot(uv,uv)));
#else
  vec3 n = normalize(vN);
  vec3 face = normalize(vFace);
  float edge = 1. - pow(max(max(abs(face.x), abs(face.y)), abs(face.z)), 19.);
  float sky = max(0., n.y);
  float top = max(0., face.y);
  float side = abs(face.x);
  float ramp = uv.y + .52;
  float key = max(0., dot(n, normalize(vec3(-1.34, 1., -2.17))));
  float seal = .14 + .86 * smoothstep(.0,.29,vWorld.y);
  float rim = edge * (.65 * sky + .22 * key + .12 * side);
  float black = .005 + .045 * side + .15 * key + .244 * sky + rim * .72;
  vec3 body = vec3(1.,.987,.965) * black;
  float facing = .29 + .59 * sky + .22 * key + .49 * side;
  float lacquer = facing * (.55 + .55 * smoothstep(.31,1.,ramp));
  float seam = smoothstep(.96, 1.03, ramp);
  lacquer *= 1. - .27 * seam;
  vec3 orange = vec3(1.26, .221 + .183 * sky, .009) * lacquer;
  orange += vec3(.48,.25,.034) * rim;
  body = mix(body, orange, heat);
  body += vec3(1.,.955,.89) * pearl * (1.81 * top + .8 * rim + 1.25 * pow(max(0.,ramp*.96),24.));
  color = vec4(body * seal + .011 * grain, 1.);
#endif
}
