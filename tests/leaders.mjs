import test from 'node:test'
import assert from 'node:assert/strict'
import {FACTIONS,SPECS} from '../src/roster.js'
import {createGame,actions,applyAction,activeSkill,attackRange,dist,preview,projectCombat} from '../src/rules.js'
import {context,spawnPiece,legalMoves} from '../src/rules/combat.js'
import {cast,onStart,onEnd} from '../src/skills.js'
import {work} from '../src/rules/structures.js'
import {aiAction} from '../src/ai.js'

const at=(c,r)=>({c,r})
function setup(id){
  const faction=SPECS[id].faction
  const s=createGame({map:'classic',seed:611,teams:[{faction},{faction:'ursus'}]})
  for(const t of s.tiles)Object.assign(t,{rock:0,high:false,river:false,hazard:false})
  s.beacon=null
  const ctx=context(s),base=s.pieces[0]
  const piece=(side,id,c,r)=>{
    const q=spawnPiece(ctx,side,id,at(c,r))
    assert.ok(q,id+' at '+c+','+r)
    q.bornRound=1
    q.energy=SPECS[id].maxEnergy
    q.acted=q.usedSkill=q.moved=false
    return q
  }
  const ally=(id,c,r)=>piece(0,id,c,r)
  const foe=(c=5,r=4,id='columbia_12')=>piece(1,id,c,r)
  const p=ally(id,5,3)
  s.round=2
  s.events=[]
  const use=(t,actor=p)=>{
    const a=actions(s).find(a=>a.type==='skill'&&a.id===actor.id&&!dist(a,t))
    assert.ok(a,SPECS[actor.spec].name)
    assert.ok(applyAction(s,a))
  }
  return {s,p,ctx,base,ally,foe,use}
}

test('每阵营双领袖均为120费，生命与攻击上限高于所有普通兵种',()=>{
  const ids=[['kazdel_14','kazdel_15'],['ursus_12','ursus_15'],['kazimierz_14','kazimierz_15'],['columbia_14','columbia_15'],['seaborn_12','seaborn_15']]
  const u=FACTIONS.flatMap(f=>f.units.map(id=>SPECS[id]))
  for(const [i,f] of FACTIONS.entries())assert.deepEqual(f.units.filter(id=>SPECS[id].leader),ids[i])
  for(const key of ['cost','hp','atk']){
    const low=Math.min(...u.filter(q=>q.leader).map(q=>q[key]))
    const high=Math.max(...u.filter(q=>!q.leader).map(q=>q[key]))
    assert.ok(low>high)
  }
  assert.equal(SPECS.seaborn_base.model,'tidal')
  assert.equal(SPECS.seaborn_15.name,'屠谕者，大群意志')
  assert.equal(SPECS.kazdel_06.name,'萨卡兹宿主百夫长')
})

test('变形者以分裂体共击，濒死时替身移形只发动一次',()=>{
  const {s,p,ctx,foe,use}=setup('kazdel_14')
  const q=foe(),hp=q.hp
  use(q)
  const split=s.pieces.find(t=>t.spec==='kazdel_spawn')
  assert.equal(dist(split,q),1)
  assert.equal(hp-q.hp,32+12)
  ctx.damage(q,p,999)
  assert.ok(!s.pieces.includes(split))
  assert.equal(p.hp,60)
  assert.equal(dist(p,split),0)
  ctx.damage(q,p,999)
  assert.ok(!s.pieces.includes(p))
})

test('血魔的坏血逐次加重，施术者阵亡后依旧会留下血裔',()=>{
  const {s,p,ctx,foe,use}=setup('kazdel_15')
  const q=foe()
  q.hp=60
  use(q)
  ctx.damage(q,p,999)
  for(const n of [6,12,18]){
    const hp=q.hp
    onStart(ctx,q)
    assert.equal(hp-q.hp,n)
    onEnd(ctx,q)
  }
  assert.equal(ctx.at(q).spec,'kazdel_spawn')
  assert.equal(ctx.at(q).seat,0)
  assert.equal(s.teams[0].stats.kills,1)
})

