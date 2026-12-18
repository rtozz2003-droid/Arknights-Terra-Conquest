import {SPECS} from '../roster.js'
import {signature,strikePhase} from '../fx/signatures.js'

export const EVENT_LABELS={
  move:'移动',landing:'落脚',damage:'独立伤害',heal:'治疗',shield:'获得护盾',resist:'护盾抵挡',death:'阵亡',
  spawn:'部署与召唤',build:'建造',turn:'回合开始',draw:'抽牌结算',mine:'采矿',beacon:'信标交付',hazard:'地形危害',
  terrain:'地形变化',status:'状态变化',
  ritual:'血契祭坛',fog:'极夜黑雾',arena:'荣光赛场',grid:'谐振电网',tide:'活性溟痕'
}
export const PASSIVES=['破枷再起','移形换影','惊惧扩散','凝血归来','破土震荡','眩晕打击','折刺','应激分裂','侵蚀爆发','神经爆发','誓约守护','部署封锁','伏击截停']
export const EVENT_KEYS=[...Object.keys(EVENT_LABELS),...PASSIVES]

export function actionKey({id,type,released,impact}){
  return id+(id==='columbia_15'&&released?'_released':'')+'.'+(impact?'impact':type)
}

// Entries in roster order (base, summon, 01–15, then t1–t8). Each describes
// the approach, the contact transient, the resonant tail, tuning in semitones
// and optional extra articulation. Delayed landings have separate cues.
const attack={},skill={}
function arrange(faction,units,spells){
  units.forEach(([a,b],i)=>{
    const id=faction+'_'+(i===0?'base':i===1?'spawn':String(i-1).padStart(2,'0'))
    attack[id]=a
    skill[id]=b
  })
  spells.forEach((s,i)=>skill[faction+'_t'+(i+1)]=s)
}

