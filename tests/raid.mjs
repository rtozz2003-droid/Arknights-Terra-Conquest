import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,actions,applyAction,MAPS,sideOf,playerId,income,neighbors,dist} from '../src/rules.js'
import {context,spawnPiece,legalMoves,canHit} from '../src/rules/combat.js'
import {tileAt} from '../src/rules/hex.js'
import {STOCK,YIELD,upgradeReserves} from '../src/rules/maps.js'
import {spec,payDay,checkBeacon} from '../src/rules/economy.js'
import {LEVELS,SEA,NESTS,HEART,BROOD,RAID_MAP,bishops} from '../src/raid.js'
import {SPECS} from '../src/roster.js'
import {handleRoom,removeExpired} from '../src/rooms.js'
import {pack,unpack,data} from '../src/persist.js'
import {aiAction} from '../src/ai.js'

const raid=(difficulty=2,teams)=>createGame({mode:'raid',seed:123,difficulty,teams})
const end=(s,n=1)=>{for(let i=0;i<n;i++)assert.ok(applyAction(s,{type:'end'}))}
const heart=s=>s.pieces.find(p=>p.fort==='heart')

test('普通矿每档均可整采 8 轮，钻场可采 16 轮，旧存档保持开采进度',()=>{
  assert.deepEqual(STOCK,[0,112,160,240])
  for(const grade of [1,2,3]){
    const s=createGame(),ctx=context(s),base=s.pieces[0]
    const home=tileAt(s,base),site=neighbors(s,home).find(ctx.empty)
    for(const t of [home,site])Object.assign(t,{mine:grade,stock:STOCK[grade]})
    spawnPiece(ctx,0,'mine',site)
    for(let i=0;i<16;i++)assert.equal(payDay(ctx,0),12+YIELD[grade]*(i<8?1.5:.5))
    assert.equal(home.stock,0)
    assert.equal(site.stock,0)
    assert.equal(income(s,0),12)
    delete s.mineRounds
    const old=[0,64,128,200][grade]
    site.stock=old/2
    const iced={mine:grade,stock:0,temporary:{kind:'freeze',before:{stock:old}}}
    s.tiles.push(iced)
    upgradeReserves(s)
    upgradeReserves(s)
    assert.equal(home.stock,0)
    assert.equal(site.stock,STOCK[grade]/2)
    assert.equal(iced.stock,0)
    assert.equal(iced.temporary.before.stock,STOCK[grade])
  }
})

test('环礁独立于普通地图，四阵营各一席，所有登陆点都能通向三座主教',()=>{
  const s=raid(1,[{faction:'seaborn'},{faction:'ursus'},{faction:'ursus'},{faction:'kazdel'}])
  assert.ok(!MAPS.includes(RAID_MAP))
  assert.equal(s.map,RAID_MAP.id)
  assert.deepEqual(s.seats,[0,1,2,3,4])
  assert.deepEqual(s.seats.map(i=>sideOf(s,i)),[0,0,0,0,1])
  assert.deepEqual(s.seats.map(i=>playerId(s,i)),s.seats)
  assert.deepEqual(s.teams.map(t=>t.faction),['kazimierz','ursus','columbia','kazdel','seaborn'])
  for(let i=0;i<4;i++){
    const ship=s.pieces[i],team=s.teams[i]
    assert.equal(ship.team,0)
    assert.equal(ship.seat,i)
    assert.equal(team.gold,90)
    assert.equal(team.cards.length,24)
    assert.ok(team.cards.every(c=>SPECS[c].faction===team.faction))
    assert.equal(tileAt(s,ship).mine,1)
    assert.ok(neighbors(s,ship).some(t=>t.mine===2))
    const visited=new Set([tileAt(s,ship)])
    for(const t of visited)for(const v of neighbors(s,t))if(!v.rock)visited.add(v)
    assert.ok(NESTS.every(n=>visited.has(tileAt(s,n))))
    assert.ok(actions(s).every(a=>!a.id||s.pieces.find(p=>p.id===a.id).seat===i))
    end(s)
  }
})

