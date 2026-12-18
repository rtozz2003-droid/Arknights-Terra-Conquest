import test from 'node:test'
import assert from 'node:assert/strict'
import {actions,applyAction,createGame,dist,projectCombat,followUps} from '../src/rules.js'
import {context,spawnPiece} from '../src/rules/combat.js'
import {tileAt} from '../src/rules/hex.js'
import {SPECS,FACTIONS} from '../src/roster.js'
import {aiLoadout} from '../src/formations.js'
import {aiAction} from '../src/ai.js'
import {pack,unpack,data} from '../src/persist.js'

// Flat board; leave both ships stationary unless a case enables movement.
function setup(difficulty='master',faction='ursus',plan='siege'){
  const s=createGame({map:'classic',seed:29,difficulty,teams:[aiLoadout(faction,plan),aiLoadout('kazdel','rush')]})
  for(const t of s.tiles)Object.assign(t,{high:false,void:false,rock:0,mine:0,stock:0})
  s.beacon=null;s.round=4
  const [base,other]=s.pieces
  for(const [i,q] of s.pieces.entries())Object.assign(q,{c:i?9:1,r:4,energy:0,moved:true,acted:true,usedSkill:true})
  Object.assign(tileAt(s,base),{mine:1,stock:112})
  const team=s.teams[0]
  Object.assign(team,{gold:0,hand:[],deck:[],discard:[],played:true})
  function put(id,c,r,seat=0,active=false){
    const q=spawnPiece(context(s),seat,id,{c,r})
    assert.ok(q,id)
    if(active)Object.assign(q,{bornRound:1,moved:false,acted:false,usedSkill:false})
    return q
  }
  const card=()=>{
    const a=aiAction(s)
    assert.ok(actions(s).some(x=>JSON.stringify(x)===JSON.stringify(a)))
    return a.type==='play'?team.hand[a.index]:a.type
  }
  return {s,team,other,base,put,card}
}

test('统帅与强攻使用相同起手、资源、牌序和棋子属性，自选方案可恢复',()=>{
  for(const {id} of FACTIONS){
    const teams=[aiLoadout(id,'auto',()=>.85),aiLoadout('columbia','balanced')]
    const make=difficulty=>createGame({seed:31,difficulty,teams})
    const s=make('master')
    assert.equal(s.difficulty,'master')
    assert.deepEqual({...s,difficulty:'hard'},make('hard'))
    assert.equal(s.teams[0].plan,'siege')
    const saved=unpack(pack({...data,save:s})).save
    assert.deepEqual(aiAction(saved),aiAction(s))
    assert.equal(saved.difficulty,'master')
    assert.equal(saved.teams[0].plan,'siege')
    assert.equal(make('unknown').difficulty,'normal')
  }
})

test('所有阵营三种编队的领袖有出场机会，有钱不为普通法术放弃领袖',()=>{
  for(const {id} of FACTIONS)for(const plan of ['balanced','rush','siege'])for(const d of ['normal','hard','master']){
    const {team,put,card}=setup(d,id,plan)
    const leader=team.cards.find(k=>SPECS[k].leader)
    const tricks=[...new Set(team.cards.filter(k=>SPECS[k].kind==='spell'))]
    Object.assign(team,{gold:122,hand:[...tricks,team.cards[0],leader]})
    put('kazdel_04',4,4,1)
    put('kazdel_02',4,5,1)
    assert.equal(card(),leader,id+' '+plan+' '+d)
  }
})

test('乌萨斯手握内卫时留够下轮费用，失去前排且基地受击时会紧急部署',()=>{
  for(const d of ['normal','hard','master']){
    const {s,team,put,card}=setup(d,'ursus','rush')
    Object.assign(team,{gold:111,hand:['ursus_12','ursus_10','ursus_t6'],deck:['ursus_t3']})
    const screen=put('ursus_01',2,5)
    put('kazdel_04',4,4,1)
    assert.equal(card(),'end')
    context(s).withdraw(screen)
    put('kazdel_04',2,4,1)
    assert.equal(card(),'ursus_10')
  }
})

