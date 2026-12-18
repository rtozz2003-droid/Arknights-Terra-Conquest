import test from 'node:test'
import assert from 'node:assert/strict'
import {createXmeta,toySlug} from '../src/xmeta.js'
import {xmeta} from '../src/xmeta-client.js'
import {isToyHost,loadToy,toySDK} from '../src/toy-sdk.js'

const id='xmeta_test_only'
const jwt='test.'+Buffer.from(JSON.stringify({sub:'user_7'})).toString('base64url')+'.fixture'
const home='https://www.bilibilitoy.com/toy/'+toySlug+'/index.html'
const code='local-test'
const ok={access_token:jwt,expires_in:3600}
function setup(){
  let time=1000000
  const store=new Map(),navigations=[],calls=[],queued=[]
  const env={
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    location:{href:home},history:{state:null,replaceState:(_,title,url)=>{env.location.href=url}},
    toy:{navigate:target=>navigations.push(target)},
    async fetch(url,options){
      calls.push({url,...options})
      const [status,data]=queued.shift()||[200,url.endsWith('/token')?ok:{data:null}]
      return {ok:status===200,status,json:async()=>data}
    }
  }
  const client=createXmeta(id,env,()=>time)
  const advance=ms=>{time+=ms}
  const slot=(extra={})=>store.set('xmeta:code',JSON.stringify({clientId:id,returnSlug:toySlug,code,expiresAt:time+60000,ts:time,...extra}))
  async function signIn(){
    await client.begin()
    slot()
    assert.equal(await client.complete(),'user_7')
  }
  return {store,calls,queued,client,env,advance,navigations,slot,signIn}
}

test('未配置 XMETA 的源码不加载 SDK 或发起授权',async()=>{
  assert.equal(xmeta.configured,false)
  assert.equal(await xmeta.prepare(),false)
  assert.equal(await xmeta.complete(),undefined)
  assert.equal(xmeta.uid,undefined)
  xmeta.logout()
})

test('Toy 站点匹配域名边界，并发加载共用同一 SDK，失败后可重试',async t=>{
  for(const host of ['bilibili.com','www.bilibili.com','www.bilibilitoy.com'])assert.ok(isToyHost(host))
  for(const host of ['','notbilibili.com','bilibili.com.example'])assert.ok(!isToyHost(host))
  const scripts=[]
  globalThis.window={}
  globalThis.document={
    head:{append:tag=>scripts.push(tag)},
    createElement:()=>({remove(){this.removed=true}})
  }
  t.after(()=>{delete globalThis.window;delete globalThis.document})
  const first=loadToy(),other=loadToy()
  assert.equal(scripts.length,1)
  assert.equal(scripts[0].src,toySDK)
  scripts[0].onerror()
  assert.deepEqual(await Promise.all([first,other]),[undefined,undefined])
  assert.ok(scripts[0].removed)
  const retry=loadToy()
  assert.equal(scripts.length,2)
  window.toy={navigate(){}}
  scripts[1].onload()
  assert.equal(await retry,window.toy)
  assert.equal(await loadToy(),window.toy)
  assert.equal(scripts.length,2)
})

test('XMETA 设置不能使用作品路径，打开游戏及未请求的回跳均不出网',async()=>{
  assert.throws(()=>createXmeta(toySlug),{code:'invalid_client_id'})
  const {client,env,slot,calls}=setup()
  slot()
  env.location.href=home+'?code='+code
  assert.equal(await client.complete(),null)
  await assert.rejects(client.read('battle'),{code:'unauthorized'})
  assert.equal(calls.length,0)
})

test('XMETA 手势内跳转，Web 回跳只换一次，保留其他 URL 参数，令牌仅在内存中',async()=>{
  const {client,env,store,navigations,calls}=setup()
  const opening=client.begin()
  assert.deepEqual(navigations,[{type:'toy',id:'xmeta',extra:{cid:id}}])
  assert.equal(JSON.parse(store.get('xmeta:req')).cid,id)
  assert.throws(()=>client.begin(),{code:'busy'})
  await opening
  env.location.href=home+'?keep=1&code='+code+'#deck'
  const web=createXmeta(id,env,()=>1000010)
  assert.deepEqual(await Promise.all([web.complete(),web.complete()]),['user_7','user_7'])
  assert.equal(calls.length,1)
  assert.equal(calls[0].url,'https://www.oxth.com:8443/api/oauth/token')
  assert.deepEqual(JSON.parse(calls[0].body),{client_id:id,grant_type:'authorization_code',code})
  assert.equal(calls[0].headers.Authorization,undefined)
  assert.equal(env.location.href,home+'?keep=1#deck')
  assert.equal(store.size,0)
  assert.equal(client.uid,null)
  assert.equal(web.uid,'user_7')
  assert.equal(await web.complete(),null)
  web.logout()
  assert.equal(web.uid,null)
})

