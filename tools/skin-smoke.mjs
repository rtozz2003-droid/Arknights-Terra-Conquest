import {browserPath} from './browser.mjs'
// Serve the real ZIP on a Toy subpath. All SDK and navigation calls are fixtures.
import {readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright-core'
import {toySDK} from '../src/toy-sdk.js'

const files=unzipSync(await readFile(process.argv[2]||'terra-solo.zip'))
const out=process.argv[3]||'reports/skin'
await mkdir(out,{recursive:true})
const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript; charset=utf-8'}
let root='https://www.bilibilitoy.com/toy/skin-check/'
const browser=await chromium.launch({executablePath:browserPath(),
  headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const bad=[]
const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'})
p.setDefaultTimeout(60000)
p.on('pageerror',err=>{bad.push(err.stack);console.error(err)})
const $=selector=>p.locator(selector)
const act=id=>$('[data-action="'+id+'"]').last().click()
const snap=async name=>{
  await p.waitForTimeout(310)
  await p.screenshot({path:out+'/'+name+'.png',animations:'disabled'})
}
const stats=()=>$('.gallery-numbers').textContent()
const clothes=()=>act('gallery:seaborn_base')
const close=()=>$('[data-gallery-close]').click()
const claim=()=>$('[data-equip]').click()
const preference=()=>p.evaluate(()=>localStorage.getItem('terra_ishar_skin_video_v1'))
const preview=async (human=true,active=false,locked=true)=>{
  const target=human?'[data-skadi]':'[data-fish]'
  assert.ok(await $(target).isEnabled())
  assert.equal(await $(target).getAttribute('aria-pressed'),'true')
  assert.equal(await $(active?'[data-skadi]':'[data-fish]').getAttribute('aria-current'),'true')
  assert.equal(await $('.gallery-view').getAttribute('data-skin'),human?'skadi':'default')
  assert.equal(await $('[data-pose=entrance]').count(),human?1:0)
  assert.equal(await $('[data-equip]').isDisabled(),human===active||human&&locked)
}
const scrub=value=>$('[data-time]').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},value)
const check=async()=>{
  assert.deepEqual(bad,[])
  assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.skin-launch,.skin-panel:not([hidden]) button:not([hidden])')].every(b=>{
    const r=b.getBoundingClientRect()
    return r.left>=0&&r.right<=innerWidth+1&&b.clientWidth>=b.scrollWidth-1
  })))
}
try{
  let sdkLoads=0
  await p.route('**/*',route=>{
    const url=route.request().url(),file=url.slice(root.length)
    if(url.startsWith(root)&&Object.hasOwn(files,file))return route.fulfill({contentType:mime[file.split('.').pop()],body:Buffer.from(files[file])})
    if(url===toySDK){
      sdkLoads++
      return route.fulfill({contentType:mime.js,body:'window.toy=window.fixtureToy'})
    }
    bad.push(url)
    return route.abort()
  })
  await p.addInitScript(()=>{
    window.coin=Number(sessionStorage.getItem('coins'))
    window.queries=[]
    window.fixtureToy={
      isSupport:async()=>true,
      getAuthorVideoRange:async()=>({hasMore:false,items:[{bvid:'BVdemo000001',title:'泰拉争霸 · 海嗣围剿作战记录',stat:{coin:980},publishTime:Math.floor(Date.now()/1000)-60}]}),
      getVideoUserActions:async({videos})=>{
        queries.push(videos.map(v=>v.bvid))
        if(window.delay)await new Promise(resolve=>window.finish=resolve)
        return {items:videos.map(({bvid})=>({bvid,status:'ok',liked:true,favorited:true,coinCount:bvid==='BVdemo000001'?window.coin:0}))}
      },
      navigate:async req=>{window.opened=req}
    }
  })
  await p.goto(root+'index.html')
  await act('fac:seaborn')
  await check()
  assert.equal(sdkLoads,0)
  await snap('home-fish')
  await p.evaluate(()=>{window.delay=true})
  await clothes()
  await p.waitForFunction(()=>typeof window.finish==='function')
  await preview()
  await $('[data-fish]').click()
  await preview(false)
  await p.evaluate(()=>{window.delay=false;window.finish()})
  await preview(false)
  await $('[data-skadi]').click()
  await $('[data-visit]').waitFor()
  assert.equal(sdkLoads,1)
  const orig=await stats()
  await preview()
  await check()
  await scrub(55)
  await snap('locked')
  await $('.gallery-list button').first().click()
  assert.equal(await $('.skin-panel').count(),0)
  assert.equal(await $('.gallery-view').getAttribute('data-skin'),'default')
  await $('.gallery-list [data-unit=seaborn_base]').click()
  await preview(false)
  await $('[data-skadi]').click()
  await preview()
  for(const action of ['entrance','move','attack','skill','idle']){
    await $('[data-pose="'+action+'"]').click()
    await scrub(action==='idle'?30:action==='entrance'?600:500)
    await preview()
    if(action==='skill')await snap('locked-skill')
    if(action==='entrance'){
      await snap('entrance')
      await scrub(950)
      await $('[data-gallery-pause]').click()
      await $('[data-pose=idle][aria-pressed=true]').waitFor()
    }
    if(action==='move')await snap('glide')
  }
  const view=await $('.gallery-view').boundingBox()
  const x=view.x+view.width/2,y=view.y+view.height/2
  const initial=await $('.gallery-angle').textContent()
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.mouse.move(x-42,y+11)
  await p.mouse.up()
  assert.notEqual(await $('.gallery-angle').textContent(),initial)
  for(let i=0;i<4;i++)await $('[data-lens=plus]').click()
  const zoomed=await $('.gallery-angle').textContent()
  assert.match(zoomed,/207%/)
  await snap('zoomed')
  await $('[data-recheck]').click()
  await p.getByText(/近一年投稿未查到投币/).waitFor()
  assert.equal(await $('.gallery-angle').textContent(),zoomed)
  assert.equal(await $('[data-time]').inputValue(),'30')
  await preview()
  await close()
  assert.equal(await preference(),null)
  assert.match(await $('.fleet h2').textContent(),/伊莎玛拉/)
  await clothes()
  await preview()
  await $('[data-other]').click()
  await $('.skin-panel input').fill('xx')
  await $('.skin-panel input').press('Enter')
  assert.match(await $('.skin-status').textContent(),/有效/)
  await $('.skin-panel input').fill('https://www.bilibili.com/video/BVdemo000002/?p=1')
  await $('.skin-panel input').press('Enter')
  await p.getByText(/该视频尚未查到投币/).waitFor()
  await preview()
  await $('[data-visit]').click()
  assert.deepEqual(await p.evaluate(()=>window.opened),{type:'video',id:'BVdemo000001'})
  await preview()
  await p.evaluate(()=>{window.coin=1;window.dispatchEvent(new Event('focus'))})
  await $('[data-equip]:enabled').waitFor()
  await preview(true,false,false)
  assert.equal(await preference(),null)
  await claim()
  await preview(true,true,false)
  assert.equal(await preference(),'BVdemo000001')
  await check()
  assert.match(await $('.gallery-angle').textContent(),/100%/)
  assert.equal(orig,await stats())
  await scrub(100)
  await snap('equipped')
  await $('[data-pose="skill"]').click()
  await scrub(500)
  await snap('skill')
  await $('[data-pose="idle"]').click()
  await $('[data-fish]').click()
  await preview(false,true,false)
  assert.equal(await preference(),'BVdemo000001')
  await claim()
  await preview(false,false,false)
  assert.equal(await preference(),null)
  await $('[data-skadi]').click()
  await claim()
  await close()
  assert.equal(await $('.fleet h2').textContent(),'浊心斯卡蒂')
  await snap('home')
  await p.evaluate(()=>sessionStorage.setItem('coins','1'))
  await p.reload()
  await $('.fleet h2').filter({hasText:'浊心斯卡蒂'}).waitFor()
  assert.deepEqual(await p.evaluate(()=>window.queries),[['BVdemo000001']])
  await p.evaluate(()=>sessionStorage.removeItem('coins'))
  await act('start')
  await $('.life.base').first().waitFor()
  await snap('battle')
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('originium_drift_v1')).save)
  const before=await save()
  assert.ok(before.pieces.some(u=>u.spec==='seaborn_base'))
  assert.doesNotMatch(JSON.stringify(before),/skadi|BVdemo/)
  const calls=await p.evaluate(()=>window.queries.length)
  await p.evaluate(()=>{window.coin=0;document.dispatchEvent(new Event('visibilitychange'))})
  await p.waitForFunction(n=>window.queries.length>n,calls)
  assert.equal(await preference(),null)
  assert.deepEqual(await save(),before)
  await snap('revoked')
  await act('pause')
  await act('home')
  await p.reload()
  assert.deepEqual(await p.evaluate(()=>window.queries),[])
  assert.match(await $('.fleet h2').textContent(),/伊莎玛拉/)
  for(const [width,height] of [[320,568],[844,390],[390,844]]){
    await p.setViewportSize({width,height})
    await check()
    await snap('home-'+width)
    await clothes()
    await $('[data-visit]').waitFor()
    await preview()
    await scrub(50)
    await check()
    assert.ok(await $('.gallery-poses').evaluate(row=>[...row.children].every(b=>{
      const r=b.getBoundingClientRect()
      return r.left>=0&&r.right<=innerWidth+1&&b.scrollWidth<=b.clientWidth+1&&r.width>=30
    })))
    await snap('locked-'+width)
    if(width===390){
      await p.evaluate(()=>{window.coin=2})
      await $('[data-recheck]').click()
      await $('.skin-check').waitFor({state:'hidden'})
      await preview(true,false,false)
      await claim()
      await preview(true,true,false)
      await snap('equipped-'+width)
    }
    await close()
    if(width===390)await snap('equipped-home-390')
  }
  await p.setViewportSize({width:1366,height:768})
  await act('raid')
  await act('raidSolo')
  await act('newRaid')
  await $('.life.fort').first().waitFor()
  assert.equal((await save()).mode,'raid')
  await snap('raid')
  await check()
  // A previously selected skin cannot be recovered offline, or while logged out.
  await p.evaluate(()=>{window.coin=0})
  await p.reload()
  await p.waitForFunction(()=>window.queries.length===1)
  await clothes()
  await $('[data-visit]').waitFor()
  await p.evaluate(()=>{window.toy.getVideoUserActions=async()=>{throw {type:'not_logged_in'}}})
  await $('[data-recheck]').click()
  await p.getByText('请登录 B 站后重新核验。').waitFor()
  await preview()
  await p.evaluate(()=>{window.toy.isSupport=async()=>false})
  await $('[data-recheck]').click()
  await $('.skin-status').filter({hasText:'请在支持投币核验的'}).waitFor()
  await preview()
  await close()
  assert.match(await $('.fleet h2').textContent(),/伊莎玛拉/)
  await act('continue')
  await $('.life.fort').first().waitFor()
  await check()
  // The same unmodified ZIP outside of Toy still has a working local viewer.
  const loads=sdkLoads
  root='https://offline.invalid/'
  await p.goto(root+'index.html')
  await act('fac:seaborn')
  await clothes()
  await $('.skin-status').filter({hasText:'请在支持投币核验的'}).waitFor()
  await preview()
  await scrub(90)
  await snap('offline')
  await close()
  assert.match(await $('.fleet h2').textContent(),/伊莎玛拉/)
  assert.equal(await preference(),null)
  assert.equal(sdkLoads,loads)
  await check()
  console.log('Skin ZIP OK: free preview, actions, zoom, coin gate, BV, navigation, equip/reset, reload, battle, raid and mobile.',out)
}finally{await browser.close()}