test('圣愚按从远到近震退整列敌军，无法退让则眩晕，半血受击另触发一次',()=>{
  const {p,ctx,s,foe,use}=setup('ursus_15')
  const a=foe(),b=foe(5,5)
  use(a)
  assert.equal(dist(a,p),2)
  assert.equal(dist(b,p),3)
  assert.equal(s.events.filter(e=>e.type==='move').length,2)
  assert.ok(s.events.filter(e=>e.type==='move').every(e=>e.forced))
  for(const t of ctx.neighbors(a))if(ctx.empty(t))t.rock=260
  ctx.damage(b,p,110)
  assert.equal(a.status.stun,1)
  assert.ok(s.fields.some(z=>z.kind==='fog'))
  ctx.damage(b,p,2)
  assert.equal(s.events.filter(e=>e.text==='惊惧扩散').length,1)
})

test('银枪天马贯穿三格，列阵阻止越过邻格，友军与眩晕列阵不影响通行',()=>{
  const {s,p,ctx,foe,use}=setup('kazimierz_15')
  const a=foe(),b=foe(5,5),c=foe(5,6)
  use(a)
  for(const q of [a,b,c])assert.equal(q.status.exposed,2)
  const before=at(5,1)
  const start=foe(5,1,'ursus_01')
  for(const t of s.tiles)if(t.c!==5)t.rock=260
  // A narrow alternate lane on the left of the guard.
  const cell=(c,r)=>s.tiles[r*s.cols+c]
  for(const r of [2,3,4])cell(4,r).rock=0
  assert.equal(dist(before,start),0)
  assert.ok(!legalMoves(ctx,start).includes(cell(4,4)))
  p.status.stun=1
  assert.ok(legalMoves(ctx,start).includes(cell(4,4)))
  delete p.status.stun
  start.team=0
  assert.ok(legalMoves(ctx,start).includes(cell(4,4)))
})

test('血骑士只会吸收两格内本席凝血之刃',()=>{
  const {s,p,ctx,foe,use}=setup('kazimierz_14')
  const q=foe()
  use(q)
  ctx.damage(q,p,999)
  assert.equal(p.hp,72)
  assert.ok(!s.pieces.some(t=>t.spec==='kazimierz_spawn'))
})

test('克里夫有能量才能施法，按施放时的能量逐击结算，不再眩晕或静默',()=>{
  for(let n=0;n<=7;n++){
    const {s,p,foe,use}=setup('columbia_14')
    const a=foe(),b=foe(5,5),hp=a.hp
    p.energy=n
    assert.equal(actions(s).some(q=>q.id===p.id&&q.type==='skill'),n>0)
    if(!n)continue
    use(a)
    assert.equal(s.events.find(e=>e.source===p.spec).strikes,n)
    assert.deepEqual([hp-a.hp,p.energy],[14*n,0])
    assert.ok(!a.status.stun&&!b.status.silence)
  }
})

test('克里夫连续击杀、自动转火并回能，预演和重放与实战一致',()=>{
  const {s,p,foe,use}=setup('columbia_14')
  const a=foe(),b=foe(5,5),c=foe(5,6)
  Object.assign(a,{hp:14,energy:1})
  Object.assign(b,{hp:15,energy:2})
  const hp=c.hp
  const cmd=actions(s).find(q=>q.id===p.id&&q.type==='skill'&&!dist(q,a))
  const replay=JSON.parse(JSON.stringify(s)),projected=projectCombat(s,cmd)
  assert.deepEqual(s,replay)
  use(a)
  assert.ok(applyAction(replay,cmd))
  assert.deepEqual(s,replay)
  assert.deepEqual(projected.pieces,s.pieces)
  assert.deepEqual(projected.events,s.events)
  assert.deepEqual([a.hp,b.hp,hp-c.hp,p.energy],[0,0,56,5])
  const cue=s.events[0]
  assert.equal(cue.strikes,7)
  assert.deepEqual(cue.strikeStarts,[0,1,3])
  assert.deepEqual(cue.targets,[at(5,4),at(5,5),at(5,6)])
  assert.deepEqual(s.events.filter(e=>e.type==='damage').map(e=>e.strike),[0,1,2,3,4,5,6])
})

