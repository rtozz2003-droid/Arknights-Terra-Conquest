import test from 'node:test'
import assert from 'node:assert/strict'
import {MAPS,BUILDINGS,makeTiles,createGame,actions,applyAction,preview,previewImpact,income,hazardInfo,neighbors,dist,buildWait,playerId} from '../src/rules.js'
import {aiAction} from '../src/ai.js'
import {aiLoadout} from '../src/formations.js'
import {FACTIONS,SPECS} from '../src/roster.js'
import {context,spawnPiece,canHit,legalMoves,autoAct,hit} from '../src/rules/combat.js'
import {tileAt,inRange,step} from '../src/rules/hex.js'
import {applyWeather,forecast,rotateTile,STOCK} from '../src/rules/maps.js'
import {checkBeacon,schedule,spec,payDay} from '../src/rules/economy.js'
import {work,shellImpact} from '../src/rules/structures.js'
import {cast,pulseFields} from '../src/skills.js'
import {pack,unpack,data} from '../src/persist.js'

// Position-specific combat fixtures use the center dock or the two wing docks.
// starts.mjs exercises every board, bank and seat with many different seeds.
const fresh=(config={})=>createGame({seed:config.mode==='2v2'?41:20,...config})
const take=(s,type,predicate=()=>true)=>{
  const a=actions(s).find(a=>a.type===type && predicate(a))
  assert.ok(a,'expected '+type+' to be legal')
  assert.equal(applyAction(s,a),true)
  return a
}
function end(s,n=1){while(n-->0) take(s,'end')}
const cell=(s,c,r)=>tileAt(s,{c,r})
function flat(options) {
  const s=fresh(options)
  for(const t of s.tiles) Object.assign(t,{high:false,river:false,rock:0})
  s.beacon=null
  return s
}
const put=(s,id,c,r,seat=0)=>spawnPiece(context(s),seat,id,{c,r})
const at=(s,c,r)=>context(s).at({c,r})
const has=(s,type,id)=>actions(s).some(a=>a.type===type && (id==null || a.id===id))

test('all 18 openers preserve a physical half-turn, not left/right copies',()=>{
  assert.deepEqual(MAPS.map(m=>[m.cols,m.rows]),[[11,9],[9,7],[13,9],[11,11],[9,11],[15,9]])
  for(const {id:map} of MAPS) for(const mode of ['1v1','1v2','2v2']) {
    const s=createGame({map,mode,seed:12345})
    assert.equal(s.tiles.length,s.rows*s.cols)
    const field=s.tiles.filter(t=>!t.void)
    assert.ok(field.length<s.tiles.length*.88&&field.length>s.tiles.length*.65,map)
    assert.ok(field.some(t=>!cell(s,s.cols-1-t.c,t.r)),map+' silhouette')
    assert.ok(field.some(t=>t.rock&&cell(s,s.cols-1-t.c,t.r)?.rock===0),map+' cover')
    assert.deepEqual([...new Set(field.map(t=>t.mine))].sort(),[0,1,2,3])
    const hills=field.filter(t=>t.high).length
    assert.ok(hills>field.length*.15&&hills<field.length*.6,map+' ridge distribution')
    const turned=t=>tileAt(s,rotateTile(s,t))
    for(const t of s.tiles) {
      assert.equal(s.tiles[t.r*s.cols+t.c],t)
      const opposite=rotateTile(s,t)
      assert.deepEqual(opposite,{c:s.cols-1-t.c,r:s.rows-1-t.r+(1-t.c%2)})
      assert.deepEqual(rotateTile(s,opposite),{c:t.c,r:t.r})
      if(t.void){
        assert.equal(tileAt(s,t),null)
        assert.equal(turned(t),null)
        assert.deepEqual(neighbors(s,t),[])
        assert.equal(t.rock+t.stock+t.mine,0)
        assert.ok(!t.high&&!t.river&&!t.hazard)
        continue
      }
      assert.deepEqual(turned(t),{...t,...opposite})
      assert.equal(t.stock,STOCK[t.mine])
      assert.ok(t.rock===0 || t.rock===130)
      for(const q of neighbors(s,t)) {
        assert.equal(dist(t,q),1)
        assert.ok(neighbors(s,q).includes(t))
        assert.ok(neighbors(s,turned(t)).includes(turned(q)))
      }
    }
    assert.equal(s.pieces.length,s.seats.length)
    for(const p of s.pieces){
      assert.equal(tileAt(s,p).mine,1)
      assert.ok(neighbors(s,p).filter(t=>!t.rock).length>=4,map+' launch')
      assert.ok(neighbors(s,p).some(t=>t.high&&!t.rock),map+' ridge')
      if(mode!=='1v2')assert.ok(s.pieces.some(q=>q.team!==p.team&&!dist(q,turned(p))))
    }
    for(const seat of s.seats)assert.equal(income(s,seat),mode==='1v2'&&seat%2?20:26)
    assert.equal(field.filter(t=>t.mine===3).length,2)
    const reached=new Set([tileAt(s,s.pieces[0])])
    for(const t of reached)for(const q of neighbors(s,t))if(!q.rock)reached.add(q)
    assert.equal(reached.size,field.filter(t=>!t.rock).length,map+' navigable')
    assert.equal(s.beacon,null)
    assert.equal(s.beaconDue,5)
    end(s,2*s.seats.length)
    assert.equal(s.beacon.round,5)
    assert.ok(reached.has(tileAt(s,s.beacon)))
    if(map==='classic')assert.equal(dist(s.beacon,{c:5,r:4}),0)
    assert.ok(s.pieces.every(p=>dist(p,s.beacon)>=2))
    s.round=10
    s.teams[0].gold=500
    s.teams[0].hand=['kazdel_01','ursus_t4','seaborn_t4','kazimierz_t6']
    for(const a of actions(s))if(a.c!=null)assert.ok(tileAt(s,a))
    const ctx=context(s),gap=s.tiles.find(t=>t.void)
    assert.equal(ctx.empty(gap),false)
    assert.equal(ctx.move(s.pieces[0],gap),false)
    assert.equal(spawnPiece(ctx,0,'kazdel_01',gap),null)
    assert.equal(inRange(s,s.pieces[0],gap,Infinity),false)
  }
})

