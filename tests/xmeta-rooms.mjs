import {browserPath} from '../tools/browser.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createRoomTransport} from '../src/xmeta-rooms.js'
import {RAID_MAP} from '../src/raid.js'
const base={uid:'host',extra:{id:'good',mode:'1v1',map:'classic',count:1,pub:'A'.repeat(87)+'='}}
test('XMETA 大厅只展示标准地图和有效席位，忽略外部容量和任意文本',async()=>{
  const raid={...base.extra,id:'raid',mode:'raid',map:RAID_MAP.id,difficulty:1,taken:['kazdel']}
  const rows=[{...base.extra,capacity:99,html:'<script>'},raid,
    {...raid,id:'wrong',difficulty:8},{...raid,id:'other',taken:['<svg>']},
    {...base.extra,id:'<script>'},{...base.extra,id:'map',map:'bad'},
    {...base.extra,id:'full',count:2},{...base.extra,id:'x',mode:'unknown'}]
  const trans=createRoomTransport({uid:'guest',list:async()=>rows.map((extra,i)=>({uid:'agent'+i,extra}))})
  assert.deepEqual((await trans.request('list')).rooms,[
    {id:'good',mode:'1v1',map:'classic',count:1,capacity:2},
    {id:'raid',mode:'raid',map:RAID_MAP.id,difficulty:1,taken:['kazdel'],count:1,capacity:4}])
  assert.equal((await trans.request('sync')).expired,true)
})

// Opt-in integration test: node tests/xmeta-rooms.mjs --browser
if(process.argv.includes('--browser'))test('Chrome 跨页面直连不向 KV 写入牌组或身份凭证',async()=>{
  const {build}=await import('esbuild'),{chromium}=await import('playwright-core')
  const code=(await build({entryPoints:['src/xmeta-rooms.js'],bundle:true,format:'iife',
    globalName:'Transport',write:false})).outputFiles[0].text
  const browser=await chromium.launch({executablePath:browserPath(),
    headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  const db=new Map()
  async function seat(uid){
    const p=await browser.newPage()
    p.on('pageerror',e=>console.error(e))
    await p.exposeFunction('kv',(method,scope,key,extra)=>{
      const list=db.get(scope)||new Map()
      if(method==='list')return [...list.values()]
      if(method==='put'){
        assert.ok(Buffer.byteLength(JSON.stringify(extra))<=2048)
        list.set(uid,{uid,extra})
        db.set(scope,list)
      }
      return list.get(key)||null
    })
    await p.route('**/*',r=>r.fulfill({body:'<html></html>',contentType:'text/html'}))
    await p.goto('https://example.test/')
    await p.addScriptTag({content:code})
    await p.evaluate(uid=>{
      window.service=Transport.createRoomTransport({uid,list:scope=>kv('list',scope),
        put:(scope,extra)=>kv('put',scope,uid,extra),read:(scope,key)=>kv('read',scope,key)})
    },uid)
    return (op,fields={})=>p.evaluate(args=>service.request(...args),[op,fields])
  }
  try{
    const pages=await Promise.all(['A','B','C','D'].map(seat))
    for(const [mode,count] of [['1v1',2],['2v2',4],['raid',2]]){
      const [host,...others]=pages
      const a=await host('create',{mode,map:'classic',loadout:{faction:'kazdel'}})
      assert.ok(a.token,JSON.stringify(a))
      const guests=await Promise.all(others.slice(0,count-1).map(async(send,i)=>{
        const {rooms}=await send('list')
        assert.equal(rooms[0].id,a.room)
        return send('join',{room:a.room,loadout:{faction:['ursus','columbia','kazimierz'][i]}})
      }))
      for(const result of guests)assert.ok(result.token,JSON.stringify(result))
      if(mode==='raid')await host('launch',a)
      const one=guests.findIndex(q=>q.team===1),b=guests[one],guest=others[one]
      const initial=await guest('sync',b)
      assert.ok(initial.game,JSON.stringify(initial))
      assert.ok(initial.game.teams[1].hand)
      assert.equal(initial.game.teams[0].hand,undefined)
      const turn=await host('act',{...a,seq:initial.seq,action:{type:'end'}})
      assert.equal(turn.game.turn,1)
      const next=await guest('act',{...a,seq:turn.seq,action:{type:'end'}})
      assert.equal(next.seq,turn.seq+1)
      assert.ok(next.game.teams[1].hand)
      assert.equal(next.game.teams[0].hand,undefined)
      const stored=JSON.stringify([...db.values()].map(d=>[...d.values()]))
      assert.doesNotMatch(stored,/token|hand|loadout|cards|deck|candidate:/)
      for(const user of [a,...guests])assert.ok(!stored.includes(user.token))
      await Promise.all(guests.map((g,i)=>others[i]('leave',g)))
      await host('leave',a)
      console.log(mode,'OK')
    }
  }finally{await browser.close()}
})
