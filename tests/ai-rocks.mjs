import test from 'node:test'
import assert from 'node:assert/strict'
import {actions,applyAction,createGame,dist,neighbors} from '../src/rules.js'
import {aiAction} from '../src/ai.js'
import {tileAt} from '../src/rules/hex.js'
import {context,spawnPiece} from '../src/rules/combat.js'
import {SEA} from '../src/raid.js'

// Keep attacks legal, but isolate them from buying, building and drawing.
function quiet(options={}) {
  const s=createGame({seed:20,...options})
  s.beacon=null
  for(const team of s.teams)Object.assign(team,{gold:0,hand:[],played:true})
  for(const p of s.pieces)Object.assign(p,{energy:0,moved:true})
  return s
}

function passage(difficulty='normal') {
  const s=quiet({difficulty,teams:[{faction:'kazimierz'}]})
  for(const t of s.tiles)Object.assign(t,{high:false,void:false,rock:0,mine:0,stock:0})
  const [base,enemy]=s.pieces
  Object.assign(base,{c:1,r:4})
  Object.assign(enemy,{c:9,r:4})
  const cell=(c,r)=>tileAt(s,{c,r})
  for(let r=0;r<s.rows;r++)cell(3,r).rock=260
  cell(1,3).rock=10 // Tempting, cheap, and completely unrelated to this route.
  cell(3,4).rock=20
  return {s,base,enemy,cell}
}

test('AI 各席无事可做时结束回合，保留射程内的普通岩障',()=>{
  for(const mode of ['1v1','1v2','2v2','raid']){
    const s=quiet({mode})
    for(const seat of s.seats){
      s.turn=seat
      const p=s.pieces.find(q=>q.seat===seat)
      const rock=neighbors(s,p).find(t=>!t.mine&&!context(s).at(t))
      const previous=rock.rock
      rock.rock=260
      assert.ok(actions(s).some(a=>a.type==='attack'&&!dist(a,rock)))
      assert.equal(aiAction(s).type,'end',mode+' '+(seat===SEA?'海嗣':seat))
      rock.rock=previous
    }
  }
})

test('四档难度均优先走绕路，移动后也不顺手打石头',()=>{
  for(const d of ['easy','normal','hard','master']){
    const {s,base,cell}=passage(d)
    cell(3,0).rock=0
    base.moved=false
    const move=aiAction(s)
    assert.equal(move.type,'move')
    assert.ok(applyAction(s,move))
    assert.ok(actions(s).some(a=>a.type==='attack'))
    assert.equal(aiAction(s).type,'end')
  }
})

test('AI 选择封路中最容易打通的一格，通路恢复后停止拆岩',()=>{
  const {s,base,cell}=passage()
  const shot=aiAction(s)
  assert.deepEqual(shot,{type:'attack',id:base.id,c:3,r:4})
  assert.ok(applyAction(s,shot))
  assert.equal(cell(3,4).rock,0)
  assert.equal(cell(1,3).rock,10)
  base.acted=false
  assert.equal(aiAction(s).type,'end')
})

test('道路被多重障碍截断时，近战部队先走到第一道岩障再攻击',()=>{
  const {s,base,cell}=passage()
  base.acted=true
  for(const t of s.tiles)t.void=t.r!==4
  cell(3,4).rock=0
  cell(5,4).rock=cell(7,4).rock=260
  const unit=spawnPiece(context(s),0,'kazdel_02',cell(2,4))
  Object.assign(unit,{bornRound:0,moved:false,acted:false})
  const move=aiAction(s)
  assert.deepEqual(move,{type:'move',id:unit.id,c:4,r:4})
  assert.ok(applyAction(s,move))
  assert.deepEqual(aiAction(s),{type:'attack',id:unit.id,c:5,r:4})
})

test('有敌人先攻击敌人，缺失地块隔断的地图不会尝试无效清障',()=>{
  const {s,base,cell}=passage()
  const troop=spawnPiece(context(s),1,'kazdel_01',cell(2,4))
  assert.deepEqual(aiAction(s),{type:'attack',id:base.id,c:troop.c,r:troop.r})
  for(const t of s.tiles)if(t.c===4)t.void=true
  context(s).withdraw(troop)
  assert.equal(aiAction(s).type,'end')
})

test('被岩障完全围住的采矿基地可打通出口',()=>{
  const {s,base,cell}=passage()
  Object.assign(cell(1,4),{mine:1,stock:100})
  for(const t of neighbors(s,base))t.rock=260
  const shot=aiAction(s)
  assert.equal(shot.type,'attack')
  assert.equal(dist(shot,base),1)
})

test('破障赛道只为开路或破甲施放',()=>{
  const {s,cell}=passage()
  Object.assign(s.teams[0],{gold:26,hand:['kazimierz_t2']})
  cell(3,0).rock=0
  assert.ok(actions(s).some(a=>a.type==='play'))
  assert.equal(aiAction(s).type,'end')
  cell(3,0).rock=260
  const open=aiAction(s)
  assert.equal(open.type,'play')
  assert.ok(dist(open,cell(3,4))<=1)
  cell(3,0).rock=0
  const target=spawnPiece(context(s),1,'kazdel_01',cell(1,7))
  const expose=aiAction(s)
  assert.equal(expose.type,'play')
  assert.ok(applyAction(s,expose))
  assert.equal(target.status.exposed,2)
})