test('high ground, area skills and deployments cannot target or cross a cut-out',()=>{
  const s=flat(),p=s.pieces[0],t=cell(s,3,4),cut=cell(s,2,5)
  assert.equal(dist(p,t),2)
  assert.ok(inRange(s,p,t,2))
  for(const row of [4,5])cell(s,2,row).void=true
  tileAt(s,p).high=true
  assert.ok(!inRange(s,p,t,2)&&!inRange(s,p,t,2,true))
  assert.ok(!inRange(s,p,cut,3))
  assert.equal(context(s).move(p,t),false)
  const before=JSON.stringify(s)
  hit(context(s),p,t)
  assert.equal(JSON.stringify(s),before)
  s.round=10
  s.teams[0].hand=['ursus_t4']
  assert.ok(actions(s).some(a=>a.type==='build'))
  assert.ok(actions(s).some(a=>a.type==='play'))
  for(const a of actions(s))if(a.c!=null){
    assert.ok(tileAt(s,a))
    assert.ok(dist(a,t)>0)
  }
})

test('新局、旧地图和存档的岩石耐久减半，血晶不变，重复读档不重复换算',()=>{
  const edited=fresh({tiles:[{c:4,r:4,rock:260,mine:0}]})
  assert.equal(cell(edited,4,4).rock,130)
  for(const [mode,max] of [['1v1',130],['raid',80]]){
    const s=fresh({mode})
    const rocks=s.tiles.filter(t=>t.rock)
    assert.ok(rocks.length>=4&&rocks.every(t=>t.rock===max))
    delete s.rockHp
    for(const t of rocks)t.rock*=2
    rocks[1].rock=51
    rocks[2].rock=0
    Object.assign(rocks[3],{rock:73,temporary:{kind:'wall'}})
    const restored=unpack(pack({...data,save:s}))
    assert.deepEqual(rocks.slice(0,4).map(t=>tileAt(restored.save,t).rock),[max,26,0,73])
    assert.deepEqual(unpack(pack(restored)).save.tiles,restored.save.tiles)
  }
})

test('editable maps are copied, sorted and normalized before use',()=>{
  const tiles=makeTiles('classic').reverse()
  const t=tiles.find(t=>t.c===0 && t.r===2)
  Object.assign(t,{river:true,high:true,mine:3,rock:260,stock:1000})
  const s=fresh({tiles})
  assert.deepEqual(cell(s,0,2),{c:0,r:2,void:false,river:true,high:false,mine:3,stock:240,rock:0,hazard:false})
  assert.equal(t.stock,1000)
})

test('legacy sparse edits retain playable corners and the original unedited cells',()=>{
  const corner={c:0,r:0,river:false,high:true,mine:2,stock:0,rock:0,hazard:false}
  const old=fresh({tiles:[corner,{...corner,c:10,r:8}]})
  assert.equal(cell(old,0,0).stock,160)
  assert.equal(cell(old,10,8).stock,160)
  assert.equal(cell(old,4,1).rock,130)
  assert.equal(cell(old,3,4).mine,1)
  assert.ok(old.tiles.every(t=>tileAt(old,t)))
  assert.deepEqual(makeTiles('classic','1v1',old.tiles),old.tiles)
  assert.equal(tileAt(fresh(),corner),null)
})

test('odd-column raycast, low-to-high range and the last movement point',()=>{
  const s=flat(),p=s.pieces[0],ctx=context(s)
  Object.assign(p,{c:4,r:4})
  const t=cell(s,4,2)
  cell(s,4,3).rock=260
  assert.equal(inRange(s,p,t,2),false)
  tileAt(s,p).high=true
  assert.equal(inRange(s,p,t,2),true)
  tileAt(s,p).high=false
  cell(s,4,3).rock=0
  t.high=true
  assert.equal(inRange(s,p,t,2),false)
  assert.equal(inRange(s,p,t,3),true)
  cell(s,4,3).high=true
  assert.ok(legalMoves(ctx,p).includes(cell(s,4,3)))
  assert.ok(!legalMoves(ctx,p).includes(t))
  assert.equal(inRange(s,p,cell(s,4,3),1),true)
  cell(s,4,3).rock=20
  take(s,'attack',a=>a.c===4 && a.r===3)
  assert.equal(cell(s,4,3).rock,0)
})

test('deck composition, targeted opening, faction guard, mulligan and recycle',()=>{
  const f=FACTIONS[0]
  for(const types of [f.units.slice(0,8),f.spells,[...f.units.slice(0,6),...f.spells.slice(0,2)]]) {
    const cards=types.flatMap(id=>[id,id,id])
    const s=fresh({teams:[{faction:f.id,cards}]})
    const team=s.teams[0]
    assert.equal(team.deck.length+team.hand.length,24)
    assert.deepEqual([...team.deck,...team.hand].sort(),[...cards].sort())
    assert.equal(team.hand.length,4)
    if(cards.some(id=>SPECS[id].kind==='spell')) {
      assert.equal(SPECS[team.hand[0]].kind,'spell')
      assert.notEqual(SPECS[team.hand[0]].skill.target,'self')
    }
    take(s,'mulligan')
    assert.ok(!has(s,'mulligan'))
    take(s,'draw')
    assert.equal(team.gold,60)
    take(s,'draw')
    assert.equal(team.gold,30)
    assert.ok(!has(s,'draw'))
    team.discard=team.deck.splice(0)
    team.hand.pop()
    take(s,'draw')
    assert.equal(team.hand.length,6)
    assert.equal(team.discard.length,0)
  }
  const s=fresh({teams:[{cards:[FACTIONS[1].units[0],'missing','__proto__',f.units[0],f.units[0]]}]})
  assert.equal(s.teams[0].cards.length,24)
  assert.ok(new Set(s.teams[0].cards).size>=8)
  assert.ok(s.teams[0].cards.every(id=>s.teams[0].cards.filter(q=>q===id).length<=3))
  assert.ok(s.teams[0].cards.every(id=>SPECS[id].faction===f.id))
})

