import {FACTIONS,SPECS} from '../src/roster.js'
import {DECK_SIZE,MAX_COPIES,BUILDING_SLOTS} from '../src/loadout.js'
import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

function active(skill){
  const cost=skill.fx.energyVolley?'全部能量，至少 '+skill.cost+' 点':skill.cost+' 能量'
  return '**'+skill.name+'**（'+cost+'）'+skill.desc
}
const passive=trait=>'**'+trait.name+'** '+trait.desc
const lines=[
'# 棋子与战术速查',
'',
'从同一阵营的棋子和战术中选 '+DECK_SIZE+' 张牌，每种最多 '+MAX_COPIES+' 张，另选 '+BUILDING_SLOTS+' 种建筑。♛ 表示领袖。费用以源石计，射程和移动以格计。增援自动行动，不能编入牌组。',
'',
'本作为《明日方舟》非官方同人作品。原作及相关知识产权归鹰角网络及相关权利人所有。敌人资料参考 [PRTS Wiki](https://prts.wiki/w/敌人一览)，阵营划分、技能和数值按本作战棋规则设计。',
'',
'修改[卡牌数据](../src/roster.js)、[战术效果](../src/tactical-cards.js)或[编队规则](../src/loadout.js)后，在项目根目录运行 `node tools/roster-guide.mjs` 更新本表。',
'']
for(const f of FACTIONS){
  const base=SPECS[f.base]
  lines.push('## '+f.name,'',f.desc,'',
    '**'+base.role+' · '+base.name+'**　'+active(base.skill)+' '+passive(base.passive),'')
  for(const s of Object.values(SPECS))if(s.faction===f.id&&s.kind==='summon'){
    lines.push('**增援 · '+s.name+'**　攻击 '+s.atk+'，射程 '+s.range+'。'+passive(s.passive),'')
  }
  lines.push('| 棋子 | 定位 | 费用 | 生命 / 攻击 / 射程 / 移动 | 主动技 | 被动技 |',
    '| --- | --- | ---: | --- | --- | --- |')
  for(const id of [...f.units].sort((a,b)=>Number(!!SPECS[b].leader)-Number(!!SPECS[a].leader))){
    const s=SPECS[id]
    const abilities=[s.skill,s.releasedSkill].filter(Boolean).map(active).join('<br>')
    lines.push('| '+s.name+' | '+s.role+' | '+(s.leader?'♛ ':'')+s.cost+' | '+[s.hp,s.atk,s.range,s.move].join(' / ')+
      ' | '+abilities+' | '+passive(s.passive)+' |')
  }
  lines.push('','### '+f.name+'战术','','| 战术 | 费用 | 射程 | 效果 |','| --- | ---: | ---: | --- |')
  for(const id of f.spells){
    const {name,cost,skill}=SPECS[id]
    lines.push('| '+name+' | '+cost+' | '+(skill.range||'自身')+' | '+skill.desc+' |')
  }
  lines.push('')
}
export const rosterGuide=lines.join('\n')
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  await writeFile(new URL('../docs/敌人参考.md',import.meta.url),rosterGuide)
}
