import * as T from 'three'

// Bake frames into a single buffer per independently moving part.
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,metalness:.06})
const colors=new Map(), point=new T.Vector3(), orientation=new T.Quaternion(), euler=new T.Euler()
export const sides=[-1,1], pi=Math.PI
export const black=0x101929, steel=0x4c5c70, bone=0xffefd4, orange=0xff6e24

function pigment(c) {
  if (!colors.has(c)) {
    const light=typeof c==='string' && c.startsWith('+')
    colors.set(c,new T.Color(light?c.slice(1):c).multiplyScalar(light?2.4:1).toArray())
  }
  return colors.get(c)
}

function oct(w,d,cut) {
  const u=w/2, v=d/2, c=Math.min(cut,u*.99,v*.99)
  if (!c) return [[-u,-v],[u,-v],[u,v],[-u,v]]
  return [[-u+c,-v],[u-c,-v],[u,-v+c],[u,v-c],[u-c,v],[-u+c,v],[-u,v-c],[-u,-v+c]]
}

export class Part {
  constructor(root) {
    this.root=root
    this.vertices=[]
    this.colors=[]
    this.matrix=new T.Matrix4()
  }
  frame(x,y,z,rx,ry,rz,fn) {
    const old=this.matrix
    const m=new T.Matrix4().makeRotationFromEuler(euler.set(rx,ry,rz)).setPosition(x,y,z)
    this.matrix=new T.Matrix4().multiplyMatrices(old,m)
    fn()
    this.matrix=old
  }
  tri(a,b,c,col) {
    const [r,g,h]=pigment(col)
    for (const p of [a,b,c]) {
      const v=point.fromArray(p).applyMatrix4(this.matrix)
      this.vertices.push(v.x,v.y,v.z)
      this.colors.push(r,g,h)
    }
  }
  // Convex sections in XZ (vertical) or ZY (longitudinal), bottom to top.
  // An array of colours can address successive bands of the same solid.
  loft(rings,color) {
    const n=rings[0].length
    const tint=i=>Array.isArray(color)?color[Math.min(color.length-1,i)]:color
    const last=rings.length-1, foot=rings[0], top=rings[last]
    for (let i=1;i<n-1;++i) {
      this.tri(foot[0],foot[i],foot[i+1],tint(0))
      this.tri(top[0],top[i+1],top[i],tint(last))
    }
    for (let j=0;j<last;++j) {
      const a=rings[j], b=rings[j+1]
      for (let i=0;i<n;++i) {
        const k=(i+1)%n
        this.tri(a[i],b[i],b[k],tint(j))
        this.tri(a[i],b[k],a[k],tint(j))
      }
    }
  }
  box(x,y,z,w,h,d,col,cut=0) {
    const ring=oct(w,d,cut)
    this.loft(sides.map(s=>ring.map(([a,b])=>[a+x,y+h*.5*s,b+z])),col)
  }
  // [height, length, width, x offset, z offset]
  stack(x,y,z,rows,col,cut=.04) {
    this.loft(rows.map(([h,w,d,u=0,v=0])=>oct(w,d,cut).map(([a,b])=>[a+x+u,y+h,b+z+v])),col)
  }
  // [x, y, z, width, height] along the bow-stern axis.
  hull(rows,col,cut=.04) {
    this.loft(rows.map(([x,y,z,w,h])=>oct(w,h,cut).map(([a,b])=>[x,y+b,z+a])),col)
  }
  // Vertical polygon sections [height, x radius, z radius, x shift, z shift].
  round(x,y,z,rows,col,n=8,phase=pi/n) {
    this.loft(rows.map(([h,r,d=r,u=0,v=0])=>Array.from({length:n},(_,i)=>{
      const t=i*2*pi/n+phase
      return [x+u+Math.cos(t)*r,y+h,z+v+Math.sin(t)*d]
    })),col)
  }
  disc(x,y,z,r,h,col,n=8) {
    this.round(x,y,z,[[-h/2,r],[h/2,r]],col,n)
  }
  gem(x,y,z,w,h,d,col,n=7) {
    this.round(x,y,z,[[-h*.5,w*.15,d*.15],[-h*.12,w*.5,d*.5],[h*.22,w*.43,d*.43],[h*.5,w*.18,d*.18]],col,n)
  }
  rod(a,b,r,col,end=r,n=6) {
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a))
    const length=axis.length()
    orientation.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
    const old=this.matrix
    const m=new T.Matrix4().makeRotationFromQuaternion(orientation).setPosition(...a)
    this.matrix=new T.Matrix4().multiplyMatrices(old,m)
    this.round(0,0,0,[[0,r],[length,Math.max(end,.0001)]],col,n)
    this.matrix=old
  }
  finish(name='',x=0,y=0,z=0) {
    if (!this.vertices.length) return
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geom.computeVertexNormals()
    const mesh=new T.Mesh(geom,mat)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    mesh.position.set(x,y,z)
    mesh.userData.y=y
    this.root.add(mesh)
    return mesh
  }
}

const palettes={
  kazdel:    [0x384259,0xf3e0b9,0xb32333,0xfc7845,0x22283c],
  ursus:     [0x58716d,0xe3ebe4,0xc04b23,0xf2ac4e,0x283940],
  kazimierz: [0xeee8de,0xfffcf3,0x2440ad,0xf7b83a,0x27325e],
  columbia:  [0xccdae2,0xfaf7ef,0x0786ac,0xffb11c,0x1e3755],
  seaborn:   [0x346d90,0x97e4e6,0x934cce,0xff8c66,0x1a265b],
}
export function livery(faction,team) {
  const [shell,pearl,paint,trim,dark]=palettes[faction]||palettes.columbia
  const light=team?'+#ff4626':'+#19d9ff'
  const flag=team?0xff4c28:0x00bee8
  return {shell,pearl,paint,trim,dark,light,flag}
}