arrange('kazdel',[
  ['fire blast gong -2','choir gong bell -2 chord'],
  ['claw split drop 3','shade plate pulse 3'],
  ['cut bell edge 1','bell bell horn -3 toll'],
  ['lunge edge thud -2','rush plate grit 0 gallop'],
  ['orb snap choir 1','choir orb bell 0 twin'],
  ['cut plate shade -2','drain gong shade 1'],
  ['whiz split chain -1 double','shade lock chain -2 bind'],
  ['drain claw blood 3','pulse split blood -1 return'],
  ['shade orb snap -3','choir shade veil -4 hush'],
  ['cut edge ember 0 double','ember edge blast 1 slash'],
  ['lunge snap veil 2','shade bell choir 2 chord'],
  ['orb glint thud -1','rise glint harp -2 climb'],
  ['arc zap bell -2','coil arc shade -3'],
  ['rush slam grit -4','growl slam split -2 shatter'],
  ['foam crack shade -3','choir harp bloom -2 climb'],
  ['veil split glint 3 twin','shade crack veil 2 fracture'],
  ['blood edge drain -3 return','rite pulse choir -4 coronation']
],[
  'gong bell horn 2 recall','veil split drain 1 shatter','drain pulse gong -2 return','blood crack lock 0 bulwark',
  'choir veil glint 2 twin','pulse ice harp 0 climb','gong grit slam 0 shatter','blood horn pulse -1 chord'
])
arrange('ursus',[
  ['fire blast grit -4','wind ping lock -2 mark'],
  ['growl snap claw 4','howl horn wing 3'],
  ['growl split thud -1','growl howl step 0 gallop'],
  ['cut thud edge -3','motor rush plate -3 gallop'],
  ['twang snap whiz 3','wing slam wind 2'],
  ['lunge plate crack -2 double','whiz edge plate -1'],
  ['orb ice shade -3','wind ice drain -2 return'],
  ['fire slam ember 2','motor ping servo 2 mark'],
  ['cut lock chain 0','horn lock plate -1 bind'],
  ['wind orb ice 0','rise glacier ice 1 shatter'],
  ['motor grit crack -4','motor grit rush -4 dive'],
  ['growl claw thud 2','growl snap rush 2 gallop'],
  ['chain slam plate -4','chain crack grit -4 shatter'],
  ['cut edge shade -5 hush','shade gong veil -5 dusk'],
  ['servo beam snap -1','scan ping horn -3 mark'],
  ['lunge crack whiz -2','rush split edge 1 gallop'],
  ['wind bell ice 2 toll','frost glacier horn -3 avalanche']
],[
  'glacier slam plate -2 bulwark','rush slam plate -2 gallop','horn step gong -2 gallop','servo ping ice -1 mark',
  'wing shade wind -3 hush','howl step growl 2 gallop','grit ice glacier -3 freeze','wind whiz wing 2 sweep'
])
arrange('kazimierz',[
  ['coil beam glint 1','horn bell harp 1 chord'],
  ['lunge edge pulse 3','pulse harp glint 2 climb'],
  ['claw lock split 2','cut snap lock 3 double'],
  ['whiz plate edge 2','horn plate bell 2 gallop'],
  ['twang snap edge 1','veil twang whiz 3 focus'],
  ['growl slam ember 1','pulse blast horn 2'],
  ['twang plate thud -3','lunge split plate -2 focus'],
  ['lunge edge bell 0','rise gong glint 3 toll'],
  ['servo beam coin 3','scan coin harp 2 climb'],
  ['cut split edge 3 double','veil snap shade 3 hush'],
  ['rise orb ember 2','harp ping glint 2 mark'],
  ['whiz split shade -2 double','shade horn veil -2 twin'],
  ['cut edge whiz 4','veil edge ember 3 slash'],
  ['rush slam gong -3','horn slam gong -4 shatter'],
  ['twang thud glint -1','twang ping whiz 0 mark'],
  ['cut plate blood -2 double','pulse edge chain -2 blades'],
  ['wing lunge laurel 2 focus','joust glint horn 2 flight']
],[
  'glint coin bell 0 climb','horn slam crack 1 shatter','horn lock bell 3 bind','harp pulse horn 2 chord',
  'wing glint bell -1 swap','horn ping harp 1 mark','joust horn lock -2 sweep','surf horn bell 3 chord'
])
arrange('columbia',[
  ['coil beam arc -3','motor zap scan 0 climb'],
  ['servo zap snap 4','scan arc glint 3'],
  ['arc zap crack 2','coil zap arc 2 double'],
  ['cut thud lock -1','servo plate lock 0 bind'],
  ['beam snap piston 1','servo glint coil 1 climb'],
  ['cut edge ice 2','lock ice glint 1 twin'],
  ['scan arc ping 2','coil zap beam 3 volley'],
  ['motor piston slam -4','motor piston plate -3'],
  ['cut snap plate 3','servo rush whiz 2'],
  ['lunge slam plate -2','motor slam drain -2 return'],
  ['fire thud blast -1','coil blast ember -2'],
  ['servo beam plate -2','scan arc lock 1'],
  ['cut thud snap 2','chain thud snap 3'],
  ['chain plate thud 0 double','motor split chain 0 shatter'],
  ['servo edge zap 1','coil plate zap -1 gallop'],
  ['servo piston arc -2 double','motor volt blast -1 clamp'],
  ['chain snap lock -2 focus','lock zap gong 1 prison']
],[
  'volt zap coil 1 circuit','servo lock piston 0 pull','arc drain ping 2 swap','beam drain scan -1 return',
  'motor lock ping 3 climb','servo zap beam -1 volley','chain glint bloom 0 shatter','motor piston volt -2 reload'
])
arrange('seaborn',[
  ['current splash echo 1 twin','whale surf bloom -1 tide'],
  ['drop snap foam 4','foam veil drop 3 hush'],
  ['claw snap drop 3','echo zap split 3 double'],
  ['claw crack thud -2','deep grit crack -2 shatter'],
  ['drop orb splash 4','rise echo drop 3 climb'],
  ['surf splash echo 1','call echo foam 1 twin'],
  ['claw split splash 1','rush claw splash 2 slash'],
  ['surf thud grit -2','call crack deep -2 shatter'],
  ['whiz crack drop 2 double','echo split whiz 1 volley'],
  ['lunge split call -2','call slam surf -1 gallop'],
  ['growl snap crack -1','crack howl echo 2 twin'],
  ['deep slam splash 1','surf splash deep 1'],
  ['foam drop snap 1','foam snap drop 0 triple'],
  ['foam split deep -2 triple','pulse crack foam -1 tendrils'],
  ['foam orb drop 1','whale bloom drop 1 tide'],
  ['pulse orb zap -2','call drain foam -2 return'],
  ['growl claw splash -2 slash','call deep drain -4 consume']
],[
  'surf grit foam 1 shatter','deep claw splash -2 pull','drop snap foam 3 triple','call crack bloom 2 climb',
  'foam crack bloom -2 climb','splash deep veil -1 dive','surf splash call 1 tide','drain drop bloom 3 return'
])
attack.seaborn_injector='drop crack grit 3'
skill.seaborn_injector='foam zap echo 4'
attack.seaborn_split='echo orb drop 2'
skill.seaborn_split='call pulse splash 2'
attack.turret='coil beam lock 0'
attack.roller='motor slam grit -5'
skill.mortar='lock ping scan -4 mark'
const landings={
  ursus_base:'fall blast ice -4',ursus_06:'whiz blast grit -1',ursus_13:'fall slam blast -2',
  ursus_t4:'wind blast plate 1',kazimierz_09:'rise blast ember 2',
  kazimierz_13:'whiz edge crack 1 volley',kazimierz_t6:'fall slam bell 2',mortar:'fall blast grit 0'
}