test('all team income, drawing and deployment quotas respect the seat rotation',()=>{
  for(const mode of ['1v1','1v2','2v2']) {
    const s=fresh({mode})
    assert.deepEqual(s.teams.map(t=>t.gold),mode==='2v2'?[90,115,90,115]:mode==='1v2'?[90,58,57]:[90,115])
    const order=mode==='1v1'?[0,1]:mode==='1v2'?[0,1,3]:[0,1,2,3]
    for(const n of order) {
      assert.equal(s.turn,n)
      assert.ok(actions(s).filter(a=>a.id).every(a=>s.pieces.find(p=>p.id===a.id).seat===n))
      end(s)
    }
    assert.equal(s.round,2)
    assert.equal(s.teams[0].gold,116)
    assert.equal(s.teams[0].hand.length,5)
    end(s)
    assert.equal(s.teams[1].gold,mode==='1v2'?78:141)
    assert.equal(s.teams[1].hand.length,5)
    if(mode==='1v2'){
      assert.equal(s.teams[2].hand.length,4)
      end(s)
      assert.deepEqual(s.teams.map(t=>t.gold),[116,78,77])
      assert.equal(s.teams[2].hand.length,5)
    }
    if(mode==='2v2') {
      assert.deepEqual(s.teams.map(t=>t.gold),[116,141,90,115])
      assert.deepEqual(s.teams.map(t=>t.hand.length),[5,5,4,4])
      end(s,2)
      assert.deepEqual(s.teams.map(t=>t.gold),[116,141,116,141])
      assert.deepEqual(s.teams.map(t=>t.hand.length),[5,5,5,5])
    }
  }
  const s=flat(), team=s.teams[0]
  team.hand=Array(3).fill(FACTIONS[0].units[0])
  take(s,'play')
  take(s,'play')
  assert.equal(s.deployed,2)
  assert.ok(!has(s,'play') && !has(s,'mulligan'))
  assert.ok(s.pieces.slice(2).every(p=>p.energy===0 && dist(p,s.pieces[0])===1))
  s.pieces[2].hp-=30
  const before=s.pieces[2].hp
  end(s,2)
  assert.equal(s.pieces[2].hp,before+Math.round(spec(s.pieces[2]).hp*.15))
  assert.equal(s.pieces[2].energy,1)
  assert.equal(s.deployed,0)
  for(let i=1;i<=5;i++) assert.ok(put(s,FACTIONS[0].units[0],4,i))
  team.hand=[FACTIONS[0].units[0]]
  assert.ok(!has(s,'play'))
})

test('all 75 recruits cannot act or preview on arrival, even with a full battery and a target',()=>{
  for(const faction of FACTIONS) for(const id of faction.units) {
    const s=flat({teams:[{faction:faction.id}]})
    const team=s.teams[0]
    team.gold=200
    team.hand=[id]
    const target=s.pieces[1]
    Object.assign(target,{c:3,r:4})
    cell(s,2,3).rock=260
    take(s,'play',a=>a.c===2 && a.r===4)
    const p=at(s,2,4)
    assert.equal(p.bornRound,s.round,id)
    assert.equal(target.hp,spec(target).hp,id)
    assert.ok(!s.events.some(e=>e.type==='move'||e.type==='attack'),id)
    p.energy=spec(p).maxEnergy
    const loaded=JSON.parse(JSON.stringify(s))
    for(const current of [s,loaded]) {
      const ctx=context(current),unit=current.pieces.find(x=>x.id===p.id)
      const attack={type:'attack',id:p.id,c:3,r:4}
      const move={type:'move',id:p.id,c:2,r:5}
      const before=JSON.stringify(current)
      assert.deepEqual(legalMoves(ctx,unit),[],id)
      assert.equal(canHit(current,unit,ctx.at(target)),false,id)
      assert.deepEqual(preview(current,attack),{damage:0},id)
      assert.ok(!actions(current).some(a=>a.id===p.id),id)
      for(const a of [attack,move,{...attack,r:3,c:2},{...attack,type:'skill'}])
        assert.equal(applyAction(current,a),false,id)
      assert.equal(ctx.move(unit,move),false,id)
      hit(ctx,unit,attack)
      assert.equal(JSON.stringify(current),before,id)
      end(current,2)
      assert.ok(has(current,'move',p.id) && has(current,'attack',p.id),id)
    }
    assert.deepEqual(loaded,s)
  }
})

test('a summon created before its seat stays still until the following round, then attacks once',()=>{
  for(const faction of FACTIONS) {
    const s=flat({mode:'2v2'}),ctx=context(s)
    const drone=put(s,faction.id+'_spawn',4,4,2)
    const target=put(s,'ursus_02',5,4,1)
    const hp=target.hp
    autoAct(ctx,drone)
    end(s,2)
    assert.equal(s.turn,2)
    assert.equal(target.hp,hp)
    assert.equal(drone.ttl,3)
    assert.equal(drone.autoRound,undefined)
    assert.deepEqual([drone.c,drone.r],[4,4])
    end(s,4)
    assert.equal(drone.autoRound,2)
    assert.equal(drone.ttl,2)
    assert.ok(target.hp<hp)
    const after=target.hp
    autoAct(ctx,drone)
    assert.equal(target.hp,after)
    assert.equal(drone.ttl,2)
  }
})

test('weather-triggered rebirth never spawns and attacks in one turn change',()=>{
  const s=flat({map:'polar'})
  const t=s.tiles.find(t=>t.hazard && !at(s,t.c,t.r))
  const p=put(s,'kazdel_10',t.c,t.r)
  p.hp=1
  p.cold=2
  const cell=neighbors(s,p).find(context(s).empty)
  const target=put(s,'ursus_01',cell.c,cell.r,1)
  end(s,2)
  const summon=at(s,t.c,t.r)
  assert.equal(summon.spec,'kazdel_spawn')
  assert.equal(summon.bornRound,s.round)
  assert.equal(summon.ttl,3)
  assert.ok(!s.events.some(e=>e.type==='move' || e.type==='attack'))
  assert.equal(target.hp,spec(target).hp)
  end(s,2)
  assert.equal(summon.ttl,2)
  assert.ok(target.hp<spec(target).hp)
})

