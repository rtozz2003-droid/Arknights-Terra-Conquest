import {browserPath} from './browser.mjs'
// Run after the XMETA build. All requests, even the first page load, are
// intercepted inside isolated browser contexts. No account or server is used.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {toySlug} from '../src/xmeta.js'
import {toySDK as sdk} from '../src/toy-sdk.js'

const origin='https://www.bilibilitoy.com',root=origin+'/toy/'+toySlug+'/'
const endpoint='https://www.oxth.com:8443'
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css'}
const files=new Map()
for(const file of await readdir('.test-build/xmeta')){
  if(mime[file.split('.').pop()])files.set(root+file,await readFile('.test-build/xmeta/'+file))
}
assert.ok(files.has(root+'index.html'))
const rows=new Map(),errors=[],calls=[]
const cors={'access-control-allow-origin':origin,'access-control-allow-methods':'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers':'authorization, content-type','cache-control':'no-store'}

function mockApi(req,url,user){
  const method=req.method(),path=url.pathname
  calls.push([user.uid,method,path])
  if(path==='/api/oauth/token'){
    assert.equal(method,'POST')
    assert.ok(user.authorized&&!user.issued,'Missing consent or duplicate exchange')
    assert.deepEqual(req.postDataJSON(),{client_id:user.clientId,code:user.code,grant_type:'authorization_code'})
    user.issued=true
    return {access_token:user.token,expires_in:3600}
  }
  assert.ok(user.issued&&req.headers().authorization==='Bearer '+user.token,'Wrong user session')
  const match=/^\/api\/kv\/([a-z][a-z0-9_]{0,15})(\/list)?$/.exec(path)
  assert.ok(match,'Unrecognized API route '+path)
  const [,scope,list]=match
  const uid=url.searchParams.get('uid')??user.uid
  const key=scope+':'+uid
  const now=new Date().toISOString()
  for(const [id,row] of rows)if(row.expiresAt<=now)rows.delete(id)
  if(method==='GET'){
    const visible=row=>row.uid===user.uid||row.isPublic===true
    if(list){
      const items=[...rows.values()].filter(row=>row.scope===scope&&visible(row))
      const size=Number(url.searchParams.get('size')||100),page=Number(url.searchParams.get('page')||1)
      return {items:items.slice((page-1)*size,page*size),total:items.length}
    }
    const row=rows.get(key)
    return {data:row&&visible(row)?row:null}
  }
  assert.ok(method==='PUT'&&!list&&uid===user.uid,'Cross-user or unsupported mutation')
  const {ttl,extra,isPublic,openEdit}=req.postDataJSON()
  assert.ok(Number.isInteger(ttl)&&ttl>=1&&ttl<=2592000)
  assert.ok(Buffer.byteLength(JSON.stringify(extra))<=2048,'Oversized KV record')
  assert.deepEqual(openEdit,[])
  assert.ok(!req.postData().includes(user.token),'Session leaked into KV')
  const data={uid,scope,isPublic,openEdit,extra,createdAt:rows.get(key)?.createdAt??now,
    updatedAt:now,expiresAt:new Date(Date.now()+ttl*1000).toISOString()}
  rows.set(key,data)
  return {data}
}

const button=(p,key)=>p.locator('[data-action="'+key+'"]').last()
const click=(p,key)=>button(p,key).click()
async function client(uid,preloadSdk=false){
  const context=await browser.newContext({viewport:{width:1024,height:672},deviceScaleFactor:.5,serviceWorkers:'block'})
  const user={uid,code:'fixture-'+uid,token:'mock.'+Buffer.from(JSON.stringify({sub:uid})).toString('base64url')+'.fixture'}
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),file=url.origin+url.pathname
    try{
      if(req.method()==='GET'&&files.has(file))return await route.fulfill({
        contentType:mime[file.split('.').pop()],body:files.get(file)
      })
      if(req.method()==='GET'&&file===sdk)return await route.fulfill({contentType:mime.js,body:'window.toy=window.fixtureToy'})
      if(url.origin!==endpoint)throw Error('Unexpected request '+req.method()+' '+file)
      if(req.method()==='OPTIONS')return await route.fulfill({status:204,headers:cors})
      const result=mockApi(req,url,user)
      return await route.fulfill({headers:cors,json:result})
    }catch(e){
      errors.push(e.message)
      await route.abort().catch(()=>{})
    }
  })
  await context.routeWebSocket('**/*',socket=>{errors.push('Unexpected socket');socket.close()})
  const p=await context.newPage()
  p.setDefaultTimeout(35000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('worker',()=>errors.push('Unexpected worker'))
  await p.addInitScript(preload=>{
    window.navRequests=[]
    window.fixtureToy={navigate:async target=>{
      window.navRequests.push({target,active:navigator.userActivation.isActive,request:JSON.parse(localStorage.getItem('xmeta:req'))})
    }}
    if(preload)window.toy=window.fixtureToy
  },preloadSdk)
  await p.goto(root+'index.html')
  await button(p,'online').waitFor()
  return {p,user}
}

