import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,actions,applyAction,dist} from '../src/rules.js'
import {spawnPiece,context} from '../src/rules/combat.js'
import {FACTIONS,SPECS} from '../src/roster.js'

const tested=new Set()
const cap=p=>SPECS[p.spec].maxEnergy
const lost=p=>SPECS[p.spec].hp-p.hp
const at=(c,r)=>({c,r})
const status=(p,values)=>{
  for(const [k,v] of Object.entries(values)) assert.equal(p.status[k],v,p.spec+' '+k)
}

// Every tactic is selected and paid for using real legal commands. No direct
// calls to cast(), no inferred expected values from the skill implementation.
function scenario(faction) {
  const s=createGame({seed:903,teams:[{faction},{faction:'ursus'}]})
  for(const t of s.tiles) Object.assign(t,{rock:0,high:false,river:false})
  Object.assign(s.pieces[0],at(2,4))
  Object.assign(s.pieces[1],at(10,8))
  s.beacon=null
  s.round=2
  const ctx=context(s),base=s.pieces[0],team=s.teams[0]
  team.gold=400
  base.energy=0
  const put=(seat,c,r,id)=>{
    const p=spawnPiece(ctx,seat,id,at(c,r))
    assert.ok(p,'occupied '+c+','+r)
    // The fixture is an established squad, except for subsequent summons.
    p.bornRound=1
    p.moved=p.acted=p.usedSkill=false
    return p
  }
  const friend=(c=4,r=4,id='kazdel_02')=>put(0,c,r,id)
  const enemy=(c=5,r=4,id='columbia_12')=>put(1,c,r,id)
  function command(type,origin,target) {
    const cmd=actions(s).find(a=>a.type===type && (origin?a.id===origin.id:a.index===0) && !dist(a,target))
    assert.ok(cmd,type+' missing for '+(origin?.spec||team.hand[0]))
    assert.ok(applyAction(s,cmd))
  }
  const play=(id,t=base)=>{
    const gold=team.gold
    team.hand=[id]
    command('play',null,t)
    assert.equal(team.gold,gold-SPECS[id].cost)
    assert.equal(team.discard.at(-1),id)
    assert.equal(s.events.find(e=>e.type==='skill')?.effect,id)
  }
  const attack=(p,t)=>command('attack',p,t)
  const skill=(p,t=p)=>{p.energy=cap(p);command('skill',p,t)}
  const move=(p,t)=>command('move',p,t)
  const end=(n=2)=>{while(n-->0) assert.ok(applyAction(s,{type:'end'}))}
  const field=(kind,t,turns=2)=>{
    const z=s.fields.find(z=>z.kind===kind && !dist(z,t))
    assert.ok(z,'missing '+kind)
    assert.equal(z.remaining,turns)
    assert.equal(z.team,0)
    assert.equal(z.radius,1)
    assert.equal(z.round,s.round+1)
  }
  const summon=t=>{
    const p=ctx.at(t)
    assert.equal(p.spec,faction+'_spawn')
    assert.equal(p.ttl,3)
    assert.equal(p.bornRound,s.round)
    assert.ok(!s.events.some(e=>e.type==='move'||e.type==='attack'))
    return p
  }
  return {s,ctx,base,team,friend,enemy,play,attack,skill,move,end,field,summon}
}

function tactic(id,check) {
  tested.add(id)
  test('战术 • '+SPECS[id].name,()=>{
    const game=scenario(SPECS[id].faction)
    const cast=t=>game.play(id,t)
    check({...game,cast})
  })
}

