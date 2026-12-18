import test from 'node:test'
import assert from 'node:assert/strict'
import {FACTIONS,SPECS} from '../src/roster.js'
import {aiLoadout,PLANS,soloTeams as assemble,soloChoices,raidChoices,replayChoices} from '../src/formations.js'
import {isCompleteLoadout} from '../src/loadout.js'
import {actions,applyAction,buildWait,createGame,income,playerId} from '../src/rules.js'
import {context} from '../src/rules/combat.js'
import {data,pack,unpack} from '../src/persist.js'
import {handleRoom} from '../src/rooms.js'

const plans=Object.keys(PLANS).filter(id=>id!=='auto')
const loadout=({faction,cards,buildings,plan})=>({faction,cards,buildings,...(plan?{plan}:{})})
const custom=f=>({faction:f.id,cards:f.spells.flatMap(id=>[id,id,id]),buildings:['furnace','factory','mortar']})
const preferences=mode=>({
  mode,faction:'kazdel',enemy:'ursus',ally:'kazimierz',rival:'columbia',
  plans:{enemy:'rush',ally:'balanced',rival:'siege'},
  decks:Object.fromEntries(FACTIONS.map(f=>[f.id,custom(f)]))
})
const end=s=>assert.ok(applyAction(s,{type:'end'}))
const soloTeams=(p,random)=>assemble(p.decks[p.faction],soloChoices(p),random)

test('重开随机对手会重新抽选，旧局重开保留阵营并改带电脑自己的卡组',()=>{
  const p=preferences('1v2')
  p.rival='random'
  const choices=soloChoices(p)
  const first=assemble(p.decks.kazdel,choices,()=>0)
  const game=createGame({mode:p.mode,teams:first})
  game.botChoices=choices
  const replay=assemble(game.teams[0],replayChoices(game),()=>.99)
  assert.deepEqual(replay[1],first[1])
  assert.notEqual(replay[2].faction,first[2].faction)
  delete game.botChoices
  game.teams=[p.decks.kazdel,p.decks.ursus]
  const bots=assemble(game.teams[0],replayChoices(game),()=>0).slice(1)
  assert.equal(bots.length,2)
  for(const bot of bots)assert.deepEqual(bot,aiLoadout('ursus','balanced'))
})

test('围剿更换我方阵营时填补原席，保留其他电脑的顺序和计划',()=>{
  const saved=[{faction:'columbia',plan:'rush'},{faction:'ursus',plan:'siege'},{faction:'kazimierz',plan:'balanced'}]
  const choices=raidChoices('ursus',saved)
  assert.deepEqual(choices,[saved[0],{faction:'kazdel',plan:'siege'},saved[2]])
  const human=custom(FACTIONS[1])
  const teams=assemble(human,choices)
  assert.deepEqual(teams,[human,aiLoadout('columbia','rush'),aiLoadout('kazdel','siege'),aiLoadout('kazimierz','balanced')])
})

test('五阵营的电脑编队均合法，电脑自选可抽到每套编队和每个阵营',()=>{
  assert.deepEqual(plans,['balanced','rush','siege'])
  for(const [i,f] of FACTIONS.entries()){
    const variants=plans.map(plan=>aiLoadout(f.id,plan))
    assert.equal(new Set(variants.map(v=>v.cards.join())).size,plans.length)
    for(const [j,t] of variants.entries()){
      assert.ok(isCompleteLoadout(f,t),f.id+' '+plans[j])
      assert.equal(t.plan,plans[j])
      assert.equal(t.cards.filter(id=>SPECS[id].leader).length,[4,3,5][j])
      assert.equal(t.cards.filter(id=>SPECS[id].kind==='spell').length,4)
      if(f.id==='ursus')assert.equal(t.cards.filter(id=>id==='ursus_12').length,j===0?2:3)
      assert.deepEqual(aiLoadout(f.id,'auto',()=>(j+.5)/plans.length),t)
      assert.deepEqual(aiLoadout('random',plans[j],()=>(i+.5)/FACTIONS.length),t)
    }
  }
})

