import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {World} from '../src/view.js'
import {tileKey,loc} from '../src/terrain.js'
import {clearScenery} from '../src/scenery.js'
import {MAPS,makeTiles,rotateTile} from '../src/rules/maps.js'
import {makeBeacon} from '../src/originium.js'

// Exercise the same update signature as the battle. Omit DOM labels, VFX
// and unit meshes so that occupancy is the only thing a fake piece changes.
function battlefield(map,tiles){
  const game={map:map.id,round:1,tiles,pieces:[]}
  const view=Object.assign(Object.create(World.prototype),{
    r:{shadowMap:{}},map,land:new T.Group(),beacon:new T.Group(),labels:[],
    objects:new Map(),createPiece:()=>({}),label(){},effects(){},mark(){},fieldFX:{sync(){}}
  })
  view.sync(game,true)
  return {game,view}
}

function fingerprint(mesh){
  const h=createHash('sha256')
  for(const a of Object.values(mesh.geometry.attributes))h.update(a.array)
  return h.digest('hex')
}

// Recover deposits from the *rendered buffers* by triangle centroid.
// Do not depend on vertex offsets: exhausting a mine removes some triangles
// and destroying a rock necessarily shifts the following deposits.
function deposits(view,sites){
  const output=new Map()
  for(const name of ['deposits','ore highlights']){
    const mesh=view.land.getObjectByName(name)
    if(!mesh)continue
    const {position,color}=mesh.geometry.attributes
    const p=position.array,c=color.array
    for(let i=0;i<p.length;i+=9){
      const x=(p[i]+p[i+3]+p[i+6])/3,z=(p[i+2]+p[i+5]+p[i+8])/3
      let best=.87**2,key
      for(const site of sites){
        const d=(x-site.x)**2+(z-site.z)**2
        if(d<best){best=d;key=site.key}
      }
      assert.ok(key,'deposit moved out of its own hex')
      if(!output.has(key))output.set(key,{hash:createHash('sha256'),body:[],top:-Infinity})
      const row=output.get(key)
      row.hash.update(p.subarray(i,i+9)).update(c.subarray(i,i+9))
      if(name==='deposits'){
        row.body.push(...p.subarray(i,i+9))
        row.top=Math.max(row.top,p[i+1],p[i+4],p[i+7])
      }
    }
  }
  for(const row of output.values())row.hash=row.hash.digest('hex')
  return output
}

function watchDisposal(root){
  const retained=new Set()
  root.traverse(o=>{
    if(o.isMesh)for(const resource of [o.material,o.geometry]){
      retained.add(resource)
      resource.addEventListener('dispose',()=>retained.delete(resource))
    }
  })
  assert.ok(retained.size>0)
  return ()=>retained.size
}