test('every regular defender and reinforcement receives melee hits without returning damage',()=>{
  for(const f of FACTIONS) for(const id of [...f.units,f.id+'_spawn']) {
    const s=flat()
    const target=put(s,id,2,4,1)
    // Put both sides in range on an established turn. Cross a threshold and
    // Start one stack short of a burst to detect passive counter-damage.
    s.round=2
    target.hp=Math.ceil(spec(target).hp*.75)+1
    target.status={}
    delete target.submerged
    target.shield=0
    target.moved=target.acted=false
    const attacker=s.pieces[0]
    attacker.status.nerve=3
    assert.ok(canHit(s,target,attacker),id)
    const hp=attacker.hp
    take(s,'attack',a=>a.id===attacker.id && dist(a,target)===0)
    assert.equal(attacker.hp,hp,id)
    assert.deepEqual(s.events.filter(e=>e.type==='attack').map(e=>e.actor),[attacker.id],id)
  }
})

test('source stocks deplete, partial withdrawals and restored games pay exactly once',()=>{
  const s=fresh(),ctx=context(s)
  assert.equal(income(s,0),26)
  const mine=tileAt(s,s.pieces[0])
  for(let i=0;i<7;i++)assert.equal(payDay(ctx,0),26)
  assert.equal(mine.stock,14)
  assert.equal(payDay(ctx,0),26)
  assert.equal(mine.stock,0)
  assert.equal(income(s,0),12)
  const tier3=s.tiles.find(t=>t.mine===3)
  Object.assign(s.pieces[0],{c:tier3.c,r:tier3.r})
  assert.equal(income(s,0),42)
  tier3.stock=3
  assert.equal(payDay(ctx,0),15)
  assert.equal(income(s,0),12)
  const copy=JSON.parse(JSON.stringify(s))
  end(s,4);end(copy,4)
  assert.deepEqual(copy,s)
})

test('bad requests do not mutate state. Previews match an actual one-way attack',()=>{
  const s=flat()
  Object.assign(s.pieces[1],{c:2,r:4})
  const before=JSON.stringify(s)
  for(const a of [null,{}, {type:'draw',index:999},{type:'move',id:2,c:3,r:4},
    {type:'attack',id:1,c:99,r:4},{type:'play',index:-1,c:1,r:2}]) assert.equal(applyAction(s,a),false)
  const attack=actions(s).find(a=>a.type==='attack')
  const pred=preview(s,attack)
  assert.equal(JSON.stringify(s),before)
  assert.equal(applyAction(s,attack),true)
  assert.equal(s.pieces[0].hp,320)
  assert.equal(s.pieces[1].hp,320-pred.damage)
  assert.deepEqual(Object.keys(pred),['damage'])
  assert.ok(pred.damage>0)
  assert.deepEqual(s.events.filter(e=>e.type==='attack').map(e=>e.actor),[s.pieces[0].id])
  assert.ok(!has(s,'move',1) && !has(s,'attack',1) && has(s,'skill',1))
  take(s,'skill')
  assert.ok(!has(s,'skill',1))
})

test('预演区分护盾、致命伤、复活和破岩，悬停不改变对局',()=>{
  const s=flat()
  const target=put(s,'columbia_15',2,4,1)
  const attack=actions(s).find(a=>a.type==='attack'&&!dist(a,target))
  target.hp=9
  target.shield=45
  const before=structuredClone(s)
  const blocked=previewImpact(s,attack).losses[0]
  assert.equal(blocked.shield,20)
  assert.equal(blocked.damage,0)
  assert.deepEqual(s,before)
  target.shield=0
  const rise=previewImpact(s,attack).losses[0]
  assert.equal(rise.revived,true)
  assert.equal(rise.hp,75)
  target.released=true
  const kill=previewImpact(s,attack).losses[0]
  assert.equal(kill.hp,0)
  assert.equal(kill.damage,9)
  const rock=cell(s,1,3)
  rock.rock=11
  const smash=actions(s).find(a=>a.type==='attack'&&!dist(a,rock))
  assert.deepEqual(previewImpact(s,smash).losses,[{target:rock,hp:0,damage:11}])
  assert.equal(rock.rock,11)
})

test('连锁技能和破障牌分别标记所有受击目标，延迟炮击不提前扣血',()=>{
  const s=flat()
  const p=put(s,'kazdel_11',4,4)
  Object.assign(p,{energy:5,acted:false,usedSkill:false})
  const q=put(s,'ursus_01',5,4,1)
  const r=put(s,'ursus_01',6,4,1)
  q.hp=7
  s.round++
  const skill=actions(s).find(a=>a.type==='skill'&&a.id===p.id&&!dist(a,q))
  const before=structuredClone(s)
  const {losses}=previewImpact(s,skill)
  assert.deepEqual(losses.map(l=>[l.target.id,l.damage]),[[q.id,7],[r.id,20]])
  assert.deepEqual(s,before)
  s.teams[0].hand=['kazimierz_t2','ursus_t4']
  const rock=cell(s,2,3)
  rock.rock=130
  cell(s,2,4).rock=86
  const spell=(index,t)=>actions(s).find(a=>a.type==='play'&&a.index===index&&!dist(a,t))
  assert.deepEqual(previewImpact(s,spell(0,rock)).losses.map(l=>l.damage),[130,86])
  rock.rock=cell(s,2,4).rock=0
  const delay=previewImpact(s,spell(1,q))
  assert.ok(delay.projected.shells.length)
  assert.deepEqual(delay.losses,[])
})

test('a moved unit may attack once, a cast unit must wait. Root and stun expire at end of seat',()=>{
  const s=flat()
  const p=put(s,'kazdel_02',3,4)
  put(s,'ursus_02',5,4,1)
  end(s,2)
  take(s,'move',a=>a.id===p.id && a.c===4 && a.r===4)
  assert.ok(has(s,'attack',p.id) && !has(s,'move',p.id))
  p.energy=3
  take(s,'skill',a=>a.id===p.id)
  assert.ok(!has(s,'attack',p.id) && !has(s,'move',p.id))
  end(s,2)
  p.status.root=1
  assert.ok(!has(s,'move',p.id) && has(s,'attack',p.id))
  p.status.stun=1
  assert.ok(!actions(s).some(a=>a.id===p.id))
  end(s,2)
  assert.ok(has(s,'move',p.id))
})

test('only loss of the last command ship ends a multi-seat game',()=>{
  const s=flat({mode:'2v2'})
  const docks=s.pieces.filter(p=>p.team===1)
  const gun=put(s,'turret',7,2)
  const ctx=context(s)
  ctx.damage(gun,docks[0],1000,'building')
  take(s,'end')
  assert.equal(s.winner,null)
  assert.equal(s.turn,2)
  ctx.damage(gun,docks[1],1000,'building')
  take(s,'end')
  assert.equal(s.winner,0)
  assert.deepEqual(actions(s),[])
})

