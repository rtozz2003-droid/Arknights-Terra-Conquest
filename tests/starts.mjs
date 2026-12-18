import test from 'node:test'
import assert from 'node:assert/strict'
import {MAPS,createGame,dist,income,neighbors,rotateTile,actions,applyAction} from '../src/rules.js'
import {tileAt} from '../src/rules/hex.js'
import {context} from '../src/rules/combat.js'
import {schedule} from '../src/rules/economy.js'
import {eastStart,candidateStarts} from '../src/rules/starts.js'
import {LANDINGS,HEART,NESTS,SEA} from '../src/raid.js'
import {data,pack,unpack} from '../src/persist.js'
import {handleRoom} from '../src/rooms.js'

const modes=['1v1','1v2','2v2']
const xy=({c,r})=>({c,r})
const key=p=>p.c+','+p.r
const factions=['columbia','kazimierz','ursus','kazdel']
const teams=factions.map(faction=>({faction}))

for(const mode of modes)test(mode+' · 六张地图的所有席位均能随机换边、换矿，且保留开局经济和展开空间',()=>{
  for(const {id:map,cols} of MAPS){
    const records=new Map()
    for(let seed=0;seed<128;seed++){
      const s=createGame({mode,map,seed})
      const tag=map+' / '+seed
      assert.deepEqual(s.pieces.map(p=>p.seat),s.seats,tag)
      assert.equal(s.turn,0)
      assert.equal(s.beacon,null,tag)
      s.round=3
      schedule(context(s))
      assert.equal(s.beacon.round,5,tag)
      assert.equal(new Set(s.pieces.map(key)).size,s.seats.length)
      for(const p of s.pieces){
        assert.deepEqual(s.starts[p.seat],xy(p))
        const t=tileAt(s,p)
        assert.ok(t&&!t.rock&&!t.hazard&&!t.river&&t.mine===1&&t.stock>0,tag)
        assert.ok(neighbors(s,t).filter(q=>!q.rock).length>=4,tag)
        assert.equal(income(s,p.seat),mode==='1v2'&&p.team===1?20:26,tag)
        assert.ok(dist(p,s.beacon)>=2,tag)
        for(const q of s.pieces)if(p!==q){
          assert.equal(eastStart(s,p.seat)===eastStart(s,q.seat),p.team===q.team,tag)
          assert.ok(dist(p,q)>=(p.team===q.team?3:4),tag)
        }
        if(mode!=='1v2')assert.ok(s.pieces.some(q=>q.team!==p.team&&!dist(q,rotateTile(s,p))),tag)
        if(!records.has(p.seat))records.set(p.seat,[new Set(),new Set()])
        records.get(p.seat)[Number(p.c>cols/2)].add(key(p))
      }
      if(map==='classic')assert.deepEqual(xy(s.beacon),{c:5,r:4},tag)
    }
    for(const [seat,banks] of records)for(const bank of banks)assert.ok(bank.size>=2,map+' / P'+(seat+1))
    const actual=new Set([...records.values()].flat().flatMap(group=>[...group]))
    assert.deepEqual(new Set(candidateStarts(createGame({map,mode,seed:0})).map(key)),actual)
  }
})

test('海嗣围剿 · 四个登陆点全部 24 种分配均可出现，联军阵营与海嗣据点不变',()=>{
  const permutations=new Set()
  for(let seed=0;seed<256;seed++){
    const s=createGame({mode:'raid',difficulty:1+seed%4,seed,teams})
    const allies=s.pieces.filter(p=>p.seat!==SEA)
    assert.deepEqual(s.teams.slice(0,4).map(t=>t.faction),factions)
    assert.deepEqual(allies.map(key).sort(),LANDINGS.map(key).sort())
    for(const p of allies)assert.deepEqual(xy(p),s.starts[p.seat])
    assert.deepEqual(xy(s.pieces.find(p=>p.fort==='heart')),HEART)
    assert.deepEqual(s.pieces.filter(p=>p.fort==='bishop').map(xy),NESTS)
    permutations.add(allies.map(key).join('/'))
  }
  assert.equal(permutations.size,24)
})

test('开局抽签与编队和抽牌独立，重新开始优先换位，移动与读档不重抽',()=>{
  for(const mode of [...modes,'raid']){
    const args={mode,seed:12345}
    const s=createGame(args),starts=structuredClone(s.starts)
    assert.deepEqual(createGame({...args,teams}).starts,starts)
    const restart=createGame({...args,previousStart:starts[0]})
    assert.notDeepEqual(restart.starts[0],starts[0])
    assert.deepEqual(restart.teams,s.teams)
    assert.ok(applyAction(s,actions(s).find(a=>a.type==='move'&&a.id===s.pieces[0].id)))
    assert.notDeepEqual(xy(s.pieces[0]),starts[0])
    assert.deepEqual(s.starts,starts)
    const saved=unpack(pack({...data,save:s})).save
    assert.deepEqual(saved.starts,starts)
    assert.deepEqual(xy(saved.pieces[0]),xy(s.pieces[0]))
    delete saved.starts
    for(const seat of saved.seats)assert.equal(eastStart(saved,seat),seat%2===1)
  }
})

test('编辑地图 · 一方矿位变成危险区、河道或富矿时排除整对，仍能随机换边',()=>{
  const t={c:7,r:5}
  for(const change of [{hazard:true},{river:true},{mine:3}]){
    const sides=new Set()
    for(let seed=0;seed<48;seed++){
      const s=createGame({seed,tiles:[{...t,...change}]})
      assert.ok(s.pieces.every(p=>p.r===4))
      assert.deepEqual(new Set(candidateStarts(s).map(key)),new Set(['1,4','9,4']))
      sides.add(s.pieces[0].c)
    }
    assert.deepEqual(sides,new Set([1,9]))
  }
})

test('联机 · 房间只抽签一次，所有客户端接收相同位置，行动与重连不改变出生点',()=>{
  for(const mode of ['1v1','2v2','raid']){
    const rooms=new Map()
    let n=0,rolls=0
    const send=(op,params)=>handleRoom(rooms,{op,...params},100,()=>String(++n),()=>{rolls++;return 12345})
    const host=send('create',{mode,loadout:teams[0]})
    const clients=[host]
    for(let i=1;i<host.capacity;i++)clients.push(send('join',{room:host.room,loadout:teams[i]}))
    const expected=createGame({seed:12345,mode,teams}).starts
    const {seq}=send('sync',host)
    for(const c of clients)assert.deepEqual(send('sync',c).game.starts,expected)
    assert.ok(send('act',{...host,seq,action:{type:'end'}}).game)
    for(const c of clients){
      const {game}=send('sync',{room:c.room,token:c.token})
      assert.equal(game.turn,1)
      assert.deepEqual(game.starts,expected)
      assert.equal(game.teams[c.team].faction,factions[c.team])
    }
    assert.equal(rolls,1)
  }
})