// Timing is in ms on the animation clock. With no actual targets supplied
// the gallery plays the full chain or combo. In a match use resolved hits.
export function actionScore({id,type,duration,impact=false,arrivals,strikes,released=false}){
  const cast=type==='skill'&&!impact
  const entry=id==='columbia_15'&&released&&!impact?(cast?'cut edge piston -2 prison':'lunge split lock -1 double')
    :(impact?landings:cast?skill:attack)[id]
  if(!entry)return []
  const [lead,hit,tail,key,style]=entry.split(' ')
  const ms=duration??(cast?870:650),contact=ms*(cast?.58:.5)
  const fx=cast?((released&&SPECS[id]?.releasedSkill)||SPECS[id]?.skill)?.fx:null
  const faction=SPECS[id]?.faction,spell=cast&&SPECS[id]?.kind==='spell'
  const wind=impact?.32:signature(id,type,released)?.wind??(cast?.18:.28)
  const release=wind*contact
  const plan=[]
  const note=(at,voice,gain,shift=0,part='accent')=>plan.push({
    at,voice,gain,pitch:2**((+key+shift)/12),part,contact:part==='hit'
  })
  const pre=(fraction,voice,gain,shift)=>note(release+fraction*(contact-release),voice,gain,shift)
  const after=(delay,voice,gain,shift)=>note(contact+delay,voice,gain,shift)
  note(release,lead,cast||impact?.25:.21,0,'release')
  if(spell)pre(.05,({kazdel:'rite',ursus:'frost',kazimierz:'laurel',columbia:'relay',seaborn:'current'})[faction],.119,-3)
  if(cast&&!spell&&!style){
    const detail=({kazdel:'veil',ursus:'wind',kazimierz:'wing',columbia:'relay',seaborn:'current'})[faction]
    if(detail&&detail!==lead)pre(.34,detail,.083,-3)
  }
  switch(style){
    case 'gallop':
      if(faction==='kazimierz'||faction==='kazdel')pre(.08,'joust',.23,1)
      else for(let i=0;i<3;i++)pre(.14+i*.31,'step',.105+i*.026,i-2)
      break
    case 'toll':pre(.41,tail,.14,-5);after(205,hit,.19,7);break
    case 'chord':pre(.32,lead,.18,7);after(85,hit,.16,4);after(162,hit,.115,7);break
    case 'twin':pre(.36,lead,.17,-5);after(135,tail,.16,7);break
    case 'double':pre(.51,lead,.14,4);after(74,hit,.16,3);break
    case 'slash':pre(.33,'cut',.21,4);pre(.71,'cut',.24,1);after(101,hit,.21,-4);break
    case 'triple':pre(.25,lead,.16,5);after(77,hit,.16,4);after(154,hit,.15,7);break
    case 'volley':pre(.33,lead,.16,3);pre(.75,lead,.16,7);after(88,tail,.13,-3);break
    case 'hush':pre(.53,'veil',.17,-4);after(117,lead,.09,-7);break
    case 'climb':pre(.26,tail,.12,-5);pre(.72,tail,.14,0);after(136,hit,.145,7);break
    case 'return':pre(.56,'pulse',.149,-2);after(134,'drain',.19,3);break
    case 'shatter':pre(.78,'grit',.154);after(91,tail,.19,-5);break
    case 'bind':pre(.37,'chain',.16,-3);after(126,'lock',.17,-3);break
    case 'mark':pre(.41,'ping',.15,-5);after(135,'ping',.145,7);break
    case 'focus':pre(.36,'lock',.174);pre(.78,'whiz',.2);break
    // Countermotion, spatial displacement and terrain have their own cues.
    case 'recall':pre(.22,'bell',.16,-5);pre(.66,'rush',.14,-3);after(177,'bell',.13,7);break
    case 'bulwark':pre(.42,'grit',.14,-2);pre(.76,'rise',.135,4);after(141,'plate',.125,-7);break
    case 'freeze':pre(.26,'ice',.128,6);pre(.65,'ice',.16,3);after(114,'crack',.14,-6);break
    case 'sweep':pre(.34,'wind',.16,-3);after(62,'rush',.14,3);after(194,'wind',.128,-5);break
    case 'swap':pre(.48,lead,.14,7);after(71,tail,.138,7);after(164,lead,.126,-5);break
    case 'circuit':
      for(let i=1;i<=5;i++)after(44*i,i%2?'relay':'zap',.15-i*.012,i*2)
      break
    case 'pull':pre(.43,'drain',.16,-4);pre(.76,lead,.14,5);after(107,tail,.146,-6);break
    case 'reload':pre(.26,'servo',.16,1);pre(.56,'lock',.159,-3);after(126,'ping',.17,7);break
    case 'dive':pre(.54,'drop',.165,-6);after(97,'splash',.16,5);after(193,'foam',.11,3);break
    // These accents follow the individual silhouettes: falling splinters,
    // rising wings, the three closing clamps and a receding tide.
    case 'fracture':pre(.33,'glint',.13,7);pre(.68,'split',.19);after(89,'glint',.16,-5);break
    case 'coronation':pre(.35,'blood',.2,-3);pre(.7,'blood',.16,2);after(120,'bell',.12,7);break
    case 'dusk':pre(.53,'cut',.17,-4);after(90,'shade',.15,-5);after(210,'wind',.105,-2);break
    case 'avalanche':pre(.42,'bell',.15,5);pre(.8,'ice',.12,7);after(105,'grit',.19,-3);break
    case 'blades':pre(.31,'blood',.2);pre(.66,'rush',.175);after(63,'edge',.16,3);after(130,'edge',.13,7);break
    case 'flight':pre(.24,'wing',.2,-4);pre(.61,'wing',.17,3);after(62,'laurel',.19,-2);break
    case 'clamp':pre(.23,'servo',.14);pre(.63,'lock',.17,-2);after(116,'relay',.135,2);break
    case 'prison':pre(.31,'chain',.16,2);pre(.68,'arc',.18);after(75,'lock',.14,-5);break
    case 'tendrils':pre(.47,'drop',.19,5);after(66,'split',.13);after(178,'echo',.13,-3);break
    case 'tide':pre(.52,'current',.17,-4);after(105,'splash',.17,4);after(200,'drop',.15,7);break
    case 'consume':pre(.38,'growl',.18,-3);pre(.72,'foam',.13,3);after(141,'pulse',.16,-4);break
  }
  note(contact,hit,style==='mark'?.21:cast||impact?.39:.345,0,'hit')
  after(style==='mark'?55:20,tail,cast||impact?.212:.175)
  // A redirected volley carries both a strike count and target arrival times.
  // Its strike clock already accounts for the redirected contacts.
  if(fx?.repeat||fx?.energyVolley){
    const count=strikes??fx.repeat??SPECS[id].maxEnergy
    for(let i=1;i<count;i++){
      const at=contact+(ms-contact)*strikePhase(i,count)
      note(at,hit,.3,i===1?3:-4,'hit')
      note(at+9,tail,.16,i===1?2:-3)
    }
  }else{
    const steps=arrivals??Array.from({length:(fx?.chain||1)-1},(_,i)=>contact+ms*Math.min(.16,.045*(i+1)))
    const echoes=[...new Set(steps)].filter(t=>t>contact).slice(0,4)
    echoes.forEach((at,i)=>note(at,hit,.174/(1+i*.24),[1,-2,3,5][i],'hit'))
  }
  return plan.sort((a,b)=>a.at-b.at)
}

