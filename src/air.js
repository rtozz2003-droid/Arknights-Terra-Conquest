import * as T from 'three'
import {dice} from './scenery.js'
import {loc} from './terrain.js'

// One transparent draw per map. Specks stay in world coordinates while panning.
const palettes={
  classic:[0xbdffff,.46,.055],polar:[0xf5fcff,.85,.064],
  volcano:[0xffb13a,.81,.066],storm:[0xffdc9a,.53,.064],
  shoal:[0x86fff2,.74,.055],
  abyss:[0xe9a1ff,.72,.066],thunder:[0xbdeaff,.53,.052]
}
export class Air {
  constructor(scene,map,tiles){
    this.id=map.id
    const [color,opacity,size]=palettes[map.id],rnd=dice(280)
    const classic=this.id==='classic'
    this.flow=tiles.filter(t=>!t.void&&t.river)
    this.count=classic?this.flow.length*3:map.id==='polar'?312:198
    this.parts=Array.from({length:this.count},(_,i)=>{
      const p=classic?loc(this.flow[i%this.flow.length],map):
        new T.Vector3((rnd()-.5)*map.cols*1.85,.08,(rnd()-.5)*map.rows*2)
      return {x:p.x+(rnd()-.5)*.84,y:p.y+.03,z:p.z,phase:rnd(),speed:.17+rnd()*.27}
    })
    this.attr=new T.BufferAttribute(new Float32Array(this.count*3),3).setUsage(T.DynamicDrawUsage)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',this.attr)
    this.mesh=new T.Points(geo,new T.PointsMaterial({color,opacity,transparent:true,depthWrite:false,size,blending:T.AdditiveBlending}))
    this.mesh.frustumCulled=false
    scene.add(this.mesh)
  }
  frame(t,scale){
    this.mesh.material.size=Math.max(1,Math.min(4,scale*(this.id==='polar'?.064:.048)))
    for(let i=0;i<this.count;i++){
      const {x,y,z,phase,speed}=this.parts[i],k=(phase+t*speed)%1
      const wave=Math.sin(6.283*k)
      switch(this.id){
        case 'classic':this.attr.setXYZ(i,x+.045*wave,y,z+(k-.5)*1.11);break
        case 'polar':this.attr.setXYZ(i,x+1.25*k,y+(1-k)*5,z+.4*wave);break
        case 'thunder':this.attr.setXYZ(i,x-k*.65,y+(1-k)*8,z);break
        case 'storm':this.attr.setXYZ(i,x+12*k-6,y+1.4+wave*.17,z);break
        case 'shoal':this.attr.setXYZ(i,x+.21*wave,y+k*1.47,z+.43*wave);break
        case 'abyss':this.attr.setXYZ(i,x+.67*wave,y+k*2.62,z);break
        default:this.attr.setXYZ(i,x+.44*wave,y+3.6*k,z)
      }
    }
    this.attr.needsUpdate=true
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
