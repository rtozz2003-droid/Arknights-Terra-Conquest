import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {FACTIONS, SPECS} from '../src/roster.js'
import {rosterGuide} from '../tools/roster-guide.mjs'

test('公开速查表与当前卡牌、技能及编队规则同步', () => {
  const guide = readFileSync(new URL('../docs/敌人参考.md', import.meta.url), 'utf8')
  assert.equal(guide.replace(/\r\n/g,'\n'),rosterGuide,'请运行 node tools/roster-guide.mjs 更新速查表')
})

test('五阵营的 75 名可编入棋子含十名领袖，与资料表一致', () => {
  const names = new Set()
  for (const faction of FACTIONS) {
    assert.ok(rosterGuide.includes(faction.desc),faction.id)
    assert.equal(faction.units.length, 15)
    assert.equal(faction.units.filter(id=>SPECS[id].leader).length,2)
    assert.equal(faction.spells.length,8)
    for (const id of faction.units) {
      const {name, reference, role, skill} = SPECS[id]
      assert.equal(name, reference, id)
      assert.ok(rosterGuide.includes(`| ${name} | ${role} |`), id)
      if(skill.fx.energyVolley)assert.ok(rosterGuide.includes('**'+skill.name+'**（全部能量，至少 '+skill.cost+' 点）'),id)
      names.add(name)
    }
    for(const id of faction.spells){
      const {name,cost,skill}=SPECS[id]
      assert.ok(rosterGuide.includes(`| ${name} | ${cost} | ${skill.range||'自身'} | ${skill.desc} |`),id)
    }
  }
  for(const s of Object.values(SPECS)){
    if(s.kind==='summon')assert.ok(rosterGuide.includes('**增援 · '+s.name+'**'),s.id)
  }
  assert.equal(names.size, 75)
})

test('增援保留敌人名，并以托管标识区分同名兵种', () => {
  const summons = {
    kazdel:'大君之触', ursus:'乌萨斯裂兽族母', kazimierz:'凝血之刃',
    columbia:'Dor-α号失败品', seaborn:'子代'
  }
  for (const {id, units} of FACTIONS) {
    const piece = SPECS[id + '_spawn']
    assert.equal(piece.name, summons[id])
    assert.equal(piece.name, piece.reference)
    assert.equal(piece.role, '托管增援')
    assert.ok(!units.includes(piece.id))
  }
  for (const spec of Object.values(SPECS)) {
    if (spec.skill?.fx.spawn || spec.skill?.fx.sprout)
      assert.ok(spec.skill.desc.includes(summons[spec.faction]), spec.id)
  }
  assert.ok(SPECS.kazdel_10.passive.desc.includes(summons.kazdel))
})

test('海嗣领袖用敌人全名，四艘高速战舰保留舰名，双骑被动互指对方', () => {
  assert.equal(SPECS.seaborn_base.name, '伊莎玛拉，腐化之心')
  assert.equal(SPECS.seaborn_15.name,'屠谕者，大群意志')
  assert.equal(SPECS.seaborn_base.name, SPECS.seaborn_base.reference)
  const ships = Object.values(SPECS).filter(s => s.kind === 'base' && s.model === 'ship')
  assert.deepEqual(ships.map(s => s.name), ['赤灰号', '寒铁号', '金桂号', '远星号'])
  assert.ok(SPECS.kazimierz_12.passive.desc.includes(SPECS.kazimierz_13.name))
  assert.ok(SPECS.kazimierz_13.passive.desc.includes(SPECS.kazimierz_12.name))
})
