// Exercise the real browser bundle without access to audio files or the network.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {browserPath} from './browser.mjs'

const browser=await chromium.launch({
  executablePath:browserPath(),headless:true,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
})
try{
  const page=await browser.newPage({serviceWorkers:'block'})
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',req=>{
    if(req.resourceType()==='media'||!req.url().startsWith('file:'))errors.push(req.url())
  })
  await page.route(/^https?:/,route=>route.abort())
  await page.addInitScript(()=>{
    window.synth={tones:0,loops:0,decodes:0}
    for(const [node,kind] of [[OscillatorNode,'tones'],[AudioBufferSourceNode,'loops']]){
      const start=node.prototype.start
      node.prototype.start=function(...args){
        if(kind==='tones'||this.loop)synth[kind]++
        return start.apply(this,args)
      }
    }
    const decode=BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData=function(...args){
      synth.decodes++
      return decode.apply(this,args)
    }
  })
  const open=action=>page.locator('[data-action="'+action+'"]').first().click()
  const level=page.locator('[data-volume=effects]')
  const toggle=page.locator('.mixer [data-action="audio"]')
  await page.goto(new URL('../dist/index.html',import.meta.url).href)
  await open('copyright')
  assert.match(await page.locator('.copyright-panel').innerText(),/已移除原版配乐、音效录音及原始美术素材.*请自行寻找并确认授权/)
  await open('close')
  await open('volume')
  await page.waitForFunction(()=>synth.tones>0)
  assert.equal(await page.locator('audio,video').count(),0)
  assert.equal(await page.locator('[data-volume]').count(),1)
  await level.press('Home')
  assert.equal(await level.inputValue(),'0')
  await level.press('End')
  await toggle.click()
  await page.reload()
  await open('volume')
  assert.equal(await level.inputValue(),'100')
  assert.equal(await page.evaluate(()=>synth.tones),0)
  await toggle.click()
  await page.waitForFunction(()=>synth.tones>0)
  await open('close')
  await open('start')
  await page.waitForFunction(()=>synth.loops>0)
  await open('pause')
  assert.equal(await page.locator('[data-volume]').count(),1)
  assert.equal(await page.evaluate(()=>synth.decodes),0)
  assert.deepEqual(errors,[])
  console.log('Synthesized menu and ambience, volume persistence and mute OK. No media requests or decodes.')
}finally{await browser.close()}
