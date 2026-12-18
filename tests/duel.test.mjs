import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {makeServer} from '../server.mjs'
import {actions} from '../src/rules.js'
import {FACTIONS} from '../src/roster.js'

async function serverFor(t) {
  let time=1000
  const server=makeServer({now:()=>time,origin:'https://client.example'})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const base='http://127.0.0.1:'+server.address().port
  const url=base+'/drift-api'
  const post=async (op,data={})=>{
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...data})})
    assert.equal(response.status,200)
    return response.json()
  }
  return {base,url,post,tick:n=>{time+=n}}
}
const newPair=async post=>{
  const host=await post('create',{map:'polar'})
  const guest=await post('join',{room:host.room})
  return [host,guest]
}

function publicState(snapshot){
  const {game}=snapshot
  return {...snapshot,game:{...game,teams:game.teams.map(({faction,stats})=>({faction,stats}))}}
}

function expectPrivate(snapshot,seat){
  for(const [i,team] of snapshot.game.teams.entries()){
    if(i===seat)assert.ok(team.cards&&team.deck&&team.hand&&team.discard&&team.buildings)
    else assert.deepEqual(Object.keys(team).sort(),['faction','stats'])
  }
}

test('lobby honors each selected faction, sanitizes foreign cards and enforces turns',async t=>{
  const {post}=await serverFor(t)
  assert.deepEqual(await post('list'),{rooms:[]})
  const units=FACTIONS.find(f=>f.id==='columbia').units
  const cards=[...units,...units.slice(2,11)]
  const enemy=FACTIONS.find(f=>f.id==='seaborn')
  const host=await post('create',{map:'thunder',loadout:{faction:'columbia',cards,buildings:['mine','mortar']}})
  assert.equal(host.team,0)
  const info={mode:'1v1',count:1,capacity:2}
  assert.deepEqual(await post('list'),{rooms:[{id:host.room,map:'thunder',...info}]})
  assert.deepEqual(await post('sync',host),{game:null,seq:0,offline:false,...info})
  const guest=await post('join',{room:host.room,loadout:{faction:enemy.id,cards:['missing',...cards,...Array(8).fill(enemy.units[10])]}})
  assert.equal(guest.team,1)
  assert.notEqual(host.token,guest.token)
  assert.ok((await post('join',{room:host.room})).error)
  assert.deepEqual(await post('list'),{rooms:[]})
  const start=await post('sync',host)
  const theirs=await post('sync',guest)
  expectPrivate(start,0)
  expectPrivate(theirs,1)
  assert.deepEqual(publicState(start),publicState(theirs))
  const {game,seq}=start
  assert.equal(game.map,'thunder')
  assert.equal(game.mode,'1v1')
  assert.deepEqual(game.teams.map(t=>t.faction),['columbia','seaborn'])
  assert.deepEqual(game.teams[0].cards,cards)
  assert.deepEqual(game.teams[0].buildings,['mine','mortar','turret'])
  assert.equal(theirs.game.teams[1].cards[0],enemy.units[10])
  assert.equal(theirs.game.teams[1].cards.length,24)
  assert.equal(theirs.game.teams[1].cards.filter(id=>id===enemy.units[10]).length,3)
  assert.ok(theirs.game.teams[1].cards.every(id=>id.startsWith('seaborn_')))
  const end={seq,action:{type:'end'}}
  assert.ok((await post('act',{...guest,...end,team:0})).error)
  assert.ok((await post('act',{...host,seq,action:{type:'move',id:2,c:0,r:0}})).error)
  assert.ok((await post('sync',{room:host.room,token:'invalid'})).expired)
  assert.deepEqual(await post('sync',host),start)
  const [a,b]=await Promise.all([post('act',{...host,...end}),post('act',{...host,...end})])
  assert.equal(Number(!!a.error)+Number(!!b.error),1)
  const current=await post('sync',guest)
  assert.equal(current.seq,seq+1)
  assert.equal(current.game.turn,1)
  assert.ok((await post('act',{...guest,...end})).error)
  const move=actions(current.game).find(x=>x.type==='move')
  const result=await post('act',{...guest,seq:current.seq,action:move})
  assert.equal(result.game.pieces.find(p=>p.id===move.id).c,move.c)
  assert.deepEqual(publicState(result),publicState(await post('sync',host)))
})