test('warning, pickup, death drop, handoff and direct ship collection',()=>{
  const s=flat(),ctx=context(s)
  end(s,4)
  const mark=s.beacon
  assert.ok(!mark.carrier && mark.round===5)
  const scout=put(s,'kazdel_02',mark.c,mark.r)
  checkBeacon(ctx)
  assert.equal(mark.carrier,null)
  end(s,4)
  assert.equal(s.beacon.carrier,scout.id)
  assert.ok(ctx.move(scout,{c:3,r:4}))
  ctx.damage(s.pieces[1],scout,500,'collision')
  assert.equal(s.beacon.carrier,null)
  assert.equal(s.beacon.c,3)
  const next=put(s,'kazdel_02',3,4)
  assert.equal(s.beacon.carrier,next.id)
  end(s,2)
  s.teams[0].discard.push(s.teams[0].hand.pop())
  const beforeDelivery=s.teams[0].gold, beforeHand=s.teams[0].hand.length
  assert.ok(ctx.move(next,{c:2,r:4}))
  assert.equal(s.teams[0].gold,beforeDelivery+50)
  assert.equal(s.teams[0].hand.length,beforeHand+1)
  assert.equal(s.beacon,null)
  assert.equal(s.beaconDue,s.round+3)
  assert.equal(s.teams[0].stats.beacons,1)
  s.beacon={c:8,r:4,round:s.round,carrier:null}
  checkBeacon(ctx)
  assert.equal(s.teams[1].stats.beacons,1)
})

test('a delayed placement remains available and starts its own ten-round cooldown',()=>{
  for(const mode of ['1v1','1v2','2v2']) {
    const s=flat({mode})
    const spent=[]
    const due=[10,10,10,10]
    while(s.round<=33) {
      const player=mode==='2v2'?s.turn:s.turn%2
      const expected=Math.max(0,due[player]-s.round)
      assert.equal(buildWait(s,s.turn),expected,mode+' '+s.round+' seat '+s.turn)
      assert.equal(has(s,'build'),expected===0)
      // Player 0 waits until 13, player 1 waits past two full cycles.
      const first=[13,22,10,12][player]
      if(!expected && s.round>=first) {
        const chosen=take(s,'build')
        spent.push(s.round+'-'+s.turn)
        due[player]=s.round+10
        assert.equal(buildWait(s,s.turn),10)
        assert.equal(has(s,'build'),false)
        const loaded=JSON.parse(JSON.stringify(s))
        assert.equal(has(loaded,'build'),false)
        assert.equal(applyAction(loaded,{...chosen,index:1}),false)
      }
      end(s)
    }
    assert.deepEqual(spent.sort(),mode==='2v2'
      ?['10-2','12-3','13-0','20-2','22-1','22-3','23-0','30-2','32-1','32-3','33-0']
      :['13-0','22-1','23-0','32-1','33-0'])
  }
})

test('2v2 keeps all four loadouts, hands, spending and commands independent',()=>{
  const teams=FACTIONS.slice(0,4).map((f,i)=>({
    faction:f.id,cards:[...f.units.slice(2,8),...f.spells.slice(2,4)].flatMap(id=>[id,id,id]),
    buildings:i<2?['turret','mine','charger']:['factory','mortar','jammer']
  }))
  const s=flat({mode:'2v2',teams})
  for(const seat of s.seats) {
    const player=s.teams[seat],base=s.pieces[seat]
    assert.equal(s.turn,seat)
    assert.equal(base.spec,FACTIONS[seat].base)
    assert.deepEqual(player.cards,teams[seat].cards)
    assert.deepEqual(player.buildings,teams[seat].buildings)
    assert.ok([...player.hand,...player.deck].every(id=>player.cards.includes(id)))
    const others=()=>s.teams.filter((_,n)=>n!==seat)
    const before=structuredClone(others())
    take(s,'mulligan')
    take(s,'draw')
    const atDeploy=player.hand.slice()
    const a=take(s,'play',a=>SPECS[atDeploy[a.index]].kind==='unit')
    const id=atDeploy[a.index]
    assert.equal(s.pieces.at(-1).seat,seat)
    assert.equal(s.pieces.at(-1).spec,id)
    assert.equal(s.deployed,1)
    assert.equal(player.gold,90+(seat%2)*25-30-SPECS[id].cost)
    assert.deepEqual(player.discard,[id])
    const partner=s.pieces[seat^2]
    assert.equal(applyAction(s,{type:'wait',id:partner.id}),false)
    assert.deepEqual(others(),before)
    end(s)
  }
  const matching=flat({mode:'2v2'})
  for(const key of ['cards','hand','buildings','deck','discard','stats'])
    assert.notEqual(matching.teams[2][key],matching.teams[0][key])
})

test('2v2 sends reinforcements, skill draws and upkeep to the acting seat',()=>{
  const s=flat({mode:'2v2',teams:[{faction:'seaborn'},null,{faction:'kazimierz'}]})
  const ctx=context(s),base=s.pieces[2]
  const ally=structuredClone(s.teams[0])
  const factory=put(s,'factory',5,4,2)
  work(ctx,0)
  assert.equal(factory.age,undefined)
  work(ctx,2)
  work(ctx,2)
  assert.equal(factory.age,2)
  assert.equal(s.pieces.at(-1).seat,2)
  assert.equal(s.pieces.at(-1).spec,'kazimierz_spawn')
  cast(ctx,base,SPECS.kazimierz_t4.skill,cell(s,2,6))
  assert.equal(at(s,2,6).spec,'kazimierz_spawn')
  assert.equal(at(s,2,6).seat,2)
  cast(ctx,base,SPECS.kazimierz_t8.skill,base)
  assert.equal(s.teams[2].hand.length,5)
  const sponsor=put(s,'kazimierz_07',3,6,2)
  ctx.damage(s.pieces[1],sponsor,999,'collision')
  assert.equal(s.teams[2].hand.length,6)
  assert.equal(s.pieces[0].remains,undefined)
  assert.deepEqual(s.teams[0],ally)
})