tactic('kazdel_t1',({friend,cast,base})=>{
  const p=friend(6,4)
  p.hp-=30;p.status.slow=2;p.status.root=2
  cast(p)
  assert.equal(dist(p,base),1)
  assert.equal(lost(p),12)
  assert.equal(p.shield,16)
  status(p,{root:undefined,slow:undefined})
})
tactic('kazdel_t2',({enemy,cast,base})=>{
  const a=enemy(),b=enemy(5,5)
  a.status.alarm=1;a.status.armor=2;b.status.quick=1
  cast(a)
  status(a,{alarm:1,wither:1,silence:1,armor:undefined})
  status(b,{quick:undefined})
  assert.equal(base.shield,16)
})
tactic('kazdel_t3',({enemy,friend,base,cast,field,end})=>{
  const a=enemy(),b=enemy(5,5),p=friend(),q=friend(4,5)
  p.hp-=30;q.hp-=20;base.hp-=70
  b.shield=8
  cast(a)
  assert.deepEqual([a,b,base].map(lost),[24,16,50])
  field('ritual',a)
  end()
  assert.deepEqual([a,b,p,q].map(lost),[33,25,12,20])
  field('ritual',a,1)
})
tactic('kazdel_t4',({s,cast,end})=>{
  const t=s.tiles.find(t=>t.c===3&&t.r===4)
  t.mine=t.stock=0
  cast(t)
  assert.equal(t.rock,80)
  assert.ok(!actions(s).some(a=>a.type==='move'&&!dist(a,t)))
  end(4);assert.equal(t.rock,80)
  end();assert.equal(t.rock,0);assert.equal(t.temporary,undefined)
})
tactic('kazdel_t5',({enemy,cast,summon})=>{
  const a=enemy(),b=enemy(5,3),far=enemy(5,5)
  cast(at(4,4))
  assert.deepEqual([a,b,far].map(lost),[26,26,0])
  assert.equal(summon(at(4,4)).shield,16)
})
tactic('kazdel_t6',({base,friend,team,cast})=>{
  const q=friend(2,3),far=friend()
  base.hp=170
  cast()
  assert.deepEqual([base.hp,base.energy,team.hand.length],[152,3,1])
  status(q,{alarm:2});status(far,{alarm:undefined})
  base.hp=6;cast()
  assert.equal(base.hp,1)
})
tactic('kazdel_t7',({enemy,cast,field,end,s})=>{
  const a=enemy(),b=enemy(5,5),far=enemy(5,6)
  cast(a)
  assert.deepEqual([a,b,far].map(lost),[17,17,0])
  status(a,{blight:2})
  field('ritual',a)
  end(4)
  assert.deepEqual([a,b,far].map(lost),[59,59,0])
  assert.equal(s.fields.length,0)
  status(a,{blight:undefined})
})
tactic('kazdel_t8',({s,friend,enemy,cast,attack})=>{
  const p=friend(),t=enemy()
  attack(p,t)
  cast(p)
  assert.equal(lost(p),12)
  assert.ok(!actions(s).some(a=>a.id===p.id&&['move','skill'].includes(a.type)))
  attack(p,t)
  assert.ok(lost(t)>20)
})

tactic('ursus_t1',({friend,cast,s,end})=>{
  const p=friend()
  const t=s.tiles.find(t=>!dist(p,t))
  t.river=true
  cast(p)
  assert.ok(t.high&&!t.river)
  assert.equal(p.shield,24)
  end(6);assert.ok(!t.high&&t.river)
})
tactic('ursus_t2',({base,cast,enemy})=>{
  const p=enemy(),d=dist(p,base)
  cast(p)
  assert.equal(dist(p,base),d+2)
  assert.equal(p.status.stun,undefined)
  assert.equal(p.status.slow,2)
})
tactic('ursus_t3',({s,ctx,cast})=>{
  const p=spawnPiece(ctx,0,'ursus_02',at(3,4))
  p.energy=cap(p)-1
  cast(p)
  assert.equal(p.shield,18)
  assert.equal(p.energy,cap(p))
  const ops=actions(s).filter(a=>a.id===p.id)
  assert.ok(ops.some(a=>a.type==='move'))
  assert.ok(!ops.some(a=>a.type==='attack'||a.type==='skill'))
})
tactic('ursus_t4',({enemy,cast,s,end})=>{
  const a=enemy(),b=enemy(5,5),c=enemy(5,6),d=enemy(5,7)
  cast(a)
  assert.deepEqual([a,b,c,d].map(x=>x.status.bounty),[2,2,undefined,undefined])
  assert.equal(s.shells.length,1)
  assert.equal(s.shells[0].radius,2)
  assert.equal(lost(a),0)
  end()
  assert.equal(s.shells.length,0)
  assert.deepEqual([a,b,c,d].map(lost),[37,37,37,0])
})
tactic('ursus_t5',({enemy,friend,cast,field,end})=>{
  const a=enemy(),b=enemy(5,5),p=friend()
  cast(a)
  assert.deepEqual([a,b].map(lost),[16,16])
  status(b,{dread:2,slow:1})
  field('fog',a)
  end()
  assert.equal(p.shield,9)
  status(a,{dread:2,slow:1})
})
tactic('ursus_t6',({enemy,cast,summon})=>{
  const a=enemy(),b=enemy(5,3)
  cast(at(4,4))
  assert.deepEqual([a,b].map(lost),[13,13])
  assert.equal(summon(at(4,4)).shield,20)
})
tactic('ursus_t7',({s,cast,end})=>{
  const t=s.tiles.find(t=>t.c===5&&t.r===4)
  t.mine=3;t.stock=112
  cast(t)
  assert.equal(t.stock,0);assert.equal(t.temporary.before.stock,112)
  end(6)
  assert.equal(t.stock,112)
})
tactic('ursus_t8',({s,cast,enemy})=>{
  const p=enemy();p.status.stealth=2
  s.fields=[{team:1,...at(5,4)},{team:0,...at(5,4)}]
  s.shells=[{team:1,...at(5,5)},{team:1,...at(8,6)}]
  cast(p)
  assert.deepEqual(s.fields.map(f=>f.team),[0])
  assert.deepEqual(s.shells.map(f=>f.c),[8])
  status(p,{bounty:2,stealth:undefined})
})