test('所有地图仅在实格绘制甲板，双方镜头旋转后能逐格点中，缺口保持为空',()=>{
  for(const map of MAPS){
    const tiles=makeTiles(map.id)
    const {view,game}=battlefield(map,tiles)
    const caps=view.land.getObjectByName('deck surfaces').geometry
    const count=tiles.filter(t=>!t.void).length
    assert.equal(caps.attributes.position.count,count*36)
    assert.equal(caps.attributes.cell.count,count*36)
    view.land.traverse(node=>{
      if(!node.geometry)return
      for(const attr of Object.values(node.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
    })
    const turbines=view.land.children.filter(o=>o.name==='turbine')
    assert.equal(turbines.length,map.id==='classic'?2:0)
    view.landDetails.frame(1)
    assert.ok(turbines.every(o=>Math.abs(o.rotation.z)>.01))
    for(const [w,h] of [[1440,900],[390,844]])for(const team of [0,1]){
      Object.assign(view,{cam:new T.OrthographicCamera(-1,1,1,-1,.1,110),w,h,team,zoom:1,dx:0,dy:0})
      view.project()
      for(const t of game.tiles){
        const tile=loc(t,map)
        const hit=view.pick(...view.screen(tile))
        const tag=[map.id,w,team,t.c,t.r].join('/')
        if(t.void){
          assert.equal(hit,undefined,tag)
          continue
        }
        assert.equal(hit,t,tag)
        const other=loc(rotateTile(map,t),map)
        assert.ok(Math.abs(tile.x+other.x)<1e-6&&Math.abs(tile.z+other.z)<1e-6,tag)
      }
    }
    clearScenery(view.land)
  }
})

for(const map of MAPS)test(map.name+' 切矿、枯竭和破岩仅改变目标格，地形与远景始终复用',()=>{
  const tiles=makeTiles(map.id)
  const {game,view}=battlefield(map,tiles)
  const sites=tiles.filter(t=>t.mine||t.rock).map(t=>({...loc(t,map),key:tileKey(t)}))
  const first=deposits(view,sites)
  assert.equal(first.size,sites.length)
  const fixed=['plateau','waypoints','deck surfaces'].map(name=>{
    const mesh=view.land.getObjectByName(name)
    assert.ok(mesh)
    return {name,mesh,geometry:mesh.geometry,hash:fingerprint(mesh),live:watchDisposal(mesh)}
  })
  const verify=()=>{
    for(const {name,mesh,geometry,hash,live} of fixed){
      assert.ok(view.land.getObjectByName(name)===mesh,name+' instance was replaced')
      assert.ok(mesh.geometry===geometry,name+' buffer was replaced')
      assert.equal(fingerprint(mesh),hash)
      assert.equal(live(),2)
    }
  }
  const [a,b]=[tiles.find(t=>t.mine===1),tiles.find(t=>t.mine===3)]
  const rock=tiles.find(t=>t.rock)
  assert.ok(a&&b&&rock)
  const update=changed=>{
    const old=view.land.getObjectByName('deposits')
    const freed=watchDisposal(old)
    view.sync(game)
    verify()
    const next=deposits(view,sites)
    if(old!==view.land.getObjectByName('deposits'))assert.equal(freed(),0)
    for(const [key,value] of first){
      if(!changed||key!==tileKey(changed))assert.equal(next.get(key)?.hash,value.hash,'reshuffled hex '+key)
    }
    return changed?next.get(tileKey(changed)):next
  }
  const idle=view.land.getObjectByName('deposits')
  update()
  assert.ok(view.land.getObjectByName('deposits')===idle,'idle sync rebuilt deposits')
  // Move the same piece to a second mine, then leave it. The earlier
  // site must come back byte-for-byte even when the mine grades differ.
  for(const tile of [a,b]){
    game.pieces=[{id:1,c:tile.c,r:tile.r}]
    const occupied=update(tile)
    assert.ok(occupied.body.length<first.get(tileKey(tile)).body.length)
    assert.ok(occupied.top<loc(tile,map).y+.13)
  }
  game.pieces=[]
  update()
  for(const tile of [a,tiles.find(t=>t.mine===2),b]){
    const start=first.get(tileKey(tile)),stock=tile.stock
    tile.stock=Math.floor(stock*.5)
    const half=update(tile)
    tile.stock=0
    const depleted=update(tile)
    assert.ok(start.top>half.top&&half.top>depleted.top)
    // Ore drains vertically without rerolling the crystal positions.
    const plan=row=>row.body.filter((_,i)=>i%3!==1)
    assert.deepEqual(plan(half),plan(start))
    assert.deepEqual(plan(depleted),plan(start))
    tile.stock=stock
    update()
  }
  const healthy=first.get(tileKey(rock))
  rock.rock=65
  assert.equal(update(rock).hash,healthy.hash)
  rock.rock=64
  const chipped=update(rock)
  assert.notEqual(chipped.hash,healthy.hash)
  // Surface fragments may detach. Remaining geometry must retain its
  // original coordinates and order, including the faces of all nine rocks.
  assert.ok(chipped.body.length>=healthy.body.length*.8)
  const faces=row=>{
    const out=[]
    for(let i=0;i<row.body.length;i+=9)out.push(row.body.slice(i,i+9).join(','))
    return out
  }
  const original=faces(healthy)
  let after=-1
  for(const tri of faces(chipped)){
    after=original.indexOf(tri,after+1)
    assert.notEqual(after,-1,'a rock changed shape or reordered')
  }
  rock.rock=1
  assert.equal(update(rock).hash,chipped.hash)
  rock.rock=0
  assert.equal(update(rock),undefined)
  clearScenery(view.land)
  assert.equal(view.land.children.length,0)
  for(const {live} of fixed)assert.equal(live(),0)
})

test('至纯源石有十二个切面，方印在双方的整段摆动中始终朝向镜头',()=>{
  const map=MAPS[0],{view,game}=battlefield(map,makeTiles(map.id))
  game.beacon={c:5,r:4,carrier:null,round:3}
  game.round=3
  for(const reversed of [true,false]){
    view.reversed=reversed
    view.sync(game)
    const jewel=view.beacon.getObjectByName('至纯源石')
    const {normal,position}=jewel.geometry.attributes
    const faces=new Set()
    for(let i=0;i<normal.count;i++){
      const n=new T.Vector3().fromBufferAttribute(normal,i)
      const p=new T.Vector3().fromBufferAttribute(position,i)
      assert.ok(n.dot(p)>.41,'facet must face outwards')
      faces.add(n.toArray().map(x=>Math.round(1000*x)).join(','))
    }
    assert.equal(faces.size,12)
    const eye=new T.Vector3(0,1,reversed?-1:1).normalize()
    for(let i=0;i<80;i++){
      view.beaconFrame(i*.17)
      jewel.updateWorldMatrix(true,false)
      const front=new T.Vector3(0,0,1).transformDirection(jewel.matrixWorld)
      assert.ok(eye.dot(front)>.94)
    }
  }
  clearScenery(view.beacon)
  clearScenery(view.land)
})

test('至纯源石的预告、就绪、携带模型会旋转并释放材质及网格',()=>{
  const parent=new T.Group()
  const bounds=[]
  for(const [ready,carried] of [[false,false],[true,false],[true,true]]){
    const frame=makeBeacon(parent,ready,carried)
    const jewel=parent.getObjectByName('至纯源石')
    assert.ok(jewel?.isMesh)
    assert.equal(parent.children.length,carried?1:3)
    assert.equal(jewel.material.transparent,!ready)
    const pos=jewel.geometry.attributes.position
    assert.ok(pos.count>=72&&pos.array.every(Number.isFinite))
    const before=jewel.rotation.y,y=jewel.position.y
    const live=watchDisposal(parent)
    frame(.707)
    assert.notEqual(jewel.rotation.y,before)
    assert.notEqual(jewel.position.y,y)
    const box=new T.Box3().setFromObject(jewel,true)
    assert.ok(box.min.y>0&&box.max.y<1.95)
    bounds.push(box.getSize(new T.Vector3()).y)
    clearScenery(parent)
    assert.equal(live(),0)
    assert.equal(parent.children.length,0)
  }
  assert.ok(bounds[1]>bounds[0]&&bounds[0]>bounds[2])
})

test('实战交接至纯源石时丢弃旧状态的网格与动画回调',()=>{
  const map=MAPS[0],tiles=makeTiles(map.id)
  const {game,view}=battlefield(map,tiles)
  const tile=tiles.find(t=>!t.void&&!t.mine&&!t.rock)
  game.beacon={c:tile.c,r:tile.r,carrier:null,round:3}
  view.sync(game)
  const crystal=()=>view.beacon.getObjectByName('至纯源石')
  assert.equal(crystal().material.transparent,true)
  assert.ok(view.beacon.position.equals(loc(tile,map)))
  for(const step of ['ready','pickup','deliver']){
    const live=watchDisposal(view.beacon)
    const frame=view.beaconFrame
    if(step==='ready')game.round=3
    if(step==='pickup')game.beacon.carrier=1
    if(step==='deliver')game.beacon=null
    view.sync(game)
    assert.notEqual(view.beaconFrame,frame)
    assert.equal(live(),0)
    if(game.beacon){
      assert.equal(crystal().material.transparent,false)
      assert.equal(view.beacon.children.length,step==='ready'?3:1)
      const angle=crystal().rotation.y
      view.beaconFrame(.5)
      assert.notEqual(angle,crystal().rotation.y)
    }
  }
  assert.equal(view.beaconFrame,null)
  assert.equal(view.beacon.children.length,0)
  clearScenery(view.land)
})
