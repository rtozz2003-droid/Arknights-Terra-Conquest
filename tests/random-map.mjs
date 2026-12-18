import test from 'node:test'
import assert from 'node:assert/strict'
import {MAPS,createGame,makeTiles} from '../src/rules.js'
import {RAID_MAP} from '../src/raid.js'
import {handleRoom} from '../src/rooms.js'
import {data,pack,unpack} from '../src/persist.js'

test('随机地图仅抽常规战场，按实际地图和玩法应用编辑，存档不重抽',()=>{
  for(const mode of ['1v1','1v2','2v2']){
    const maps={}
    for(const m of MAPS){
      const t=makeTiles(m.id,mode).find(t=>!t.void&&!t.mine&&!t.rock)
      maps[m.id+'/'+mode]=[{c:t.c,r:t.r,rock:260}]
    }
    const seen=new Set()
    for(let seed=0;seed<60;seed++){
      const g=createGame({map:'random',mode,seed,maps})
      assert.ok(g.randomMap)
      assert.ok(MAPS.some(m=>m.id===g.map))
      if(seen.has(g.map))continue
      seen.add(g.map)
      const edits=maps[g.map+'/'+mode]
      assert.deepEqual(g.tiles,makeTiles(g.map,mode,edits))
      assert.notDeepEqual(g.tiles,makeTiles(g.map,mode))
      assert.deepEqual(g,createGame({map:'random',mode,seed,maps}))
      const restored=unpack(pack({...data,prefs:{...data.prefs,map:'random'},save:g}))
      assert.equal(restored.prefs.map,'random')
      assert.deepEqual(restored.save,g)
    }
    assert.equal(seen.size,MAPS.length)
  }
  const raid=createGame({map:'random',mode:'raid'})
  assert.equal(raid.map,RAID_MAP.id)
  assert.ok(!raid.randomMap)
})

test('房间创建时确定实际地图，列表、加入方、房主与重连共用同一份地形',()=>{
  for(const mode of ['1v1','2v2']){
    let token=0
    const rooms=new Map()
    const send=(op,fields)=>handleRoom(rooms,{op,...fields},1000,()=>String(++token),()=>42)
    const host=send('create',{mode,map:'random'})
    const [{map}]=send('list').rooms
    assert.ok(MAPS.some(m=>m.id===map))
    const clients=[host]
    while(clients.length<host.capacity){
      assert.equal(send('list').rooms[0].map,map)
      clients.push(send('join',{room:host.room,map:'random'}))
    }
    for(const member of [...clients,host]){
      const {game}=send('sync',member)
      assert.equal(game.map,map)
      assert.deepEqual(game.tiles,makeTiles(map,mode))
    }
  }
})
