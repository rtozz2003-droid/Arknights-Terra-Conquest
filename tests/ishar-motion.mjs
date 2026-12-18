import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Vector3} from 'three'
import {makeModel,animateModel,releaseModel} from '../src/models.js'
import {SPECS} from '../src/roster.js'
import {World} from '../src/view.js'
import {planWalk,walkFrame} from '../src/travel.js'

const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b)
const fixture=()=>{
  const model=makeModel(SPECS.seaborn_base,0,'skadi')
  const joint=name=>model.getObjectByName(name)
  function frame(type,f,time=f/30){
    animateModel(model,time,type==='move'?1:0,{type,progress:f/(type==='entrance'?55:80)})
    model.updateMatrixWorld(true)
  }
  const floor=name=>new Box3().setFromObject(joint(name),true).min.y
  const snapshot=()=>{
    const values=[]
    model.traverse(node=>{
      values.push(...node.matrixWorld.elements,Number(node.visible))
      if(node.name.startsWith('mantle'))values.push(...node.geometry.attributes.position.array)
    })
    return values
  }
  return {model,frame,floor,snapshot,joint,body:joint('stance')}
}
function samePose(a,b){
  assert.equal(a.length,b.length)
  for(let i=0;i<a.length;i++)near(a[i],b[i])
}

test('开场 55 帧提杖转身升空，回落无缝接 80 帧睁眼悬浮',()=>{
  const {model,frame,body,joint,snapshot,floor}=fixture()
  near(model.userData.clips.entrance.duration,55/30)
  near(model.userData.clips.idle.duration,80/30)
  let peak=-Infinity,at=-1,initial
  for(let f=0;f<=55;f++){
    frame('entrance',f)
    if(f===0){
      initial=body.rotation.y
      near(body.position.y,0)
      assert.ok(floor('bootR')<.01)
    }
    if(f===17)assert.ok(Math.cos(body.rotation.y)<-.94)
    if(body.position.y>peak){peak=body.position.y;at=f}
    assert.ok(floor('staff')>=0)
  }
  assert.equal(at,33)
  near(body.rotation.y-initial,2*Math.PI)
  assert.ok(peak>body.position.y+.3)
  assert.ok(body.position.y>.2)
  const end=snapshot()
  frame('idle',0)
  samePose(end,snapshot())
  for(const type of ['idle','move']){
    frame(type,0)
    const start=snapshot()
    for(let f=0;f<=80;f++){
      frame(type,f)
      assert.ok(joint('eyes').visible&&!joint('lashes').visible)
      assert.ok(joint('singing').visible)
      near(joint('singing').scale.x,1) // +X is depth, keep the mouth on the face.
      assert.ok(floor('bootL')>.12&&floor('bootR')>.12)
      assert.ok(floor('bootL')>floor('bootR'))
      if(f===40)assert.ok(body.position.y>.26)
    }
    samePose(start,snapshot())
  }
  releaseModel(model)
})

test('三技能按原方向绕杖一周，握点、臂长与着地间隙在浮动相位中保持稳定',()=>{
  const {model,frame,floor,joint,snapshot}=fixture()
  const wrist=joint('handL'),staff=joint('staff'),elbow=joint('forearmL'),shoulder=joint('armL')
  const length=()=>{
    const pos=mesh=>mesh.getWorldPosition(new Vector3())
    return [pos(wrist).distanceTo(pos(elbow)),pos(elbow).distanceTo(pos(shoulder)),pos(wrist).distanceTo(pos(staff))]
  }
  near(model.userData.clips.skill.duration,80/30)
  const initial=length()
  const angle=()=>wrist.rotation.x+staff.rotation.x
  frame('skill',0)
  const start=snapshot(),startAngle=angle()
  const fingers=joint('fingers')
  for(let f=0;f<=80;f+=.5){
    frame('skill',f)
    length().forEach((n,i)=>near(n,initial[i]))
    if(f===10)assert.ok(angle()>1.1&&angle()<1.5)
    if(f===16)assert.ok(Math.cos(angle())<-.9&&fingers.rotation.y>2.9)
    if(f===24)assert.ok(Math.sin(angle())<-.98)
    if(f===40)assert.ok(joint('singing').visible&&joint('lashes').visible&&fingers.rotation.y<.4)
    if(f===70)assert.ok(joint('eyes').visible)
  }
  near(angle()-startAngle,2*Math.PI)
  samePose(start,snapshot())
  for(let phase=0;phase<80;phase+=4){
    for(let f=0;f<=80;f+=.5){
      frame('skill',f,phase/30)
      assert.ok(floor('staff')>.02,'phase '+phase+' frame '+f)
    }
  }
  releaseModel(model)
})

test('人形在斜坡上滑行，鱼形保留跳跃，转向、抵达时刻与棋格一致',()=>{
  const path=[new Vector3(),new Vector3(1,.4,-1),new Vector3(2,-.15,-1)]
  const schedule=skin=>{
    const model=makeModel(SPECS.seaborn_base,0,skin)
    const node=new Group(),o={node,model,turns:[],canTurn:true,figurine:true}
    const walk=planWalk(o,path,100)
    releaseModel(model)
    return {walk,node,turns:o.turns}
  }
  const human=schedule('skadi'),fish=schedule(null)
  assert.ok(human.walk.glide&&!human.walk.hop)
  assert.ok(fish.walk.hop&&!fish.walk.glide)
  assert.deepEqual(human.turns,fish.turns)
  assert.deepEqual(human.walk.steps,fish.walk.steps)
  assert.equal(human.walk.end,fish.walk.end)
  for(const {begin,end,from,to} of human.walk.steps){
    const mid=(begin+end)/2
    const pose=walkFrame(human.node,human.walk,mid)
    assert.equal(pose.type,'glide')
    near(pose.speed,1)
    near(human.node.position.y,(from.y+to.y)/2+.053)
    near(human.node.rotation.z,0)
    assert.equal(walkFrame(fish.node,fish.walk,mid).type,'hop')
    assert.ok(fish.node.position.y>human.node.position.y+.25)
    walkFrame(human.node,human.walk,end-.0001)
    near(human.node.position.x,to.x)
    near(human.node.position.y,to.y+.053)
  }
})