test('克里夫无合法目标就停手，不越射程、不穿岩石、不追击远处隐匿单位',()=>{
  const {s,p,foe,use,ally}=setup('columbia_14')
  const a=foe(),hidden=foe(5,5),far=foe(5,7),blocked=foe(5,1),friend=ally('columbia_01',4,3)
  hidden.status.stealth=1
  s.tiles.find(t=>!dist(t,at(5,2))).rock=260
  Object.assign(a,{hp:1,energy:0})
  const others=[hidden,far,blocked,friend],hp=others.map(q=>q.hp)
  use(a)
  assert.equal(s.events[0].strikes,1)
  assert.equal(p.energy,1)
  assert.deepEqual(others.map(q=>q.hp),hp)
})

test('克里夫普攻击杀也回能，能量封顶，触发濒死复苏不算击杀',()=>{
  for(const [id,energy,result] of [['columbia_12',2,4],['columbia_12',6,7],['columbia_15',4,1]]){
    const {s,p,foe}=setup('columbia_14')
    const a=foe(5,4,id)
    Object.assign(a,{energy,hp:1})
    p.energy=1
    assert.ok(applyAction(s,{type:'attack',id:p.id,...at(5,4)}))
    assert.equal(p.energy,result)
    assert.ok(!a.status.exposed)
  }
})

test('杰斯顿重生为全场友军供能，保留近战切换和破盾，不再直接解放囚犯',()=>{
  const {s,p,ctx,foe,ally,use,base}=setup('columbia_15')
  const a=foe(),b=foe(5,5),friend=ally('columbia_11',4,3)
  const prisoner=ally('columbia_12',3,3),distant=ally('columbia_10',8,4)
  base.energy=friend.energy=distant.energy=a.energy=0
  prisoner.energy=1
  friend.status.root=2
  use(a)
  assert.equal(a.status.stun,1)
  assert.equal(b.status.stun,1)
  ctx.damage(a,p,999)
  assert.equal(p.released,true)
  assert.equal(p.hp,75)
  assert.deepEqual([base.energy,friend.energy,distant.energy,p.energy,a.energy],[1,1,1,4,0])
  assert.deepEqual([friend.unbound,friend.status.root,prisoner.unbound,prisoner.energy],[false,2,true,2])
  assert.equal(distant.status.hope,2)
  assert.equal(attackRange(p),1)
  assert.equal(activeSkill(p).range,1)
  p.acted=p.usedSkill=false
  p.energy=3
  assert.ok(!actions(s).some(q=>q.id===p.id&&q.c===5&&q.r===5))
  assert.equal(preview(s,{type:'attack',id:p.id,...at(5,5)}).damage,0)
  const hp=a.hp
  a.shield=100
  use(a)
  assert.equal(a.shield,0)
  assert.equal(hp-a.hp,84) // 重犯解放后的激昂为两段伤害各加10。
  ctx.damage(a,p,999)
  assert.equal(distant.energy,1)
})

test('主教孵生缠绕，大群意志消耗己方遗骸，三阶段逐层免控',()=>{
  const {p,ctx,base,foe,ally,use}=setup('seaborn_12')
  const a=foe(),t=at(4,4)
  use(t)
  assert.ok(ctx.at(t).status.stealth)
  assert.equal(a.status.root,1)
  assert.equal(a.status.nerve,1)
  const devourer=ally('seaborn_15',4,3)
  base.remains=3
  for(const [i,key] of ['slow','root','stun'].entries()){
    devourer.status[key]=2
    cast(ctx,devourer,activeSkill(devourer),foe(7,i+3))
    assert.equal(devourer.status.molt,i+1)
    assert.ok(!devourer.status[key])
    cast(ctx,a,{fx:{[key]:1},target:'enemy',radius:0},devourer)
    assert.ok(!devourer.status[key])
  }
  assert.equal(base.remains,0)
  assert.equal(p.status.molt,undefined)
})