test('the receiving ship gets the beacon and a nearby furnace pays its owner',()=>{
  const s=flat({mode:'2v2'}),ctx=context(s)
  const ally=structuredClone(s.teams[0])
  const carrier=put(s,'kazdel_01',2,6,0)
  s.beacon={c:2,r:6,round:1,carrier:carrier.id}
  checkBeacon(ctx)
  assert.equal(s.teams[2].stats.beacons,1)
  assert.equal(s.teams[2].hand.length,5)
  assert.equal(s.teams[2].gold,140)
  put(s,'furnace',4,4,2)
  const victim=put(s,'ursus_02',5,4,1)
  ctx.damage(s.pieces[2],victim,999,'collision')
  assert.equal(s.teams[2].gold,140+Math.round(spec(victim).cost*.4))
  assert.equal(s.teams[2].stats.kills,1)
  assert.deepEqual(s.teams[0],ally)
})

test('2v2 credits delayed attacks and lingering field kills even after loss of the caster',()=>{
  const s=flat({mode:'2v2',teams:[null,null,{faction:'kazdel'},{faction:'ursus'}]})
  const ctx=context(s),v1=put(s,'ursus_02',4,5,1),v2=put(s,'kazdel_01',7,5,0)
  const casterA=s.pieces[2],casterB=s.pieces[3]
  cast(ctx,casterA,SPECS.kazdel_t7.skill,v1)
  cast(ctx,casterB,SPECS.ursus_base.skill,v2)
  v1.hp=v2.hp=1
  ctx.damage(null,casterA,999,'collision')
  ctx.damage(null,casterB,999,'collision')
  s.round++
  pulseFields(ctx,0)
  shellImpact(ctx,1)
  assert.deepEqual(s.teams.map(t=>t.stats.kills),[0,0,1,1])
})

test('a forecast against a sponsor works with private hands hidden',()=>{
  const s=flat({mode:'2v2'})
  s.turn=2
  const target=put(s,'kazimierz_07',2,6,3)
  target.hp=1
  const a=actions(s).find(a=>a.type==='attack' && a.id===s.pieces[2].id && !dist(a,target))
  assert.ok(a)
  for(const i of [0,1,3]){
    const {faction,stats}=s.teams[i]
    s.teams[i]={faction,stats}
  }
  assert.equal(preview(s,a).damage,1)
  assert.equal(target.hp,1)
})

test('mine uses partial reserves and old saves cannot reopen a spent window',()=>{
  const s=flat({mode:'2v2',teams:[{buildings:['mine','turret']}]})
  s.round=10
  const t=cell(s,2,2)
  Object.assign(t,{mine:2,stock:12})
  const old=structuredClone(s)
  delete old.fields
  old.teams=old.teams.slice(0,2)
  for(const t of old.teams) {
    delete t.lastBuildRound
    t.buildCooldown=10
  }
  const legacy=unpack(pack({...data,save:old})).save
  assert.deepEqual(legacy.fields,[])
  assert.equal(legacy.teams.length,4)
  assert.deepEqual(legacy.teams[2],legacy.teams[0])
  assert.notEqual(legacy.teams[2].hand,legacy.teams[0].hand)
  assert.notEqual(legacy.teams[2].stats,legacy.teams[0].stats)
  assert.deepEqual(unpack(pack({...data,save:legacy})).save,legacy)
  assert.equal(buildWait(legacy,1),9)
  assert.equal(buildWait(legacy,3),9)
  assert.equal(buildWait(legacy,2),10)
  assert.equal(legacy.teams[1].lastBuildRound,9)
  assert.ok(!has(legacy,'build'))
  end(legacy,2)
  assert.ok(!has(legacy,'build'))
  end(legacy,38)
  assert.ok(has(legacy,'build'))
  take(s,'build',a=>a.index===0 && a.c===2 && a.r===2)
  assert.equal(s.teams[0].gold,90)
  assert.equal(income(s,0),36)
  assert.equal(income(s,2),26)
  end(s,2)
  assert.equal(s.turn,2)
  assert.ok(has(s,'build'))
  end(s,2)
  assert.equal(t.stock,2)
  assert.equal(s.teams[0].gold,126)
  assert.equal(s.teams[2].gold,116)
  end(s,4)
  assert.equal(t.stock,0)
  assert.equal(s.teams[0].gold,154)
  assert.equal(s.teams[2].gold,142)
  end(s,28)
  assert.equal(buildWait(s,0),1)
  assert.ok(!at(s,2,2))
  end(s,4)
  assert.ok(has(s,'build'))
})

test('old mid-turn saves suspend only confirmed recruits, leaving older soldiers ready',()=>{
  const old=flat()
  for(const team of old.teams) delete team.lastBuildRound
  const veteran=put(old,'kazdel_01',4,4)
  const casualty=put(old,'kazdel_01',2,4)
  const recruit=put(old,'kazdel_01',2,5)
  old.deployed=2
  for(const p of [veteran,casualty,recruit]) {
    delete p.bornRound
    p.moved=p.acted=p.usedSkill=false
  }
  const load=()=>unpack(pack({...data,save:old})).save
  const both=load()
  assert.ok(has(both,'move',veteran.id))
  assert.ok(!has(both,'move',casualty.id) && !has(both,'move',recruit.id))
  context(old).damage(null,casualty,500,'collision')
  const one=load()
  assert.ok(has(one,'move',veteran.id) && !has(one,'move',recruit.id))
  assert.deepEqual(unpack(pack({...data,save:one})).save,one)
  end(one,2)
  assert.ok(has(one,'move',recruit.id))
})

test('jammer blocks all energy sources. Furnace recovers either side. Charger caps energy',()=>{
  const s=flat(),ctx=context(s)
  put(s,'charger',3,4)
  put(s,'furnace',2,4)
  const p=put(s,'kazdel_04',3,3)
  const jammer=put(s,'jammer',5,3,1)
  ctx.addEnergy(p,2)
  assert.equal(p.energy,0)
  work(ctx,0)
  assert.equal(p.energy,0)
  ctx.damage(null,jammer,500,'collision')
  work(ctx,0)
  assert.equal(p.energy,3)
  work(ctx,0)
  assert.equal(p.energy,spec(p).maxEnergy)
  const other=put(s,'ursus_02',3,5,1)
  const before=s.teams[0].gold
  ctx.damage(p,other,500,'collision')
  ctx.damage(null,p,500,'collision')
  assert.equal(s.teams[0].gold,before+Math.round(spec(other).cost*.4)+Math.round(spec(p).cost*.4))
})

