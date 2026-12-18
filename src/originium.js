import * as T from 'three'
import {Batch} from './scenery.js'

// A dodecahedron with one broad pentagon facing +Z. Splitting each face at
// its centre gives a continuous distance to the five polished edges.
function cutStone(){
  const phi=(1+Math.sqrt(5))/2,r=.316,h=r/(2*phi)
  const pentagon=(radius,z,phase=0)=>Array.from({length:5},(_,i)=>{
    const a=1.39+(i+phase)*2*Math.PI/5
    return new T.Vector3(radius*Math.cos(a),radius*Math.sin(a),z)
  })
  const crown=pentagon(r,r+h),belt=pentagon(r*phi,h),back=pentagon(r*phi,-h,.5)
  const points=[],inset=[]
  function face(vertices){
    const center=vertices.reduce((sum,p)=>sum.add(p),new T.Vector3()).multiplyScalar(.2)
    vertices.forEach((p,i)=>{
      points.push(...center,...p,...vertices[(i+1)%5])
      inset.push(1,0,0)
    })
  }
  function pair(vertices){
    face(vertices)
    face(vertices.map(p=>p.clone().negate()).reverse())
  }
  pair(crown)
  for(let i=0;i<5;i++){
    const j=(i+1)%5
    pair([crown[i],belt[i],back[i],belt[j],crown[j]])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('inset',new T.Float32BufferAttribute(inset,1))
  geo.computeVertexNormals()
  return geo
}

// Draw the dark outer glass, fractured amber inclusions and luminous seal
// in the same pass. All three are attached to the cut, even in motion.
const vertexShader=`
  attribute float inset;
  varying vec3 localPoint, facet, eyeNormal;
  varying float edge;
  void main(){
    localPoint=position;
    facet=normal;
    eyeNormal=normalMatrix*normal;
    edge=inset;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader=`
  varying vec3 localPoint, facet, eyeNormal;
  varying float edge;
  uniform float pulse, opacity;
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
    vec3 n=normalize(eyeNormal);
    vec3 p=localPoint-.4136*facet;
    // Sample in each facet's own plane so the lower facets don't streak.
    vec3 axis=abs(facet.y)>.8?vec3(1,0,0):vec3(0,1,0);
    vec3 u=normalize(cross(axis,facet));
    vec2 s=vec2(dot(p,u),dot(p,cross(facet,u)))*15.+facet.xy*5.;
    float cloud=grain(s)*.51+grain(s*2.29)*.28+grain(s*5.77)*.14+grain(s*12.)*.07;
    float front=step(.99,facet.z);
    float sky=smoothstep(.08,.84,n.y);
    float gleam=smoothstep(.69,.95,dot(n,normalize(vec3(.54,.79,.36)))+p.x*.46-p.y*.27);
    vec3 glass=mix(vec3(.027,.035,.060),vec3(.155,.245,.315),sky);
    glass+=sky*vec3(.11,.16,.2)*smoothstep(-.16,.19,p.y+.47*p.x);
    glass=mix(glass,vec3(.85,.96,1.),gleam*(.66+.34*smoothstep(-.12,.16,p.y-p.x)));
    float centre=1.-smoothstep(.035,.31,length(p)+.19*(cloud-.5));
    float ember=smoothstep(.25,.77,cloud)*centre*pulse;
    float fire=(.19+.81*ember)*(.38+.62*centre);
    fire*=mix(.68*(1.-.74*sky),1.28,front);
    vec3 gold=mix(vec3(.99,.36,.044),vec3(1.,.71,.24),smoothstep(.11,.86,ember));
    vec3 col=glass+gold*fire;
    float rim=1.-smoothstep(.015,.055,edge);
    col*=1.-.32*rim;
    col+=rim*vec3(.50,.66,.8)*max(0.,n.y*.78+n.x*.43);
    col+=vec3(.97,.49,.105)*(1.-smoothstep(.03,.31,n.z))*(.29+.4*rim);

    // Keep the opening in the square legible at board and shoulder scale.
    vec2 q=localPoint.xy-vec2(-.038,.036);
    q=mat2(.904,.427,-.427,.904)*q;
    float d=max(abs(q.x),abs(q.y));
    float aa=clamp(.55*fwidth(d),.001,.036);
    float line=abs(d-.102);
    float seal=1.-smoothstep(.025-aa,.025+aa,line);
    // A small break in the top stroke is visible only at close range.
    float gap=1.-smoothstep(.005,.012,abs(q.x+.057));
    seal*=1.-gap*step(.06,q.y)*(1.-smoothstep(.003,.010,aa));
    col*=1.-.39*front*(1.-smoothstep(.035,.088,d));
    col+=front*vec3(1.,.34,.046)*.82*exp(-23.*line)*pulse;
    col=mix(col,vec3(1.,.965,.78),seal*front);
    gl_FragColor=sRGBTransferEOTF(vec4(col,opacity));
    #include <colorspace_fragment>
  }`

function prime(parent,ready,carried){
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,transparent:!ready,depthWrite:ready,
    uniforms:{pulse:{value:1},opacity:{value:ready?1:.64}}
  })
  const jewel=new T.Mesh(cutStone(),material)
  jewel.name='至纯源石'
  jewel.userData.scenery=true
  jewel.scale.setScalar(carried?.45:ready?1:.7)
  parent.add(jewel)
  if(!carried){
    const glow=new T.Mesh(new T.PlaneGeometry(1.65,1.65),new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        varying vec2 point;
        void main(){
          point=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 point;
        void main(){
          float a=1.-smoothstep(.39,.82,length(point));
          gl_FragColor=vec4(1.,.58,.19,a*a*.62);
        }`
    }))
    glow.userData.scenery=true
    glow.renderOrder=-1
    jewel.add(glow)
  }
  return jewel
}

