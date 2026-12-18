import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,actions,applyAction,preview,dist} from '../src/rules.js'
import {context,spawnPiece} from '../src/rules/combat.js'
import {FACTIONS,SPECS,STATUSES} from '../src/roster.js'
import {cast,onStart,onEnd,onMove} from '../src/skills.js'
import {gainBlood} from '../src/rules/blood.js'

function setup(faction,first,opponent='ursus_10') {
  const state=createGame({teams:[{faction},{faction:'ursus'}],seed:1024})
  const ctx=context(state)
  for (const tile of state.tiles) Object.assign(tile,{rock:0,high:false,river:false})
  state.beacon=null
  const base=state.pieces[0]
  const actor=first?spawnPiece(ctx,0,first,{c:5,r:4}):base
  if (!first) Object.assign(base,{c:5,r:4})
  const target=spawnPiece(ctx,1,opponent,{c:6,r:4})
  const alt=spawnPiece(ctx,1,'ursus_10',{c:6,r:5})
  const friend=spawnPiece(ctx,0,'columbia_04',{c:4,r:4})
  target.energy=3
  friend.hp-=40
  actor.energy=ctx.spec(actor).maxEnergy
  actor.hp-=14
  state.round=2
  for(const p of state.pieces)p.acted=p.moved=p.usedSkill=false
  return {ctx,state,actor,target,alt,friend,base}
}

function validate(state) {
  const positions=new Set()
  for (const p of state.pieces) {
    const key=[p.c,p.r].join(',')
    assert.ok(!positions.has(key),'collision on '+key)
    positions.add(key)
    const spec=SPECS[p.spec]
    assert.ok(Number.isInteger(p.hp) && p.hp>0 && p.hp<=spec.hp,spec.id+' has bad HP')
    assert.ok(p.energy>=0 && p.energy<=spec.maxEnergy)
    for (const [k,n] of Object.entries(p.status)) assert.ok(STATUSES[k] && Number.isInteger(n) && n>0,k+'='+n)
  }
}

test('每阵营15专属兵种含双领袖、8张战术、专属主基地和召唤物，战术不含机制参考',()=>{
  assert.equal(FACTIONS.length,5)
  assert.equal(Object.keys(SPECS).length,127)
  const roster=new Set()
  for (const f of FACTIONS) {
    assert.equal(f.units.length,15)
    assert.equal(f.units.filter(id=>SPECS[id].leader).length,2)
    assert.equal(f.spells.length,8)
    assert.equal(SPECS[f.base].kind,'base')
    assert.equal(SPECS[f.id+'_spawn'].kind,'summon')
    for(const id of [f.base,f.id+'_spawn',...f.units,...f.spells]) {
      const spec=SPECS[id]
      assert.equal(spec.faction,f.id)
      if(spec.kind==='spell') assert.equal(Object.hasOwn(spec,'reference'),false,id)
      else assert.ok(spec.reference,id)
      assert.ok(!roster.has(id))
      roster.add(id)
      if (spec.kind==='unit') {
        assert.ok(spec.passive.code && spec.passive.name && spec.passive.desc)
        assert.ok(spec.leader?spec.cost===120:spec.cost>=20&&spec.cost<=100)
        assert.ok(spec.maxEnergy>=4 && spec.maxEnergy<=7)
        if(id==='columbia_14')assert.equal(spec.skill.cost,1)
        else assert.ok(spec.skill.cost>=2 && spec.skill.cost<=5)
      }
      if(spec.kind!=='summon') assert.ok(spec.skill.name && spec.skill.desc && spec.skill.fx)
    }
  }
})