tactic('kazimierz_t1',({friend,cast,s,team})=>{
  const p=friend()
  cast(p)
  assert.deepEqual([team.hand.length,p.shield,p.energy],[1,16,1])
  status(p,{blood:undefined})
  spawnPiece(context(s),0,'kazimierz_01',at(2,3))
  cast(p)
  status(p,{blood:2})
  assert.equal(p.shield,16+16+6)
})
tactic('kazimierz_t2',({s,enemy,cast})=>{
  const p=enemy(),rock=s.tiles.find(t=>t.c===5&&t.r===5)
  rock.rock=260;p.status.stealth=1
  cast(rock)
  assert.equal(rock.rock,0)
  status(p,{exposed:2,stealth:undefined})
})
tactic('kazimierz_t3',({s,enemy,cast})=>{
  const p=enemy();p.energy=3
  s.beacon={...at(5,4),round:1,carrier:p.id}
  cast(p)
  status(p,{root:1,silence:1})
  assert.equal(p.energy,0);assert.equal(s.beacon.carrier,null);assert.equal(dist(p,s.beacon),1)
})
tactic('kazimierz_t4',({friend,cast,summon})=>{
  const a=friend(4,3),b=friend(4,5),far=friend(4,6)
  a.hp-=40;b.hp-=4;far.hp-=30
  cast(at(4,4))
  assert.deepEqual([a,b,far].map(lost),[10,0,30])
  assert.deepEqual([a.shield,b.shield,summon(at(4,4)).shield],[0,15,0])
})
tactic('kazimierz_t5',({friend,cast})=>{
  const a=friend(),b=friend(4,5,'ursus_10')
  a.acted=true
  cast(a)
  assert.deepEqual([a.r,b.r,a.shield],[5,4,20])
  assert.ok(a.acted&&!b.acted)
})
tactic('kazimierz_t6',({enemy,friend,cast,field,s,end})=>{
  const a=enemy(),b=enemy(5,5),p=friend()
  cast(a)
  assert.deepEqual(s.shells.map(x=>[x.c,x.r,x.damage,x.radius]),[[5,4,32,1],[5,5,32,1]])
  assert.equal(s.fields.length,1)
  field('arena',a)
  end()
  assert.deepEqual([a,b].map(lost),[64,64])
  status(p,{blood:1});status(a,{exposed:undefined})
})
tactic('kazimierz_t7',({enemy,cast})=>{
  const a=enemy(),b=enemy(5,5)
  cast(a)
  assert.equal(dist(a,b),2)
  status(a,{root:2,bounty:2})
})
tactic('kazimierz_t8',({friend,enemy,cast,base,team,field,end})=>{
  const p=friend(2,3),t=enemy(2,5)
  cast()
  assert.equal(team.hand.length,1)
  status(base,{blood:2})
  field('arena',base)
  end()
  status(base,{blood:3});status(p,{blood:1});status(t,{exposed:2})
  assert.deepEqual([base.shield,p.shield],[6+9,3])
})

tactic('columbia_t1',({s,friend,enemy,cast,field,end})=>{
  const a=friend(),b=friend(5,4),c=friend(6,4),d=friend(4,5),foe=enemy(4,3)
  b.energy=cap(b)
  foe.energy=2
  cast(a)
  field('grid',a)
  assert.deepEqual([a.energy,b.energy,b.status.capacitor,c.energy,d.energy,foe.energy],[2,cap(b),undefined,0,1,2])
  assert.equal(s.events.find(e=>e.effect==='columbia_t1').targets.length,3)
  end()
  field('grid',a,1)
  assert.deepEqual([a.energy,b.status.capacitor,c.energy,d.energy,foe.energy],[4,1,1,3,2])
  end()
  assert.equal(s.fields.length,0)
  assert.equal(b.status.capacitor,2)
})
test('串联供能可选空地，电网落地即可配合协同火控，敌军不获得能量',()=>{
  const {friend,enemy,play,field}=scenario('columbia')
  const ally=friend(4,3),foe=enemy()
  play('columbia_t1',at(4,4))
  field('grid',at(4,4))
  assert.deepEqual([ally.energy,foe.energy],[1,0])
  play('columbia_t6',foe)
  status(foe,{exposed:2})
})
tactic('columbia_t2',({enemy,base,cast})=>{
  const p=enemy(6,4);p.energy=3
  assert.equal(SPECS.columbia_t2.cost,30)
  cast(p)
  assert.equal(lost(p),28)
  assert.equal(dist(base,p),1)
  assert.deepEqual([p.energy,base.energy,p.status.root],[1,2,1])
})
tactic('columbia_t3',({enemy,base,cast})=>{
  const p=enemy()
  p.shield=52
  cast(p)
  assert.deepEqual([base.shield,p.shield],[45,7])
})
tactic('columbia_t4',({enemy,cast,base})=>{
  const a=enemy(),b=enemy(5,5),c=enemy(5,3)
  a.energy=1;b.energy=2
  cast(a)
  assert.deepEqual([a,b,c].map(lost),[12,12,12])
  assert.deepEqual([a.energy,b.energy,c.energy,base.energy],[0,1,0,2])
  status(base,{capacitor:2})
})
tactic('columbia_t5',({friend,enemy,cast,summon,field,end})=>{
  const a=friend(4,5),b=friend(4,3),t=enemy()
  b.energy=cap(b)
  t.energy=2
  cast(at(4,4))
  summon(at(4,4))
  field('grid',at(4,4))
  assert.equal(a.energy,1)
  end()
  // Deployment relay + natural recovery + the drone's battery + grid pulse.
  assert.deepEqual([a.energy,t.energy],[4,2])
  status(a,{capacitor:undefined})
  status(b,{capacitor:1})
})
tactic('columbia_t6',({enemy,cast,play})=>{
  const a=enemy(),b=enemy(5,5),c=enemy(5,6),d=enemy(5,7),e=enemy(5,8)
  play('columbia_t5',at(4,4))
  cast(a)
  assert.deepEqual([a,b,c,d,e].map(lost),[35,25,25,25,0])
  status(a,{exposed:2});status(b,{exposed:undefined})
})
tactic('columbia_t7',({friend,cast,base})=>{
  const p=friend(),far=friend(5,4)
  Object.assign(p.status,{root:1,slow:1,silence:1})
  far.status.root=1
  cast()
  status(p,{root:undefined,slow:undefined,silence:undefined,haste:2,capacitor:3})
  status(far,{root:1,haste:undefined})
  status(base,{haste:undefined})
  assert.deepEqual([base.energy,p.energy,far.energy],[1,1,0])
})
tactic('columbia_t8',({s,friend,enemy,cast})=>{
  const p=friend()
  enemy()
  p.acted=p.usedSkill=true
  cast(p)
  assert.equal(p.energy,cap(p));assert.ok(!p.usedSkill)
  assert.ok(actions(s).some(a=>a.type==='skill'&&a.id===p.id))
  assert.ok(!actions(s).some(a=>a.id===p.id&&['attack','move'].includes(a.type)))
})