async function login({p,user},faction,web){
  await click(p,'fac:'+faction)
  await click(p,'online')
  await button(p,'xmetaLogin').waitFor()
  assert.ok(!calls.some(([uid])=>uid===user.uid),'API call before player consent')
  await click(p,'xmetaLogin')
  const redirects=await p.evaluate(()=>window.navRequests)
  assert.equal(redirects.length,1)
  const {target,active,request}=redirects[0]
  assert.ok(active,'Navigation lost user activation')
  assert.equal(request.claimed,false)
  assert.equal(request.cid,'xmeta_test_only')
  assert.deepEqual(target,{type:'toy',id:'xmeta',extra:{cid:request.cid}})
  user.clientId=request.cid
  user.authorized=true
  if(web)await p.goto(root+'index.html?code='+user.code)
  else await p.evaluate(response=>{
    localStorage.setItem('xmeta:code',JSON.stringify({...response,ts:Date.now(),expiresAt:Date.now()+60000}))
    window.dispatchEvent(new Event('focus'))
  },{clientId:user.clientId,returnSlug:toySlug,code:user.code,v:1})
  await button(p,'create').waitFor()
  assert.ok(user.issued)
  assert.ok(!new URL(p.url()).searchParams.has('code'))
  assert.equal(await p.evaluate(()=>localStorage.getItem('xmeta:code')),null)
}

const waitTurn=(p,ours,round)=>p.waitForFunction(({ours,round})=>{
  const end=document.querySelector('[data-action="end"]')
  return end&&end.disabled!==ours&&Number(document.querySelector('.round b')?.textContent)===round
},{ours,round},{polling:60})

// Do not wait for two animation frames of pointer stability during the
// timed turns. Slow software WebGL can otherwise miss a short turn entirely.
const endTurn=p=>button(p,'end').evaluate(el=>el.click())

const browser=await chromium.launch({
  executablePath:browserPath(),headless:true,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-timer-throttling',
    '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
})
try{
  const [a,b]=await Promise.all([client('9001'),client('9002',true)])
  const host=a.p,guest=b.p
  await Promise.all([login(a,'columbia',true),login(b,'seaborn',false)])
  assert.equal(a.user.clientId,b.user.clientId)
  assert.ok(await a.p.evaluate(()=>!localStorage.getItem('xmeta:req')))
  console.log('Two isolated XMETA sessions, web and app callbacks OK')
  await click(host,'create')
  await host.locator('#roomCount').waitFor()
  await click(guest,'online')
  await click(guest,'join:0')
  await Promise.all([waitTurn(host,true,1),waitTurn(guest,false,1)])
  await Promise.all([[host,'哥伦比亚'],[guest,'海嗣']].map(async ([p,name])=>{
    const view=await p.evaluate(()=>[
      document.querySelector('.side.blue strong').textContent,
      document.querySelectorAll('.life.base').length
    ])
    assert.deepEqual(view,[name,2])
  }))
  console.log('Joined room with separate factions and opposing turns')
  await endTurn(host)
  await Promise.all([waitTurn(host,false,1),waitTurn(guest,true,1)])
  await endTurn(guest)
  await Promise.all([waitTurn(host,true,2),waitTurn(guest,false,2)])
  await click(guest,'pause')
  await click(guest,'home')
  await button(guest,'online').waitFor()
  await host.getByText('作战胜利').first().waitFor()
  await click(host,'home')
  await button(host,'online').waitFor()
  for(const {p,user} of [a,b]){
    assert.equal(await p.evaluate(token=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes(token)),user.token),false)
    assert.equal(calls.filter(([uid,,path])=>uid===user.uid&&path==='/api/oauth/token').length,1)
    assert.ok(calls.some(([uid,method])=>uid===user.uid&&method==='PUT'))
  }
  assert.deepEqual(errors,[])
  console.log('Round 2, guest resignation, host victory and both returns OK.',rows.size,'KV rows,',calls.length,'mock API calls')
}catch(e){
  console.error('Captured errors:',errors.slice(0,6),'Last API operations:',calls.slice(-8))
  for(const context of browser.contexts())for(const page of context.pages()){
    console.error((await page.locator('body').innerText({timeout:2000}).catch(()=>'')).slice(-280))
  }
  throw e
}finally{await browser.close()}