for (const f of FACTIONS) {
  test(f.name+'的全部24项技能均可通过合法指令释放，状态可回放',()=>{
    for(const id of [f.base,...f.units,...f.spells]) {
      const def=SPECS[id], spell=def.kind==='spell'
      const {state,ctx,actor,target,friend}=setup(f.id,def.kind==='unit'?id:null)
      if (spell) {
        state.teams[0].hand=[id]
        const tile=state.tiles[4*state.cols+6]
        switch(def.skill.fx.tactic){
          case 'rally':friend.acted=true;break
          case 'reset':friend.acted=friend.usedSkill=true;break
          case 'march':friend.bornRound=state.round;break
          case 'freeze':Object.assign(tile,{mine:1,stock:64});break
          case 'swap':spawnPiece(ctx,0,'kazimierz_05',{c:4,r:3});break
          case 'pull':target.c=7;break
          case 'invert':target.shield=20;break
          case 'drag':state.fields=[{kind:'tide',team:0,c:6,r:4,radius:1,round:3,remaining:2}];break
          case 'dive':state.tiles[3*state.cols+5].river=true;break
        }
      }
      if(def.skill.fx.chargeLane)Object.assign(target,{c:5,r:6})
      const spot=({enemy:target,tile:target,ally:friend,self:actor,empty:{c:5,r:3}})[def.skill.target]
      const command=actions(state).find(a=>(spell?a.type==='play':a.type==='skill'&&a.id===actor.id)&&dist(a,spot)===0)
      assert.ok(command,'Missing action '+id+': '+def.skill.name)
      const clone=JSON.parse(JSON.stringify(state))
      assert.ok(applyAction(state,command))
      assert.ok(applyAction(clone,command))
      assert.deepEqual(clone,state)
      if(def.kind==='unit') assert.ok(actor.acted && actor.usedSkill)
      if(spell) assert.equal(state.teams[0].gold,90-def.cost)
      if(def.skill.fx.hit || def.skill.fx.burst || def.skill.fx.ambush) {
        assert.ok(state.events.some(e=>e.type==='damage'),id+' hit nothing')
      }
      if(def.skill.fx.delay) assert.ok(state.shells.length)
      if(def.skill.fx.leap) assert.equal(dist(actor,spot),0)
      if(def.skill.fx.spawn) assert.ok(state.pieces.some(p=>p.spec===f.id+'_spawn'))
      validate(state)
      for(let n=0;n<4 && state.winner===null;n++) {
        assert.ok(applyAction(state,{type:'end'}))
        validate(state)
      }
    }
  })
  test(f.name+'所有兵种能预演普攻且不会遭到反击，触发回合钩子，死亡清理不冲突',()=>{
    for (const id of f.units) {
      const {ctx,state,actor,target}=setup(f.id,id)
      onMove(ctx,actor,{c:5,r:3})
      onStart(ctx,actor)
      const command=actions(state).find(a=>a.id===actor.id&&a.type==='attack'&&dist(a,target)===0)
      assert.ok(command,'Missing attack for '+id)
      const before=JSON.stringify(state), hp=target.hp, own=actor.hp
      const result=preview(state,command)
      assert.equal(before,JSON.stringify(state))
      assert.ok(applyAction(state,command))
      assert.equal(result.damage,hp-target.hp)
      assert.ok(!('counter' in result))
      assert.ok(own<=actor.hp,id+' unexpected damage on attack')
      onEnd(ctx,actor)
      ctx.damage(target,actor,1000,'attack')
      if (actor.hp>0) ctx.damage(target,actor,1000,'attack')
      assert.ok(!state.pieces.includes(actor),id)
      validate(state)
    }
  })
}

test('卡兹戴尔 • 哨兵只预警一次，凋亡同时阻止回能与施法',()=>{
  const {ctx,actor,target,friend}=setup('kazdel','kazdel_01')
  ctx.damage(target,actor,8,'attack')
  assert.equal(friend.status.alarm,2)
  onEnd(ctx,friend)
  ctx.damage(target,actor,8,'attack')
  assert.equal(friend.status.alarm,1)
  cast(ctx,actor,SPECS.kazdel_04.skill,target)
  const hp=target.hp
  assert.equal(target.status.silence,1)
  assert.equal(ctx.addEnergy(target,1),0)
  onStart(ctx,target)
  assert.equal(target.hp,hp-10)
  onEnd(ctx,target)
  assert.equal(ctx.addEnergy(target,1),1)
  assert.equal(target.status.silence,undefined)
})