tactic('seaborn_t1',({enemy,friend,cast,field,end,s})=>{
  const t=enemy(),q=enemy(5,5),p=friend()
  p.hp-=23
  cast(t)
  for(const x of [t,q])status(x,{trace:3,nerve:1})
  field('tide',t)
  end(4)
  assert.deepEqual([t,q,p].map(lost),[0,0,5])
  for(const x of [t,q])status(x,{stun:undefined,nerve:3})
  assert.equal(s.fields.length,0)
})
tactic('seaborn_t2',({s,enemy,cast})=>{
  const p=enemy()
  s.fields=[{kind:'tide',team:0,radius:1,...at(7,4)}]
  cast(p)
  assert.equal(dist(s.fields[0],p),1)
  status(p,{slow:2,trace:2,root:1,nerve:1})
})
tactic('seaborn_t3',({enemy,cast})=>{
  const a=enemy(),far=enemy(9,1),b=enemy(9,2),other=enemy(9,3)
  far.status.trace=2
  cast(a)
  assert.deepEqual([a,far,b,other].map(lost),[24,41,24,0])
})
tactic('seaborn_t4',({enemy,cast,summon})=>{
  const a=enemy(),b=enemy(5,3)
  a.status.trace=2
  cast(at(4,4))
  assert.deepEqual([a,b].map(lost),[10,10])
  for(const x of [a,b])status(x,{nerve:1})
  assert.equal(summon(at(4,4)).shield,12)
})
tactic('seaborn_t5',({friend,enemy,cast})=>{
  const p=friend(),q=enemy();p.hp-=40
  p.status.stun=1;p.status.silence=2
  cast(p)
  assert.equal(lost(p),16)
  status(q,{slow:1})
  status(p,{stun:undefined,silence:undefined,shell:2})
})
tactic('seaborn_t6',({s,friend,cast})=>{
  const p=friend(3,4),other=friend(4,4)
  p.acted=true
  const t=s.tiles.find(t=>t.c===6&&t.r===4);t.river=true
  cast(t)
  assert.ok(p.acted);assert.equal(dist(t,p),0);assert.equal(other.c,4)
  status(p,{stealth:2})
})
tactic('seaborn_t7',({s,cast,enemy,end})=>{
  const p=enemy()
  const t=s.tiles.find(t=>!dist(t,p))
  t.high=true
  cast(t)
  assert.ok(t.river&&!t.high)
  status(p,{slow:2,trace:2});end(6)
  assert.ok(t.high&&!t.river)
})
tactic('seaborn_t8',({friend,base,cast})=>{
  const p=friend(),far=friend(5,4)
  base.hp-=120
  cast()
  assert.equal(lost(base),98)
  status(base,{molt:undefined})
  base.remains=1
  cast()
  assert.equal(lost(base),51)
  assert.equal(base.remains,0)
  status(base,{molt:1});status(p,{shell:1});status(far,{shell:undefined})
})