test('没有手牌会付费补抽，满场则不再盲目补抽',()=>{
  const {s,team,put,card}=setup()
  team.gold=70;team.deck=['ursus_02','ursus_03']
  assert.equal(card(),'draw')
  for(let i=0;i<7;i++)put('ursus_01',i+1,7)
  assert.equal(card(),'end')
  assert.equal(s.deployed,0)
})

test('封锁通路避开灵活单兵，束缚时可命中，已有炮火覆盖时不重复轰炸',()=>{
  for(const d of ['normal','hard','master']){
    const {s,team,put,card}=setup(d)
    Object.assign(team,{gold:94,hand:['ursus_t4','ursus_t4']})
    put('ursus_01',2,5)
    const target=put('kazdel_02',4,4,1)
    assert.equal(card(),'end')
    target.status.root=1
    assert.equal(card(),'ursus_t4')
    assert.ok(applyAction(s,aiAction(s)))
    assert.deepEqual(s.tacticsUsed,['ursus_t4'])
    assert.equal(card(),'end')
    delete s.tacticsUsed // old mid-turn save with only the warning
    assert.equal(card(),'end')
  }
})

test('常规战术限额只影响电脑决策，玩家照常能连打，回合交接重置',()=>{
  const {s,team,put}=setup()
  Object.assign(team,{gold:120,hand:['ursus_t5','ursus_t5']})
  const target=put('kazdel_04',4,4,1)
  for(let i=0;i<2;i++){
    assert.ok(applyAction(s,actions(s).find(a=>a.type==='play'&&!dist(a,target))))
    assert.equal(s.tacticsUsed.length,i+1)
  }
  const copy=unpack(pack({...data,save:s})).save
  assert.deepEqual(copy.tacticsUsed,s.tacticsUsed)
  assert.ok(applyAction(copy,{type:'end'}))
  assert.deepEqual(copy.tacticsUsed,[])
})

test('战术可以抢最后一击，不死守领袖预算或战术限额',()=>{
  const {s,team,other,card}=setup()
  Object.assign(team,{gold:122,hand:['ursus_12','ursus_t5']})
  Object.assign(other,{c:4,hp:12})
  s.tacticsUsed=['ursus_t4']
  assert.equal(card(),'ursus_t5')
  assert.ok(applyAction(s,aiAction(s)))
  assert.equal(s.winner,0)
})

// A commander may reposition between the setup and the finishing skill.
function playUntilSkill(s,actor){
  for(let n=0;n<2;n++){
    const a=aiAction(s)
    assert.equal(a.id,actor.id)
    assert.ok(applyAction(s,a))
    if(a.type==='skill')return
    assert.equal(a.type,'move')
  }
  assert.fail('部队未使用预期技能')
}

test('乌萨斯统帅用夜雾行军为内卫的黑雾回响创造增伤和静默条件',()=>{
  const {s,team,put,card}=setup()
  const guard=put('ursus_12',3,4,0,true)
  guard.energy=SPECS[guard.spec].skill.cost
  const target=put('kazdel_04',4,4,1)
  Object.assign(team,{gold:SPECS.ursus_t5.cost,hand:['ursus_t5']})
  assert.equal(card(),'ursus_t5')
  assert.ok(applyAction(s,aiAction(s)))
  assert.ok(target.status.dread)
  const hp=target.hp
  playUntilSkill(s,guard)
  assert.ok(target.status.silence)
  assert.ok(hp-target.hp>SPECS[guard.spec].skill.fx.hit)
})

function skirmish(id){
  const {s,put}=setup('master',SPECS[id].faction)
  const actor=put(id,3,4,0,true)
  actor.energy=SPECS[id].maxEnergy
  const front=put('kazdel_04',4,4,1)
  const back=put('kazdel_01',5,4,1)
  return {s,actor,front,back}
}

test('卡兹戴尔统帅利用变形者的技能产生协同追击的召唤物',()=>{
  const {s,actor}=skirmish('kazdel_14')
  playUntilSkill(s,actor)
  assert.ok(s.pieces.some(p=>p.spec==='kazdel_spawn'&&p.seat===actor.seat))
})