const details={
  '破枷再起':'chain horn','移形换影':'glint shade','惊惧扩散':'howl glacier','凝血归来':'blood bell',
  ritual:'blood rite',fog:'shade frost',arena:'laurel coin',grid:'relay volt',tide:'current drop',
  '破土震荡':'grit motor','眩晕打击':'plate bell','折刺':'crack edge','应激分裂':'split pulse','侵蚀爆发':'drop crack',
  '神经爆发':'zap call','誓约守护':'bell plate',resist:'plate crack',shield:'glint lock',
  heal:'harp bloom',death:'thud shade',damage:'thud grit',spawn:'rush harp',build:'motor lock',
  turn:'harp bell',draw:'cut harp',mine:'grit coin',beacon:'ping bloom',move:'step step',
  hazard:'grit slam',terrain:'grit rush',status:'pulse glint',
  '部署封锁':'lock plate','伏击截停':'cut lock'
}
export function eventScore(e){
  if(e.kind==='landing')return [{key:'landing',at:0,voice:'step',gain:.105,pitch:e.step%2?.94:1.06}]
  const kind=e.kind||(e.type==='skill'?e.text:e.type==='shield'&&e.text==='抵挡'?'resist':e.type)
  const pair=Object.hasOwn(details,kind)&&details[kind]
  if(!pair||e.text==='衰减'||e.text==='消耗')return []
  const [a,b]=pair.split(' ')
  const gain=e.type==='skill'?.205:e.type==='move'?.103:e.type==='death'?.172:.125
  return [{key:kind,at:0,voice:a,gain,pitch:1},{key:kind,at:e.type==='move'?146:63,voice:b,gain:gain*.8,pitch:e.type==='turn'?1.5:.9}]
}