test('五阵营全部战术都具有独立的实效断言',()=>{
  assert.equal(tested.size,40)
  assert.deepEqual(tested,new Set(FACTIONS.flatMap(f=>f.spells)))
})

test('磁场牵引 • 完全阻塞有伤害，贴身可抽能，击倒后不移动尸体',()=>{
  const {s,base,enemy,friend,play,ctx}=scenario('columbia')
  const p=enemy(5,4)
  for(const t of ctx.neighbors(p))if(dist(t,base)<dist(p,base))friend(t.c,t.r)
  p.energy=3
  play('columbia_t2',p)
  assert.deepEqual([lost(p),p.energy,dist(p,base)],[28,3,3])
  assert.ok(!s.events.some(e=>e.type==='move'))
  const close=enemy(2,3)
  close.energy=1
  play('columbia_t2',close)
  assert.deepEqual([lost(close),close.energy,base.energy,close.status.root],[28,0,1,1])
  p.hp=28
  play('columbia_t2',p)
  assert.ok(!s.pieces.includes(p))
  assert.ok(!s.events.some(e=>e.type==='move'))
})

test('磁场牵引 • 射程最远端只移动三格，非己方目标可抽能但不移交行动权',()=>{
  const {s,base,enemy,play,team,ctx}=scenario('columbia')
  const p=enemy(7,4)
  p.energy=3
  play('columbia_t2',p)
  const moves=s.events.filter(e=>e.type==='move')
  assert.equal(moves.length,3)
  assert.ok(moves.every(e=>e.forced&&e.actor===p.id))
  assert.deepEqual([dist(p,base),p.energy,lost(p),!!p.acted,!!p.moved],[2,3,28,false,false])
  const structure=spawnPiece(ctx,1,'turret',at(3,4))
  team.hand=['columbia_t2']
  assert.ok(!actions(s).some(a=>a.type==='play'&&!dist(a,structure)))
})

test('阻退撞击与偏航 • 被堵额外伤害眩晕，偏航能掩护友军，空施不扣费',()=>{
  const {s,ctx,base,enemy,friend,play,team}=scenario('ursus')
  const p=enemy(),guard=friend()
  for(const t of ctx.neighbors(p))if(dist(t,base)>dist(p,base))t.rock=80
  play('ursus_t2',p)
  assert.equal(lost(p),20)
  status(p,{slow:2,stun:1})
  play('ursus_t8',p)
  assert.equal(guard.shield,16)
  team.hand=['ursus_t8']
  assert.ok(!actions(s).some(a=>a.type==='play'&&!dist(a,at(2,1))))
})

test('极性反转 • 同时处理护盾和厚壳，薄盾也保证转化价值',()=>{
  const {base,enemy,play}=scenario('columbia')
  const p=enemy()
  p.shield=12
  p.status.shell=2
  p.status.veil=1
  play('columbia_t3',p)
  assert.deepEqual([base.shield,p.shield],[42,0])
  status(p,{shell:undefined,veil:undefined})
  p.shield=1
  play('columbia_t3',p)
  assert.equal(base.shield,62)
})

test('潮下拖曳 • 敌人已有三层神经损伤时在溟痕落点触发爆发',()=>{
  const {s,enemy,play}=scenario('seaborn')
  const p=enemy()
  p.status.nerve=3
  s.fields=[{kind:'tide',team:0,radius:1,...at(7,4)}]
  play('seaborn_t2',p)
  assert.equal(lost(p),8)
  status(p,{stun:1,root:1,nerve:undefined})
})

test('四环凋亡、多路校准 • 未满能时仅首位获得强化，噤声挽诗与闸门消耗正确',()=>{
  for(const [id,first,next] of [['kazdel_11',30,20],['columbia_10',40,25]]){
    const {friend,enemy,skill}=scenario(SPECS[id].faction)
    const p=friend(4,4,id),a=enemy(),b=enemy(5,5)
    skill(p,a)
    assert.deepEqual([lost(a),lost(b)],[first,next])
  }
  assert.equal(SPECS.kazdel_07.skill.cost,3)
  assert.equal(SPECS.columbia_12.skill.cost,2)
})

test('多路校准对首位和满能目标各造成40伤害，不叠加也不静默',()=>{
  const {friend,enemy,skill}=scenario('columbia')
  const p=friend(4,4,'columbia_10'),targets=[enemy(),enemy(5,5),enemy(5,6),enemy(5,7),enemy(5,8)]
  for(const q of targets)q.energy=cap(q)
  targets[2].energy--
  skill(p,targets[0])
  assert.deepEqual(targets.map(lost),[40,40,25,40,0])
  assert.ok(targets.every(q=>!q.status.silence))
})

test('十字路口只能自施，覆盖相邻六格而不向外传导',()=>{
  const {s,ctx,friend,enemy,skill}=scenario('columbia')
  const p=friend(4,4,'columbia_05'),ring=ctx.neighbors(p).map(t=>enemy(t.c,t.r)),far=enemy(6,4)
  p.energy=3
  const choices=actions(s).filter(a=>a.id===p.id&&a.type==='skill')
  assert.equal(choices.length,1)
  assert.equal(dist(choices[0],p),0)
  skill(p)
  assert.deepEqual(ring.map(lost),[23,23,23,23,23,23])
  assert.deepEqual([lost(far),lost(p)],[0,0])
})

