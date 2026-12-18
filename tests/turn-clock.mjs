import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {makeServer} from '../server.mjs'
import {handleRoom,removeExpired} from '../src/rooms.js'
import {applyAction} from '../src/rules.js'

function match(mode='1v1',timed=true){
  let time=0,id=0
  const rooms=new Map()
  const request=data=>handleRoom(rooms,data,time,()=>String(++id),()=>123,timed)
  const host=request({op:'create',mode,loadout:{faction:'ursus'}})
  const {room}=host
  const join=faction=>request({op:'join',room,loadout:{faction}})
  const players=[host,join('columbia')]
  if(mode==='2v2')players.push(join('kazdel'),join('kazimierz'))
  if(mode==='raid')request({...host,op:'launch'})
  const state=rooms.get(room)
  const sync=(i,fields={})=>request({...players[i],op:'sync',...fields})
  const act=(i,type,seq=state.seq)=>request({...players[i],op:'act',action:{type},seq})
  const at=ms=>{time=ms}
  const tick=ms=>{at(ms);removeExpired(rooms,ms)}
  return {players,state,request,at,tick,sync,act}
}

test('断线第 3000 毫秒由房间主动结算，旧指令、并发同步和重连不重复跳过',()=>{
  const {state,tick,sync,act}=match()
  const expected=structuredClone(state.game)
  const seq=state.seq
  assert.ok(applyAction(expected,{type:'end'}))
  tick(2999)
  assert.equal(sync(1).game.turn,0)
  tick(3000)
  assert.equal(state.seq,seq+1)
  assert.equal(state.game.turn,1)
  assert.equal(state.game.winner,null)
  assert.deepEqual(state.game.pieces,expected.pieces)
  assert.deepEqual(state.game.teams,expected.teams)
  assert.deepEqual(state.game.events,expected.events)
  assert.equal(state.lastSkip.reason,'offline')
  assert.equal(state.lastSkip.seat,0)
  assert.match(state.game.log.at(-1),/断线 3 秒/)
  assert.ok(act(0,'draw',seq).error)
  for(let i=0;i<4;i++){
    tick(3000)
    const snapshot=sync(i%2)
    assert.equal(snapshot.seq,seq+1)
    assert.equal(snapshot.remainingMs,10000)
    assert.equal(snapshot.game.turn,1)
    assert.equal(snapshot.lastSkip.seq,seq+1)
  }
  assert.equal(act(1,'end').game.turn,0)
  const resumed=sync(0).game.teams[0].hand.length
  assert.equal(act(0,'draw').game.teams[0].hand.length,resumed+1)
})

test('重新连上后只恢复心跳。对手或本人的同步和非法请求都不能刷新 10 秒操作时限',()=>{
  const {at,state,sync,act,request,players}=match()
  for(const ms of [2999,5200,7500,9999]){
    at(ms)
    assert.deepEqual(request({...players[0],op:'ping'}),{ok:true})
    assert.equal(sync(0).remainingMs,10000-ms)
    assert.equal(sync(1).game.turn,0)
    assert.ok(act(0,'draw',0).error)
    assert.ok(act(0,'invented').error)
    assert.ok(act(1,'draw').error)
  }
  const seq=state.seq
  at(10000)
  assert.ok(act(0,'draw').error)
  const after=sync(1)
  assert.equal(after.seq,seq+1)
  assert.equal(after.game.turn,1)
  assert.equal(after.lastSkip.reason,'idle')
  assert.equal(after.remainingMs,10000)
  assert.match(after.game.log.at(-1),/连续 10 秒无操作/)
  assert.equal(state.game.teams[0].hand.length,4)
})

