// Launch the actual distributable in an empty directory, on an OS-assigned port.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,readFile,rmdir,unlink,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {unzipSync} from 'fflate'

const files=unzipSync(await readFile('terra-server.zip'))
assert.deepEqual(Object.keys(files).sort(),['Dockerfile','LICENSE','README.md','server.mjs'])
const dir=await mkdtemp(join(tmpdir(),'terra-server-'))
const entry=join(dir,'server.mjs')
await writeFile(entry,files['server.mjs'])
const origin='https://client.example'
const child=spawn(process.execPath,['server.mjs'],{
  cwd:dir,windowsHide:true,stdio:['ignore','pipe','inherit'],
  env:{...process.env,HOST:'127.0.0.1',PORT:'0',ALLOWED_ORIGIN:origin}
})
const exited=once(child,'exit')
try{
  const [line]=await Promise.race([once(child.stdout,'data',{signal:AbortSignal.timeout(12000)}),exited])
  const base=String(line).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(base,'启动失败 '+line)
  const api=base+'/drift-api'
  assert.deepEqual(await (await fetch(base+'/healthz')).json(),{ok:true})
  assert.equal((await fetch(api,{method:'OPTIONS',headers:{Origin:'https://other.example'}})).status,403)
  const preflight=await fetch(api,{method:'OPTIONS',headers:{Origin:origin}})
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('access-control-allow-origin'),origin)
  const post=async (op,data={})=>{
    const res=await fetch(api,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
      body:JSON.stringify({...data,op}),signal:AbortSignal.timeout(2500)})
    assert.equal(res.status,200)
    return res.json()
  }
  const a=await post('create',{mode:'1v1'})
  assert.equal((await post('list')).rooms[0].id,a.room)
  const beforeJoin=performance.now()
  const b=await post('join',{room:a.room})
  const opening=await post('sync',a)
  assert.equal(opening.game.turn,0)
  assert.equal(opening.game.teams[1].hand,undefined)
  assert.equal(opening.game.teams[0].hand.length,4)
  console.log('独立包启动、健康检查、跨域预检、建房和私有手牌验证通过')
  const untilChange=async (watch,seq)=>{
    const start=performance.now()
    while(performance.now()-start<15500){
      const update=await post('sync',{...watch,delta:true,seq})
      if(update.seq!==seq)return update
      assert.equal(update.game,null)
      await delay(200)
    }
    throw Error('房间未能按时切换行动席')
  }
  // A sends heartbeats without acting. B does not poll until its turn is lost.
  const idle=await untilChange(a,opening.seq)
  const idleElapsed=Math.round(performance.now()-beforeJoin)
  assert.equal(idle.lastSkip.reason,'idle')
  assert.equal(idle.game.turn,1)
  assert.equal(idle.seq,opening.seq+1)
  assert.ok(idleElapsed>=9999)
  console.log('真实心跳在线但无操作，'+idleElapsed+' ms 后收到自动跳过')
  const offline=await untilChange(a,idle.seq)
  const elapsed=Math.round(performance.now()-beforeJoin)
  assert.equal(offline.lastSkip.reason,'offline')
  assert.equal(offline.game.turn,0)
  assert.equal(offline.game.round,2)
  assert.equal(offline.seq,idle.seq+1)
  assert.ok(elapsed>=12999)
  console.log('另一席断线，约 '+(elapsed-idleElapsed)+' ms 后收到自动跳过')
  const stale=await post('act',{...b,seq:idle.seq,action:{type:'draw'}})
  assert.ok(stale.error)
  const resumed=await post('sync',b)
  assert.equal(resumed.seq,offline.seq)
  assert.equal(resumed.game.teams[0].hand,undefined)
  assert.equal(resumed.game.winner,null)
  assert.equal((await post('act',{...a,seq:offline.seq,action:{type:'end'}})).game.turn,1)
  console.log('重连、拒绝迟到指令和下一轮操作通过')
}finally{
  if(child.exitCode===null)child.kill()
  await exited
  await unlink(entry)
  await rmdir(dir)
}
