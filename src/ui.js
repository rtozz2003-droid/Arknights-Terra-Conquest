import {creditLines,usageNotice} from './credits.js'
import {icon,crest,logo} from './art.js'
import {FACTIONS as F,STATUSES} from './roster.js'
import {COALITION,RAID_MAP,LEVELS,LANDINGS,NESTS,HEART,bishops,fortSpec,tier,SEA} from './raid.js'
import {MAPS,sideOf,playerId,makeTiles,BUILDINGS,income,hazardInfo,dist,buildWait,attackRange,activeSkill} from './rules.js'
import {PLANS} from './formations.js'
import {DECK_SIZE,MAX_COPIES,BUILDING_SLOTS,isCompleteLoadout} from './loadout.js'
import {YIELD} from './rules/maps.js'
import {ROCK_HP,REEF_ROCK_HP} from './rules/rocks.js'
import {candidateStarts} from './rules/starts.js'
import {terrainNames} from './tactical-cards.js'
import {attackPower} from './rules/combat.js'
import {bloodBonus} from './rules/blood.js'
import {ZONES} from './skills.js'
import {spellImage} from './spells.js'
import {themes} from './terrain.js'
import {spec,portrait} from './view.js'
import {skinFor} from './coin-skin.js'
const diff={easy:'简单',normal:'标准',hard:'强攻',master:'统帅'}
const strategy={easy:'只部署与普攻',normal:'使用技能并争夺信标',hard:'集中火力，主动避开炮击',master:'推演走位与连招，预判敌方攻势'}
const modes={'1v1':'1 对 1','1v2':'1 对 2','2v2':'2 对 2'}
export const fa=id=>F.find(f=>f.id===id)
export const badge=id=>crest(F.indexOf(fa(id)))
const randomMap={id:'random',name:'随机地图',desc:'开局时从六张常规地图中抽取一张。单机沿用已保存的地形。'}
export const mapOf=id=>id===RAID_MAP.id?RAID_MAP:id==='random'?randomMap:MAPS.find(m=>m.id===id)
export const btn=(a,inner,cls='',title='',disabled=false)=>`<button data-action="${a}" class="${cls}" ${title?'aria-label="'+title+'" title="'+title+'"':''} ${disabled?'disabled':''}>${inner}</button>`
const ib=(a,i,t)=>btn(a,icon(i),'ib',t)
const audio=on=>ib('audio',on?'sound':'mute',on?'关闭声音':'开启声音')
export const credits='<div class="credits">'+creditLines.join('<br>')+'</div>'
export function mixer(volumes,on){
  const row=(key,label)=>`<label>${label}<input type="range" min="0" max="100" data-volume="${key}" value="${volumes[key]}" aria-label="${label}"><output>${volumes[key]}%</output></label>`
  return `<div class="mixer">
    ${row('effects','游戏音效')}
    <div>${credits}${btn('audio',icon(on?'sound':'mute')+(on?'全部静音':'开启声音'),on?'':'active')}</div>
  </div>`
}
export function home(p,save,sound){
  const f=fa(p.faction),s=spec(f.base)
  return `<div class="front" style="--faction:${f.color}">
    <header><strong>${logo} 战术指挥终端</strong>
    <div class="home-credit">${credits}
      ${btn('copyright','<span aria-hidden="true">©</span>版权声明','copyright-launch')}
    </div>
    <nav>${btn('gallery',icon('deck')+'<b>兵种图鉴</b>','gallery-launch','兵种图鉴')}${ib('help','book','作战手册')}${ib('volume','sliders','音量设置')}${audio(sound)}${ib('full','full','切换全屏')}</nav></header>
    <div class="command">
      <div class="brand"><h1>泰拉争霸</h1><div><i></i>TERRA CONQUEST<i></i></div></div>
      <section>
      ${btn('map',`${icon('map')}<div><small>战场与对局</small><b>${mapOf(p.map).name}</b><span>${p.mode}　/　${diff[p.difficulty]}</span></div>${icon('arrow')}`,'row')}
      ${btn('deck',`${icon('deck')}<div><small>出战编队</small><b>${f.name}</b><span>24 张卡牌　3 种建筑</span></div>${icon('arrow')}`,'row')}
      ${btn('raid',badge('seaborn')+'<b>海嗣围剿</b><span>'+(import.meta.soloBuild?'三名电脑队友':'四人合作')+'</span>'+icon('arrow'),'raid-entry')}
      <div class="launch">${btn('start','开始作战'+icon('go'),'primary')}${import.meta.soloBuild?'':btn('online',icon('online')+'联机大厅','secondary')}</div>
      ${save?btn('continue',icon('flip')+'继续作战<span>　'+mapOf(save.map).name+' · 第 '+save.round+' 回合</span>','resume'):''}
      </section>
    </div>
    <aside class="factions">
      <div class="fleet">
        ${f.id==='seaborn'?btn('gallery:seaborn_base',icon('hanger')+'换肤','skin-launch','伊莎玛拉换肤'):''}
        <div><small>${f.id==='seaborn'?'海嗣基地':'高速战舰'}　/　0${1+F.indexOf(f)}</small><h2>${skinFor(s.id)?'浊心斯卡蒂':s.name}</h2></div>${crest(F.indexOf(f))}
      </div>
      <div class="races">${F.map((item,i)=>btn('fac:'+item.id,crest(i)+'<span>'+item.name+'</span>',item===f?'picked':'')).join('')}</div>
      <div class="fleet-caption">${f.desc}</div>
    </aside>
  </div>`
}
function poolCard(s,n,full){
  const building=s.kind==='building',id=s.id
  const tile=`<button class="tile ${s.leader?'leader':''} ${n?'chosen':''}" data-action="choose:${id}" data-spec="${id}" aria-label="${building?(n?'取消':'选择'):'添加'}${s.name}${building?'':'，已带 '+n+' 张'}">${s.cost?'<small>◆ '+s.cost+'</small>':''}${rank(s)}${visual(s)}<b>${s.name}</b>${building&&n?icon('check'):''}</button>`
  if(building)return tile
  return `<div class="stack ${n?'included':''}">${tile}
    <div class="copies" data-spec="${id}">
      ${btn('minus:'+id,'−','','减少一张'+s.name,!n)}
      <span><strong>${n}</strong> / ${MAX_COPIES}</span>
      ${btn('plus:'+id,'+','','增加一张'+s.name,n>=MAX_COPIES||full)}
    </div></div>`
}
export const box=(title,code,body,footer='',cls='',canClose=true)=>`<section class="panel ${cls}"><div class="panelhead"><h2>${title}</h2><small>${code}</small>${canClose?ib('close','close','关闭'):''}</div><div class="body">${body}</div>${footer?'<footer>'+footer+'</footer>':''}</section>`
export function copyright(){
  return box('版权声明与特别鸣谢','CREDITS',`
    <section>
      <h3>作品性质</h3>
      <p>《泰拉争霸》是爱好者基于《明日方舟》世界观独立制作的非官方同人策略战棋游戏。</p>
      <p>本作品与上海鹰角网络科技有限公司及其关联公司不存在官方合作、联合开发、代理发行或隶属关系，亦不代表官方立场或观点。</p>
    </section>
    <section>
      <h3>原作及知识产权归属</h3>
      <p>本作沿用《明日方舟》中的阵营、组织、角色及敌方单位名称和相关专有名词。原作的游戏名称、世界观、背景设定、角色形象、美术设计及其他原作内容的相关权利归上海鹰角网络科技有限公司及相应权利人所有。</p>
      <p>本作创作者不对上述原作内容主张任何权利。</p>
    </section>
    <section>
      <h3>美术与模型说明</h3>
      <p>本作的部分三维棋子以《明日方舟》原版战斗小人、敌方单位形象及相关美术资料为参考。创作者参照原作的轮廓、服饰、装备和配色，以低多边形风格重新建模，并为战棋玩法制作动作与特效。原型设计及美术形象的权利归原权利人所有。</p>
    </section>
    <section>
      <h3>版权素材说明</h3>
      <p>开源版已移除原版配乐、音效录音及原始美术素材。如需这些素材，请自行寻找并确认授权。</p>
      <p>本版可直接游玩。战斗、界面和环境音效均由浏览器实时合成。</p>
    </section>
    <section>
      <h3>游戏内容与二次创作</h3>
      <p>本作根据六角战棋玩法重新设计或改编了战斗规则、兵种定位、技能效果、数值平衡及部分视觉表现。相关内容可能与原作存在差异，不构成对原作剧情、设定及角色能力的官方解释。</p>
    </section>
    <section>
      <h3>资料来源与特别鸣谢</h3>
      <dl>
        <dt>上海鹰角网络科技有限公司</dt><dd>《明日方舟》原作</dd>
        <dt>PRTS Wiki</dt><dd>敌方单位资料、设定及机制参考</dd>
      </dl>
      <p>特别感谢《明日方舟》的全体开发人员、艺术家、音乐创作者及社区贡献者。</p>
    </section>
    <section>
      <h3>使用目的与权利保护</h3>
      <p><strong>${usageNotice}</strong></p>
      <p>本作出于对《明日方舟》的喜爱而制作，旨在进行同人创作、技术探索及玩家交流。</p>
      <p>如相关权利人认为本作中的内容涉及其合法权益，请通过作品发布页面联系作者。作者将在核实后及时配合处理，包括修改、替换、移除相关内容或停止发布。</p>
    </section>`,btn('close','返回主界面','primary'),'copyright-panel')
}
const opts=(data,sel,prefix)=>Object.keys(data).map(id=>btn(prefix+':'+id,data[id],sel===id?'active':'')).join('')
function minimap(m,tiles,mode,large=false){
  const starts=new Set(mode?candidateStarts({...m,tiles,mode}).map(p=>p.r*m.cols+p.c):[])
  const p=themes[m.id],hex=c=>'#'+c.toString(16).padStart(6,'0')
  return `<svg class="mini" viewBox="-1 -1 ${(m.cols-1)*1.5+2} ${m.rows*1.732+1}">
  ${tiles.filter(t=>!t.void).map(t=>`<g ${large?'data-action="paint:'+t.c+','+t.r+'"':''} transform="translate(${t.c*1.5} ${(t.r+(t.c%2)*.5)*1.732})">
    <path d="M.97 0 .485 .84H-.485L-.97 0-.485-.84H.485Z" fill="${t.rock?'#423f46':hex(t.river?p[3]:t.high?p[1]:p[2])}" stroke="${t.hazard?'#ff6d26':'#16262e66'}" stroke-width="${t.hazard?.16:.054}"/>
    ${starts.has(t.r*m.cols+t.c)?'<circle class="possible-start" r=".72" fill="#102830" stroke="#69fff3" stroke-width=".17"/>':''}
    ${t.rock?'<path fill="#bbb1a3" d="M-.56 .26-.31-.34.17-.54.54-.16.43.4H-.29Z"/><path fill="#736a65" d="M.17-.54.54-.16.43.4H-.29L.07-.02Z"/>':t.mine?`<path fill="#ffb834" stroke="#4a2c0b" stroke-width=".075" d="M0 -.6 .49 0 0 .6-.49 0Z"/><text font-size=".67" y=".23" text-anchor="middle" fill="#281f19">${t.mine}</text>`:t.high?'<path fill="none" stroke="#fff9" stroke-width=".12" d="M-.43 .13 0-.2.43.13"/>':''}
  </g>`).join('')}${m.id===RAID_MAP.id?raidPins():''}</svg>`
}
function raidPins(){
  const xy=t=>[t.c*1.5,(t.r+(t.c%2)*.5)*1.732]
  const pin=(t,label,ink,size=.88)=>`<g transform="translate(${xy(t)})">
    <circle r="${size}" fill="#081724" stroke="${ink}" stroke-width=".13"/>
    <text y=".36" font-size="1.09" font-weight="900" text-anchor="middle" fill="${ink}">${label}</text></g>`
  return NESTS.map(n=>`<path d="M${xy(n)} L${xy(HEART)}" stroke="#f9b4a7" stroke-width=".15" stroke-dasharray=".37 .17"/>`).join('')+
    NESTS.map(n=>pin(n,'♝','#ff9c86')).join('')+pin(HEART,'♛','#ffba3e',1.05)+
    LANDINGS.map(t=>pin(t,'◇','#92fff2')).join('')
}
function planSelect(key,label,plan){
  return `<select data-plan="${key}" aria-label="${label}阵容">${Object.entries(PLANS).map(([id,name])=>
    `<option value="${id}" ${id===plan?'selected':''}>${name}</option>`).join('')}</select>`
}
function raidLineup(id,bots){
  const allies=COALITION.filter(f=>f.id!==id)
  return `<div class="raid-bots">${bots.map((bot,i)=>`<div><label for="ally${i}">电脑 ${i+2}</label>
    <select id="ally${i}" data-raid-seat="${i}">${allies.map(f=>`<option value="${f.id}" ${f.id===bot.faction?'selected':''}>${f.name}</option>`).join('')}</select>
    ${planSelect(i,'电脑 '+(i+2),bot.plan)}</div>`).join('')}</div>`
}
export function raidSetup(id,difficulty,room,localOnly,bots){
  const d=tier(difficulty),taken=room?.taken||[]
  const factions=COALITION.map(f=>{
    const locked=taken.includes(f.id)
    return btn('raidFaction:'+f.id,badge(f.id)+'<b>'+f.name+'</b><small>'+(locked?'已出战':f.id===id?'我方':'可选')+'</small>',
      f.id===id?'picked':'',f.name,locked)
  }).join('')
  const levels=LEVELS.map(x=>btn('raidLevel:'+x.level,'<small>'+['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][x.level-1]+'</small>'+x.name,
    d===x?'active':'',x.name,!!room)).join('')
  return box('海嗣围剿',import.meta.soloBuild?'SOLO　/　RAID':'CO-OP　/　04',`<div class="raid-grid">
    <section class="chart">
      <h3>${RAID_MAP.name}<small>15 × 11</small></h3>
      ${minimap(RAID_MAP,makeTiles(RAID_MAP.id,'raid'))}
      <div><span>◇ 随机登陆</span><span>♝ 主教</span><span>♛ 伊莎玛拉</span></div>
    </section>
    <section class="brief">
      <h3>选择出战阵营 <small>${!import.meta.soloBuild&&room?'已有 '+room.count+' 人':'每个阵营限一席'}</small></h3>
      <div class="raid-factions">${factions}</div>
      <h3>作战难度 <small>${!import.meta.soloBuild&&room?'由房主选定':'海嗣每轮固定获得源石'}</small></h3>
      <div class="raid-levels">${levels}</div>
      <div class="raid-stats"><span>每轮源石 <b>+${d.income}</b></span><span>主教 <b>${d.bishop} HP</b></span><span>主基地 <b>${d.heart} HP</b></span></div>
      <p class="${d.level===4?'lethal':''}">${['适合熟悉地形，先占富矿再分路推进。','海嗣会持续增援，建议两路协同集火。','高压防守，尽早击破主教以压缩增援范围。','极限难度。海嗣每轮最多增援 '+d.wave+' 名，几乎无法取胜。'][d.level-1]}</p>
      <p>四家随机分配登陆点，矿脉不会枯竭。先击破三座固定的主教分基地，解除庇护后击败伊莎玛拉。四艘战舰全毁则作战失败。</p>
    </section>
  </div>${!room?raidLineup(id,bots):''}
  <div class="raid-note">${import.meta.soloBuild?'电脑自带卡组。选择已有阵营可交换两名电脑的出战顺序。':room?'使用所选阵营的已保存编队参战。':(localOnly?'本机联机支持多标签页。':'其他玩家从联机大厅加入。')+'电脑自带卡组，联机补位优先保留真人选择的阵营。'}</div>`,
    btn('deck','调整编队','secondary')+(!import.meta.soloBuild&&room?btn('raidJoin','加入联军','primary'):
      (import.meta.soloBuild?'':btn('raidHost',icon('online')+'联机建房','secondary'))+btn('raidSolo','单人出战'+icon('go'),'primary')),'raid-panel')
}
export function maps(p,tiles){
  const factions={...Object.fromEntries(F.map(f=>[f.id,f.name])),random:'随机'}
  const pick=(key,label)=>`<div class="opts lineup"><label>${label}</label>${opts(factions,p[key],key)}${planSelect(key,label,p.plans?.[key])}</div>`
  const random=p.map==='random'
  return box('战场与对局','OPERATION',`<div class="maps">${MAPS.map(m=>btn('field:'+m.id,`${minimap(m,tiles(m),p.mode)}<b>${m.name}</b> <small>${m.cols}×${m.rows}</small>`,p.map===m.id?'active':'')).join('')}
  ${btn('field:random',`<span class="mini">${icon('shuffle')}</span><b>随机地图</b><small>${MAPS.length} 选 1</small>`,'random-map'+(random?' active':''))}</div>
  <p class="desc">${random?'':'<span style="color:#69fff3">◎</span> 圈内随机出生　·　'}${mapOf(p.map).desc}${tiles.custom?'　· 已修改':''}</p>
  <div class="opts"><label>编成</label>${opts(modes,p.mode,'mode')}</div>
  <div class="opts difficulty"><label>难度</label>${opts(diff,p.difficulty,'diff')}<small>${strategy[p.difficulty]}</small></div>
  ${p.mode==='2v2'?pick('ally','队友'):''}
  ${p.mode==='1v1'?pick('enemy','对手'):pick('enemy','对手一')+pick('rival','对手二')}
  <p class="lineup-note">电脑自带卡组和建筑，可分别指定阵营和阵容。${p.mode==='1v2'?'两名对手平分基础收入，共用建造冷却。':''}</p>`,
  btn('edit',icon('tool')+'地形编辑','secondary',random?'选定具体地图后可编辑地形':'',random)+btn('confirmMap','确认配置','primary'),'operation')
}
export function edit(m,tiles,paint,mode){
  return box('地形编辑','TERRAIN',`<div class="edit">${minimap(m,tiles,mode,true)}<div><h3>${m.name}</h3>
   <p>选画笔，再点格子。青圈标出可随机出生的一级矿，预留矿位不可编辑。${tiles[0].void==null?'旧版矩形地图沿用原配对方式，恢复默认可换成新版战场。':'修改会同步到绕棋盘中心旋转 180° 的格子。'}</p>
   <div class="brush">${opts({high:'高台',river:'河道',plain:'平地',rock:'岩石',mine1:'Ⅰ 级矿',mine2:'Ⅱ 级矿',mine3:'Ⅲ 级矿',danger:'危险区'},paint,'brush')}</div></div></div>`,
   btn('resetEdit','恢复默认','secondary')+btn('saveEdit','应用地形','primary'))
}
const image=id=>`<img alt="" draggable="false" src="${portrait(id)}">`
function visual(s){
  return s.kind==='spell'?spellImage(s.id):image(s.id)
}
const keywords={
  corroded:'每层蚀甲使战斗承伤永久增加4，最多3层。',
  corrosion:'再受1层侵蚀将触发伤害与蚀甲。',
  bounty:'追缉使下一次受到的普攻伤害增加12，命中即消耗。',
  capacitor:'每层储电使下次普攻伤害增加8，最多3层，一次耗尽。',
  vow:'战斗受伤后生命不高于40%时，至少保留1点生命并回复22，消耗誓约。'
}
function gloss(s){
  const desc=(s.skill?.desc||'')+(s.passive?.desc||'')
  const zone=ZONES[s.skill?.fx.field]
  return (zone?'<p class="keyhelp"><b>'+zone[0]+' · 半径 1</b>'+zone[1]+'</p>':'')+
    Object.entries(keywords).filter(([k])=>desc.includes(STATUSES[k])).map(([k,d])=>'<p class="keyhelp">'+d+'</p>').join('')
}
export function details(s,compact=false){
  const a=s.skill,p=s.passive
  return `<div class="detail">${compact?'':visual(s)}<h3>${s.name}</h3>
  <small>${s.leader?'领袖 · ':''}${s.role||({spell:'战术',building:'强力建筑',base:'主基地',summon:'托管召唤物'}[s.kind]||'部队')}${s.cost?'　◆ '+s.cost:''}</small>
  ${s.hp?`<div class="metrics"><span>生命 ${s.hp}</span><span>攻击 ${s.atk||0}</span><span>射程 ${s.range||0}</span><span>移动 ${s.move||0}</span>${s.maxEnergy?'<span>能量 '+s.maxEnergy+'</span>':''}</div>`:''}
  ${s.desc?'<p>'+s.desc+'</p>':''}
  ${a?`<p><b>${a.name} ${a.fx.energyVolley?' · ϟ全部（至少1）':a.cost?' · ϟ'+a.cost:''}${a.range?' · '+a.range+' 格':''}${a.radius?' · 半径 '+a.radius:''}</b>${a.desc}</p>`:''}
  ${s.releasedSkill?`<p><b>杀手形态 · ${s.releasedSkill.name}　ϟ${s.releasedSkill.cost}</b>${s.releasedSkill.desc}</p>`:''}
  ${p?`<p><b>被动 · ${p.name}</b>${p.desc}</p>`:''}
  ${gloss(s)}${s.kind!=='spell'&&s.reference&&s.reference!==s.name?'<small>机制参考　'+s.reference+'</small>':''}</div>`
}
export function inspection(s){
  const listen=(action,label)=>btn(action+':'+s.id,icon('sound')+label,'secondary',s.name+' · 试听'+label)
  const delayed=s.id==='mortar'||s.skill?.fx.delay
  const controls=[
    s.atk&&!delayed||s.kind==='unit'?listen('strike','普攻'):'',
    delayed?listen('listen','预警')+listen('landing','落地'):s.skill?listen('listen',s.kind==='spell'?'法术':'技能'):''
  ].join('')
  return (controls?'<div class="audition">'+controls+'</div>':'')+details(s)
}
export function deck(d,tab,inspect){
  const f=fa(d.faction),items=[[...f.units].sort((a,b)=>Number(!!spec(a).leader)-Number(!!spec(b).leader)),f.spells,Object.keys(BUILDINGS)][tab]
  const counts=new Map()
  for(const id of d.cards)counts.set(id,(counts.get(id)||0)+1)
  const id=inspect||items[0],full=d.cards.length>=DECK_SIZE
  const chosen=[...counts.keys(),...d.buildings]
  return box('出战编队','FORMATION',`<div class="tabs">${opts(['专属兵种','战术卡牌','强力建筑'],String(tab),'tab')}<span><span class="deck-faction">${f.name}　/　</span>${tab===2?'选 3 种建筑':'每种最多 3 张'}</span></div>
  <div class="deckgrid"><div class="pool ${['fighters','spells','buildings'][tab]}">${items.map(cid=>poolCard(spec(cid),counts.get(cid)||Number(d.buildings.includes(cid)),full)).join('')}</div><section id="inspect">${inspection(spec(id))}</section></div>
  <div class="strip">${chosen.map(i=>btn('remove:'+i,`<span>${spec(i).name}</span>${counts.has(i)?'<strong>×'+counts.get(i)+'</strong>':''}<i>×</i>`,counts.has(i)?'':'infra','移除全部'+spec(i).name)).join('')}</div>`,
  (tab===0?btn('gallery:'+id,'兵种图鉴','secondary'):'')+btn('standard','推荐编队','secondary')+`<span class="deck-count">卡牌 <b class="${full?'complete':''}">${d.cards.length}/${DECK_SIZE}</b>　建筑 <b class="${d.buildings.length===BUILDING_SLOTS?'complete':''}">${d.buildings.length}/${BUILDING_SLOTS}</b></span>`+btn('saveDeck','完成编队','primary','',!isCompleteLoadout(f,d)),'wide formation')
}
export function manual(){
  return box('作战手册','FIELD GUIDE',`<article>
    <h3>01　摧毁敌方全部主基地</h3>
    <p>常规对战从两侧一级矿随机选取出生点，己方开局显示在左侧。双人队伍在同侧分开部署，行动顺序不变。海嗣围剿中四家随机登陆，海嗣基地位置固定。重新开局会重新分配位置，读档${import.meta.soloBuild||import.meta.xmetaBuild?'':'和联机重连'}保留原局。</p>
    <p>选一张兵种牌，点己方基地周围的金色格部署。新兵和增援入场当轮整备，从下一轮己方行动时开始作战。「预备队令」可让新兵提前移动。选中已就绪的部队，点青色格移动，再普攻或使用技能。红色格可攻击，受击方不会自动还击。悬停或轻点目标，血条上的斜纹表示预计损失，红色标签提示击杀或摧毁。触屏再点一次确认。行动完毕后点击「结束回合」。</p>
    <p>常规对局的电脑有四档难度。统帅会推演移动后的攻击与技能，并估算下一轮的威胁。四档共用相同的费用和抽牌规则。均衡兼顾兵力与领袖，快攻优先派出机动部队，攻坚会更早为领袖留费。</p>
    <h3>特别行动　海嗣围剿</h3>
    <p>四个联军阵营各一席，按 1 至 4 号依次行动，每人独立采矿、抽牌和建造。${import.meta.soloBuild?'你指挥一支联军，另外三支由电脑指挥。':'单人时队友由电脑指挥，联机时房主可让电脑补齐空位。'}每轮最后由海嗣行动，按难度固定获得 ${LEVELS.map(d=>d.income).join(' / ')} 源石，可从任意存活基地旁部署全部海嗣兵种。先击破三座固定主教，切断庇护，再击败伊莎玛拉。增援中的可移动主教不会产生庇护。联军四艘战舰全部被毁则失败。</p>
    <h3>02　转场开采源石</h3>
    <p>基地每回合可移动 1 格、普攻 2 格内目标，技能单独使用。回合开始为紧邻友军恢复 15% 生命。基础收入 12，基地在一、二、三级矿上每轮分别额外开采 14、20、30 源石。常规矿点可供基地连续开采 8 轮，源石钻场采量减半。溟痕环礁的矿不会枯竭。基地上方出现「未采矿」时，请转移到有余量的矿格。选中矿格或基地可查余量。</p>
    <h3>03　手牌与建筑</h3>
    <p>兵种和战术合计 24 张，每种最多 3 张，另选 3 种建筑。每席每轮部署上限 2，每席最多 7 名正规兵。每两轮抽 1 张，手牌上限 6，可花 30 补抽。首轮行动前可整手重抽一次。第 10 回合起可在基地两格内免费建造。按亮起的「投放建筑」，手牌会切换成 3 张建筑牌。选一张再点金色格建造，建好后自动恢复手牌。取消不消耗机会，未用次数不叠加。按钮显示剩余回合数，建造后冷却 10 回合。设施每轮损失 15% 耐久。临时增援从下轮起自动作战三轮。</p>
    <h3>04　夺取信标</h3>
    <p>至纯源石是带有发光方印的黑色多面体，首颗在第 3 回合预告落点，第 5 回合落地。上一颗交付到基地后再过 3 回合，下一颗才会落地。落地前两轮显示虚影，运输中和掉落后都不会刷新。踏入已降落的信标格并带回己方基地旁，奖励 50 源石和一张手牌。携带者阵亡会掉落信标，基地紧邻信标时可直接接收。</p>
    <h3>05　利用地形</h3>
    <p>上高台多花 1 移动力，剩 1 点也可攀登。低处远射高处多耗 1 格射程。普通岩石有 ${ROCK_HP} 耐久，环礁岩石有 ${REEF_ROCK_HP} 耐久，可遮挡低处射线。橙色闪烁格预告危险。点地块检查矿藏和危险区。</p>
    <h3>06　视角与编成</h3>
    <p>拖动或 WASD 平移，滚轮或双指缩放。右键或 Esc 取消。数字键 1 至 6 选择手牌，空格结束回合。悬停或长按卡牌查看模型和能力。编队中用「＋」「−」逐张调整，点下方已选项可移除整组。建筑模式下数字键 1 至 3 选择建筑。电脑独立携带卡组和建筑。1 对 2 的两名对手各有自己的牌库，初始源石为 58 和 57，平分每轮 12 点基础收入，共用建造冷却。2 对 2 中，每人独立选择阵营、指挥部队，分别计算源石、牌库、手牌与建造冷却。1 号与 3 号、2 号与 4 号组队。信标奖励归接收基地的玩家。${import.meta.soloBuild?'进度保存在当前设备的浏览器中。':'联机使用每人在舰桥选定的出战编队。'}</p>
    ${import.meta.soloBuild?'':'<p>联网对战轮到你时，断线满 3 秒或连续 10 秒无有效操作，系统将自动跳过本次行动。移动、部署、攻击、抽牌等成功操作会重新计时。选中棋子、查看手牌和打开菜单不会延长时间。'+(import.meta.xmetaBuild?'房主离开会关闭房间，请勿刷新对局页面。':'断线 45 秒内可在原标签页刷新重连。')+'</p>'}
  <h3>07　阵营与领袖</h3><p>每个阵营有 15 名可编入的棋子。带金冠的两名领袖均需 120 源石。杰斯顿首次倒下后切换为近战形态。银枪天马可拦截经过身边的敌兵。海嗣基地伊莎玛拉默认为鱼形。在舰桥选择海嗣，点击「换肤」可更换本机外观，属性与技能不变。</p>${F.map(f=>`<p><b>${f.name}</b>　${f.desc}</p>`).join('')}
    <h3>08　地形与战术</h3><p>用血晶暂时封路，或用破障赛道拆除障碍。冻土高台与涨潮淹没可临时改变高低差。临时地形保留 3 轮，点选地块可查恢复回合。召回、换位和牵引会改变信标的交付位置。灰色的战术牌需要满足目标条件，悬停或长按可查看说明。</p>
    <h3>09　持续区域与状态</h3><p>区域效果在放置方后续每轮开始时结算，覆盖中心及邻格。移入会生效，移出可躲避。同队同类区域重叠时只结算一次。两种颜色的小菱形分别代表我方和敌方，数量代表剩余轮数。点选地格或单位可查看具体影响。</p>
    ${Object.values(ZONES).map(([name,desc])=>'<p><b>'+name+'</b>　'+desc+'</p>').join('')}
    ${Object.values(keywords).map(d=>'<p>'+d+'</p>').join('')}
    <p>轻装指生命上限不超过90的单位，重装则高于90。孤立指目标相邻六格没有同队单位。每层蜕变永久增加5点普攻伤害，最多3层。</p>
    </article>`,btn('close','返回','primary'))
}
const rank=s=>s.leader?'<em class="leader-badge"><svg viewBox="0 0 20 14" aria-hidden="true"><path fill="currentColor" d="M1 2l5.5 4L10 0l3.5 6L19 2l-2 9H3ZM3 12h14v2H3Z"/></svg>领袖</em>':''
const handCard=(s,i,sel,can)=>`<button data-action="play:${i}" data-spec="${s.id}" class="handcard ${s.leader?'leader':''} ${sel?'selected':''} ${!can?'dim':''} ${s.kind}">
  <small>◆ ${s.cost}</small>${rank(s)}${visual(s)}<b>${s.name}</b><span>${s.kind==='spell'?'战术 · '+(s.skill.range||'自身')+(s.skill.range?' 格':''):'攻 '+s.atk+'　移 '+s.move}</span></button>`
function buildingCard(s,i,sel,can){
  const label=can?(sel.index===i?'选择落点':s.id==='mine'?'限矿点':s.range?'范围 '+s.range+' 格':'基地周围'):'无可用位置'
  return `<button data-action="facility:${i}" data-spec="${s.id}" class="handcard building ${sel.index===i?'selected':''} ${can?'':'dim'}" aria-pressed="${sel.index===i}" aria-label="${s.name}，${label}">
    <small>${i+1}　免费</small>${visual(s)}<b>${s.name}</b><span>${label}</span></button>`
}
function tileEffects(g,t,team){
  if(!t)return []
  const owner=n=>n===team?'我方':'敌方'
  const zones=(g.fields||[]).filter(z=>dist(t,z)<=z.radius && ZONES[z.kind])
    .map(z=>owner(z.team)+' · '+ZONES[z.kind][0]+'　余 '+z.remaining+' 轮　'+ZONES[z.kind][1])
  for(const z of g.shells||[])if(dist(t,z)<=(z.radius||0))
    zones.push(owner(z.team)+' · 第 '+z.round+' 回合落点　基础伤害 '+(z.damage??60))
  for(const q of g.pieces)if(!q.status.stun&&['jammer','charger','furnace'].includes(q.spec)&&dist(q,t)<=spec(q.spec).range)
    zones.push(owner(q.team)+' · '+spec(q.spec).name+'　'+spec(q.spec).desc)
  return zones
}
function sideRoster(g,ids,seat){
  return '<div class="side-roster">'+ids.map(id=>{
    const f=fa(g.teams[playerId(g,id)].faction)
    const ship=g.pieces.find(p=>p.seat===id&&spec(p.spec).kind==='base')
    const label=seat===id?'我':id%2===seat%2?'友':'敌'
    return `<div class="commander ${g.turn===id?'acting':''}" data-seat="${id}">
      <i>${label}${g.seats.indexOf(id)+1}</i>${badge(f.id)}<strong>${f.name}</strong><span>${ship?'HP '+ship.hp:'已破'}</span></div>`
  }).join('')+'</div>'
}
function alliedShips(g,seat){
  return '<div class="fleet-health">'+LANDINGS.map((_,id)=>{
    const ship=g.pieces.find(p=>p.seat===id&&p.spec===fa(g.teams[id].faction).base)
    const who=id===seat?'我':g.bots?.includes(id)?'机':'友'
    return `<span class="${g.turn===id?'current':''}" data-seat="${id}"><i>${who}${id+1}</i><strong>${fa(g.teams[id].faction).name}</strong> ${ship?.hp??'×'}</span>`
  }).join('')+'</div>'
}
function seaStatus(g){
  const n=bishops(g).length,heart=g.pieces.find(p=>p.fort==='heart')
  return `<div class="sea-status"><span>伊莎玛拉　${heart?.hp||0}</span>
    <b>${n?'主教庇护　'+'◆'.repeat(n)+'◇'.repeat(3-n):'庇护解除'}</b></div>`+badge('seaborn')
}
export function battle(g,seat,sel,legal,collapsed,sound,fast,online){
  const team=sideOf(g,seat),four=g.mode==='2v2',raid=g.mode==='raid'
  const multi=four||g.mode==='1v2'
  const us=g.teams[seat],them=g.teams[1-team],me=g.turn===seat,act=me?legal:[]
  const count=g.pieces.filter(p=>p.seat===seat&&spec(p.spec).kind==='unit').length
  const grounded=g.pieces.some(p=>p.seat===seat&&p.status?.grounded)
  const hp=id=>g.pieces.filter(p=>p.team===id&&spec(p.spec).kind==='base').reduce((n,p)=>n+p.hp,0)
  const danger=hazardInfo(g)
  const has=(type,index)=>act.some(a=>a.type===type&&(index==null||a.index===index))
  let p=g.pieces.find(p=>p.id===sel?.id),panel='',hint=me&&grounded?'本回合部署受阻，仍可使用战术和调动场上部队':''
  const t=g.tiles.find(t=>t.c===(p||sel)?.c&&t.r===(p||sel)?.r)
  const terrain=t?.temporary
  const temporary=terrain?terrainNames[terrain.kind]+' · R'+terrain.until+' 恢复'+(terrain.kind==='freeze'&&!raid?'，封存 '+terrain.before.stock+' 源石':''):''
  const fields=[temporary,...tileEffects(g,t,team)].filter(Boolean).map(txt=>'<p class="keyhelp">'+txt+'</p>').join('')
  const wait=buildWait(g,seat),ready=has('build')
  const building=sel?.kind==='build'
  const buildText=wait?'建筑 · 剩'+wait+'回合':building?'返回手牌':me&&!ready?'无可用位置':'投放建筑'
  const buildTitle=wait?'还有 '+wait+' 回合可建造':building?'取消建造，返回手牌':!me?'等待你的回合':ready?'选择建筑，建成后冷却 10 回合':'基地两格内没有可用位置'
  const yieldRate=t?.mine?Math.min(t.stock,YIELD[t.mine]*(p?.spec==='mine'?0.5:1)):0
  const mine=t?.mine?'源石矿 '+t.mine+' 级　'+(raid?(t.stock?'无限':'暂时封存'):'余 '+t.stock)+'　每轮 +'+yieldRate:''
  if(p){
    const s={...(p.fort?fortSpec(p):spec(p.spec)),atk:attackPower(p),range:attackRange(p),skill:activeSkill(p)},can=act.some(a=>a.type==='skill'&&a.id===p.id)
    const effects=Object.entries(p.status||{}).filter(([,n])=>n).map(([k,n])=>k==='broken'?'折刺（永久）':(STATUSES[k]||k)+' '+n+(['corrosion','corroded','nerve','blood','trance','shell','veil','molt','echo','capacitor'].includes(k)?'层':'回合')).join('　')
    panel=`<section class="pieceinfo"><div class="phead">${raid&&p.team===0?'联军 '+(p.seat+1)+' 号':multi?(p.seat===seat?'自己':p.team===team?'队友':'敌方')+' '+(g.seats.indexOf(p.seat)+1)+' 号':p.team===team?'友方':'敌方'}　<b>${s.leader?'♛ ':''}${s.name}</b>${ib('cancel','close','关闭')}</div>
      ${p.fort?'<p class="yellow">'+(p.fort==='bishop'?'固定分基地 · 维持主基地庇护':bishops(g).length?'主教庇护 · 免疫伤害':'庇护解除 · 可攻击主基地')+'</p>':''}
      ${p.released?'<p class="yellow">杀手形态 · 近战</p>':''}
      ${p.unbound?'<p class="yellow">已解放'+(s.passive?.code==='freed'?' · 普攻 +12':'')+'</p>':''}
      <p>HP ${p.hp}/${p.maxHp||s.hp}　${s.maxEnergy?'ϟ '+p.energy+'/'+s.maxEnergy:''}${p.shield?'　护盾 '+p.shield:''}</p>
      <p>攻击 ${s.atk||0}${p.status.blood?'（沸血普攻 +'+bloodBonus(p)+'）':''}　射程 ${s.range||0}　移动 ${s.move||0}</p>
      ${effects?'<p class="yellow">'+effects+'</p>':''}${p.remains?'<p class="yellow">可吞食遗骸　'+p.remains+'</p>':''}
      ${p.submerged?'<p class="yellow">潜地中 · 下回合出土'+(p.aftershock?'并震荡邻格':'')+'</p>':''}
      ${s.passive?.code==='hound'&&p.stride?'<p class="yellow">已移动 '+p.stride+' 格　普攻 +'+Math.min(10,p.stride*2)+'　撕咬 +'+p.stride*s.skill.fx.step+'</p>':''}
      ${s.passive?.code==='wasp'&&p.status.broken?'<p class="yellow">长刺已折 · 冲锋失效</p>':''}
      ${s.kind==='summon'?'<p class="yellow">自动行动剩余 '+p.ttl+' 次</p>':''}
      ${p.split?'<p class="yellow">已分裂</p>':''}
      ${s.passive?.code==='crusher'?'<p class="yellow">'+(p.hits%3===2?'下一次普攻可眩晕敌兵':'眩晕打击　'+((p.hits||0)%3)+'/3')+'</p>':''}
      ${p.startled?'<p class="yellow">惊醒 · 下次普攻附加神经损伤</p>':''}
      ${mine?'<p class="yellow">'+mine+'</p>':''}${fields}
      ${s.skill?`<p><b>${s.skill.name}</b>　${s.skill.desc}</p>`:''}
      ${s.passive?`<p><b>${s.passive.name}</b>　${s.passive.desc}</p>`:''}
      ${s.desc?'<p>'+s.desc+'</p>':''}
      ${Object.entries(keywords).filter(([key])=>p.status[key]).map(([,d])=>'<p class="keyhelp">'+d+'</p>').join('')}
      ${me&&p.seat===seat&&s.skill?`<div>${btn('skill','ϟ '+(s.skill.fx.energyVolley?'全部 · '+p.energy+'击':s.skill.cost)+'　'+s.skill.name,sel.kind==='skill'?'active':'secondary','',!can)}${btn('wait','待命','secondary','',!act.some(a=>a.type==='wait'&&a.id===p.id))}</div>`:''}
    </section>`
    hint=sel.kind==='skill'?(s.skill.target==='self'?'点选自身发动技能':s.skill.name+'　·　选择'+({ally:'友方',enemy:'敌方',empty:'空格',tile:'地块'}[s.skill.target]||'')+'目标'):p.seat===seat&&me?(p.acted?'已行动':(p.moved?'已移动':'青色格移动')+'　·　红色格攻击'):'查看单位'
  }else if(sel?.kind==='tile'&&t){
    if(fields)panel='<section class="pieceinfo"><div class="phead"><b>区域效果</b>'+ib('cancel','close','关闭')+'</div>'+fields+'</section>'
    hint=[t.rock?'岩石 · 耐久 '+t.rock:t.high?'高台':t.river?'河道':'平地',mine,t.hazard?'危险区 · '+mapOf(g.map).desc:''].filter(Boolean).join('　')
  }else if(sel?.kind==='play'){
    const s=spec(us.hand[sel.index])
    hint=s.kind==='spell'?s.name+'　'+s.skill.desc+(s.skill.target==='self'?'　点己方基地确认':''):s.name+'　点击基地邻近金色格部署'
  }else if(building){
    const b=BUILDINGS[us.buildings[sel.index]]
    hint=b?b.name+'　·　点击金色格建造　'+b.desc:'选择一张建筑牌，再点击基地两格内的金色格'
  }
  if(p?.marchRound===g.round)hint='预备队令 · 本轮仅可移动'
  if(p?.resetRound===g.round&&!p.acted)hint='紧急重载 · 仅可再次施法'
  if(p?.rallyRound===g.round&&!p.acted)hint='再战血契 · 仅可再次普攻'
  if(p?.bornRound===g.round)hint='入场整备中　·　下一轮开始行动'
  else if(p&&p.seat===seat&&me&&!p.acted&&sel.kind!=='skill'){
    if(p.marchRound===g.round)hint=p.moved?'已完成转移　·　本回合不能攻击或施法':'仅可移动　·　青色格选择落点'
    else if(p.resetRound===g.round)hint='紧急重载　·　可再次释放技能'
    else if(p.rallyRound===g.round)hint='再战血契　·　可再普攻一次'
  }
  if(raid&&me&&!sel&&g.round===1&&g.starts?.[seat]){
    const start=g.starts[seat]
    const corner=(start.c<g.cols/2?'左':'右')+(start.r<g.rows/2?'上':'下')
    hint='我方 P'+(seat+1)+' 从'+corner+'方登陆　·　选牌后点基地邻格部署'
  }
  const player=raid?(me?'我的回合':g.turn===SEA?'海嗣行动':(g.turn+1)+'号行动'):multi?(me?'我的回合':(g.turn%2===team?'队友':'敌方')+(g.seats.indexOf(g.turn)+1)+'号行动'):me?'我方行动':!import.meta.soloBuild&&online?'对方行动':'敌方行动'
  const left=raid?alliedShips(g,seat):multi?sideRoster(g,four?[seat,seat^2]:[seat],seat):`${badge(us.faction)}<strong>${fa(us.faction).name}</strong><span>HP ${hp(team)}</span>`
  const right=raid?seaStatus(g):multi?sideRoster(g,[1-team,3-team],seat):`<span>HP ${hp(1-team)}</span><strong>${fa(them.faction).name}</strong>${badge(them.faction)}`
  return `<div class="battle ${collapsed?'folded':''}">
    <div class="bar ${raid?'squads coalition':multi?'squads':''}"><div class="side blue">${ib('pause','menu','战局菜单')}${left}
      <div class="reserves"><b class="yellow">${icon('gem')}${us.gold} <small>+${income(g,seat)}</small></b><small>${count}/7 人</small></div>
    </div><div class="round"><small>ROUND</small><div class="round-number"><b>${String(g.round).padStart(2,'0')}</b>${!import.meta.soloBuild&&online?'<time id="turnClock" title="连续 10 秒无有效操作或断线 3 秒将自动跳过回合" hidden></time>':''}</div><span>${player}</span></div>
    <div class="side red"><small>${mapOf(g.map).name}${raid?' · '+tier(g.difficulty).name:''}</small>${right}${audio(sound)}</div></div>
    <div class="warning ${danger.warning?'alarm':''}">${raid?(bishops(g).length?'击破主教　'+(3-bishops(g).length)+' / 3':'击败伊莎玛拉')+'　·　矿脉无限':danger.text}</div>
    <div class="commands">${ib('center','center','恢复视角')}${ib('log','stats','战况记录')}${ib('help','book','作战手册')}${!online?btn('speed',fast?'3×':'1×','ib','切换电脑行动速度'):''}</div>
    ${panel}
    <div class="dock">
      <div class="hint">${hint||(!me?raid?(g.turn===SEA?'海嗣行动　·　每轮 +'+tier(g.difficulty).income+' 源石':'等待 '+(g.turn+1)+' 号 · '+fa(g.teams[g.turn].faction).name+' 行动'):multi?'等待'+(g.seats.indexOf(g.turn)+1)+'号 · '+fa(g.teams[playerId(g,g.turn)].faction).name+'行动':!import.meta.soloBuild&&online?'等待对手行动':'电脑正在行动':us.hand.length?'选择手牌部署，或点选战场单位':'点选战场单位或补抽手牌')}${sel?ib('cancel','close','取消'):''}</div>
      <div class="deckops">${building?
        '<small>本轮可建 1 座</small><strong>强力建筑</strong><small>建造后冷却 10 回合</small>':`
        <small>牌库 ${us.deck.length}　手牌 ${us.hand.length}/6</small>
        ${btn('draw',icon('plus')+'抽牌 ◆30','secondary','',!has('draw'))}
        ${has('mulligan')?btn('mulligan',icon('flip')+'重抽手牌','violet'):btn('inspectHand',icon('deck')+'查看牌库','secondary')}
      `}</div>
      <div class="cards${building?' facilities':''}">${building
        ?us.buildings.map((id,i)=>buildingCard(BUILDINGS[id],i,sel,has('build',i))).join('')
        :us.hand.map((id,i)=>handCard(spec(id),i,sel?.kind==='play'&&sel.index===i,has('play',i))).join('')}</div>
      <div class="endops">
      ${btn('build',icon('tower')+buildText,building?'active':ready?'active build-ready':'secondary',buildTitle,!ready)}
      ${btn('end',me?'结束回合'+icon('go'):'等待行动','primary','',!me)}
      </div>${btn('fold',icon('arrow'),'fold','收起或展开手牌')}
    </div>
  </div>`
}
export function results(g,seat,net){
  const team=sideOf(g,seat),four=g.mode==='2v2',raid=g.mode==='raid'
  const trio=g.mode==='1v2'&&g.teams.length===3
  const order=raid||trio?g.seats:four?[seat,seat^1,seat^2,seat^3]:[seat,1-seat]
  return box(g.winner===team?'作战胜利':g.winner===-1?'战平':'作战失利','REPORT',`
    <h3>${mapOf(g.map).name}${raid?' · '+tier(g.difficulty).name:!net&&diff[g.difficulty]?' · '+diff[g.difficulty]:''}　/　第 ${g.round} 回合</h3>
    ${raid?'<p>击破主教 '+(3-bishops(g).length)+' / 3　·　伊莎玛拉剩余 '+(g.pieces.find(p=>p.fort==='heart')?.hp||0)+' HP</p>':''}
    <div class="report${raid?' coalition-report':''}">${order.map(id=>{
      const {faction,stats}=g.teams[playerId(g,id)]
      const label=raid?(id===SEA?'敌方 · 电脑':(id===seat?'自己':g.bots?.includes(id)?'电脑':'队友')+' · '+(id+1)+' 号'):four||trio?(id===seat?'自己':id%2===team?'队友':'敌方')+' · '+(g.seats.indexOf(id)+1)+' 号':''
      return `<section>${label?'<small>'+label+'</small>':''}<h3>${badge(faction)} ${fa(faction).name}</h3><p>累计源石　${stats.income}</p><p>击破目标　${stats.kills}</p><p>回收信标　${stats.beacons}</p></section>`
    }).join('')}</div>`,
    btn('home','返回舰桥','secondary')+(net?'':btn('restart','再来一局','primary')),'narrow',false)
}