test('同阵营电脑不读取玩家保存的卡牌或建筑，同一预设也各自持有副本',()=>{
  const p=preferences('1v1')
  p.enemy=p.faction
  const expected=aiLoadout(p.faction,'rush')
  const [human,bot]=soloTeams(p)
  assert.deepEqual(human,p.decks[p.faction])
  assert.deepEqual(bot,expected)
  assert.notDeepEqual(bot.cards,human.cards)
  assert.notDeepEqual(bot.buildings,human.buildings)
  bot.cards.pop()
  bot.buildings.pop()
  assert.deepEqual(soloTeams(p)[1],expected)
  assert.deepEqual(p.decks,preferences('1v1').decks)
})

test('只传入部分席位的旧开局参数不会让空席继承同阵营的自选牌组',()=>{
  const teams=FACTIONS.slice(0,2).map(custom)
  for(const mode of ['1v2','2v2']){
    const s=createGame({mode,teams,seed:9})
    for(const seat of s.seats.slice(2)){
      const team=s.teams[playerId(s,seat)]
      assert.equal(team.faction,teams[seat%2].faction)
      assert.notDeepEqual(team.cards,teams[seat%2].cards)
      assert.notDeepEqual(team.buildings,teams[seat%2].buildings)
    }
  }
})

test('旧偏好未选择阵容时，各电脑独立抽取编队，玩家卡组仅供本人入场',()=>{
  const p=preferences('2v2')
  delete p.plans
  const rolls=[0,.5,.99]
  p.decks={kazdel:p.decks.kazdel}
  assert.deepEqual(soloTeams(p,()=>rolls.shift()),[
    p.decks.kazdel,aiLoadout('ursus','balanced'),aiLoadout('kazimierz','rush'),aiLoadout('columbia','siege')
  ])
})

test('2v2 三名电脑按对手一、队友、对手二入场，保留各自选择',()=>{
  const p=preferences('2v2')
  const s=createGame({mode:p.mode,teams:soloTeams(p),seed:93})
  assert.deepEqual(s.teams.map(loadout),[
    p.decks.kazdel,aiLoadout('ursus','rush'),aiLoadout('kazimierz','balanced'),aiLoadout('columbia','siege')
  ])
  assert.deepEqual(s.pieces.map(piece=>[piece.seat,piece.team,piece.spec]),[
    [0,0,'kazdel_base'],[1,1,'ursus_base'],[2,0,'kazimierz_base'],[3,1,'columbia_base']
  ])
})

test('1v2 两名电脑各自部署、抽牌和选择建筑，续局保留独立牌序和共用建造冷却',()=>{
  const p=preferences('1v2')
  const s=createGame({mode:p.mode,teams:soloTeams(p),seed:1})
  assert.deepEqual(s.teams.map(loadout),[p.decks.kazdel,aiLoadout('ursus','rush'),aiLoadout('columbia','siege')])
  assert.deepEqual(s.seats.map(seat=>playerId(s,seat)),[0,1,2])
  for(const [index,seat] of [[1,1],[2,3]]){
    end(s)
    assert.equal(s.turn,seat)
    const team=s.teams[index]
    const others=()=>s.teams.filter(t=>t!==team)
    const before=structuredClone(others())
    assert.equal(s.pieces.find(q=>q.seat===seat).spec,team.faction+'_base')
    const play=actions(s).find(a=>a.type==='play'&&SPECS[team.hand[a.index]].kind==='unit')
    assert.ok(play)
    const id=team.hand[play.index],gold=team.gold
    assert.ok(applyAction(s,play))
    assert.equal(s.pieces.at(-1).seat,seat)
    assert.equal(s.pieces.at(-1).spec,id)
    assert.equal(team.gold,gold-SPECS[id].cost)
    assert.deepEqual(team.discard,[id])
    assert.equal(team.hand.length,3)
    assert.deepEqual(others(),before)
  }
  // One round boundary draws from each commander's own pile.
  end(s)
  for(const team of s.teams.slice(1)){
    const top=team.deck.at(-1),gold=team.gold
    end(s)
    assert.equal(team.hand.length,4)
    assert.equal(team.hand.at(-1),top)
    assert.equal(team.gold,gold+20)
  }
  end(s)
  s.round=10
  for(const seat of [1,3]){
    end(s)
    assert.equal(s.turn,seat)
    if(seat===3){
      assert.equal(buildWait(s,3),10)
      assert.ok(!actions(s).some(a=>a.type==='build'))
      s.round+=10
    }
    assert.equal(buildWait(s,seat),0)
    const build=actions(s).find(a=>a.type==='build'&&a.index===1)
    assert.ok(applyAction(s,build))
    assert.equal(s.pieces.at(-1).seat,seat)
    assert.equal(s.pieces.at(-1).spec,seat===1?'roller':'mortar')
    for(const enemy of [1,3])assert.equal(buildWait(s,enemy),10)
    assert.equal(buildWait(s,0),0)
  }
  const restored=unpack(pack({...data,save:s})).save
  assert.deepEqual(restored.teams,s.teams)
  assert.equal(playerId(restored,restored.turn),2)
  assert.equal(buildWait(restored,3),10)
  const replay=createGame({mode:s.mode,teams:restored.teams,seed:12})
  assert.deepEqual(replay.teams.map(loadout),s.teams.map(loadout))
})