test('十字路口普攻按目标当前技能费用窃电，包括杰斯顿变身后的新消耗',()=>{
  for(const [released,energy,stolen] of [[false,3,0],[false,4,1],[true,3,1],[true,2,0]]){
    const {friend,enemy,attack}=scenario('columbia')
    const p=friend(4,4,'columbia_05'),q=enemy(5,4,'columbia_15')
    Object.assign(q,{released,energy})
    attack(p,q)
    assert.deepEqual([q.energy,p.energy,lost(q)],[energy-stolen,stolen,35])
  }
})

test('单目标集中效果 • 多名目标时不叠加束缚、额外电荷或神经损伤',()=>{
  for(const single of [true,false]){
    for(const id of ['kazimierz_13','columbia_05','seaborn_04']){
      const {friend,enemy,skill,s}=scenario(SPECS[id].faction)
      const p=friend(4,id==='columbia_05'?4:3,id),a=enemy()
      a.energy=3
      if(!single)enemy(5,3)
      skill(p,id==='columbia_05'?p:a)
      if(id==='kazimierz_13'){
        assert.deepEqual([s.shells.length,s.shells[0].damage],single?[1,42]:[2,23])
        assert.equal(a.status.root,single?1:undefined)
      }
      if(id==='columbia_05')assert.equal(a.energy,single?1:3)
      if(id==='seaborn_04')assert.equal(a.status.nerve,single?2:1)
    }
  }
})

test('拳手囚犯通过回合或供能解放，阻断回能时不触发，普攻次数不再解放',()=>{
  const {ctx,friend,enemy,end,attack,play}=scenario('columbia')
  const p=friend(4,4,'columbia_11'),t=enemy(),q=friend(2,3,'columbia_11')
  assert.equal(dist(p,q),2)
  p.hits=2
  p.status.wither=1
  assert.equal(ctx.addEnergy(p,3),0)
  attack(p,t)
  assert.equal(lost(t),17)
  assert.equal(p.unbound,false)
  play('columbia_t1',q)
  assert.equal(q.unbound,true)
  assert.equal(q.energy,2)
  end()
  assert.deepEqual([p.energy,p.unbound],[1,false])
  end()
  assert.deepEqual([p.energy,p.unbound],[2,true])
  ctx.addEnergy(p,-2)
  attack(p,t)
  assert.equal(lost(t),17+29)
})

test('同一回合的自然回复和电网脉冲可使边缘的拳手囚犯解放',()=>{
  const {friend,end,play}=scenario('columbia')
  const p=friend(4,4,'columbia_11')
  p.status.wither=1
  play('columbia_t1',at(3,3))
  assert.deepEqual([p.energy,p.unbound],[0,false])
  end()
  assert.deepEqual([p.energy,p.unbound],[2,true])
})

test('重犯解放只触发一次，己方全部兵种激昂2回合，能量不被扣除',()=>{
  const {ctx,s,base,friend,enemy,end,play}=scenario('columbia')
  const p=friend(4,4,'columbia_12'),q=friend(8,4),foe=enemy()
  ctx.addEnergy(p,1)
  assert.ok(!q.status.hope&&!p.unbound)
  play('columbia_t7')
  assert.deepEqual([p.energy,p.unbound,p.status.hope,q.status.hope],[2,true,2,2])
  assert.ok(!base.status.hope&&!foe.status.hope)
  assert.equal(s.events.filter(e=>e.text==='解放').length,1)
  ctx.addEnergy(p,-2)
  end(4)
  assert.equal(p.energy,2)
  assert.ok(p.unbound&&!p.status.hope&&!q.status.hope)
})

test('改良支援技 • 能量已满仍能储电，冲出闸门解除眩晕',()=>{
  const {friend,skill}=scenario('columbia')
  const q=friend(),drone=friend(3,4,'columbia_01'),gunner=friend(4,5,'columbia_03')
  const leader=friend(4,3,'columbia_12')
  q.energy=cap(q)
  skill(drone,q);status(q,{capacitor:2})
  skill(gunner);status(q,{capacitor:3})
  Object.assign(q.status,{stun:1,root:2,slow:1})
  skill(leader)
  status(q,{hope:2,stun:undefined,root:undefined,slow:undefined})
})

test('卡兹戴尔 • 临战扩散配合驱散与凋亡夺能',()=>{
  const {friend,enemy,play,skill,attack}=scenario('kazdel')
  const sentry=friend(3,4,'kazdel_01'),p=friend(4,4,'kazdel_04'),q=friend(4,5)
  const t=enemy()
  t.energy=2
  p.status.alarm=2
  skill(sentry,p)
  for(const x of [p,q]) {
    status(x,{alarm:2})
    assert.equal(x.energy,1)
  }
  play('kazdel_t2',t)
  attack(p,t)
  assert.deepEqual([p.energy,t.energy],[2,1])
  assert.equal(lost(t),19+8)
})