test('合法行动从提交时重新计时，未变更的同步只带时钟和房间状态',()=>{
  const {at,tick,state,sync,act}=match()
  for(const ms of [2200,4600,7000,9400]){
    at(ms);sync(0);sync(1)
  }
  at(9999)
  const draw=act(0,'draw')
  assert.equal(draw.remainingMs,10000)
  assert.equal(draw.game.turn,0)
  for(const n of [1,2000,4100,6300,8200,9999]){
    at(9999+n)
    const response=sync(0,{delta:true,seq:draw.seq})
    assert.equal(response.remainingMs,10000-n)
    assert.equal(response.game,null)
    assert.equal(response.seq,draw.seq)
    sync(1)
  }
  tick(19999)
  assert.equal(state.game.turn,1)
  const next=sync(0,{delta:true,seq:draw.seq})
  assert.equal(next.game.turn,1)
  assert.equal(next.lastSkip.reason,'idle')
  assert.equal(next.game.teams[0].hand.length,5)
  assert.equal(next.game.teams[1].hand,undefined)
})

test('迟到的心跳不能抢救已超时的回合，2v2 只跳过当前席位，各席独立计时',()=>{
  const {at,tick,sync,state,act}=match('2v2')
  at(3000)
  const late=sync(0,{timed:false,remainingMs:99999,now:0})
  assert.equal(late.game.turn,1)
  assert.equal(late.lastSkip.seat,0)
  assert.equal(late.remainingMs,10000)
  tick(5999)
  assert.equal(state.game.turn,1)
  tick(6000)
  assert.equal(state.game.turn,2)
  assert.equal(state.lastSkip.seat,1)
  assert.equal(state.game.winner,null)
  assert.equal(act(2,'draw').game.turn,2)
  assert.equal(act(2,'end').game.turn,3)
  assert.equal(act(3,'end').game.round,2)
  assert.equal(state.game.turn,0)
})

test('合作房只给真人计时，空位和海嗣由服务端独立推进，无人轮询也能交回首席',()=>{
  const {tick,state,sync,act}=match('raid')
  tick(2500);sync(1)
  tick(3000)
  assert.equal(state.lastSkip.seat,0)
  assert.equal(state.game.turn,1)
  const bot=act(1,'end')
  assert.equal(bot.game.turn,2)
  assert.equal(bot.remainingMs,undefined)
  const skip=state.lastSkip
  for(let n=1;n<=180&&state.game.turn!==0;n++)tick(3000+n*200)
  assert.equal(state.game.turn,0)
  assert.equal(state.game.round,2)
  assert.equal(state.lastSkip,skip)
  assert.equal(sync(0).remainingMs,10000)
})

test('等待、结束和本机多标签练习不走联机回合计时',()=>{
  const {request,players,state,tick,sync}=match()
  const waiting=request({op:'create'})
  tick(2000)
  assert.equal(request({...waiting,op:'sync'}).remainingMs,undefined)
  request({...players[1],op:'leave'})
  const seq=state.seq
  tick(22000)
  assert.equal(state.seq,seq)
  assert.equal(state.game.winner,0)
  assert.equal(sync(0).remainingMs,undefined)
  const tabs=match('1v1',false)
  tabs.tick(20000)
  assert.equal(tabs.sync(1).remainingMs,undefined)
  assert.equal(tabs.state.game.turn,0)
})

test('HTTP 服务定时器无需客户端催动，后续并发请求看到同一跳过结果',async t=>{
  let now=0
  const server=makeServer({now:()=>now})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const url='http://127.0.0.1:'+server.address().port
  assert.deepEqual(await (await fetch(url+'/healthz')).json(),{ok:true})
  const send=async data=>(await fetch(url+'/drift-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).json()
  const a=await send({op:'create'}),b=await send({op:'join',room:a.room})
  // If the interval did not run, a single late poll at 6s would skip only
  // one player. The two ticks advance a full round before either client asks.
  now=3000
  await wait(260)
  now=6000
  const [one,two,old]=await Promise.all([
    send({...a,op:'sync'}),send({...b,op:'sync'}),send({...a,op:'act',action:{type:'draw'},seq:1})
  ])
  assert.ok(old.error)
  assert.equal(one.seq,3)
  assert.equal(two.seq,3)
  assert.equal(one.game.round,2)
  assert.equal(two.game.turn,0)
  assert.equal(one.lastSkip.seat,1)
  assert.equal(one.game.log.filter(l=>l.includes('已跳过回合')).length,2)
})