test('1v2 其中一艘敌舰被毁后，另一艘独享基础收入',()=>{
  for(const seat of [1,3]){
    const s=createGame({mode:'1v2',seed:15})
    const base=s.pieces.find(p=>p.seat===seat)
    context(s).damage(null,base,1000,'collision')
    assert.equal(income(s,seat),0)
    assert.equal(income(s,4-seat),26)
  }
})

test('旧版两队 1v2 存档仍共用手牌、源石和建造冷却，每轮只结算一次',()=>{
  const old=createGame({mode:'1v2',seed:72})
  old.teams.pop()
  old.teams[1].gold=115
  old.teams[1].lastBuildRound=1
  old.turn=3
  const s=unpack(pack({...data,save:old})).save
  assert.deepEqual(s.teams,old.teams)
  assert.equal(playerId(s,3),1)
  assert.equal(buildWait(s,3),10)
  assert.equal(income(s,3),40)
  const enemy=s.teams[1]
  assert.ok(applyAction(s,{type:'draw'}))
  assert.equal(enemy.gold,85)
  assert.equal(enemy.hand.length,5)
  end(s)
  end(s)
  assert.equal(enemy.gold,125)
  assert.equal(enemy.hand.length,6)
  const before=structuredClone(enemy)
  end(s)
  assert.equal(s.turn,3)
  assert.deepEqual(enemy,before)
})

test('围剿房间的电脑补位使用独立预设，保留真人编队并隐藏其他席位的牌',()=>{
  const rooms=new Map()
  let key=0
  const send=(op,fields)=>handleRoom(rooms,{op,...fields},1000,()=>String(++key),()=>37)
  const {decks}=preferences('raid')
  const choices=[
    {faction:'kazdel',plan:'rush'},
    {faction:'kazimierz',plan:'balanced'},
    {faction:'columbia',plan:'siege'}
  ]
  const host=send('create',{mode:'raid',loadout:decks.ursus,choices})
  const join=loadout=>send('join',{room:host.room,loadout})
  const departing=join(decks.kazimierz)
  join(decks.kazdel)
  send('leave',departing)
  const snapshot=send('launch',host)
  const s=rooms.get(host.room).game
  assert.deepEqual(s.bots,[1,3,4])
  assert.deepEqual(loadout(s.teams[0]),decks.ursus)
  assert.deepEqual(loadout(s.teams[2]),decks.kazdel)
  assert.equal(new Set(s.teams.map(t=>t.faction)).size,5)
  // Seat 2 claimed Kazdel, so the bot in seat 1 needs a spare faction.
  assert.deepEqual(loadout(s.teams[1]),aiLoadout('kazimierz','rush'))
  assert.deepEqual(loadout(s.teams[3]),aiLoadout('columbia','siege'))
  for(const seat of [1,2,3])assert.equal(snapshot.game.teams[seat].cards,undefined)
})