test('卡西米尔统帅用银枪天马贯穿一列敌人并破甲',()=>{
  const {s,actor,front,back}=skirmish('kazimierz_15')
  playUntilSkill(s,actor)
  assert.ok(front.status.exposed&&back.status.exposed)
})

test('哥伦比亚统帅识别克里夫的转火，击杀残血敌人后继续输出',()=>{
  const {s,actor,front,back}=skirmish('columbia_14')
  front.hp=14
  front.energy=2
  back.hp=90
  playUntilSkill(s,actor)
  assert.equal(front.hp,0)
  assert.equal(back.hp,6)
  assert.equal(actor.energy,3)
  assert.equal(s.events[0].strikes,7)
})

test('海嗣统帅优先叠满神经损伤触发眩晕',()=>{
  const {s,actor,front}=skirmish('seaborn_01')
  front.status.nerve=2
  playUntilSkill(s,actor)
  assert.ok(front.status.stun)
})

test('统帅优先移动击沉最后一艘战舰，即使身边就有可击杀的敌兵',()=>{
  const {s,put,other}=setup('master','kazdel')
  const lancer=put('kazdel_02',2,4,0,true)
  put('kazdel_01',2,3,1).hp=1
  Object.assign(other,{c:6,hp:12})
  const a=aiAction(s)
  assert.equal(a.type,'move')
  assert.equal(a.id,lancer.id)
  const forecast=projectCombat(s,a)
  assert.ok(followUps(forecast,lancer.id).some(x=>x.type==='attack'&&!dist(x,other)))
  assert.ok(applyAction(s,a))
  assert.deepEqual(s.pieces,forecast.pieces)
  assert.ok(applyAction(s,aiAction(s)))
  assert.equal(s.winner,0)
})

test('统帅走出延迟炮击后仍可射击，撤离比原地贪伤害优先',()=>{
  const {s,put}=setup()
  const archer=put('ursus_03',3,4,0,true)
  archer.hp=26
  put('kazdel_04',5,4,1)
  const shell={c:3,r:4,team:1,round:5,radius:1,damage:60}
  s.shells.push(shell)
  const a=aiAction(s)
  assert.equal(a.type,'move')
  assert.ok(dist(a,shell)>1)
  assert.ok(applyAction(s,a))
  assert.equal(aiAction(s).type,'attack')
})

test('携带信标的部队先交付，即使可以原地击倒普通兵',()=>{
  const {s,base,team,put}=setup()
  const runner=put('ursus_01',4,4,0,true)
  s.beacon={c:4,r:4,carrier:runner.id,round:3}
  put('kazdel_04',4,3,1).hp=1
  const a=aiAction(s)
  assert.equal(a.type,'move')
  assert.equal(dist(a,base),1)
  assert.ok(applyAction(s,a))
  assert.equal(team.stats.beacons,1)
})

test('推演不读取对方手牌、资产或牌序，不改变盘面或随机数，包含阵亡抽牌被动',()=>{
  const {s,put}=setup('master','kazimierz')
  const attacker=put('kazimierz_15',3,4,0,true)
  attacker.energy=5
  put('kazimierz_07',4,4,1).hp=1
  put('kazdel_02',5,4,1)
  const saved=structuredClone(s)
  const first=aiAction(s)
  assert.deepEqual(s,saved)
  for(const k of ['cards','gold','deck','discard','hand','buildings']){
    Object.defineProperty(s.teams[1],k,{get(){throw Error('private '+k)}})
  }
  assert.deepEqual(aiAction(s),first)
  assert.deepEqual(aiAction(JSON.parse(JSON.stringify(saved))),first)
  for(const a of actions(s).filter(x=>x.type==='attack'||x.type==='skill')){
    const trial=projectCombat(s,a)
    const real=structuredClone(saved)
    assert.ok(applyAction(real,a))
    assert.deepEqual(trial.pieces,real.pieces)
    assert.deepEqual(trial.fields,real.fields)
    assert.deepEqual(trial.shells,real.shells)
    assert.deepEqual(trial.tiles,real.tiles)
  }
  assert.deepEqual(s.pieces,saved.pieces)
  assert.equal(s.seed,saved.seed)
})
