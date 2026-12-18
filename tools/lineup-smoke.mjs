import {browserPath} from '../tools/browser.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {aiLoadout} from '../src/formations.js'
import {MAPS} from '../src/rules.js'
import {FACTIONS} from '../src/roster.js'

const browser=await chromium.launch({
  executablePath:browserPath(),
  headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
})
const dir='reports/lineups'
const errors=[]
try{
  await mkdir(dir,{recursive:true})
  const desktop={width:1280,height:720},phone={width:375,height:812}
  const page=await browser.newPage({viewport:desktop})
  page.on('pageerror',e=>errors.push(e.message))
  const click=id=>page.locator('[data-action="'+id+'"]').first().click()
  const plan=(id,style)=>page.locator('[data-plan="'+id+'"]').selectOption(style)
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('originium_drift_v1')))
  const snap=async name=>{
    await page.mouse.move(1,1)
    await page.waitForTimeout(360)
    if(await page.locator('#modal .panel').count()){
      assert.ok(await page.evaluate(()=>{
        const resume=document.querySelector('.resume')?.getBoundingClientRect()
        if(!resume)return true
        return !!document.elementFromPoint(resume.x+8,resume.y+6)?.closest('#modal')
      }),name+' should cover the resume button')
    }
    await page.screenshot({path:dir+'/'+name+'.png'})
    const overflow=await page.locator('#modal .body,.lineup,.raid-bots,.bar').evaluateAll(nodes=>
      nodes.filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className))
    assert.deepEqual(overflow,[],name)
  }
  const match=(team,id,style)=>{
    const {cards,buildings}=aiLoadout(id,style)
    assert.equal(team.faction,id)
    assert.deepEqual(team.cards,cards)
    assert.deepEqual(team.buildings,buildings)
  }
  await page.goto(pathToFileURL(resolve(process.argv[2]||'dist/index.html')).href)
  await click('fac:kazdel')
  await click('deck')
  await click('tab:1')
  for(const spell of FACTIONS[0].spells){
    await page.locator('[data-action="choose:'+spell+'"]').hover()
    assert.doesNotMatch(await page.locator('#inspect').innerText(),/机制参考/)
  }
  await click('close')
  await click('map')
  await click('mode:2v2')
  await click('field:random')
  assert.ok(await page.locator('[data-action="edit"]').isDisabled())
  await click('ally:seaborn')
  await click('enemy:kazdel')
  await click('rival:columbia')
  await plan('enemy','rush')
  await plan('rival','siege')
  await snap('match')
  await page.setViewportSize(phone)
  await snap('match-mobile')
  await click('mode:1v2')
  assert.equal(await page.locator('.lineup').count(),2)
  await click('confirmMap')
  await click('fac:ursus')
  await click('fac:kazdel')
  assert.match(await page.locator('[data-action="map"]').innerText(),/随机地图/)
  await click('start')
  const {prefs,save}=await saved()
  assert.equal(prefs.map,'random')
  assert.ok(MAPS.some(m=>m.id===save.map)&&save.randomMap)
  assert.deepEqual(save.teams[0].cards,prefs.decks.kazdel.cards)
  match(save.teams[1],'kazdel','rush')
  match(save.teams[2],'columbia','siege')
  assert.equal(await page.locator('.commander').count(),3)
  await snap('battle-mobile')
  await page.reload()
  await click('continue')
  assert.deepEqual((await saved()).save,save)
  await click('speed')
  await click('end')
  await page.waitForFunction(()=>{
    const game=JSON.parse(localStorage.getItem('originium_drift_v1')).save
    return game.round===2&&game.turn===0
  },null,{timeout:60000})
  await click('pause')
  await click('restart')
  const replay=(await saved()).save
  assert.ok(MAPS.some(m=>m.id===replay.map)&&replay.randomMap)
  match(replay.teams[2],'columbia','siege')
  await click('pause')
  await click('home')
  await page.setViewportSize(desktop)
  await click('raid')
  await page.locator('[data-raid-seat="0"]').selectOption('columbia')
  await plan('0','balanced')
  await plan('1','siege')
  await plan('2','rush')
  await snap('raid')
  await page.setViewportSize(phone)
  await page.locator('.raid-bots').scrollIntoViewIfNeeded()
  await snap('raid-mobile')
  await click('raidSolo')
  await click('newRaid')
  const raid=(await saved()).save
  assert.equal(raid.map,'shoal')
  match(raid.teams[1],'columbia','balanced')
  match(raid.teams[2],'kazimierz','siege')
  match(raid.teams[3],'ursus','rush')
  assert.deepEqual(errors,[])
  console.log('Lineups, spell panel, 1v2 bots, random map, reload, restart and raid OK')
}finally{await browser.close()}