test('the server enforces deployment rest and a ten-round cooldown after delayed construction',async t=>{
  const {post}=await serverFor(t)
  const host=await post('create',{map:'classic',loadout:{cards:FACTIONS[0].units.slice(0,8)}})
  const guest=await post('join',{room:host.room})
  let sync=await post('sync',host)
  const act=action=>post('act',{...(sync.game.turn?guest:host),seq:sync.seq,action})
  const build=actions({...sync.game,round:10}).find(a=>a.type==='build')
  assert.ok(build)
  assert.ok((await act(build)).error)
  const play=actions(sync.game).find(a=>a.type==='play')
  assert.ok(play)
  sync=await act(play)
  const unit=sync.game.pieces.at(-1)
  const ready=structuredClone(sync.game)
  ready.round++
  ready.pieces.at(-1).moved=ready.pieces.at(-1).acted=false
  const move=actions(ready).find(a=>a.id===unit.id && a.type==='move')
  assert.ok(move)
  assert.ok((await act(move)).error)
  assert.deepEqual(publicState(await post('sync',guest)),publicState(sync))
  sync=await act({type:'end'})
  sync=await act({type:'end'})
  sync=await act(move)
  assert.equal(sync.game.pieces.at(-1).c,move.c)
  while(sync.game.round<13) sync=await act({type:'end'})
  sync=await post('sync',host)
  const choices=actions(sync.game).filter(a=>a.type==='build')
  const second=choices.find(a=>a.c!==choices[0].c)
  assert.ok(second)
  sync=await act(choices[0])
  assert.equal(sync.game.teams[0].lastBuildRound,13)
  assert.ok((await act(second)).error)
  assert.deepEqual(publicState(await post('sync',guest)),publicState(sync))
  while(sync.game.round<22)sync=await act({type:'end'})
  assert.ok((await act(second)).error)
  sync=await act({type:'end'})
  sync=await act({type:'end'})
  assert.equal(sync.game.round,23)
  sync=await post('sync',host)
  assert.ok(actions(sync.game).some(a=>a.type==='build'))
})

const selections=['seaborn','kazimierz','seaborn','columbia'].map((faction,seat)=>{
  const f=FACTIONS.find(f=>f.id===faction)
  const pool=[...f.units.slice(seat,seat+9),...f.spells.slice(seat,seat+3)]
  return {faction,cards:[...pool,...pool],buildings:['mine','mortar','charger']}
})
async function fourSeats(post){
  const seats=[await post('create',{map:'polar',mode:'2v2',loadout:selections[0]})]
  const room=seats[0].room
  for(let i=1;i<4;i++){
    const status={mode:'2v2',count:i,capacity:4}
    assert.deepEqual(await post('list'),{rooms:[{id:room,map:'polar',...status}]})
    assert.deepEqual(await post('sync',seats[i-1]),{game:null,seq:0,offline:false,...status})
    assert.ok((await post('act',{...seats[0],action:{type:'end'},seq:0})).error)
    const guest=await post('join',{room,mode:'1v1',loadout:selections[i]})
    assert.equal(guest.team,i)
    seats.push(guest)
  }
  assert.equal(new Set(seats.map(s=>s.token)).size,4)
  assert.deepEqual(await post('list'),{rooms:[]})
  assert.ok((await post('join',{room})).error)
  return seats
}

test('2v2 uses four private loadouts, including different decks from the same faction',async t=>{
  const {post}=await serverFor(t)
  const seats=await fourSeats(post)
  const current=await Promise.all(seats.map(seat=>post('sync',seat)))
  const {game}=current[0]
  assert.equal(game.mode,'2v2')
  assert.deepEqual(game.seats,[0,1,2,3])
  let seq=current[0].seq
  for(const [i,snapshot] of current.entries()){
    expectPrivate(snapshot,i)
    assert.deepEqual(publicState(snapshot),publicState(current[0]))
    const mine=snapshot.game.teams[i],loadout=selections[i]
    assert.equal(mine.faction,loadout.faction)
    assert.deepEqual(mine.cards,loadout.cards)
    assert.deepEqual(mine.buildings,loadout.buildings)
    assert.ok(mine.hand.every(card=>mine.cards.includes(card)))
    assert.equal(game.pieces.find(p=>p.seat===i).spec,loadout.faction+'_base')
    const partner=seats[(i+2)%4]
    assert.ok((await post('act',{...partner,team:i,seq,action:{type:'draw'}})).error)
    const me=await post('sync',seats[i])
    assert.equal(me.game.turn,i)
    assert.deepEqual(me.game.teams[i],mine)
    const after=await post('act',{...seats[i],seq,action:{type:'draw'}})
    assert.equal(after.game.teams[i].gold,mine.gold-30)
    assert.equal(after.game.teams[i].hand.length,5)
    const resumed=await post('sync',seats[i])
    assert.deepEqual(resumed,after)
    const next=await post('act',{...seats[i],seq:after.seq,action:{type:'end'}})
    assert.equal(next.game.turn,(i+1)%4)
    seq=next.seq
  }
  assert.ok((await post('leave',seats[2])).ok)
  assert.equal((await post('sync',seats[0])).game.winner,1)
  assert.ok((await post('sync',seats[2])).expired)
})

