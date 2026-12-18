import test from 'node:test'
import assert from 'node:assert/strict'
import {webcrypto} from 'node:crypto'
import {FACTIONS} from '../src/roster.js'

// Separate client modules stand in for tabs. Only the room store is shared.
test('local practice starts at four tabs and restores a private seat on reload',async t=>{
  function browserAPI(name,value){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{
      if(old)Object.defineProperty(globalThis,name,old)
      else delete globalThis[name]
    })
  }
  const store=new Map(),sessions=Array.from({length:4},()=>new Map())
  let tab=0
  browserAPI('location',{protocol:'file:'})
  browserAPI('crypto',webcrypto)
  browserAPI('navigator',{locks:{request:(_,fn)=>fn()}})
  browserAPI('localStorage',{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)})
  browserAPI('sessionStorage',{getItem:k=>sessions[tab].get(k),setItem:(k,v)=>sessions[tab].set(k,v)})
  const clients=[]
  const sync=async action=>{
    let result
    await clients[tab].receive((game,notice,room)=>{result={game,room}},action)
    return result
  }
  let room
  const selection=[3,0,4,2].map(i=>FACTIONS[i])
  const cardsFor=f=>[...f.units,...f.spells,f.spells[0]]
  for(tab=0;tab<4;tab++){
    const c=await import('../src/client.js?practice='+tab)
    clients.push(c)
    assert.ok(c.localOnly)
    const faction=selection[tab]
    const loadout={faction:faction.id,cards:cardsFor(faction),buildings:['mine','mortar','roller']}
    if(tab)assert.equal((await c.listRooms())[0].count,tab)
    await c.joinRoom(room,tab?'classic':'polar',loadout,tab?'1v1':'2v2')
    room=c.net.session.room
    assert.equal(c.net.session.mode,'2v2')
    assert.equal(c.net.session.team,tab)
    if(tab<3){
      const wait=await sync()
      assert.equal(wait.game,null)
      assert.deepEqual(wait.room,{mode:'2v2',count:tab+1,capacity:4})
    }
  }
  for(tab=0;tab<4;tab++){
    const {game}=await sync()
    assert.equal(game.turn,tab)
    assert.equal(game.map,'polar')
    assert.deepEqual(game.teams[tab].cards,cardsFor(selection[tab]))
    assert.deepEqual(game.teams[tab].buildings,['mine','mortar','roller'])
    assert.equal(game.teams[(tab+2)%4].hand,undefined)
    const result=await sync({type:'draw'})
    assert.equal(result.game.teams[tab].hand.length,5)
    if(tab===3){
      const session=clients[tab].net.session
      clients[tab]=await import('../src/client.js?reloaded')
      assert.deepEqual(clients[tab].net.session,session)
      assert.deepEqual((await sync()).game,result.game)
    }
    const end=await sync({type:'end'})
    assert.equal(end.game.turn,(tab+1)%4)
    await assert.rejects(sync({type:'draw'}),/回合/)
  }
  tab=3
  clients[3].leaveRoom()
  tab=1
  assert.equal((await sync()).game.winner,0)
})