test('联军长期采矿与独立发薪，海嗣无基础收入、采矿和信标奖励',()=>{
  const s=raid(),ctx=context(s)
  const tile=neighbors(s,s.pieces[1]).find(t=>t.mine===2)
  spawnPiece(ctx,1,'mine',tile)
  for(let i=0;i<40;i++)assert.equal(payDay(ctx,1),36)
  assert.equal(tile.stock,160)
  assert.deepEqual(s.teams.map(t=>t.gold),[90,1530,90,90,0])
  Object.assign(tileAt(s,HEART),{mine:3,stock:240})
  s.beacon={...HEART,round:1,carrier:null}
  checkBeacon(ctx)
  assert.ok(s.beacon)
  end(s,4)
  assert.equal(s.turn,SEA)
  assert.equal(s.teams[4].gold,60)
  end(s,5)
  assert.equal(s.teams[4].gold,120)
  assert.deepEqual(s.teams[4].hand,[])
  assert.equal(tileAt(s,HEART).stock,240)
  assert.equal(s.teams[0].gold,116)
  assert.equal(s.teams[1].gold,1566)
  assert.equal(s.teams[0].hand.length,5)
})

test('主教锚定且能作战，庇护免疫普攻、法术、碰撞与范围伤害，破盾后可取胜',()=>{
  const s=raid(),ctx=context(s),core=heart(s)
  const forts=bishops(s)
  assert.equal(forts.length,3)
  const ship=s.pieces[0]
  Object.assign(ship,{c:7,r:4})
  for(const p of [core,...forts]){
    assert.equal(spec(p).kind,'base')
    assert.ok(p.hp>SPECS[p.spec].hp)
    assert.ok(spec(p).atk>SPECS[p.spec].atk)
    const t=ctx.neighbors(p).find(ctx.empty)
    assert.equal(ctx.shift(p,t),false)
    assert.equal(ctx.move(p,t),false)
    assert.deepEqual(legalMoves(ctx,p),[])
    if(p!==core)assert.equal(dist(core,p),3)
  }
  for(const p of forts){
    assert.equal(canHit(s,ship,core),false)
    for(const type of ['attack','skill','collision','hazard','building','decay'])
      assert.equal(ctx.damage(ship,core,5000,type),0)
    assert.equal(core.hp,spec(core).hp)
    ctx.damage(ship,p,5000,'collision')
  }
  assert.ok(canHit(s,ship,core))
  core.hp=1
  const a=actions(s).find(a=>a.type==='attack'&&a.c===HEART.c&&a.r===HEART.r)
  assert.ok(applyAction(s,a))
  assert.equal(s.winner,0)
  assert.deepEqual(actions(s),[])
})

test('分基地被毁的增援口关闭，海嗣可招募全部 15 种兵，不受手牌限制',()=>{
  const s=raid(4)
  end(s,4)
  const primary=bishops(s)[0],ctx=context(s)
  assert.ok(actions(s).some(a=>a.type==='skill'&&a.id===primary.id))
  assert.ok(!actions(s).some(a=>a.type==='move'||a.type==='draw'||a.type==='play'))
  assert.ok(actions(s).some(a=>a.type==='brood'&&dist(a,primary)===1))
  ctx.damage(null,primary,5000,'collision')
  const placements=actions(s).filter(a=>a.type==='brood')
  assert.equal(BROOD.length,15)
  assert.equal(new Set(placements.map(a=>a.index)).size,15)
  assert.ok(placements.every(a=>s.pieces.some(p=>p.fort&&dist(a,p)===1)))
  for(const [i,id] of BROOD.entries()){
    const copy=structuredClone(s)
    assert.ok(applyAction(copy,placements.find(a=>a.index===i)))
    const unit=copy.pieces.find(p=>p.spec===id&&!p.fort)
    assert.ok(unit&&unit.bornRound===1)
    assert.equal(spec(unit).kind,'unit')
    assert.equal(unit.team,1)
    assert.equal(copy.teams[SEA].gold,420-SPECS[id].cost)
    assert.equal(bishops(copy).length,2)
  }
})