test('乌萨斯 • 先兆者跟踪位置，离开落点可规避',()=>{
  const {ctx,state,actor,target}=setup('ursus','ursus_13')
  cast(ctx,actor,SPECS.ursus_13.skill,target)
  const hp=target.hp
  assert.equal(state.shells.length,1)
  ctx.move(target,{c:7,r:4})
  const victim=spawnPiece(ctx,1,'ursus_10',{c:6,r:4})
  applyAction(state,{type:'end'})
  applyAction(state,{type:'end'})
  assert.equal(state.shells.length,0)
  assert.equal(target.hp,hp)
  assert.equal(victim.hp,SPECS[victim.spec].hp-53)
})

test('沸血逐次加盾，五层后继续加15盾，破盾保留普攻加成',()=>{
  const {ctx,state,actor,target}=setup('kazimierz','kazimierz_02','kazdel_02')
  actor.shield=0
  const gains=[3,6,9,12,15,15,15]
  for(const [i,total] of [3,9,18,30,45,60,75].entries()){
    gainBlood(ctx,actor,1)
    assert.equal(actor.status.blood,Math.min(i+1,5))
    assert.equal(actor.shield,total)
  }
  const rewards=state.events.filter(e=>e.type==='shield'&&e.text==='沸血'&&e.piece===actor.id)
  assert.deepEqual(rewards.map(e=>e.value),gains)
  gainBlood(ctx,actor,0)
  assert.equal(actor.shield,75)
  assert.equal(ctx.damage(actor,target,5,'attack'),20)
  assert.equal(ctx.damage(target,actor,75,'hazard'),0)
  assert.equal(actor.shield,0)
  assert.equal(ctx.damage(actor,target,5,'attack'),20)
  gainBlood(ctx,actor,2)
  assert.equal(actor.shield,15)
  assert.equal(actor.status.blood,5)
})

test('金桂号一次授予多层沸血只结算一次护盾，溢出按五层计算',()=>{
  const {ctx,base,actor}=setup('kazimierz','kazimierz_03')
  for(const [layers,shield] of [[2,6],[4,18],[5,33],[5,48]]){
    cast(ctx,base,SPECS.kazimierz_base.skill,actor)
    assert.deepEqual([actor.status.blood,actor.shield],[layers,shield])
  }
})

test('卡西米尔 • 破甲持续两回合，再起只发动一次，双骑一方阵亡会激励另一方',()=>{
  const {ctx,actor,target,alt}=setup('kazimierz','kazimierz_05','kazimierz_06')
  cast(ctx,actor,SPECS.kazimierz_05.skill,target)
  assert.equal(target.status.exposed,2)
  assert.equal(ctx.damage(actor,target,10,'skill'),17)
  onEnd(ctx,target)
  onEnd(ctx,target)
  assert.equal(ctx.damage(actor,target,10,'skill'),10)
  ctx.damage(actor,target,500,'attack')
  assert.equal(target.hp,33)
  ctx.damage(actor,target,500,'attack')
  assert.equal(target.hp,0)
  const hammer=spawnPiece(ctx,0,'kazimierz_12',{c:6,r:4})
  const bow=spawnPiece(ctx,0,'kazimierz_13',{c:4,r:3})
  ctx.damage(alt,hammer,500,'attack')
  assert.equal(bow.status.blood,3)
  assert.equal(bow.shield,9)
  assert.equal(bow.status.haste,2)
})

