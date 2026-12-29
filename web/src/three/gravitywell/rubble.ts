import { GLSL3, IcosahedronGeometry, InstancedMesh, Object3D, RawShaderMaterial } from 'three'

export function rubble() {
  const geometry=new IcosahedronGeometry(1,1)
  const vertex=geometry.getAttribute('position')
  for(let i=0;i<vertex.count;i++) {
    const x=vertex.getX(i),y=vertex.getY(i),z=vertex.getZ(i)
    const r=1+.21*Math.sin(26*x+11*y+37*z)
    vertex.setXYZ(i,x*r,y*r,z*r)
  }
  geometry.computeVertexNormals()
  const material=new RawShaderMaterial({
    glslVersion:GLSL3,
    vertexShader:`
      in vec3 position,normal;
      in mat4 instanceMatrix;
      uniform mat4 projectionMatrix,modelViewMatrix;
      out vec3 n,p;
      void main(){
        n=mat3(instanceMatrix)*normal;
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      precision highp float;
      in vec3 n,p;
      out vec4 frag;
      void main(){
        vec3 a=normalize(n);
        float grain=fract(dot(fract(p*vec3(12.35,3.93,18.1)),vec3(16.3,72.5,12.81)));
        float rim=pow(max(0.,1.-abs(a.z)),2.);
        vec3 light=mix(vec3(.012,.69,.68),vec3(.95,.35,.074),smoothstep(-.3,.3,a.x));
        frag=vec4((.018+.023*grain)+(.045+.69*rim)*light*(.21+grain),1.);
      }`,
  })
  const mesh=new InstancedMesh(geometry,material,37)
  mesh.frustumCulled=false
  const rock=new Object3D()
  function update(t:number,distance:number,open:number,kick:number,snare:number){
    const c=Math.cos(open*Math.PI*.5),s=Math.sin(open*Math.PI*.5)
    for(let i=0;i<mesh.count;i++){
      const a=i*17.73+.36
      const phase=((i*5.3+.27*distance+t*(.41+.23*Math.sin(a)))%13.8)/13.8
      const size=(.031+.094*(.5+.5*Math.cos(a*3.61)))*Math.min(1,phase*10,(1-phase)*10)
      const x=5.94*Math.sin(a)+.16*snare*Math.cos(a)
      const y=6.67-phase*(9.4+4.05*phase)-kick*.32
      rock.position.set(c*x-s*y,s*x+c*y,-4.28-(i*3.74)%10.7+.44*Math.sin(t+a))
      rock.rotation.set(t*.5+a,t*.42+a,i+.49*snare)
      rock.scale.set(size,.86*size,size*(1.09+.33*Math.cos(a)))
      rock.updateMatrix()
      mesh.setMatrixAt(i,rock.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  return {mesh,update}
}