test('2v2 waiting guests can be replaced without changing existing seats',async t=>{
  const {post,tick}=await serverFor(t)
  const host=await post('create',{mode:'2v2'})
  const room=host.room
  const first=await post('join',{room})
  const second=await post('join',{room})
  await post('leave',first)
  assert.ok((await post('sync',first)).expired)
  assert.equal((await post('sync',second)).count,2)
  const replacement=await post('join',{room})
  assert.equal(replacement.team,1)
  tick(44000)
  await post('sync',host)
  await post('sync',second)
  tick(1000)
  assert.ok((await post('sync',replacement)).expired)
  assert.equal((await post('sync',host)).count,2)
  await post('leave',host)
  assert.ok((await post('sync',second)).expired)
  assert.deepEqual(await post('list'),{rooms:[]})
})

test('2v2 timeout on the fourth seat forfeits its side, not its seat index',async t=>{
  const {post,tick}=await serverFor(t)
  const seats=await fourSeats(post)
  tick(44999)
  for(const seat of seats.slice(0,3))assert.equal((await post('sync',seat)).offline,true)
  tick(1)
  const result=await post('sync',seats[2])
  assert.equal(result.game.winner,0)
  assert.ok((await post('sync',seats[3])).expired)
  assert.equal(result.offline,false)
})

test('full-state poll permits a 44.9s resume, then forfeits an expired seat at 45s',async t=>{
  const {post,tick}=await serverFor(t)
  const [a,b]=await newPair(post)
  for(let n=0;n<10;n++) {
    tick(100)
    assert.equal((await post('sync',a)).game.turn,0)
  }
  tick(43900)
  assert.equal((await post('sync',a)).offline,true)
  assert.equal((await post('sync',b)).offline,false)
  tick(44900)
  assert.equal((await post('sync',a)).offline,true)
  tick(100)
  const outcome=await post('sync',a)
  assert.equal(outcome.game.winner,0)
  assert.equal((await post('sync',b)).expired,true)
  assert.ok((await post('act',{...a,seq:outcome.seq,action:{type:'end'}})).error)
  await post('leave',a)
  assert.ok((await post('sync',a)).expired)
})

test('leaving a waiting room removes it, leaving a match awards the remaining seat',async t=>{
  const {post,tick}=await serverFor(t)
  const waiting=await post('create')
  assert.ok((await post('leave',waiting)).ok)
  assert.deepEqual(await post('list'),{rooms:[]})
  const [a,b]=await newPair(post)
  assert.ok((await post('leave',a)).ok)
  assert.equal((await post('sync',b)).game.winner,1)
  const abandoned=await post('create')
  tick(46000)
  assert.ok((await post('join',{room:abandoned.room})).expired)
  assert.ok((await post('sync',b)).expired)
})

test('static hosting allows only build outputs. Origin, method and JSON checks cover API requests',async t=>{
  const {base,url}=await serverFor(t)
  const response=await fetch(base)
  if(response.ok) {
    assert.match(response.headers.get('content-type'),/text\/html/)
    const html=await response.text()
    const files=html.match(/drift-[a-f0-9]+\.(css|js)/g)
    assert.ok(files.length>=2)
    for(const name of files) assert.ok((await fetch(base+'/'+name)).ok)
  } else {
    assert.equal(response.status,404)
    assert.match((await response.json()).error,/npm run build/)
  }
  assert.equal((await fetch(base+'/server.mjs')).status,404)
  assert.equal((await fetch(url)).status,405)
  assert.equal((await fetch(url,{method:'POST',body:'bad'})).status,400)
  assert.equal((await fetch(url,{method:'POST',body:'x'.repeat(17000)})).status,413)
  assert.equal((await fetch(url,{method:'OPTIONS',headers:{Origin:'https://other.example'}})).status,403)
  const allowed=await fetch(url,{method:'OPTIONS',headers:{Origin:'https://client.example'}})
  assert.equal(allowed.status,204)
  assert.equal(allowed.headers.get('access-control-allow-origin'),'https://client.example')
})