test('萨卡兹穿刺手冲刺顶退，积怨者临战导能，王庭军术师封疗',()=>{
  const a=setup('kazdel_02'),victim=a.foe(5,6)
  const move=actions(a.s).find(q=>q.type==='move'&&q.id===a.p.id&&!dist(q,at(5,5)))
  assert.ok(applyAction(a.s,move))
  assert.ok(!a.s.events.find(e=>e.type==='move').forced)
  a.use(victim)
  assert.equal(dist(a.p,victim),2)
  assert.equal(victim.moved,false)
  const b=setup('kazdel_03'),receiver=b.ally('kazdel_07',4,3)
  const pair=[b.foe(),b.foe(5,5)]
  receiver.energy=0
  b.p.status.alarm=1
  b.use(pair[0])
  assert.equal(receiver.energy,2)
  for(const q of pair)assert.equal(q.energy,SPECS[q.spec].maxEnergy-1)
  const c=setup('kazdel_07'),q=c.foe()
  c.use(q)
  assert.equal(c.ctx.heal(q,10),0)
  onEnd(c.ctx,q)
  assert.equal(c.ctx.heal(q,10),0)
  onEnd(c.ctx,q)
  assert.equal(c.ctx.heal(q,10),10)
})

test('工匠抵消一次设施衰减，哥伦比亚脉冲使对方设施停机但仍衰减',()=>{
  const a=setup('kazdel_10'),x=spawnPiece(a.ctx,0,'turret',at(4,3)),full=x.hp
  a.use(x)
  onEnd(a.ctx,x)
  work(a.ctx,0)
  assert.equal(x.hp,full)
  work(a.ctx,0)
  assert.ok(x.hp<full)
  const b=setup('columbia_05'),y=spawnPiece(b.ctx,1,'turret',at(5,4))
  b.use(b.p)
  const before=y.hp,hp=b.p.hp
  work(b.ctx,1)
  assert.equal(b.p.hp,hp)
  assert.ok(y.hp<before)
  onEnd(b.ctx,y)
  work(b.ctx,1)
  assert.ok(b.p.hp<hp)
})

test('乌萨斯勾回重装并束缚，猎犬位移后撕咬',()=>{
  const a=setup('ursus_04'),q=a.foe(5,5)
  a.p.hp=50
  a.use(q)
  assert.equal(dist(a.p,q),1)
  assert.equal(q.status.root,1)
  const b=setup('ursus_10'),e=b.foe()
  b.p.stride=3
  const hp=e.hp
  b.use(e)
  assert.equal(hp-e.hp,30)
})

test('部署封锁只影响一轮单位牌，三轮内重复炮击无法再次封锁',()=>{
  const {s,p,ctx,use}=setup('ursus_06')
  const base=s.pieces.find(q=>q.spec==='ursus_base'&&q.team===1)
  s.teams[1].hand=['ursus_01','ursus_t1']
  use(base)
  assert.equal(base.status.grounded,1)
  assert.ok(applyAction(s,{type:'end'}))
  const available=()=>actions(s).filter(q=>q.type==='play').map(q=>q.index)
  assert.ok(!available().includes(0))
  assert.ok(available().includes(1))
  onEnd(ctx,base)
  assert.ok(available().includes(0))
  for(const i of [1,2,3]){
    s.round=2+i
    cast(ctx,p,activeSkill(p),base)
    assert.equal(!!base.status.grounded,i===3)
  }
})

test('卡西米尔伏击解除隐匿并静默入侵者，击倒后的追击只可移动',()=>{
  const a=setup('kazimierz_08'),q=a.foe(5,5)
  a.use(a.p)
  assert.ok(a.p.status.stealth)
  assert.ok(a.ctx.move(q,at(5,4)))
  assert.equal(q.status.silence,1)
  assert.equal(a.p.status.blood,1)
  assert.equal(a.p.shield,3)
  assert.ok(!a.p.status.stealth&&!a.p.status.ambushReady)
  const b=setup('kazimierz_11'),victim=b.foe()
  b.foe(4,3)
  victim.hp=1
  b.use(victim)
  const allowed=actions(b.s).filter(q=>q.id===b.p.id)
  assert.ok(allowed.length&&allowed.every(q=>q.type==='move'))
  assert.ok(applyAction(b.s,allowed[0]))
  assert.ok(!actions(b.s).some(q=>q.id===b.p.id))
})

