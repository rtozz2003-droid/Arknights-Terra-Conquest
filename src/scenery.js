import * as T from 'three'
import {valley,apron} from './hangar.js'
const PI=Math.PI
const color=(x)=>new T.Color(x)
export function dice(seed=1290) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
// Batch scenery into vertex-colored triangles. Orient Z toward the viewer.
export class Batch {
  constructor(){this.positions=[];this.colors=[]}
  tri(a,b,c,col){
    this.positions.push(...a,...b,...c)
    const q=color(col)
    for(let i=0;i<3;i++)this.colors.push(q.r,q.g,q.b)
  }
  slab(x,y,z,r,h,n,col,side=col,rot=0,bottom=1,stretch=1){
    const point=(i,t)=>[x+Math.cos(rot+i*2*PI/n)*r*(t?1:bottom),t?y:y-h,z+Math.sin(rot+i*2*PI/n)*r*stretch*(t?1:bottom)]
    for(let i=0;i<n;i++){
      const a=point(i,1),b=point(i+1,1),c=point(i,0),d=point(i+1,0)
      this.tri([x,y,z],b,a,col)
      this.tri(a,b,c,side);this.tri(b,d,c,side)
    }
  }
  box(x,y,z,w,h,d,col,rot=0){
    const p=(i,j,k)=>[x+(i*w*Math.cos(rot)+k*d*Math.sin(rot))/2,y+j*h/2,z+(k*d*Math.cos(rot)-i*w*Math.sin(rot))/2]
    const v=[p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),p(-1,-1,1),p(1,-1,1),p(1,-1,-1),p(-1,-1,-1)]
    for(const [a,b,c,d] of [[0,1,2,3],[4,7,6,5],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]]){
      this.tri(v[a],v[b],v[c],col);this.tri(v[a],v[c],v[d],col)
    }
  }
  ring(x,y,z,r,w,n,col,rot=0,ratio=1){
    const p=(i,s)=>[x+Math.cos(rot+i*PI*2/n)*s,y,z+Math.sin(rot+i*PI*2/n)*s*ratio]
    for(let i=0;i<n;i++){
      const a=p(i,r),b=p(i+1,r),c=p(i,r-w),d=p(i+1,r-w)
      this.tri(a,c,b,col);this.tri(b,c,d,col)
    }
  }
  shard(x,y,z,r,h,tilt,col,lit,rot=.21){
    const p=(i,t)=>[x+r*Math.sin(rot+i*PI*.4)*(t?.87:1)+tilt*t*.68,y+h*.68*t,z+r*Math.cos(rot+i*PI*.4)*(t?.87:1)]
    for(let i=0;i<5;i++){
      const a=p(i,0),b=p(i+1,0),c=p(i,1),d=p(i+1,1)
      const shade=color(col).multiplyScalar(i%2?1.52:.76)
      this.tri(a,b,c,shade);this.tri(b,d,c,shade)
      this.tri(c,d,[x+tilt,y+h,z],i%2?lit:color(lit).multiplyScalar(.58))
    }
  }
  mesh(parent,flat=false,opacity=1){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.computeVertexNormals()
    const mat=new (flat?T.MeshBasicMaterial:T.MeshStandardMaterial)({vertexColors:true,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1})
    const mesh=new T.Mesh(geo,mat)
    mesh.castShadow=mesh.receiveShadow=!flat
    mesh.userData.scenery=true
    parent.add(mesh)
    return mesh
  }
}
export function clearScenery(parent){
  parent.traverse(m=>{if(m.userData.scenery){m.geometry.dispose();m.material.dispose()}})
  parent.clear()
}
export function lighting(scene,hero=false){
  const sky=new T.HemisphereLight(0xe0f1ff,hero?0xc39381:0x91a3ad,1.72)
  const sun=new T.DirectionalLight(hero?0xffe0b0:0xffefd6,2.35)
  sun.position.set(-5,9,4)
  const rim=new T.DirectionalLight(hero?0xffcf91:0xb1ecff,1.35)
  rim.position.set(3,4,-7)
  scene.add(sky,sun,rim)
  const span=hero?3.3:16
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.1,far:40})
  sun.shadow.normalBias=hero?.004:.023
  sun.shadow.bias=-.00034
  sun.shadow.camera.updateProjectionMatrix()
  return sun
}
// The rail and turntable follow the foreground light. Distinct atmospheric
// shading keeps the remote valley out of the hero's small shadow map.
export function hangar(){
  const scene=new T.Scene(),land=new Batch(),ink=new Batch(),far=new Batch()
  const rnd=dice(3100)
  scene.fog=new T.Fog(0xd0e9fb,9.88,19.5)
  const sun=lighting(scene,true)
  sun.color.setHex(0xffefd1)
  for(const light of scene.children){
    if(light.isHemisphereLight)light.groundColor.setHex(0x9cb3c1)
    if(light.isDirectionalLight&&light!==sun)light.color.setHex(0xb8dfff)
  }
  valley(far,rnd)
  apron(land,ink,rnd)
  far.mesh(scene,true).name='badlands'
  land.mesh(scene).name='flight deck'
  ink.mesh(scene,true).name='approach lights'
  const dust=new T.BufferGeometry(),coords=[]
  for(let i=0;i<83;i++)coords.push(rnd()*6-3,rnd()*2-.4,rnd()*3-1)
  dust.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  const sparks=new T.Points(dust,new T.PointsMaterial({color:0xffdd87,size:.016,transparent:true,opacity:.75,depthWrite:false}))
  scene.add(sparks)
  return {scene,sparks}
}
