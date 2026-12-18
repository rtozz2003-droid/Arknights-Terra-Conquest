import {browserPath} from '../tools/browser.mjs'
// Test the actual files handed to TOY. Intercept all routes before navigation.
import {readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright-core'
import {toySDK} from '../src/toy-sdk.js'
const slug='exampleToy'
const files=unzipSync(await readFile('terra-solo.zip'))
const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript; charset=utf-8'}
assert.ok(files['index.html'])
assert.equal(Object.keys(files).length,3)
for(const [file,bytes] of Object.entries(files)){
  assert.match(file,/^(?:index\.html|drift-[0-9a-f]{10}\.(?:js|css))$/)
  const data=Buffer.from(bytes)
  assert.ok(data.equals(await readFile('dist-solo/'+file)),'Unexpected change to '+file)
  assert.doesNotMatch(data.toString().replace(toySDK,''),/drift-api|心跳|联机|房主|toy-sdk|current-room|heartbeat|sessionStorage|raidHost|raidJoin|\bxmeta\b|ignored\.invalid|\bfetch\s*\(|XMLHttpRequest|sendBeacon|\bWebSocket\b|new Worker\b|退出并认输/i)
}

const browser=await chromium.launch({
  executablePath:browserPath(),
  headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-timer-throttling']
})
const bad=[]
const button=(page,key)=>page.locator('[data-action="'+key+'"]').last()
const click=(page,key)=>button(page,key).click()
const state=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('originium_drift_v1')).save)
const waitTurn=(page,n)=>page.waitForFunction(round=>{
  const end=document.querySelector('[data-action="end"]')
  return end&&!end.disabled&&Number(document.querySelector('.round b').textContent)===round
},n)
async function checkUI(page){
  assert.equal(await page.locator('[data-action="online"],[data-action="raidHost"],[data-action="raidJoin"],.rooms,#turnClock').count(),0)
  assert.doesNotMatch(await page.locator('body').innerText(),/联机|联网|建房|断线|房间|房主|云存档|认输/)
  assert.deepEqual(bad,[])
}
async function open(origin,viewport,injectSdk){
  const page=await browser.newPage({viewport,serviceWorkers:'block'})
  page.setDefaultTimeout(45000)
  page.on('worker',w=>bad.push('worker '+w.url()))
  page.on('websocket',s=>bad.push('socket '+s.url()))
  page.on('pageerror',e=>bad.push(e.stack))
  const hits=new Set()
  const root=origin+'/toy/'+slug+'/'
  await page.route('**/*',async route=>{
    const req=route.request(),file=req.url().slice(root.length)
    if(req.method()==='GET'&&req.url()===root+file&&Object.hasOwn(files,file)){
      hits.add(file)
      return route.fulfill({contentType:mime[file.split('.').pop()],body:Buffer.from(files[file])})
    }
    bad.push(req.method()+' '+req.url())
    await route.abort()
  })
  await page.addInitScript(inject=>{
    // A previously online build may have left a room in this tab.
    sessionStorage.setItem('drift-current-room-v1',JSON.stringify({room:'old',team:0,token:'stale'}))
    if(inject)Object.defineProperty(window,'toy',{get(){
      window.sdkTouched=true
      return {}
    }})
  },injectSdk)
  await page.goto(root+'index.html')
  await button(page,'start').waitFor()
  assert.equal(await page.locator('head meta[name="xmeta-verify"]').count(),0)
  await checkUI(page)
  return {page,async finish(){
    await checkUI(page)
    assert.equal(await page.evaluate(()=>!!window.sdkTouched),false)
    console.log(origin,hits.size,'packaged files used. External requests, workers, sockets and errors:',bad.length)
    await page.close()
  }}
}
try{
  await mkdir('reports',{recursive:true})
  const desktop=await open('https://www.bilibilitoy.com',{width:1366,height:768},true)
  const p=desktop.page
  await p.screenshot({path:'reports/solo-home.png'})
  await click(p,'help')
  await checkUI(p)
  await click(p,'close')
  for(const [mode,count] of [['1v1',2],['1v2',3],['2v2',4]]){
    await click(p,'map')
    await click(p,'mode:'+mode)
    await click(p,'confirmMap')
    await click(p,'start')
    if(mode!=='1v1')await click(p,'new')
    await waitTurn(p,1)
    const s=await state(p)
    assert.equal(s.mode,mode)
    assert.equal(s.seats.length,count)
    await checkUI(p)
    if(mode==='2v2'){
      assert.equal(s.teams.length,4)
      await click(p,'speed')
      await click(p,'end')
      await waitTurn(p,2)
      await p.screenshot({path:'reports/solo-battle.png'})
    }
    await click(p,'pause')
    await checkUI(p)
    await click(p,'home')
    console.log(mode,'OK')
  }
  const saved=await state(p)
  await p.reload()
  await click(p,'continue')
  await waitTurn(p,2)
  assert.deepEqual(await state(p),saved)
  await desktop.finish()

  const mobile=await open('https://www.bilibili.com',{width:390,height:844},false)
  const m=mobile.page
  await m.screenshot({path:'reports/solo-mobile.png'})
  await click(m,'raid')
  await click(m,'raidFaction:columbia')
  await click(m,'raidLevel:2')
  await checkUI(m)
  assert.match(await m.locator('.raid-note').innerText(),/电脑/)
  await m.screenshot({path:'reports/solo-raid-setup.png'})
  await click(m,'raidSolo')
  await waitTurn(m,1)
  assert.equal(await m.locator('.life.fort').count(),4)
  await m.screenshot({path:'reports/solo-raid.png'})
  const raid=await state(m)
  assert.equal(raid.mode,'raid')
  assert.equal(raid.teams.length,5)
  assert.equal(raid.teams[0].faction,'columbia')
  await click(m,'speed')
  await click(m,'end')
  await waitTurn(m,2)
  assert.equal((await state(m)).teams[4].stats.income,60)
  await mobile.finish()
  assert.deepEqual(bad,[])
  console.log('Solo ZIP, 3 battle modes, local resume and raid with 3 AI allies OK')
}finally{
  await browser.close()
  if(bad.length)console.error(bad)
}
