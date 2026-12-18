import test from 'node:test'
import assert from 'node:assert/strict'
import {FACTIONS,SPECS} from '../src/roster.js'
import {actions,applyAction,createGame} from '../src/rules.js'
import {draw} from '../src/rules/economy.js'
import {normalizeLoadout,isCompleteLoadout} from '../src/loadout.js'
import {standard,data,pack,unpack} from '../src/persist.js'

const buildings=['mine','furnace','jammer']
const allCards=team=>[...team.deck,...team.hand,...team.discard].sort()
const triple=id=>[id,id,id]

test('五阵营推荐编队均为 4 常规、2 领袖、2 战术各三张和三座不同建筑',()=>{
  for(const f of FACTIONS){
    const deck=standard(f)
    assert.ok(isCompleteLoadout(f,deck))
    assert.equal(deck.cards.length,24)
    assert.equal(new Set(deck.buildings).size,3)
    const unique=[...new Set(deck.cards)]
    assert.equal(unique.length,8)
    assert.equal(unique.filter(id=>SPECS[id].leader).length,2)
    assert.equal(unique.filter(id=>SPECS[id].kind==='spell').length,2)
    assert.deepEqual(deck.cards,unique.flatMap(triple))
    assert.deepEqual(standard(f),data.prefs.decks[f.id])
  }
})

test('所有 8 至 23 种选法均保留每种卡的份数与排列，重抽只改变顺序',()=>{
  const f=FACTIONS[3]
  const pool=[...f.units,...f.spells]
  for(let n=8;n<=pool.length;n++){
    const cards=Array.from({length:24},(_,i)=>pool[i%n])
    const setup={faction:f.id,cards,buildings}
    assert.ok(isCompleteLoadout(f,setup))
    const s=createGame({seed:n,teams:[setup]})
    const own=s.teams[0]
    assert.deepEqual(own.cards,cards)
    assert.notEqual(own.cards,cards)
    assert.deepEqual(allCards(own),cards.slice().sort())
    assert.equal(own.hand.length,4)
    assert.ok(applyAction(s,{type:'mulligan'}))
    assert.deepEqual(own.cards,cards)
    assert.deepEqual(allCards(own),cards.slice().sort())
  }
})

test('全法术编队 24 张，展示首张目标战术，回收弃牌后份数不变',()=>{
  const f=FACTIONS[0],cards=f.spells.flatMap(triple)
  const s=createGame({seed:128,teams:[{faction:f.id,cards,buildings}]})
  const own=s.teams[0]
  assert.deepEqual(allCards(own),cards.slice().sort())
  assert.notEqual(SPECS[own.hand[0]].skill.target,'self')
  own.discard.push(...own.deck.splice(0))
  assert.equal(draw(s,0,2),2)
  assert.deepEqual(allCards(own),cards.slice().sort())
})

test('拒绝错误数量、越派系、超带和重复建筑，修复后的入场编队满足上限',()=>{
  const f=FACTIONS[2],d=standard(f)
  for(const change of [
    {cards:d.cards.slice(1)}, {cards:[...d.cards,f.spells[6]]},
    {cards:[FACTIONS[1].units[3],...d.cards.slice(1)]},
    {cards:[...d.cards.slice(0,-1),d.cards[0]]},
    {cards:['__proto__',...d.cards.slice(1)]},
    {buildings:['turret','turret','factory']},
    {buildings:['roller','constructor','mine']},
    {buildings:[...buildings,'furnace']}
  ]){
    const bad={...d,...change}
    assert.ok(!isCompleteLoadout(f,bad))
    assert.ok(isCompleteLoadout(f,normalizeLoadout(f,bad)))
  }
})

test('第三建筑可选可建，部署不消耗手牌，冷却统一计入本人',()=>{
  const s=createGame({mode:'2v2',teams:[{buildings}]})
  s.round=10
  const t=s.teams[0],hand=t.hand.slice()
  const cmd=actions(s).find(a=>a.type==='build'&&a.index===2)
  assert.ok(cmd)
  assert.ok(!applyAction(s,{...cmd,index:3}))
  assert.ok(applyAction(s,cmd))
  assert.equal(s.pieces.at(-1).spec,'jammer')
  assert.deepEqual(t.hand,hand)
  assert.equal(t.lastBuildRound,10)
  assert.equal(s.teams[2].lastBuildRound,0)
  assert.ok(!actions(s).some(a=>a.type==='build'))
})

test('旧局扩容保留原来八种选择、手牌和弃牌，只补入缺少的法术到牌库底部',()=>{
  const f=FACTIONS[4]
  const value=structuredClone(data)
  const cards=[...f.units.slice(7,13),...f.spells.slice(3,5)]
  const legacy={faction:f.id,cards,buildings:['roller','jammer']}
  value.prefs.decks[f.id]=legacy
  value.save=createGame({teams:[legacy]})
  value.save.nextBeacon={c:1,r:3,round:4}
  const old=value.save.teams[0]
  const pile=cards.flatMap(id=>SPECS[id].kind==='spell'?[id,id]:triple(id))
  Object.assign(old,legacy,{deck:pile.slice(5),hand:pile.slice(0,4),discard:[pile[4]]})
  const restored=unpack(pack(value))
  const loaded=restored.save.teams[0]
  assert.deepEqual(restored.prefs.decks[f.id].cards,cards.flatMap(triple))
  assert.deepEqual(loaded.cards,restored.prefs.decks[f.id].cards)
  assert.deepEqual(loaded.buildings,['roller','jammer','turret'])
  assert.deepEqual(loaded.hand,old.hand)
  assert.deepEqual(loaded.discard,old.discard)
  assert.deepEqual(loaded.deck,[...f.spells.slice(3,5),...old.deck])
  assert.equal(restored.save.nextBeacon,undefined)
  assert.deepEqual(restored.save.beacon,value.save.beacon)
  assert.deepEqual(unpack(pack(restored)),restored)
})
