import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SPECS} from '../src/roster.js'
import {BattleFX} from '../src/effects.js'
import {signature,actionPhase} from '../src/fx/signatures.js'
import {measurements} from '../src/fx/measurements.js'
import {actionScore} from '../src/audio/cues.js'

const vector=(x,y,z)=>new T.Vector3(x,y,z)
const actors=Object.values(SPECS).filter(s=>s.kind!=='spell'&&(s.kind!=='base'||s.id==='seaborn_base'))
const cases=actors.flatMap(spec=>(spec.releasedSkill?[false,true]:[false]).flatMap(released=>
  ['attack','skill'].map(type=>({id:spec.id,type,released}))))

test('75 张兵种、增援、分身、海嗣基地和杀手形态共享实测节奏，命中帧固定',()=>{
  assert.equal(cases.length,168)
  const families=new Set()
  assert.equal(Object.keys(measurements).length,84)
  for(const opts of cases){
    const {id,type,released}=opts,skill=type==='skill'
    const key=id+(released?'_released':'')
    const profile=signature(id,type,released)
    assert.ok(profile,key)
    const pair=measurements[key].slice(skill?2:0,skill?4:2)
    assert.equal(profile.wind,pair[0]/100)
    assert.equal(profile.force,Math.abs(pair[1])/100)
    assert.equal(profile.hand,Math.sign(pair[1]))
    assert.equal(actionPhase(0,profile,skill),0)
    assert.equal(actionPhase(1,profile,skill),1)
    assert.ok(Math.abs(actionPhase(profile.wind,profile,skill)-(skill?.42:.3))<1e-6)
    for(let i=1;i<=20;i++)assert.ok(actionPhase(i/20,profile,skill)>actionPhase((i-1)/20,profile,skill))
    families.add(profile.shape)
    const plan=actionScore({...opts,duration:1000})
    const hit=skill?580:500
    assert.ok(plan.some(n=>n.part==='release'&&Math.abs(n.at-hit*profile.wind)<.001),key+' release')
    assert.equal(plan.find(n=>n.contact).at,hit)
  }
  assert.ok(families.size>=60)
  assert.equal(signature('kazdel_t1','skill'),null)
  assert.equal(signature('mortar','attack'),null)
  assert.notEqual(signature('columbia_15','skill').shape,signature('columbia_15','skill',true).shape)
})

test('斜向、高低差、自施法和倒拖时间轴保持稳定，最多两个绘制批次',()=>{
  const scene=new T.Scene(),fx=new BattleFX(scene)
  const from=vector(-.71,.38,.44),goal=vector(1.16,-.25,-.57)
  let most=0
  for(const [i,opts] of cases.entries()){
    const {id,type}=opts,spec=SPECS[id]
    const to=type==='skill'&&spec.skill?.target==='self'?from:goal
    const burst={...opts,spec,start:0,duration:1000,team:i%2,from,to}
    fx.burst(burst)
    const coords=t=>{
      fx.frame(t)
      assert.equal(scene.children.length,2)
      const total=fx.body.count+fx.glow.count
      most=Math.max(most,total)
      const fingerprint=[]
      for(const part of [fx.body,fx.glow]){
        const active=part.pos.array.subarray(0,part.count*3)
        assert.ok(active.every(v=>Number.isFinite(v)&&Math.abs(v)<10),id)
        fingerprint.push(part.count,active[0],active[Math.floor(active.length*.49)],active.at(-1))
      }
      return fingerprint
    }
    const sample=coords(347)
    for(const k of [125,392,474,500,580,684,732,874,976])coords(k)
    assert.deepEqual(coords(347),sample,id)
    fx.frame(1001)
    assert.equal(fx.body.count+fx.glow.count,0)
  }
  assert.ok(most<12000,'single effect budget '+most)
  fx.dispose()
  assert.equal(scene.children.length,0)
})