test('四档按轮结算固定收入并递增强度，存档还原保持强化与无牌组',()=>{
  let last=0
  for(const d of LEVELS){
    const s=raid(d.level)
    assert.ok(d.income>last)
    last=d.income
    end(s,4)
    assert.equal(s.teams[SEA].gold,d.income)
    assert.equal(heart(s).hp,d.heart)
    assert.ok(bishops(s).every(p=>p.hp===d.bishop))
    const save=unpack(pack({...data,save:s})).save
    assert.deepEqual(save,s)
    let count=0
    while(s.turn===SEA&&count++<30)assert.ok(applyAction(s,aiAction(s)))
    assert.equal(s.turn,0)
    assert.equal(s.round,2)
    assert.ok(s.pieces.some(q=>q.seat===SEA&&spec(q).kind==='unit'))
    const left=s.teams[SEA].gold
    end(s,4)
    assert.equal(s.teams[SEA].gold,left+d.income)
    assert.equal(s.teams[SEA].stats.income,d.income*2)
  }
})
test('只有四艘战舰全部失守后联军才失败',()=>{
  const s=raid(),ctx=context(s)
  for(const ship of s.pieces.slice(0,4)){
    assert.equal(s.winner,null)
    ctx.damage(null,ship,1000,'collision')
    end(s)
  }
  assert.equal(s.winner,1)
})

function lobby(){
  let key=0,now=1000
  const rooms=new Map()
  const send=(op,params={},fields={})=>handleRoom(rooms,{op,...params,...fields},now,()=>String(++key),()=>23)
  const host=send('create',{mode:'raid',difficulty:3,map:'classic',loadout:{faction:'ursus'}})
  const join=faction=>send('join',{room:host.room,loadout:{faction}})
  return {rooms,send,host,join,wait:n=>{now+=n;removeExpired(rooms,now)}}
}

test('合作房强制四阵营互斥，四人私有编队，海嗣回合仅由房间推进',()=>{
  const {rooms,send,host,join,wait}=lobby()
  assert.equal(host.capacity,4)
  assert.ok(send('create',{mode:'raid',loadout:{faction:'seaborn'}}).error)
  assert.ok(join('ursus').error)
  assert.ok(join('seaborn').error)
  const other=join('columbia')
  assert.deepEqual(send('list').rooms[0].taken,['ursus','columbia'])
  assert.ok(send('launch',other).error)
  const clients=[host,other,join('kazdel'),join('kazimierz')]
  const room=rooms.get(host.room)
  assert.equal(room.game.difficulty,3)
  assert.equal(room.game.map,RAID_MAP.id)
  assert.deepEqual(room.game.bots,[4])
  for(const client of clients){
    const {game,seq}=send('sync',client)
    for(const [i,t] of game.teams.entries()){
      if(i===client.team)assert.equal(t.cards.length,24)
      else assert.deepEqual(Object.keys(t).sort(),['faction','stats'])
    }
    assert.equal(game.turn,client.team)
    assert.equal(game.teams[client.team].faction,client.taken.at(-1))
    assert.ok(!send('act',client,{seq,action:{type:'end'}}).error)
  }
  const seq=room.seq
  assert.ok(send('act',host,{seq,action:{type:'end'}}).error)
  for(const client of clients)send('sync',client)
  assert.equal(room.seq,seq+1)
  for(let i=0;i<35&&room.game.turn===SEA;i++){wait(200);send('sync',host)}
  assert.equal(room.game.turn,0)
  assert.equal(room.game.round,2)
  assert.equal(room.game.teams[SEA].stats.income,LEVELS[2].income)
  assert.ok(!send('leave',other).error)
  assert.ok(room.game.bots.includes(other.team))
  assert.equal(room.game.winner,null)
})

test('房主可用电脑补齐空席，离线超时接管且保留真实玩家的阵营与进度',()=>{
  const {rooms,send,host,join,wait}=lobby()
  const guest=join('kazimierz')
  const remaining=join('kazdel')
  send('leave',guest)
  const {game,seq}=send('launch',host)
  assert.deepEqual(game.bots,[1,3,4])
  assert.equal(game.teams[remaining.team].faction,'kazdel')
  assert.equal(new Set(game.teams.map(t=>t.faction)).size,5)
  assert.ok(!send('act',host,{seq,action:{type:'end'}}).error)
  const room=rooms.get(host.room)
  for(let i=0;i<50&&room.game.turn!==remaining.team;i++){wait(200);send('sync',host)}
  assert.equal(room.game.turn,remaining.team)
  for(let j=0;j<5;j++){wait(10000);send('sync',host)}
  assert.ok(room.game.bots.includes(remaining.team))
  assert.equal(room.game.winner,null)
  for(let i=0;i<80&&room.game.turn!==0;i++){wait(200);send('sync',host)}
  assert.equal(room.game.turn,0)
  assert.equal(room.game.round,2)
  send('leave',host)
  assert.equal(rooms.size,0)
})