test('turret ramps and resets, mortar telegraphs and a moved target dodges, roller collides',()=>{
  const s=flat(),ctx=context(s)
  const tower=put(s,'turret',4,4)
  const target=put(s,'mine',5,4,1)
  work(ctx,0)
  assert.equal(target.hp,150-24)
  work(ctx,0)
  assert.equal(target.hp,150-24-30)
  ctx.move(target,{c:8,r:4})
  work(ctx,0)
  assert.equal(tower.chain,0)
  put(s,'mortar',5,4)
  work(ctx,0)
  assert.equal(s.shells.length,1)
  const h=target.hp
  ctx.move(target,{c:8,r:5})
  s.round++
  shellImpact(ctx,0)
  assert.equal(target.hp,h)
  work(ctx,0)
  s.round++
  shellImpact(ctx,0)
  assert.equal(target.hp,h-60)
  const roller=put(s,'roller',8,4)
  const dock=s.pieces[1]
  work(ctx,0)
  assert.equal(dock.hp,320-70)
  assert.equal(roller.hp,340-51-70)
})

test('factory helpers are autonomous for three rounds, with no selectable commands',()=>{
  const s=flat(),ctx=context(s)
  put(s,'factory',2,4)
  end(s,2)
  assert.equal(s.pieces.length,3)
  end(s,2)
  const drone=s.pieces.find(p=>spec(p).kind==='summon')
  assert.ok(drone)
  assert.equal(drone.bornRound,s.round)
  assert.equal(drone.autoRound,undefined)
  assert.equal(drone.ttl,3)
  assert.equal(dist(drone,at(s,2,4)),1)
  assert.ok(!actions(s).some(a=>a.id===drone.id))
  ctx.damage(null,at(s,2,4),500,'collision')
  end(s,2)
  assert.equal(drone.autoRound,s.round)
  assert.equal(drone.ttl,2)
  end(s,4)
  assert.ok(drone.ttl===0 || drone.hp<=0)
  end(s,2)
  assert.ok(!s.pieces.includes(drone))
})

test('lava timing, cold buildup, mutation, shelter and fixed lightning forecast',()=>{
  const lava=flat({map:'volcano'})
  const p=put(lava,'charger',4,3)
  for(const round of [1,2,3]) {
    lava.round=round
    assert.equal(hazardInfo(lava).warning,round===3)
    applyWeather(context(lava))
    assert.equal(p.hp,round===3?120:150)
  }
  const cold=flat({map:'polar'})
  const q=put(cold,'charger',6,4)
  const c=context(cold)
  applyWeather(c)
  c.move(q,{c:1,r:2})
  applyWeather(c)
  assert.equal(q.cold,0)
  c.move(q,{c:6,r:4})
  for(let i=0;i<3;i++) applyWeather(c)
  assert.equal(q.status.stun,1)
  assert.equal(q.hp,150-26)
  assert.equal(q.cold,0)
  const abyss=flat({map:'abyss'})
  const a=put(abyss,'turret',4,5),b=put(abyss,'charger',5,5,1)
  context(abyss).damage(a,b,20,'building')
  assert.equal(b.hp,150-26)
  applyWeather(context(abyss))
  assert.equal(b.hp,150-26-9)
  const wind=flat({map:'storm'})
  wind.round=3
  const shielded=put(wind,'charger',5,5)
  const exposed=put(wind,'charger',5,3)
  step(wind,shielded,2).rock=260
  applyWeather(context(wind))
  assert.equal(shielded.hp,150)
  assert.equal(exposed.hp,150-34)
  const lightning=flat({map:'thunder'})
  lightning.round=3
  const marked=put(lightning,'turret',7,4)
  const escaped=put(lightning,'turret',7,5)
  put(lightning,'turret',7,6)
  forecast(lightning)
  assert.ok(lightning.strike)
  assert.ok(dist(marked,lightning.strike)<=2 && dist(escaped,lightning.strike)<=2)
  assert.ok(context(lightning).move(escaped,{c:0,r:3}))
  applyWeather(context(lightning))
  assert.equal(marked.hp,160-42)
  assert.equal(escaped.hp,160)
})

test('the strategist leaves a lethal field even while harvesting, and can use a defensive field',()=>{
  const s=flat({difficulty:'hard'})
  const dock=s.pieces[0]
  dock.hp=8
  dock.energy=0
  s.teams[0].hand=[]
  s.teams[0].gold=0
  s.teams[0].played=true
  assert.equal(aiAction(s).type,'end')
  const safe=neighbors(s,dock).at(-1)
  s.fields=[
    {team:1,kind:'ritual',round:2,remaining:2,c:dock.c,r:dock.r,radius:0},
    {team:0,kind:'fog',round:2,remaining:2,c:safe.c,r:safe.r,radius:0}
  ]
  const move=aiAction(s)
  assert.equal(move.type,'move')
  assert.equal(dist(safe,move),0)
  assert.ok(applyAction(s,move))
  end(s,3)
  assert.ok(dock.hp>0 && dock.shield>0)
})

test('all maps, seats, factions and AI policies can play legal games through victory',()=>{
  let seen=new Set()
  for(let i=0;i<MAPS.length*2;i++) {
    const mode=['1v1','1v2','2v2'][i%3]
    const difficulty=['easy','normal','hard','normal','hard','easy'][i]??'master'
    const teams=[0,1,2,3].map(n=>{
      const faction=FACTIONS[(i+n)%5].id
      return difficulty==='master'?aiLoadout(faction,['balanced','rush','siege'][(i+n)%3]):{faction}
    })
    const map=MAPS[i%MAPS.length].id
    const s=fresh({map,mode,difficulty,teams,seed:317+i})
    let n=0
    while(s.winner===null && s.round<=90 && ++n<2600) {
      const cmd=aiAction(s)
      if(cmd.type==='build') assert.equal(buildWait(s,s.turn),0)
      if(cmd.id) assert.notEqual(s.pieces.find(p=>p.id===cmd.id).bornRound,s.round)
      if(difficulty==='easy') {
        assert.ok(['move','attack','end','play'].includes(cmd.type))
        if(cmd.type==='play') {
          assert.equal(s.deployed,0)
          assert.equal(SPECS[s.teams[playerId(s,s.turn)].hand[cmd.index]].kind,'unit')
        }
      }
      seen.add(cmd.type)
      assert.equal(applyAction(s,cmd),true)
      assert.equal(new Set(s.pieces.map(p=>p.c+','+p.r)).size,s.pieces.length)
      assert.ok(s.pieces.every(p=>Number.isFinite(p.hp) && p.hp>0 && p.hp<=spec(p).hp &&
        Number.isFinite(p.energy) && p.energy>=0 && p.energy<=spec(p).maxEnergy))
      assert.ok(s.teams.every(t=>t.gold>=0 && t.hand.length<=6))
    }
    assert.notEqual(s.winner,null,map+' timed out')
    assert.equal(actions(s).length,0)
  }
  for(const type of ['move','attack','skill','build','play','draw']) assert.ok(seen.has(type),type)
})