test('溟痕为海嗣提供绕后、传播神经损伤及远程投嗣的不同机会',()=>{
  const a=setup('seaborn_05'),q=a.foe()
  q.status.trace=2
  a.use(q)
  assert.equal(a.p.r,5)
  assert.ok(a.p.status.stealth)
  const b=setup('seaborn_03'),target=b.foe(),neighbor=b.foe(5,5)
  target.status.trace=2
  b.use(target)
  assert.equal(neighbor.status.nerve,1)
  const c=setup('seaborn_13'),remote=c.foe(2,8)
  assert.ok(dist(remote,c.p)>5)
  remote.status.stealth=1
  assert.ok(!actions(c.s).some(q=>q.type==='skill'&&q.id===c.p.id&&!dist(remote,q)))
  remote.status.trace=1
  const hp=remote.hp
  assert.ok(!actions(c.s).some(q=>q.type==='skill'&&q.id===c.p.id&&!dist(remote,q)))
  delete remote.status.stealth
  Object.assign(remote,{c:5,r:7})
  c.use(remote)
  assert.equal(hp-remote.hp,25)
  assert.ok(c.s.pieces.some(q=>q.spec==='seaborn_injector'&&dist(remote,q)===1))
})

test('银枪天马的斜向瞄准与策略 AI 均按实际贯穿路径计算',()=>{
  const {s,ctx,p,foe,use}=setup('kazimierz_15')
  const a=foe(5,4),b=foe(6,5),c=foe(5,5),d=foe(5,6)
  s.difficulty='hard'
  const choice=aiAction(s)
  assert.equal(choice.type,'skill')
  assert.equal(choice.id,p.id)
  assert.equal(choice.c,5)
  assert.equal(dist(p,b),2)
  use(b)
  assert.ok(b.status.exposed)
  assert.ok(!c.status.exposed&&!d.status.exposed)
  const cue=s.events.find(q=>q.type==='skill')
  assert.equal(cue.targets.length,a.status.exposed?2:1)
  assert.equal(ctx.at(b),b)
})

test('乌萨斯照明解除范围内的隐匿并阻止重新隐匿两轮，岩障可供无胄盟定身',()=>{
  const a=setup('ursus_13'),q=a.foe(5,5,'kazimierz_09')
  assert.ok(q.status.stealth)
  a.use(at(5,4))
  for(let i=0;i<2;i++){
    onStart(a.ctx,q)
    assert.ok(!q.status.stealth)
    onEnd(a.ctx,q)
  }
  onStart(a.ctx,q)
  assert.ok(q.status.stealth)
  const b=setup('kazimierz_03'),enemy=b.foe(5,6)
  b.ctx.neighbors(enemy).find(t=>t.r===7).rock=260
  b.use(enemy)
  assert.equal(enemy.status.root,1)
})

test('伊莎玛拉普攻救援附近伤兵，归潮之歌连锁三人并留下活性溟痕',()=>{
  const {base,s,foe,p,ctx,use}=setup('seaborn_01')
  Object.assign(base,at(4,3))
  base.energy=SPECS[base.spec].maxEnergy
  const a=foe(),b=foe(5,5),c=foe(5,6),d=foe(5,7)
  const full=p.hp
  p.hp-=20
  const attack=actions(s).find(q=>q.type==='attack'&&q.id===base.id&&!dist(a,q))
  assert.ok(applyAction(s,attack))
  assert.equal(p.hp,full-11)
  use(a,base)
  for(const q of [a,b,c])assert.equal(q.status.nerve,1)
  assert.ok(!d.status.nerve)
  assert.ok(s.fields.some(z=>z.kind==='tide'&&!dist(a,z)))
  assert.equal(ctx.at(a),a)
})

test('2v2 领袖不能消耗队友的分裂体、凝血之刃或遗骸',()=>{
  for(const id of ['kazdel_14','kazimierz_14','seaborn_15']){
    const faction=SPECS[id].faction
    const s=createGame({mode:'2v2',seed:24,teams:[{faction},{faction:'ursus'}]})
    for(const t of s.tiles)t.rock=0
    const ctx=context(s)
    const p=spawnPiece(ctx,0,id,at(5,4))
    const enemy=spawnPiece(ctx,1,'ursus_10',at(5,5))
    if(faction==='seaborn'){
      const friend=s.pieces.find(q=>q.seat===2)
      friend.remains=1
      cast(ctx,p,activeSkill(p),enemy)
      assert.equal(friend.remains,1)
      assert.ok(!p.status.molt)
    }else{
      const donor=spawnPiece(ctx,2,faction+'_spawn',at(5,3))
      ctx.damage(enemy,p,500)
      assert.ok(!s.pieces.includes(p))
      assert.ok(s.pieces.includes(donor))
    }
  }
})
