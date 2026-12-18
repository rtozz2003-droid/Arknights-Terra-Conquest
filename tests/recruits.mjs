import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,actions,applyAction,dist,preview} from '../src/rules.js'
import {context,spawnPiece,canHit,attackPower,legalMoves} from '../src/rules/combat.js'
import {tileAt} from '../src/rules/hex.js'
import {onEnd,onStart} from '../src/skills.js'
import {FACTIONS,SPECS} from '../src/roster.js'
import {makeModel,animateModel,releaseModel,setStance} from '../src/models.js'

function arena(id,mode='1v1'){
  const s=createGame({seed:663,mode,teams:[{faction:SPECS[id].faction},{faction:'columbia'}]})
  const ctx=context(s)
  for(const t of s.tiles)Object.assign(t,{rock:0,high:false,river:false})
  Object.assign(s.pieces[0],{c:0,r:0})
  Object.assign(s.pieces[1],{c:10,r:8})
  function add(id,c,r,seat=1){
    const p=spawnPiece(ctx,seat,id,{c,r})
    assert.ok(p,id)
    p.bornRound=1
    p.acted=p.moved=p.usedSkill=false
    p.energy=SPECS[id].maxEnergy
    return p
  }
  const p=add(id,5,2,0)
  s.round=2
  function command(type,t){
    return actions(s).find(a=>a.id===p.id&&a.type===type&&!dist(a,t))
  }
  function play(type,t){
    const cmd=command(type,t)
    assert.ok(cmd,id+' '+type)
    const other=JSON.parse(JSON.stringify(s))
    assert.ok(applyAction(s,cmd))
    assert.ok(applyAction(other,cmd))
    assert.deepEqual(s,other)
  }
  const next=()=>{for(let i=0;i<2;i++)assert.ok(applyAction(s,{type:'end'}))}
  return {s,ctx,p,add,command,play,next}
}

test('原牌位保留，额外增援不进入抽牌、围剿兵池',()=>{
  for(const id of ['seaborn_injector','seaborn_split']){
    assert.equal(SPECS[id].kind,'summon')
    assert.ok(!FACTIONS.some(f=>f.units.includes(id)))
  }
  assert.equal(SPECS.ursus_06.name,'帝国炮火中枢先兆者')
  assert.equal(SPECS.ursus_13.name,'帝国炮火先兆者')
})

test('轻甲只减普攻，猎犬使用真实路线距离强化撕咬',()=>{
  const {ctx,s,p,play,add}=arena('ursus_10'),q=add('columbia_12',5,5)
  assert.equal(ctx.damage(q,p,12,'attack'),8)
  assert.equal(ctx.damage(q,p,12,'skill'),12)
  tileAt(s,{c:5,r:3}).rock=20
  play('move',{c:5,r:4})
  assert.equal(p.stride,3)
  const hp=q.hp
  play('skill',q)
  assert.equal(hp-q.hp,30)
})

test('重锤先破盾，第三击眩晕跨回合保留且主动技不计数',()=>{
  const {p,play,add,next}=arena('ursus_11'),q=add('columbia_12',5,3)
  q.shield=60
  play('skill',q)
  assert.deepEqual([q.shield,q.hp,q.status.exposed,p.shield],[0,119,2,24])
  for(let n=1;n<=3;n++){
    next()
    play('attack',q)
    assert.equal(p.hits,n)
    assert.equal(q.status.stun,n===3?1:undefined)
  }
})

test('地钻穿岩越人，受束缚不能潜行，下一回合出土',()=>{
  const {ctx,p,s,add,play,command,next}=arena('ursus_09')
  const q=add('columbia_12',5,3)
  assert.ok(p.submerged&&!canHit(s,p,q))
  onStart(ctx,p)
  assert.equal(preview(s,command('attack',q)).damage,38)
  tileAt(s,{c:5,r:4}).rock=12
  const dest={c:5,r:5}
  p.status.root=1
  assert.ok(!command('skill',dest))
  delete p.status.root
  play('skill',dest)
  assert.ok(p.submerged&&p.status.stealth&&!dist(p,dest))
  next()
  assert.ok(!p.submerged&&!p.status.stealth&&p.status.surfaced)
  assert.equal(tileAt(s,{c:5,r:4}).rock,12)
})

test('胡蜂只沿直线冲向首敌，不能穿越阻挡，冲锋路线逐格回放',()=>{
  const {p,s,add,play,command}=arena('ursus_14')
  const q=add('columbia_12',5,6),other=add('columbia_12',6,4)
  assert.ok(!command('skill',other))
  const tile=tileAt(s,{c:5,r:3})
  tile.rock=50
  assert.ok(!command('skill',q))
  tile.rock=0
  p.status.root=1
  assert.ok(!command('skill',q))
  delete p.status.root
  const block=add('columbia_12',5,4)
  assert.ok(!command('skill',q)&&command('skill',block))
  block.c=4
  play('skill',q)
  assert.equal(p.r,5)
  assert.equal(q.hp,98)
  assert.deepEqual(s.events.find(e=>e.type==='move').path.map(t=>t.r),[3,4,5])
})