test('首颗至纯源石第 3 轮预告、第 5 轮到达，未领取、运输中均不另投，交付三轮后再落地',()=>{
  for(const mode of ['1v1','1v2','2v2']) {
    const s=fresh({mode}),ctx=context(s),seats=s.seats.length
    const mark={c:5,r:4,round:5,carrier:null}
    const airDrop=state=>state.events.some(e=>e.type==='beacon'&&e.text==='补给已空投')
    for(const round of [1,2]){
      assert.equal(s.round,round)
      assert.equal(s.beacon,null)
      assert.equal(s.beaconDue,5)
      assert.ok(!s.events.some(e=>e.type==='beacon'))
      end(s,seats)
    }
    assert.equal(s.round,3)
    assert.ok(s.events.some(e=>e.type==='beacon'&&e.value===2))
    assert.deepEqual(s.beacon,mark)
    end(s,seats)
    assert.equal(airDrop(s),false)
    end(s,seats)
    assert.equal(s.round,5)
    assert.equal(airDrop(s),true)
    for(let n=0;n<7;n++){
      end(s,seats)
      assert.deepEqual(s.beacon,mark)
      assert.equal(s.events.some(e=>e.type==='beacon'),false)
    }
    const scout=put(s,'kazdel_02',mark.c,mark.r)
    end(s,seats*5-1)
    assert.equal(s.beacon.carrier,scout.id)
    assert.equal(s.beaconDue,null)
    const goal=ctx.neighbors(s.pieces[0]).find(ctx.empty)
    assert.ok(ctx.shift(scout,goal))
    assert.equal(s.teams[0].stats.beacons,1)
    assert.equal(s.beacon,null)
    const due=s.round+3
    assert.equal(s.beaconDue,due)
    schedule(ctx)
    assert.equal(s.beacon,null)
    const loaded=unpack(pack({...data,save:s})).save
    end(loaded)
    assert.equal(loaded.round,due-2)
    assert.equal(loaded.beacon.round,due)
    assert.ok(loaded.events.some(e=>e.type==='beacon'&&e.value===2))
    end(loaded,seats)
    assert.equal(airDrop(loaded),false)
    end(loaded,seats)
    assert.equal(loaded.round,due)
    assert.equal(airDrop(loaded),true)
    assert.equal(loaded.beacon.round,due)
    assert.equal(loaded.teams[0].stats.beacons,1)
  }
})

test('三档矿区的基地收益为 14 / 20 / 30，独立矿井开采一半，预估不消耗余量',()=>{
  for(const [tier,amount] of [[1,14],[2,20],[3,30]]) {
    const s=flat(),ctx=context(s)
    const baseTile=tileAt(s,s.pieces[0]),mineTile=cell(s,2,4)
    for(const tile of [baseTile,mineTile])Object.assign(tile,{mine:tier,stock:STOCK[tier]})
    assert.equal(income(s,0),12+amount)
    assert.ok(put(s,'mine',2,4))
    assert.equal(income(s,0),12+amount+amount/2)
    assert.equal(payDay(ctx,0),12+amount+amount/2)
    assert.equal(baseTile.stock,STOCK[tier]-amount)
    assert.equal(mineTile.stock,STOCK[tier]-amount/2)
  }
})

test('all five command units open at three energy. The sea leader requires a second turn',()=>{
  for(const f of FACTIONS) {
    const s=flat({teams:[{faction:f.id}]})
    const b=s.pieces[0]
    Object.assign(s.pieces[1],{c:3,r:4})
    assert.equal(b.energy,3)
    assert.equal(has(s,'skill',b.id),f.id!=='seaborn')
    if(f.id==='seaborn') end(s,2)
    take(s,'skill',a=>a.id===b.id)
    assert.equal(b.energy,f.id==='columbia'?2:0) // 能量回路对自身生效
    assert.ok(!has(s,'skill',b.id) && has(s,'attack',b.id) && has(s,'move',b.id))
  }
})

// Optional reproducible balance report. PowerShell:
// $env:DRIFT_MATRIX='1'; node --test --test-name-pattern=matrix tests/rules.mjs
if(process.env.DRIFT_MATRIX==='1') test('matrix of 50 classic duels with default decks',()=>{
  const rows=[]
  for(const difficulty of ['normal','hard']) {
    for(const [i,left] of FACTIONS.entries()) for(const [j,right] of FACTIONS.entries()) {
      const seed=20261213+i*10+j
      const teams=[left,right].map(f=>({faction:f.id}))
      const s=fresh({teams,difficulty,seed})
      let count=0
      while(s.winner===null && s.round<=100 && ++count<4000) {
        assert.ok(applyAction(s,aiAction(s)))
      }
      assert.notEqual(s.winner,null,'timeout '+seed+' '+difficulty)
      rows.push({difficulty,seed,left:left.name,right:right.name,
        winner:[left.name,right.name][s.winner]||'战平',rounds:s.round,commands:count,
        beacons:s.teams.map(t=>t.stats.beacons).join('-')})
    }
  }
  const rounds=rows.map(o=>o.rounds)
  console.table(rows)
  console.log({games:rows.length,min:Math.min(...rounds),max:Math.max(...rounds),
    avg:rounds.reduce((a,b)=>a+b,0)/rows.length,commands:rows.reduce((a,b)=>a+b.commands,0)})
})