test('XMETA App 回跳不消费其他作品的记录、过期的 code 或错误的返回路径',async()=>{
  const {client,env,store,slot,calls}=setup()
  await client.begin()
  for(const invalid of [{clientId:'xmeta_other'},{returnSlug:'other'},{expiresAt:1},{ts:10}]){
    slot(invalid)
    assert.equal(await client.complete(),null)
    assert.ok(store.has('xmeta:code'))
  }
  slot()
  env.location.href='https://www.bilibili.com/toy/other/index.html'
  assert.equal(await client.complete(),null)
  assert.equal(calls.length,0)
  env.location.href=home
  assert.equal(await client.complete(),'user_7')
  assert.equal(store.size,0)
})

test('XMETA 未跳转时清除申请记录，退出后忽略晚到的授权结果',async()=>{
  const {client,env,store,slot}=setup()
  env.toy.navigate=async()=>{throw Error('blocked')}
  await assert.rejects(client.begin(),{code:'navigation_failed'})
  assert.equal(store.size,0)
  env.toy.navigate=()=>{}
  await client.begin()
  slot()
  const pending=client.complete()
  client.logout()
  await assert.rejects(pending,{code:'session_changed'})
  assert.equal(client.uid,null)
})

test('XMETA 失败的兑换保留可重试的授权，已失效的 code 会清除',async()=>{
  const {client,store,slot,queued}=setup()
  await client.begin()
  slot()
  queued.push([503,{}],[400,{error:{code:'code_expired'}}])
  await assert.rejects(client.complete(),{code:'http_503'})
  assert.ok(store.has('xmeta:code'))
  await assert.rejects(client.complete(),{code:'code_expired'})
  assert.equal(await client.complete(),null)
  assert.equal(store.size,0)
})

test('XMETA 读写采用固定服务地址，默认私有，禁止超长数据与任意路径',async()=>{
  const {client,signIn,queued,calls}=setup()
  await signIn()
  await assert.rejects(client.read('../other'),{code:'invalid_scope'})
  await assert.rejects(client.read('room','9&all=1'),{code:'invalid_uid'})
  await assert.rejects(client.put('room',{n:'棋'.repeat(700)}),{code:'row_too_large'})
  assert.equal(calls.length,1)
  const row={uid:'user_7',extra:{seq:5}}
  queued.push([200,{data:row}],[200,{data:row}],[200,{items:[row]}])
  assert.deepEqual(await client.put('room',{seq:5}),row)
  assert.deepEqual(JSON.parse(calls[1].body),{ttl:900,isPublic:false,openEdit:[],extra:{seq:5}})
  assert.deepEqual(await client.read('room','user_7'),row)
  assert.equal(calls[2].url,'https://www.oxth.com:8443/api/kv/room?uid=user_7')
  assert.deepEqual(await client.list('room'),[row])
  for(const req of calls.slice(1)){
    assert.equal(req.headers.Authorization,'Bearer '+jwt)
    assert.equal(req.credentials,'omit')
    assert.equal(req.redirect,'error')
    assert.equal(req.referrerPolicy,'no-referrer')
  }
})

test('XMETA 429 按秒退避，读写配额分开，过期和 401 都不重发操作',async()=>{
  const {client,signIn,queued,calls,advance}=setup()
  await signIn()
  queued.push([429,{error:{code:'rate_limited',detail:{retryAfter:6}}}])
  await assert.rejects(client.read('room'),{code:'rate_limited',retryAfter:6})
  advance(5100)
  await assert.rejects(client.read('room'),{code:'rate_limited',retryAfter:1})
  assert.equal(calls.length,2)
  await client.put('room',{seq:1})
  advance(900)
  await client.read('room')
  queued.push([401,{error:{code:'unauthorized'}}])
  await assert.rejects(client.put('room',{seq:2}),{code:'unauthorized'})
  assert.equal(client.uid,null)
  assert.equal(calls.length,5)
  await signIn()
  advance(3600000)
  await assert.rejects(client.read('room'),{code:'unauthorized'})
  assert.equal(calls.length,6)
})

test('XMETA 每分钟单条读请求最多 60 次，结束后才重新放行',async()=>{
  const {client,signIn,advance,calls}=setup()
  await signIn()
  for(let i=0;i<60;i++)await client.read('room')
  await assert.rejects(client.read('room'),{code:'rate_limited',retryAfter:60})
  assert.equal(calls.length,61)
  advance(60000)
  await client.read('room')
  assert.equal(calls.length,62)
})