test('胡蜂首次眩晕后折刺，解除控制仍减攻禁冲锋。场上形态与规则一致',()=>{
  const {s,ctx,p,add,command}=arena('ursus_14')
  const q=add('columbia_12',5,5)
  assert.ok(command('skill',q))
  ctx.stun(p)
  onEnd(ctx,p)
  assert.ok(!p.status.stun&&p.status.broken&&!command('skill',q))
  assert.equal(attackPower(p),11)
  q.r=3
  assert.equal(preview(s,command('attack',q)).damage,11)
  const model=makeModel(SPECS[p.spec])
  setStance(model,p)
  animateModel(model,1)
  assert.ok(model.getObjectByName('weapon').scale.x<.5)
  releaseModel(model)
})

test('投嗣育母只对地，普攻和主动按目标邻格的其他友军各增伤5，只有主动召唤',()=>{
  for(const type of ['attack','skill']){
    const {s,add,play,command}=arena('seaborn_13','2v2')
    const air=add('ursus_13',4,3)
    assert.ok(!command(type,air))
    const q=add('columbia_12',5,3)
    add('seaborn_01',5,5,0)
    const basic=()=>preview(s,command('attack',q)).damage
    assert.equal(basic(),16)
    add('seaborn_01',5,4,2)
    assert.equal(basic(),21)
    add('seaborn_injector',6,3,0)
    assert.equal(basic(),26)
    const hp=q.hp
    play(type,q)
    assert.equal(hp-q.hp,type==='attack'?26:35)
    assert.equal(q.status.root,undefined)
    assert.equal(s.events.filter(e=>e.source==='seaborn_injector'&&e.type==='spawn').length,Number(type==='skill'))
  }
})

test('投嗣在目标邻格有空位时生成一只拟嗣，护盾全挡或击倒仍能召唤，封位只结算伤害',()=>{
  for(const mode of ['shield','full','lethal','hit']){
    const {s,ctx,p,add,play}=arena('seaborn_13')
    const q=add('columbia_12',5,5)
    if(mode==='shield')q.shield=99
    if(mode==='full')for(const t of ctx.neighbors(q))add('columbia_12',t.c,t.r)
    if(mode==='lethal')q.hp=8
    const hp=q.hp+q.shield
    play('skill',q)
    assert.equal(hp-q.hp-q.shield,Math.min(25,hp))
    const offspring=s.pieces.filter(t=>t.spec==='seaborn_injector')
    assert.equal(offspring.length,Number(mode!=='full'))
    if(offspring.length){
      assert.equal(offspring[0].seat,p.seat)
      assert.equal(dist(offspring[0],q),1)
    }
  }
})

test('拟嗣落地休整，随后自动侵蚀、衰减，不能自行移动，三次行动后撤离',()=>{
  const {s,ctx,play,add,next}=arena('seaborn_13'),q=add('columbia_12',5,5)
  play('skill',q)
  const a=s.pieces.find(t=>t.spec==='seaborn_injector')
  assert.ok(a&&dist(a,q)===1&&a.bornRound===s.round&&a.acted)
  assert.deepEqual(legalMoves(ctx,a),[])
  assert.equal(q.status.root,undefined)
  const hp=q.hp
  next()
  assert.deepEqual([a.hp,a.ttl,q.status.corrosion,hp-q.hp],[22,2,1,9])
  next()
  assert.deepEqual([a.hp,a.ttl,q.status.corroded,hp-q.hp],[14,1,1,30])
  next()
  assert.deepEqual([a.hp,a.ttl,hp-q.hp],[6,0,43])
  next()
  assert.ok(!s.pieces.includes(a))
})

test('集养者半血不分裂，静默、封位、致死不生成，分身按受伤后血量复制且不递归',()=>{
  const {s,ctx,p,add,play}=arena('seaborn_14'),q=add('columbia_12',5,4)
  const copies=()=>s.pieces.filter(t=>t.spec==='seaborn_split')
  ctx.damage(q,p,62)
  assert.equal(copies().length,0)
  p.status.silence=1
  ctx.damage(q,p,1)
  assert.equal(copies().length,0)
  delete p.status.silence
  for(const t of ctx.neighbors(p))t.rock=10
  ctx.damage(q,p,1)
  assert.equal(copies().length,0)
  ctx.neighbors(p)[1].rock=0
  ctx.damage(q,p,2)
  const copy=copies()[0]
  assert.ok(copy&&copy.hp===58&&copy.seat===p.seat&&copy.acted)
  ctx.damage(q,copy,5)
  for(const t of ctx.neighbors(p))t.rock=0
  ctx.damage(q,p,3)
  play('skill',q)
  assert.equal(p.hp,72)
  ctx.damage(q,p,200)
  assert.equal(copies().length,1)
  const fresh=add('seaborn_14',3,3,0)
  ctx.damage(q,fresh,999)
  assert.equal(copies().length,1)
})