test('卡兹戴尔 • 迟缓延长封锁，临战汲血，维修溢出转盾',()=>{
  const {friend,enemy,skill,ctx}=scenario('kazdel')
  const mage=friend(4,3,'kazdel_05'),blade=friend(4,4,'kazdel_08')
  const medic=friend(4,5,'kazdel_13'),t=enemy()
  t.status.slow=1
  skill(mage,t)
  status(t,{stun:1,silence:2})
  blade.status.alarm=2
  blade.hp-=60
  skill(blade,t)
  assert.equal(lost(t),28+35+14+8)
  assert.equal(lost(blade),60-29)
  const turret=spawnPiece(ctx,0,'turret',at(4,6))
  turret.hp-=40
  skill(medic,turret)
  assert.deepEqual([turret.hp,turret.shield],[160,24])
})

test('乌萨斯 • 盾术师追缉，纠察官仅在普攻命中标记时回能',()=>{
  const {friend,enemy,play,skill,attack}=scenario('ursus')
  const caster=friend(4,4,'ursus_08'),hunter=friend(4,5,'ursus_07'),t=enemy()
  play('ursus_t1',caster)
  skill(caster,t)
  status(t,{bounty:2})
  attack(hunter,t)
  assert.equal(lost(t),27+14+12)
  assert.equal(hunter.energy,1)
  status(t,{bounty:undefined})
})

test('乌萨斯 • 追猎者跨过生命刻度后留下黑雾，主动对雾中目标增伤',()=>{
  const {friend,enemy,field,skill,ctx,play}=scenario('ursus')
  const p=friend(4,4,'ursus_12'),t=enemy()
  ctx.damage(t,p,56)
  assert.equal(ctx.state.fields.length,0)
  ctx.damage(t,p,1)
  field('fog',p,1)
  assert.equal(lost(t),0)
  play('ursus_t5',t)
  skill(p,t)
  field('fog',t)
  assert.equal(lost(t),16+32+28)
})

test('卡西米尔 • 共同部署、巡场和赞助阵亡会叠加沸血',()=>{
  const {ctx,team,enemy,end,skill}=scenario('kazimierz')
  const sponsor=spawnPiece(ctx,0,'kazimierz_07',at(4,5))
  const knight=spawnPiece(ctx,0,'kazimierz_02',at(4,4))
  status(knight,{blood:1,armor:2});status(sponsor,{blood:1})
  assert.deepEqual([knight.shield,sponsor.shield],[23,3])
  end()
  skill(knight)
  status(knight,{blood:2,armor:2})
  assert.equal(knight.shield,49)
  const before=team.hand.length
  ctx.damage(enemy(),sponsor,150)
  status(knight,{blood:3})
  assert.equal(knight.shield,58)
  assert.equal(team.hand.length,before+1)
})

test('卡西米尔 • 双骑相邻获得护盾，裁定将誓约交给低生命队友',()=>{
  const {friend,enemy,skill}=scenario('kazimierz')
  const hammer=friend(4,4,'kazimierz_12'),bow=friend(4,3,'kazimierz_13')
  const judge=friend(4,5,'kazimierz_06'),t=enemy()
  bow.hp-=51
  skill(hammer,t)
  assert.deepEqual([hammer.shield,bow.shield],[16,16])
  skill(judge,t)
  status(bow,{vow:2});status(hammer,{vow:undefined})
  status(t,{weak:2})
})

test('哥伦比亚 • 镜卫回收旧壳，守卫将已有偏转转为储电',()=>{
  const {friend,skill,ctx,enemy}=scenario('columbia')
  const mirror=friend(4,4,'columbia_04'),guard=friend(4,5,'columbia_02')
  ctx.damage(enemy(),mirror,50)
  status(mirror,{shell:2})
  skill(mirror)
  assert.equal(lost(mirror),50-12-29)
  status(mirror,{shell:3,capacitor:2})
  skill(guard)
  status(guard,{veil:1,capacitor:2})
})

test('哥伦比亚 • 冲刺两格触发电网，留在原地不会触发',()=>{
  for(const steps of [0,2]) {
    const {friend,enemy,move,skill,s,field}=scenario('columbia')
    const p=friend(4,4-steps,'columbia_13'),t=enemy()
    if(steps) move(p,at(4,4))
    skill(p,t)
    assert.equal(lost(p),steps*2)
    assert.equal(lost(t),28+steps*7)
    if(steps)field('grid',t)
    else assert.equal(s.fields.length,0)
  }
})

