import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {loc} from '../src/terrain.js'
import {MAPS} from '../src/rules/maps.js'
import {neighbors} from '../src/rules/hex.js'
import {turnTo,turnFrame,planWalk,walkFrame,previewHop} from '../src/travel.js'
import {eventScore} from '../src/audio/cues.js'

function piece(figurine=true,yaw=-.52){
  const node=new Group()
  node.rotation.set(0,yaw,0,'YXZ')
  return {node,turns:[],canTurn:true,figurine}
}
function forward(o){
  return new Vector3(1,0,0).applyQuaternion(o.node.quaternion).setY(0).normalize()
}
function facing(o,from,to){
  const direction=to.clone().sub(from).setY(0).normalize()
  assert.ok(forward(o).dot(direction)>.99999)
  assert.ok(o.node.scale.x>0)
}
function onTile(o,t){
  assert.ok(o.node.position.distanceTo(t.clone().add(new Vector3(0,.053,0)))<1e-6)
}
const v=(x,z,y=0)=>new Vector3(x,y,z)

test('转身沿最短弧经过正负 π，掉帧后仍朝向目标，自施不回正',()=>{
  const o=piece(true,Math.PI-.1)
  const target=v(-Math.cos(.1),Math.sin(.1))
  const end=turnTo(o,v(0,0),target,100)
  assert.ok(end>100&&end<200)
  turnFrame(o,(100+end)/2)
  assert.ok(forward(o).x<-.9999)
  turnFrame(o,end+1000)
  facing(o,v(0,0),target)
  const yaw=o.node.rotation.y
  turnTo(o,target,target,1300)
  turnFrame(o,1500)
  assert.equal(o.node.rotation.y,yaw)
  assert.equal(o.turns.length,0)
})

test('奇偶列各六个方向，棋子落在每格中心，履带在平地不跳跃',()=>{
  const map=MAPS[0],tiles=Array.from({length:map.cols*map.rows},(_,i)=>({c:i%map.cols,r:Math.floor(i/map.cols)}))
  for(const figurine of [false,true])for(const c of [4,5]){
    const here={c,r:4},from=loc(here,map)
    const six=neighbors({...map,tiles},here)
    assert.equal(six.length,6)
    for(const tile of six){
      const to=loc(tile,map),o=piece(figurine,Math.PI+.1)
      const walk=planWalk(o,[from,to],0),s=walk.steps[0]
      turnFrame(o,s.depart)
      walkFrame(o.node,walk,s.depart)
      onTile(o,from)
      facing(o,from,to)
      const mid=(s.depart+s.land)*.5
      walkFrame(o.node,walk,mid)
      const p=o.node.position
      assert.ok(Math.abs(p.x-(from.x+to.x)/2)<1e-6&&Math.abs(p.z-(from.z+to.z)/2)<1e-6)
      assert.ok(figurine?p.y>.5:Math.abs(p.y-.053)<1e-6)
      walkFrame(o.node,walk,s.land-.00001)
      onTile(o,to)
    }
  }
})

test('三格折线跨过河岸高差，每次落地可见，并在末格转向下一次攻击',()=>{
  const o=piece()
  const path=[v(0,0,-.205),v(1.5,-.866,.44),v(3,0),v(3,1.732)]
  const walk=planWalk(o,path,100)
  const aim=v(3,0),end=turnTo(o,path[3],aim,walk.end)
  for(const [i,s] of walk.steps.entries()){
    const mid=(s.depart+s.land)*.5
    turnFrame(o,mid)
    const high=walkFrame(o.node,walk,mid)
    assert.ok(o.node.position.y>Math.max(s.from.y,s.to.y)+.2)
    assert.equal(high.type,'hop')
    facing(o,s.from,s.to)
    for(const time of [s.land,s.land+38,s.end-1]){
      turnFrame(o,time)
      walkFrame(o.node,walk,time)
      onTile(o,path[i+1])
      facing(o,s.from,s.to)
    }
    if(i!==2){
      const next=walk.steps[i+1]
      assert.ok(next.depart-s.land>=100)
      const time=(next.begin+next.depart)*.5
      turnFrame(o,time)
      walkFrame(o.node,walk,time)
      onTile(o,s.to)
    }
  }
  turnFrame(o,(end+walk.end)/2)
  assert.ok(Math.abs(forward(o).x)>.999)
  turnFrame(o,walk.end+325)
  facing(o,path[3],aim)
  assert.equal(o.turns.length,0)
})

test('空降技能沿一条高弧落地，图鉴可停在跳跃最高点，每次触地只响一声',()=>{
  const o=piece(),path=[v(0,0),v(4.5,.866)]
  turnTo(o,...path,0,90)
  const walk=planWalk(o,path,90,504.6)
  assert.equal(walk.steps.length,1)
  assert.equal(walk.hop,false)
  assert.equal(walk.end,504.6)
  turnFrame(o,90)
  facing(o,...path)
  walkFrame(o.node,walk,(walk.start+walk.end)*.5)
  assert.ok(o.node.position.y>1.1)
  previewHop(o.node,.5)
  assert.ok(o.node.position.y>.4)
  previewHop(o.node,1)
  assert.equal(o.node.position.y,0)
  const sound=eventScore({type:'move',kind:'landing',step:0})
  assert.equal(sound.length,1)
  assert.equal(sound[0].at,0)
})
