import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {BattleFX,effectLabel,previewTargets} from '../src/effects.js'
import {SPECS,FACTIONS} from '../src/roster.js'
import {BUILDINGS} from '../src/rules/structures.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
function inspect(stage){
  let vertices=0
  for(const m of stage.children){
    const geometry=m.geometry, size=geometry.drawRange.count
    assert.equal(m.visible,size!==0)
    assert.ok(size>=0&&size%3===0&&size<=geometry.attributes.position.count)
    vertices+=size
    for(const a of Object.values(geometry.attributes)){
      for(let k=0;k<a.itemSize*size;k++){
        if(!Number.isFinite(a.array[k]))assert.fail('invalid FX coordinate')
      }
    }
    assert.equal(m.material.depthWrite,false)
  }
  return vertices
}
function verify(stage,fx,spec,type,impact=false){
  assert.ok(effectLabel(spec,type),spec.id+'/'+type)
  const from=v(-1.73,.62,.88)
  const self=type==='skill'&&(!spec.skill||spec.skill.target==='self')
  const to=self?from:v(1.73,-.32,-.87)
  const targets=[to,to.clone(),v(0,.62,.88),v(1.73,-.32,-2.58),v(3.46,.62,0)]
  const clone=targets.map(t=>t.clone())
  fx.burst({spec,type,from,to,targets,impact,start:500,duration:1000,team:1})
  fx.frame(490)
  assert.equal(inspect(stage),0)
  for(const k of [93,301,372,452,500,580,613,679,720,812,904,981]){
    fx.frame(500+k)
    const vertices=inspect(stage)
    if(k===(type==='attack'?500:580))assert.ok(vertices>0,spec.id+' must have a visible impact')
  }
  assert.deepEqual(targets,clone)
  fx.frame(1500)
  assert.equal(inspect(stage),0)
  assert.equal(fx.events.length,0)
}
for(const f of FACTIONS) test(f.name+' 的 15 兵种、基地、增援与 8 张战术均有逐帧有效的特效',()=>{
  const stage=new T.Group(),fx=new BattleFX(stage)
  const styles=new Set()
  for(const id of [...f.units,f.base,f.id+'_spawn']){
    const spec=SPECS[id]
    verify(stage,fx,spec,'attack')
    verify(stage,fx,spec,'skill')
    styles.add(effectLabel(spec,'attack')+'/'+effectLabel(spec,'skill'))
  }
  assert.ok(styles.size>=12,'combat profiles should vary across units')
  for(const id of f.spells)verify(stage,fx,SPECS[id],'skill')
  assert.equal(stage.children.length,2)
  fx.clear()
  assert.equal(stage.children.length,0)
})
test('多向脉冲展示六个方向，克里夫连击落点跟随实际转火顺序',()=>{
  const stage=new T.Group(),fx=new BattleFX(stage)
  const origin=v(0,0,0),first=v(-4,0,0),last=v(4,0,0)
  const pulse=SPECS.columbia_05
  const ring=previewTargets(pulse.id,pulse.skill,origin,origin)
  assert.equal(new Set(ring.map(p=>p.toArray().join(','))).size,6)
  assert.ok(ring.every(p=>Math.abs(p.length()-1.52)<1e-6))
  fx.burst({spec:SPECS.columbia_14,type:'skill',start:0,duration:1000,from:origin,to:first,
    strikes:7,strikeStarts:[0,2],targets:[last]})
  for(const [time,side] of [[590,-1],[910,1]]){
    fx.frame(time)
    assert.ok(inspect(stage)>0)
    const xs=[]
    for(const mesh of stage.children){
      const {attributes,drawRange}=mesh.geometry
      for(let i=0;i<drawRange.count;i++)xs.push(attributes.position.getX(i))
    }
    assert.ok(xs.filter(x=>x*side>2).length>xs.length/2)
  }
  fx.dispose()
})

test('设施、延迟命中、多次并发和清理重建',()=>{
  const scene=new T.Scene(),fx=new BattleFX(scene)
  for(const spec of [BUILDINGS.turret,BUILDINGS.mortar,BUILDINGS.roller])verify(scene,fx,spec,'attack')
  verify(scene,fx,SPECS.ursus_06,'attack',true)
  verify(scene,fx,BUILDINGS.mortar,'skill')
  const spec=SPECS.columbia_10
  for(let k=0;k<8;k++){
    fx.burst({spec,type:'skill',from:v(k,.62,1),to:v(k,.62,-2),start:k*24,duration:880})
  }
  fx.frame(602)
  assert.ok(inspect(scene)>0)
  assert.equal(scene.children.length,2)
  let disposed=0
  for(const child of scene.children){
    child.geometry.addEventListener('dispose',()=>disposed++)
    child.material.addEventListener('dispose',()=>disposed++)
  }
  fx.clear()
  assert.equal(disposed,4)
  verify(scene,fx,SPECS.seaborn_base,'skill')
  fx.dispose()
  assert.equal(scene.children.length,0)
})

test('十位领袖、杰斯顿杀手形态与鱼形基地各自使用不同的攻击和技能图形',()=>{
  const scene=new T.Scene(),fx=new BattleFX(scene),modes=new Set()
  const leaders=Object.values(SPECS).filter(s=>s.leader)
  assert.equal(leaders.length,10)
  assert.equal(effectLabel(SPECS.columbia_15,'attack',true),'断镣')
  assert.equal(effectLabel({...SPECS.columbia_15,skill:SPECS.columbia_15.releasedSkill},'attack'),'断镣')
  assert.equal(effectLabel(SPECS.columbia_15,'skill',true),SPECS.columbia_15.releasedSkill.name)
  for(const spec of [...leaders,SPECS.seaborn_base]){
    for(const released of spec.releasedSkill?[false,true]:[false]){
      for(const type of ['attack','skill']){
        fx.burst({spec,type,released,from:v(-1,0,0),to:v(1,.45,.8),start:0,duration:1000})
        const mode=fx.events[0].mode
        assert.ok(!modes.has(mode),spec.id+' repeated visual '+mode)
        modes.add(mode)
        for(const t of [210,403,505,590,700,812,955]){
          fx.frame(t)
          assert.ok(inspect(scene)>0,mode+' vanished at '+t)
        }
        fx.frame(1000)
      }
    }
  }
  assert.equal(modes.size,24)
  fx.dispose()
})
