in vec3 vPos;
flat in vec3 vSee, vGlow, vForm;
flat in vec2 vLook;
out vec4 pixel;

const vec3 SIDE = vec3(.74,.22,.63), LOW = vec3(-.64,.03,.77), OVER = vec3(0.,.46,-.89), LEFT = vec3(-.86,.26,-.44), RIGHT = vec3(.87,.24,-.43);

// A dark hall with a few hard lamps. Each flat side of a shard either finds one or stays black.
void main() {
  vec3 n = normalize(cross(dFdx(vPos),dFdy(vPos)));
  if (dot(n,vSee) < 0.) n = -n;
  vec3 bounce = reflect(-vSee,n);
  float key = 1.7*smoothstep(.45,.94,dot(bounce,KEY))+.9*smoothstep(.62,.97,dot(bounce,SIDE))
    +1.2*smoothstep(.55,.96,dot(bounce,LOW))+.25*max(dot(n,KEY),0.)+.03;
  float over = smoothstep(.70,.98,dot(bounce,OVER));
  float back = smoothstep(.35,.95,dot(bounce,LEFT))+smoothstep(.35,.95,dot(bounce,RIGHT))+over;
  vec3 col = vec3(.90,.94,1.)*(vForm.x*key+vForm.y*over);
  col += vec3(.86,.93,1.)*(vForm.z*(1.15+4.4*back)+vLook.x*(.25+key+back));
  col += vec3(.74,1.,.015)*vLook.y*(.05+key+.7*back);
  pixel = vec4(min(col,2.4)+vGlow,1.);
}