test('猎犬普攻按真实路径加成，结束回合后清零',()=>{
  const {s,p,add,command,play,next}=arena('ursus_10'),q=add('columbia_12',5,5)
  tileAt(s,{c:5,r:3}).rock=20
  play('move',{c:5,r:4})
  assert.equal(p.stride,3)
  assert.equal(preview(s,command('attack',q)).damage,20)
  const hp=q.hp
  play('attack',q)
  assert.equal(hp-q.hp,20)
  next()
  assert.equal(preview(s,command('attack',q)).damage,14)
})

test('重锤回收一半实有护盾，零盾不产生护盾',()=>{
  for(const n of [0,13,48,100]){
    const {p,play,add}=arena('ursus_11'),q=add('columbia_12',5,3)
    q.shield=n
    play('skill',q)
    assert.equal(q.shield,0)
    assert.equal(p.shield,Math.min(24,Math.floor(n/2)))
  }
})

test('主动潜地的破土震荡在下次出土结算一次，只迟缓相邻地面敌兵',()=>{
  const {s,p,ctx,add,play,next}=arena('ursus_09')
  const ground=add('columbia_12',5,6),air=add('ursus_13',6,5),ally=add('ursus_10',5,4,0)
  onStart(ctx,p)
  play('skill',{c:5,r:5})
  assert.ok(p.aftershock&&!ground.status.slow)
  next()
  assert.ok(p.status.surfaced&&!p.aftershock)
  assert.deepEqual([ground.status.slow,air.status.slow,ally.status.slow],[1,undefined,undefined])
  assert.equal(s.events.filter(e=>e.text==='破土震荡').length,1)
  next()
  assert.ok(!ground.status.slow&&!p.status.surfaced&&!s.events.some(e=>e.text==='破土震荡'))
})

test('胡蜂每多冲一格增伤10，只有满距且后方通畅时击退',()=>{
  for(const [d,blocked] of [[2,false],[3,false],[4,false],[4,true]]){
    const {s,p,add,play}=arena('ursus_14'),q=add('columbia_12',5,2+d)
    if(blocked)tileAt(s,{c:5,r:7}).rock=10
    const hp=q.hp
    play('skill',q)
    assert.equal(hp-q.hp,40+10*(d-2))
    assert.equal(p.r,1+d)
    assert.equal(q.r,2+d+Number(d===4&&!blocked))
    assert.ok(!q.moved&&!q.acted)
  }
})

test('育母把拟嗣投到能威胁多个敌人的位置，拟嗣优先侵蚀原目标',()=>{
  const {s,add,play,next}=arena('seaborn_13'),q=add('columbia_12',5,5),other=add('columbia_12',6,5)
  other.hp=8
  play('skill',q)
  const a=s.pieces.find(t=>t.spec==='seaborn_injector')
  assert.equal(a.preyId,q.id)
  assert.equal(dist(a,other),1)
  const hp=q.hp
  next()
  assert.deepEqual([hp-q.hp,other.hp],[9,8])
})

test('两个集养者独立分裂，吸血只在本体和自己的分身之间传递，护盾不计入吸血',()=>{
  const {s,ctx,p,play,add}=arena('seaborn_14'),q=add('columbia_12',5,4)
  const second=add('seaborn_14',3,3,0)
  for(const parent of [p,second])ctx.damage(q,parent,70)
  const [a,b]=[p,second].map(parent=>s.pieces.find(t=>t.parentId===parent.id))
  const health=()=>[p.hp,a.hp,second.hp,b.hp]
  assert.deepEqual(health(),[54,54,54,54])
  q.shield=14
  play('skill',q)
  assert.deepEqual(health(),[64,64,54,54])
  ctx.damage(a,q,16,'attack')
  assert.deepEqual(health(),[72,64,54,54])
  q.shield=100
  ctx.damage(a,q,16,'attack')
  assert.deepEqual(health(),[72,64,54,54])
  q.shield=0
  ctx.damage(q,p,200)
  ctx.damage(a,q,16,'attack')
  assert.deepEqual(health(),[0,64,54,54])
})

test('1v2 独立编队不跨席位获取遗骸，旧版共用编队仍可接收友方遗骸',()=>{
  for(const legacy of [false,true]){
    const state=createGame({mode:'1v2',seed:1024,teams:[{faction:'ursus'},{faction:'seaborn'},{faction:'seaborn'}]})
    const ctx=context(state)
    const [host,second]=state.pieces.filter(p=>p.team===1)
    if(legacy)state.teams.length=2
    const ally=spawnPiece(ctx,second.seat,'seaborn_01',ctx.neighbors(second).find(ctx.empty))
    ctx.damage(state.pieces[0],second,999,'skill')
    ctx.damage(state.pieces[0],ally,999,'skill')
    assert.equal(host.remains,legacy?1:undefined)
  }
})