test('哥伦比亚 • 射手头目42费、拳手囚犯41费，十字路口69费并以148生命部署',()=>{
  for(const [id,cost] of [['columbia_03',42],['columbia_11',41],['columbia_05',69]]){
    const state=createGame({seed:1024,teams:[{faction:'columbia'}]})
    const team=state.teams[0]
    team.hand=[id]
    team.gold=cost-1
    assert.ok(!actions(state).some(a=>a.type==='play'),id)
    team.gold=cost
    const play=actions(state).find(a=>a.type==='play')
    assert.ok(applyAction(state,play),id)
    assert.equal(team.gold,0)
    const unit=context(state).at(play)
    assert.equal(unit.spec,id)
    if(id==='columbia_05')assert.equal(unit.hp,148)
  }
})

test('哥伦比亚 • 电荷补充会受干扰塔封锁，厚壳逐层瓦解',()=>{
  const {ctx,actor,friend}=setup('columbia','columbia_01')
  cast(ctx,actor,SPECS.columbia_01.skill,friend)
  assert.equal(friend.energy,2)
  assert.equal(friend.hp,SPECS[friend.spec].hp-15)
  const jammer=spawnPiece(ctx,1,'jammer',{c:4,r:3})
  cast(ctx,actor,SPECS.columbia_01.skill,friend)
  assert.equal(friend.energy,2)
  const dmg=[8,12,16,20]
  for(const expected of dmg) assert.equal(ctx.damage(jammer,friend,20,'skill'),expected)
})

test('海嗣 • 神经爆发保留多余层数，母体可捕食阵亡同族的遗骸',()=>{
  const {ctx,base,actor,target}=setup('seaborn','seaborn_01')
  const hp=target.hp
  target.status.nerve=1
  cast(ctx,actor,SPECS.seaborn_01.skill,target)
  assert.equal(target.status.nerve,3)
  assert.equal(target.status.stun,undefined)
  assert.equal(target.hp,hp-19)
  cast(ctx,actor,SPECS.seaborn_01.skill,target)
  assert.equal(target.hp,hp-19*2-8)
  assert.equal(target.status.stun,1)
  assert.equal(target.status.nerve,1)
  ctx.damage(target,actor,500,'attack')
  assert.equal(base.remains,1)
  base.hp=220
  cast(ctx,base,SPECS.seaborn_base.skill,target)
  assert.equal(base.remains,0)
  assert.equal(base.status.molt,1)
  assert.equal(base.hp,245)
  onEnd(ctx,base)
  assert.equal(base.status.molt,1)
})

test('仅混混头目带3能量部署，舰船疾行无效，凋亡会阻断基地技能',()=>{
  for (const f of FACTIONS) for (const id of f.units) {
    const ctx=context(createGame({teams:[{faction:f.id}]}))
    const p=spawnPiece(ctx,0,id,ctx.neighbors(ctx.state.pieces[0]).find(ctx.empty))
    assert.equal(p.energy,id==='columbia_07'?3:0,id)
    assert.ok(p.acted&&p.moved&&p.usedSkill)
  }
  const {ctx,state,actor,base}=setup('kazdel','kazdel_04')
  cast(ctx,base,SPECS.columbia_t7.skill,base)
  assert.equal(base.status.haste,undefined)
  const enemy=state.pieces[1]
  cast(ctx,actor,SPECS.kazdel_04.skill,enemy)
  assert.equal(enemy.status.silence,1)
  assert.equal(enemy.status.stun,undefined)
})

test('双席海嗣在本席基地上记录遗骸，无重复结算',()=>{
  const state=createGame({mode:'2v2',teams:[{faction:'seaborn'}]})
  const ctx=context(state)
  const hosts=state.pieces.filter(p=>p.team===0)
  const p=spawnPiece(ctx,2,'seaborn_01',ctx.neighbors(hosts[1]).find(ctx.empty))
  ctx.damage(state.pieces[1],p,500,'skill')
  assert.equal(hosts[1].remains,1)
  assert.equal(hosts[0].remains,undefined)
})