test('海嗣 • 惊醒与浊响将受创转为下次行动的收益',()=>{
  const {ctx,friend,enemy,attack,skill}=scenario('seaborn')
  const p=friend(4,4,'seaborn_08'),q=friend(4,5,'seaborn_09'),t=enemy()
  ctx.damage(t,p,21)
  ctx.damage(t,q,86)
  status(p,{haste:2});status(q,{echo:2})
  assert.equal(lost(t),0)
  attack(p,t)
  status(t,{nerve:1})
  skill(q)
  status(q,{echo:undefined})
  status(t,{nerve:3,stun:undefined})
  assert.equal(lost(q),86+14)
  assert.equal(lost(t),20+28+18)
})

test('海嗣 • 起点的溟痕与阵亡遗留的溟痕重叠时只结算一次',()=>{
  const {ctx,friend,enemy,move,field,end}=scenario('seaborn')
  const p=friend(4,4,'seaborn_10'),reef=friend(4,5,'seaborn_02'),t=enemy()
  move(p,at(4,3))
  field('tide',at(4,4),1)
  ctx.damage(t,reef,220)
  field('tide',reef)
  status(t,{nerve:undefined})
  end()
  status(t,{nerve:1,trace:2})
  end()
  status(t,{nerve:2})
})

test('区域刷新 • 回合初跨过追猎者生命刻度，已到期的脉冲不会被下一轮覆盖',()=>{
  const {s,ctx,friend,enemy,field,end}=scenario('ursus')
  const lord=friend(4,4,'ursus_12'),t=enemy()
  ctx.damage(t,lord,107)
  lord.status.blight=2
  field('fog',lord,1)
  end()
  assert.equal(lord.hp,107)
  assert.equal(lord.shield,9)
  assert.equal(s.events.filter(e=>e.kind==='fog').length,1)
  status(t,{dread:2,slow:1})
  field('fog',lord,1)
  end()
  assert.equal(lord.shield,18)
  assert.equal(s.fields.length,0)
})

test('区域击杀 • 祭坛先扣盾并为己方记录击杀，溟痕在来源阵亡后仍保留归属',()=>{
  {
    const {s,enemy,play,end}=scenario('kazdel')
    const t=enemy(),guarded=enemy(5,5)
    t.hp=31
    play('kazdel_t3',t)
    assert.equal(t.hp,7)
    guarded.shield=12
    end()
    assert.deepEqual([t.hp,guarded.shield,lost(guarded)],[0,3,24])
    assert.deepEqual(s.teams.map(team=>team.stats.kills),[1,0])
  }
  {
    const {s,ctx,friend,enemy,end}=scenario('seaborn')
    const reef=friend(4,4,'seaborn_02'),t=enemy()
    t.hp=8
    t.status.nerve=3
    ctx.damage(t,reef,220)
    assert.ok(!s.pieces.includes(reef))
    end()
    assert.equal(t.hp,0)
    assert.deepEqual(s.teams.map(team=>team.stats.kills),[1,1])
  }
})

test('血晶被提前击碎后失去封路标记，可立即进入',()=>{
  const {s,base,play,attack}=scenario('kazdel')
  const t=s.tiles.find(t=>t.c===3&&t.r===4)
  t.mine=t.stock=0
  play('kazdel_t4',t)
  t.rock=1
  attack(base,t)
  assert.equal(t.rock,0);assert.ok(!t.temporary)
})

function checkDetour(s,p) {
  const event=s.events.find(e=>e.type==='move' && e.actor===p.id)
  assert.ok(event?.path)
  assert.equal(event.path.length,3)
  let prev=at(4,4)
  for(const cell of event.path) {
    assert.equal(dist(cell,prev),1)
    assert.equal(s.tiles[cell.r*s.cols+cell.c].rock,0)
    prev=cell
  }
  assert.deepEqual(prev,at(4,6))
  assert.equal(dist(prev,p),0)
}

test('绕行 • 弧光锋卫与萨卡兹穿刺手按实际路径三格计算自损和增伤',()=>{
  for(const [faction,id,bonus,base] of [['columbia','columbia_13',5,28],['kazdel','kazdel_02',4,24]]) {
    for(const active of [false,true]) {
      const {s,friend,enemy,move,attack,skill}=scenario(faction)
      const p=friend(4,4,id),t=enemy(5,6)
      s.tiles[5*s.cols+4].rock=260
      move(p,at(4,6))
      checkDetour(s,p)
      assert.equal(p.stride,3)
      assert.equal(lost(p),id==='columbia_13'?6:0)
      if(active) skill(p,t)
      else attack(p,t)
      assert.equal(lost(t),active?base+3*7:SPECS[id].atk+3*bonus)
    }
  }
})

test('绕行 • 增援自动移动也下发绕开石头的完整路径',()=>{
  const {s,ctx,enemy,end}=scenario('kazdel')
  const p=spawnPiece(ctx,0,'kazdel_spawn',at(4,4))
  const t=enemy(4,7)
  s.tiles[5*s.cols+4].rock=260
  for(const cell of ctx.neighbors(t)) if(dist(cell,at(4,6)))cell.rock=260
  end()
  checkDetour(s,p)
  assert.equal(lost(t),12)
})