export function makeBeacon(parent,ready,carried=false,lift=0){
  const halo=new Batch(),motes=new Batch()
  const jewel=prime(parent,ready,carried)
  if(!carried){
    halo.ring(0,.067,0,.63,.022,6,0xffd45e)
    halo.ring(0,.065,0,.54,.041,36,0xff9428)
    halo.ring(0,.066,0,.48,.009,36,0xfff4bd)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3, x=Math.cos(a),z=Math.sin(a)
      halo.box(x*.63,.075,z*.63,.122,.016,.071,0xfff8ba,-a)
    }
    // Keep the triangular glints beside the seal, outside its silhouette.
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const x=side*[.48,.62,.52][i],y=(i-1)*.36+side*.042
      const w=i===1?.047:.03,h=side*(i===1?-w:w)
      motes.tri([x-w,y-h*.7,0],[x+w,y-h*.7,0],[x,y+h,0],i===1?0xffefb8:0xffb75a)
    }
    halo.mesh(parent,true,ready?.94:.59)
  }
  const sparks=carried?null:motes.mesh(parent,true,.9)
  const y=carried?1.58:lift+(ready?.87:.57)
  const frame=time=>{
    const bob=Math.sin(time*2.4)
    // The two seats face opposite ways. The parent handles the half-turn.
    jewel.rotation.set(-Math.PI/4+.085*Math.sin(time*1.12),.09+.19*Math.sin(time*.87),.075*Math.sin(time*.74),'YXZ')
    jewel.position.set(carried?.5:0,y+bob*(carried?.038:.061),carried?.16:0)
    jewel.material.uniforms.pulse.value=.98+bob*.105
    if(sparks){
      sparks.scale.setScalar(ready?1:.76)
      sparks.rotation.set(-Math.PI/4,0,.12*Math.sin(time*1.45))
      sparks.position.y=y+Math.sin(time*2.4+.25)*.085
    }
  }
  frame(0)
  return frame
}