test('实际棋子使用本局起点计时，施法能接管开场，续局和跳帧直接悬浮',()=>{
  const start=93870
  const view=Object.assign(Object.create(World.prototype),{opening:true,startedAt:start})
  const {model,body,joint}=fixture()
  const node=new Group()
  node.add(model)
  const o={model,node,turns:[],spawn:0,label:{el:{}},info:{},changes:[],casts:[],walks:[]}
  const tick=ms=>view.pieceFrame(7,o,start+ms)
  tick(0)
  near(body.position.y,0)
  near(o.tagLift,0)
  tick(1100)
  assert.ok(body.position.y>.55)
  near(o.tagLift,.4)
  tick(55/30*1000+1)
  near(body.position.y,.22365,.001)
  near(o.tagLift,0)
  tick(20000)
  assert.ok(body.position.y>.2&&body.position.y<.28)
  view.startedAt+=21000
  o.casts.push({type:'skill',start:view.startedAt,hit:view.startedAt+505,end:view.startedAt+870})
  tick(21435)
  assert.ok(joint('singing').visible)
  near(o.tagLift,0)
  tick(22000)
  assert.ok(joint('eyes').visible)
  assert.ok(body.position.y<.28)
  view.opening=false
  view.startedAt+=2000
  tick(23000)
  near(body.position.y,.22365)
  releaseModel(model)
})

test('飞行特效随起浮渐显，水纹与游光限制在一格内，围剿放大和滑行不会扩大范围',()=>{
  const {model,joint,frame}=fixture()
  const pool=joint('tide'),halo=joint('shoal'),wake=joint('wake')
  const layers=[pool,halo,wake]
  const fish=makeModel(SPECS.seaborn_base)
  let disposed=0
  for(const layer of layers){
    assert.equal(fish.getObjectByName(layer.name),undefined)
    assert.ok(layer.material.transparent&&!layer.material.depthWrite&&!layer.castShadow)
    layer.material.addEventListener('dispose',()=>disposed++)
  }
  releaseModel(fish)
  assert.equal(halo.parent,joint('head'))
  assert.equal(pool.parent,model)
  assert.equal(wake.parent,model)
  frame('entrance',0)
  assert.ok(layers.every(o=>!o.visible))
  frame('entrance',18)
  assert.ok(pool.visible&&wake.visible&&!halo.visible)
  assert.ok(pool.material.uniforms.power.value>0&&pool.material.uniforms.power.value<1)
  const actor=new Group(),v=new Vector3()
  actor.add(model)
  const {geometry}=wake,points=geometry.attributes.position
  const radius=()=>Math.hypot(v.x,v.z)
  for(const scale of [1,1.23]){
    actor.scale.setScalar(scale)
    actor.updateMatrixWorld()
    for(const type of ['idle','move','skill']){
      for(let f=0;f<=80;f++){
        frame(type,f)
        assert.ok(layers.every(o=>o.visible))
        assert.equal(geometry,wake.geometry)
        assert.ok(geometry.drawRange.count>=3&&geometry.drawRange.count<=points.count)
        // The fragment shader is transparent outside its unit disc.
        v.set(pool.geometry.parameters.width/2,0,0).applyMatrix4(pool.matrixWorld)
        assert.ok(radius()<.7&&v.y<.07)
        for(let j=0;j<geometry.drawRange.count;j++){
          v.fromBufferAttribute(points,j).applyMatrix4(wake.matrixWorld)
          assert.ok(radius()<.72)
        }
        if(f===40){
          const power=pool.material.uniforms.power.value
          assert.ok(type==='skill'?power>0&&power<.8:power===1)
        }
      }
    }
  }
  releaseModel(model)
  assert.equal(disposed,3)
})

test('水纹、鱼群和光尾按动作时钟无缝循环，反复拖动与跳帧不留残影',()=>{
  const {model,frame,joint}=fixture()
  const wake=joint('wake')
  const read=()=>{
    const {attributes,drawRange}=wake.geometry
    const values=[drawRange.count]
    for(const name of ['tide','shoal']){
      const {phase,power}=joint(name).material.uniforms
      values.push(phase.value,power.value)
    }
    for(const attr of [attributes.position,attributes.color]){
      values.push(...attr.array.subarray(0,drawRange.count*attr.itemSize))
    }
    return values
  }
  frame('entrance',55)
  const start=read()
  frame('idle',0)
  samePose(start,read())
  frame('idle',41)
  assert.notDeepEqual(start,read())
  frame('idle',80)
  samePose(start,read())
  frame('move',39)
  const glide=read()
  frame('skill',42)
  frame('entrance',0)
  assert.equal(wake.geometry.drawRange.count,0)
  assert.ok(wake.geometry.attributes.position.array.every(x=>x===0))
  frame('move',39)
  samePose(glide,read())
  releaseModel(model)
})
