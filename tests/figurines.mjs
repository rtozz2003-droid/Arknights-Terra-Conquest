import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {SPECS} from '../src/roster.js'
import {makeModel,animateModel,releaseModel} from '../src/models.js'
import {motionProfile} from '../src/models/motion.js'
import {createHash} from 'node:crypto'

const ids=Object.values(SPECS).filter(s=>s.kind==='unit'||s.kind==='summon'||s.id==='seaborn_base').map(s=>s.id)
const shapeHash=(model,sculptOnly=false)=>{
  const hash=createHash('sha256')
  model.updateMatrixWorld(true)
  model.traverse(obj=>{
    if(!obj.isMesh || (sculptOnly && obj.material.transparent))return
    hash.update(JSON.stringify(obj.matrixWorld.elements))
    for(const key of ['position','color'])hash.update(Buffer.from(obj.geometry.attributes[key].array.buffer))
  })
  return hash.digest('hex')
}
test('所有棋子、增援与海嗣基地拥有独立实心几何、顶点配色和关节',()=>{
  const unique=new Map()
  assert.equal(ids.length,83)
  for(const id of ids){
    const model=makeModel(SPECS[id]),{attack,mode}=motionProfile(SPECS[id])
    assert.ok(mode&&attack,id)
    const size=new T.Box3().setFromObject(model,true).getSize(new T.Vector3())
    assert.ok(Math.min(...size.toArray())>.045,id+' '+size.toArray())
    let triangles=0,parts=0
    model.traverse(part=>{
      if(!part.isMesh)return
      parts++
      const {position,color,normal}=part.geometry.attributes
      assert.equal(part.material.map,null)
      assert.equal(part.material.vertexColors,true)
      assert.equal(position.count,color.count)
      for(const attr of [position,normal,color])assert.ok(attr.array.every(Number.isFinite),id+' '+part.name)
      triangles+=position.count/3
    })
    assert.ok(triangles>100&&parts>=2,id+' '+triangles+' triangles, '+parts+' joints')
    const hash=shapeHash(model)
    assert.ok(!unique.has(hash),id+' 与 '+unique.get(hash)+' 的模型重复')
    unique.set(hash,id)
    releaseModel(model)
  }
})
test('海嗣基地换肤只改变外观，出场和循环动作时长符合战场播放节奏',()=>{
  const base=SPECS.seaborn_base
  const original=makeModel(base),alternate=makeModel(base,0,'skadi')
  try{
    // Ignore the transparent aura when comparing the two models.
    assert.notEqual(shapeHash(alternate,true),shapeHash(original,true))
    assert.equal(alternate.name,original.name)
    assert.equal(original.userData.skin,null)
    assert.equal(alternate.userData.skin,'skadi')
    for(const [key,frames] of Object.entries({entrance:55,idle:80,move:80,skill:80})){
      assert.equal(alternate.userData.clips[key].duration,frames/30,key)
    }
  }finally{
    releaseModel(alternate)
    releaseModel(original)
  }
})
function snapshot(model){
  model.updateMatrixWorld(true)
  const result=[]
  model.traverse(node=>{
    if(node.isMesh)result.push(...node.matrixWorld.elements)
  })
  assert.ok(result.every(Number.isFinite))
  return result
}
test('棋子、增援与海嗣基地分别演示移动、普攻、技能、受击，静态网格不被形变',()=>{
  for(const id of ids){
    const model=makeModel(SPECS[id])
    const initial=shapeHash(model)
    const poses=new Set()
    const now=.226
    for(const type of ['idle','move','attack','skill','hurt']){
      const pose=['idle','move'].includes(type)?null:{type,progress:.5}
      animateModel(model,now,Number(type==='move'),pose)
      const motion=snapshot(model)
      poses.add(JSON.stringify(motion))
      for(let i=0;i<=16;i++){
        animateModel(model,i/16,Number(type==='move'),pose?{type,progress:i/16}:null)
        snapshot(model)
      }
      animateModel(model,now,Number(type==='move'),pose)
      assert.deepEqual(snapshot(model),motion,id+' '+type)
    }
    assert.equal(poses.size,5,id)
    const baseline=makeModel(SPECS[id])
    assert.equal(shapeHash(baseline),initial)
    releaseModel(model);releaseModel(baseline)
  }
})
