import {FACTIONS as F} from './roster.js'
import {COALITION,tier,bishops} from './raid.js'
import {createGame,sideOf,actions,applyAction,makeTiles,rotateTile} from './rules.js'
import {ROCK_HP} from './rules/rocks.js'
import {soloChoices,soloTeams,raidChoices,replayChoices} from './formations.js'
import {spawn,STOCK} from './rules/maps.js'
import {aiAction} from './ai.js'
import {World,spec} from './view.js'
import {openGallery} from './gallery.js'
import {ishar} from './coin-skin.js'
import {sky,icon} from './art.js'
import {sound} from './sound.js'
import {buttonCue,galleryCue} from './audio/interface.js'
import * as ui from './ui.js'
import {btn,box,fa,mapOf} from './ui.js'
import {data,flush,standard,store,syncCloud} from './persist.js'
import {BUILDING_SLOTS,DECK_SIZE,MAX_COPIES,isCompleteLoadout} from './loadout.js'
import {net,listRooms,leaveRoom,joinRoom,receive,localOnly,xmeta} from './client.js'

const $=s=>document.querySelector(s),stage=$('#stage'),screen=$('#ui'),modal=$('#modal'),tip=$('#tip')
$('#sky').innerHTML=sky
let world
try{world=new World(stage,$('#labels'))}catch(e){
  screen.innerHTML='<div class="loading">请启用硬件加速，使用支持 WebGL 2 的浏览器打开游戏。</div>'
  throw e
}
let g=null,seat=0,legal=[],sel=null,targets=[],folded=false,fast=false,netMode=false
let popup='',noteTimer,botTimer,touchConfirm,tipTimer,pressTimer,pressed,guard=false
let draft,tab=0,focus,settings,edit,brush='high',roomTimer,clockTimer,lobbyList=[],polling=false
let roomMode='1v1',returnToLobby=false,returnToRaid=false
let raidRoom=null,raidFaction,raidLevel,raidBots
const prefs=()=>data.prefs
const hasSaved=()=>data.save&&data.save.winner===null
const myTurn=()=>g&&g.winner===null&&g.turn===seat
const at=(a,b)=>a&&b&&a.c===b.c&&a.r===b.r
function toast(message,cue='notice'){
  sound.hit(cue)
  clearTimeout(noteTimer)
  $('#toast').textContent=message
  noteTimer=setTimeout(()=>$('#toast').textContent='',2350)
}
function localSave(){
  if(!store()&&!guard){guard=true;toast('浏览器存储不可用，本次仅在页面内保留。')}
}
function previewCard(id,node){
  tip.innerHTML=ui.details(spec(id))
  const r=node.getBoundingClientRect()
  tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,r.x+r.width*.5-tip.offsetWidth*.5))+'px'
  tip.style.top=Math.max(6,r.y-tip.offsetHeight-12)+'px'
}
function cleanTip(){
  clearTimeout(tipTimer);clearTimeout(pressTimer);tip.replaceChildren()
}
function show(kind,body){
  if(popup==='deck')sound.stopDemo()
  const scroll=popup===kind&&['map','raid'].includes(kind)?modal.querySelector('.body')?.scrollTop:0
  popup=kind;world.keys.clear();cleanTip()
  modal.innerHTML=body
  if(scroll)modal.querySelector('.body').scrollTop=scroll
  clearTimeout(botTimer)
}
function close(){
  if(popup==='copyright'){
    popup=''
    modal.replaceChildren()
    screen.inert=false
    screen.querySelector('[data-action="copyright"]').focus({preventScroll:true})
    return
  }
  if(!import.meta.soloBuild&&popup==='waitRoom')return
  if(popup==='deck')sound.stopDemo()
  if(popup==='deck'&&returnToRaid){
    returnToRaid=false
    return raidView()
  }
  if(!import.meta.soloBuild&&popup==='raid'&&raidRoom)return lobby()
  if(!import.meta.soloBuild&&popup==='deck'&&returnToLobby){
    returnToLobby=false
    return lobby(true)
  }
  if(popup==='edit')return mapView()
  popup='';cleanTip();modal.replaceChildren()
  if(g){if(g.winner!==null)finish();else bot()}else front()
}
function front(){
  const p=prefs()
  screen.innerHTML=ui.home(p,hasSaved()?data.save:null,sound.enabled)
  world.home(fa(p.faction).base)
}
function toHome(){
  if(!import.meta.soloBuild&&netMode)leaveRoom()
  netMode=false;seat=0;clearTimeout(roomTimer);clearTimeout(clockTimer);clearTimeout(botTimer)
  sound.setScene(null)
  g=null;sel=null;popup=''
  close()
  flush()
}
function mapView(){
  const tiles=m=>makeTiles(m.id,settings.mode,settings.maps[m.id+'/'+settings.mode])
  tiles.custom=!!settings.maps[settings.map+'/'+settings.mode]
  show('map',ui.maps(settings,tiles))
}
function editView(){show('edit',ui.edit(mapOf(settings.map),edit,brush,settings.mode))}
function paint(value){
  const [c,r]=value.split(',').map(Number),m=mapOf(settings.map)
  const homes=[0,1,2,3].map(id=>spawn(m,settings.mode,id))
  const tile=edit[r*m.cols+c]
  if(!tile||tile.void)return
  const peer=tile.void==null?{c:m.cols-1-c,r:m.rows-1-r}:rotateTile(m,tile)
  const both=edit.filter(t=>!t.void&&(t===tile||at(t,peer)))
  if(both.some(t=>homes.some(b=>at(t,b))))return toast('预留矿位不可编辑')
  for(const t of both){
    if(brush==='danger'){
      if(m.id==='classic')return toast('中央河道没有环境危害')
      t.hazard=!t.hazard
    }else if(brush.startsWith('mine')){
      t.rock=0;t.mine=Number(brush.slice(-1))
    }else{
      t.rock=brush==='rock'?ROCK_HP:0;t.mine=0
      if(!t.rock){t.high=brush==='high';t.river=brush==='river'}
    }
    t.stock=STOCK[t.mine]
  }
  editView()
}
function deckView(){
  const scroll=$('.pool')?.scrollTop||0
  const strip=$('.strip')
  const left=strip?.scrollLeft||0,top=strip?.scrollTop||0
  show('deck',ui.deck(draft,tab,focus))
  $('.pool').scrollTop=scroll
  $('.strip').scrollTo(left,top)
}
function inspectCard(id){
  const panel=$('#inspect')
  panel.innerHTML=ui.inspection(spec(id))
  panel.scrollTop=0
  const gallery=modal.querySelector('[data-action^="gallery:"]')
  if(gallery&&spec(id).kind==='unit')gallery.dataset.action='gallery:'+id
}
function choose(id,mode){
  const building=spec(id).kind==='building',list=building?draft.buildings:draft.cards
  const count=list.filter(k=>k===id).length
  if(mode==='remove'||building&&count){
    if(building)draft.buildings=list.filter(k=>k!==id)
    else draft.cards=list.filter(k=>k!==id)
  }else if(mode==='minus'){
    if(!count)return
    list.splice(list.lastIndexOf(id),1)
  }else{
    if(building&&list.length>=BUILDING_SLOTS)return toast('已选满 3 种建筑，点亮框建筑可取消')
    if(!building&&count>=MAX_COPIES)return toast('同名卡最多 3 张，点「−」减少数量')
    if(!building&&list.length>=DECK_SIZE)return toast('已带满 24 张，请先点「−」腾出位置')
    list.push(id)
  }
  if((tab===2&&building)||(tab===1&&spec(id).kind==='spell')||(tab===0&&spec(id).kind==='unit'))focus=id
  deckView()
}
function play(game,localSeat=0,online=false){
  clearTimeout(botTimer)
  g=game;seat=localSeat;netMode=!import.meta.soloBuild&&online;folded=false;sel=null;touchConfirm=null
  popup='';modal.replaceChildren();cleanTip()
  sound.setScene(g.map)
  world.setGame(g,sideOf(g,seat),seat,game.round===1&&game!==data.save)
  render()
  if(!online){data.save=g;localSave()}
  if(g.winner!=null)finish()
  else bot()
}
function chooseRaid(room=null){
  const p=prefs()
  raidRoom=room
  raidLevel=tier(room?.difficulty??p.raidLevel).level
  const open=COALITION.filter(f=>!room?.taken.includes(f.id))
  raidFaction=open.find(f=>f.id===p.faction)?.id||open[0].id
  raidBots=raidChoices(raidFaction,p.raidBots)
  raidView()
}
function raidView(){
  show('raid',ui.raidSetup(raidFaction,raidLevel,raidRoom,import.meta.soloBuild||localOnly,raidBots))
}
function startLocal({mode,difficulty,map,randomMap,starts},human,choices){
  const game=createGame({mode,difficulty,map:randomMap?'random':map,previousStart:starts?.[0],
    teams:soloTeams(human,choices),maps:prefs().maps})
  game.botChoices=choices
  play(game)
}
function startRaid(){
  const p=prefs()
  p.raidLevel=raidLevel
  p.raidBots=raidBots
  startLocal({mode:'raid',difficulty:raidLevel},p.decks[raidFaction],raidBots)
}
function start(){
  const p=prefs()
  startLocal(p,p.decks[p.faction],soloChoices(p))
}
function restart(){
  if(netMode)return
  startLocal(g,g.teams[0],replayChoices(g))
}
let victoryTimer
function finish(){
  clearTimeout(victoryTimer)
  if(!popup&&world.impactUntil>performance.now()){
    const ended=g
    clearTimeout(botTimer);clearTimeout(roomTimer)
    victoryTimer=setTimeout(()=>{if(g===ended&&!popup)finish()},world.impactUntil-performance.now()+22)
    return
  }
  clearTimeout(botTimer);clearTimeout(roomTimer)
  if(!netMode){data.save=null;localSave();flush()}
  sound.setScene(null)
  if(popup!=='result')sound.hit(g.winner===-1?'result':g.winner===sideOf(g,seat)?'victory':'defeat')
  show('result',ui.results(g,seat,netMode))
}
function render(){
  if(!g)return
  cleanTip()
  legal=myTurn()?actions(g):[]
  const p=g.pieces.find(o=>o.id===sel?.id)
  if(sel?.id!=null&&!p)sel=null
  targets=legal.filter(a=>{
    if(sel?.kind==='piece')return a.id===sel.id&&['move','attack'].includes(a.type)
    if(sel?.kind==='skill')return a.type==='skill'&&a.id===sel.id
    if(sel?.index!=null)return a.type===sel.kind&&a.index===sel.index
    return false
  })
  world.mark(targets,p||null,null)
  const oldCards=$('.cards')
  const sc=oldCards?.classList.contains('facilities')===(sel?.kind==='build')?oldCards.scrollLeft:0
  document.documentElement.style.setProperty('--ui',prefs().ui||1)
  document.body.classList.toggle('mirrored',!!prefs().mirrored)
  document.body.classList.toggle('highContrast',!!prefs().contrast)
  screen.innerHTML=ui.battle(g,seat,sel,legal,folded,sound.enabled,fast,netMode)
  $('.cards').scrollLeft=sc
  if(!import.meta.soloBuild&&netMode)showTurnClock()
}
function showTurnClock(){
  clearTimeout(clockTimer)
  const timer=$('#turnClock')
  if(!timer)return
  timer.hidden=net.deadline==null||g.winner!==null
  if(timer.hidden)return
  const ms=Math.max(0,net.deadline-performance.now())
  const seconds=Math.ceil(ms/1000)
  timer.textContent=seconds+'秒'
  timer.classList.toggle('urgent',seconds<=3)
  if(ms>0)clockTimer=setTimeout(showTurnClock,ms-(seconds-1)*1000+1)
}
function notifyDelivery(){
  const events=g.events||[]
  if(g.mode==='raid'&&events.some(e=>e.type==='death'&&e.fort==='bishop')){
    const n=bishops(g).length
    toast(n?'主教分基地已摧毁，剩余 '+n+' 座':'庇护已解除，可以攻击伊莎玛拉！')
    return
  }
  const drop=events.find(e=>e.type==='beacon'&&e.value===50)
  if(drop){
    const owner=g.pieces.find(p=>p.id===drop.piece)
    const who=owner&&owner.seat!==seat?(owner.team===sideOf(g,seat)?'队友':'敌方'):''
    toast(who+'信标交付成功　+50 源石')
  }
}
function bot(){
  clearTimeout(botTimer)
  if(netMode||!g||myTurn()||g.winner!==null||popup)return
  botTimer=setTimeout(()=>{
    if(!g||myTurn()||popup||netMode)return
    const a=aiAction(g)
    if(!a||!commit(a))commit({type:'end'})
  },g.mode==='raid'?(fast?60:180):fast?142:493)
}
function commit(action){
  if(!g||g.winner!==null||!action)return false
  if(!import.meta.soloBuild&&netMode){
    if(!net.sending)receive(updateOnline,action).catch(roomError)
    return true
  }
  const from=g.turn
  if(!applyAction(g,action))return false
  sel=null;touchConfirm=null
  if(action.type==='move'&&myTurn())sel={kind:'piece',id:action.id}
  if(action.type==='play'&&myTurn()){
    const p=g.pieces.find(p=>at(p,action)&&p.seat===seat&&spec(p.spec).kind==='unit')
    if(p)sel={kind:'piece',id:p.id}
  }
  world.sync(g)
  render();notifyDelivery()
  if(g.winner!==null)finish()
  else{
    data.save=g;localSave()
    if(g.turn!==from&&myTurn())flush()
    bot()
  }
  return true
}
function select(value){
  if(value||sel)sound.hit(!value?'unpick':value.kind==='skill'?'skill':value.kind==='piece'?'unit':
    value.kind==='tile'?'tile':value.kind==='build'&&sel?.index!=null&&value.index==null?'unpick':'pick')
  sel=value;touchConfirm=null;render()
}
function selectCard(index){
  if(!myTurn())return toast('请等待己方回合','blocked')
  if(sel?.kind==='play'&&sel.index===index)return select(null)
  const t=g.teams[seat],s=spec(t.hand[index])
  if(!legal.some(a=>a.type==='play'&&a.index===index)){
    if(s.kind==='unit'&&g.pieces.some(p=>p.seat===seat&&p.status?.grounded))return toast('基地遭到封锁，本回合无法部署兵种')
    if(s.kind==='spell'&&t.gold>=s.cost)return toast('没有合适的目标。'+s.skill.desc)
    return toast(t.gold<s.cost?'源石不足':g.deployed>=2&&s.kind==='unit'?'本回合已部署两名部队':'没有可用目标、空位或人口','blocked')
  }
  select({kind:'play',index})
}
function selectBuilding(index){
  if(!myTurn())return
  if(index==null){
    if(sel?.kind==='build')return select(null)
    if(!legal.some(a=>a.type==='build'))return
    folded=false
    return select({kind:'build'})
  }
  if(sel?.kind!=='build')return
  if(!legal.some(a=>a.type==='build'&&a.index===index))
    return toast(g.teams[seat].buildings[index]==='mine'?'基地两格内需要有空闲且未枯竭的矿点':'附近没有可用的建筑位置')
  select(sel.index===index?{kind:'build'}:{kind:'build',index})
}
function pick(tile,touch){
  if(!tile)return select(null)
  const a=targets.find(a=>at(a,tile))
  if(a&&myTurn()){
    const spell=a.type==='play'&&spec(g.teams[seat].hand[a.index]).kind==='spell'
    if(touch&&(a.type==='attack'||a.type==='skill'||spell)&&!at(touchConfirm,tile)){
      touchConfirm=tile
      world.mark(targets,world.selection,tile)
      toast(a.type==='attack'?'再点一次确认攻击':'再点一次确认施放','mark')
      return
    }
    commit(a);return
  }
  const p=g.pieces.find(q=>at(q,tile))
  if(p)return select(p.id===sel?.id?null:{kind:'piece',id:p.id})
  if(sel&&sel.kind!=='tile')return select(null)
  select(at(sel,tile)?null:{kind:'tile',c:tile.c,r:tile.r})
}
function pause(){
  show('pause',box('战局菜单','COMMAND',`<div class="pause">
    ${btn('close','继续作战','primary')}
    ${btn('help','作战手册')}${btn('full','切换全屏')}
    ${btn('layout','调整界面')}
    ${!import.meta.soloBuild&&netMode?'':btn('restart','重新开始')}
    ${btn('home',!import.meta.soloBuild&&netMode?(import.meta.xmetaBuild&&seat===0?'退出并关闭房间':g.mode==='raid'?'退出，由电脑接管':'退出并认输'):'保存并返回舰桥')}
  </div>${!import.meta.soloBuild&&netMode&&!localOnly?'<p class="desc">联机对局继续计时，连续 10 秒无操作会跳过回合。</p>':''}${ui.mixer(sound.volumes,sound.enabled)}`,'','narrow'))
}
function layout(){
  show('layout',box('调整界面','DISPLAY',`<div class="opts"><label>界面比例</label>${[.88,1,1.13].map(k=>btn('scale:'+k,Math.round(k*100)+'%',prefs().ui===k?'active':'')).join('')}</div>
    <div class="opts"><label>结束回合</label>${btn('mirror','左侧',prefs().mirrored?'active':'')}${btn('normal','右侧',!prefs().mirrored?'active':'')}</div>
    <div class="opts"><label>战场面板</label>${btn('contrast','高对比',prefs().contrast?'active':'')}${btn('glass','半透明',!prefs().contrast?'active':'')}</div>`,btn('close','完成','primary'),'narrow'))
}
function guardStart(raid=false){
  sound.hit(hasSaved()?'open':'start')
  if(!hasSaved())return raid?startRaid():start()
  show('replace',box('开始新作战','NEW GAME','新作战会覆盖第 '+data.save.round+' 回合的本机进度。',btn('continue','继续旧局','secondary')+btn(raid?'newRaid':'new','新开一局','primary'),'narrow'))
}
async function authorize(){
  if(!xmeta.configured)return show('authorize',box('XMETA 尚未配置','XMETA',
    '<p>请在构建时设置此作品的 XMETA_CLIENT_ID 和 TOY_SLUG，详见源码中的 XMETA 接入说明。单人作战可以直接游玩。</p>',
    btn('close','返回','secondary'),'narrow'))
  const info='<p>使用第三方服务 XMETA 查找房间、交换连接信息。建房后，房间和席位信息会在大厅公开。对局由房主设备运行，玩家间通过 WebRTC 直连。</p><p class="desc">请与信任的玩家联机。部分网络无法直连，房主离开会结束房间。单人作战无需授权。</p>'
  show('authorize',box('联机授权','XMETA',info+'正在准备授权…','','narrow'))
  const ready=await xmeta.prepare()
  if(popup!=='authorize')return
  show('authorize',box('联机授权','XMETA',info+(ready?'':'<p>无法加载授权组件，请从 B 站 Toy 打开游戏。</p>'),
    btn('close','返回','secondary')+(ready?btn('xmetaLogin','前往 XMETA 授权','primary'):btn('online','重试','primary')),'narrow'))
}
async function login(){
  try{await xmeta.begin()}catch(e){toast(xmeta.message(e))}
}
let lobbyVersion=0,connection=0
async function lobby(keepMode=false){
  if(net.session)return connect()
  if(import.meta.xmetaBuild&&!xmeta.uid)return authorize()
  const version=++lobbyVersion
  const p=prefs()
  if(!keepMode&&popup!=='lobby')roomMode=p.mode==='2v2'?'2v2':'1v1'
  const info=import.meta.xmetaBuild?'新房间可能需要 30 秒才显示。部分网络无法直连，请保持房主页面开启。断线 3 秒或 10 秒无有效操作会跳过回合。':localOnly?'本机练习 · 请在同一浏览器的其他标签页加入。':'断线 3 秒或连续 10 秒无有效操作会跳过回合。断线 45 秒内可刷新原页面重连。'
  const uiLobby=items=>box('联机大厅','ONLINE',`<div class="squad-choice">${ui.badge(p.faction)}
    <div><small>我的出战编队</small><b>${fa(p.faction).name} · ${spec(fa(p.faction).base).name}</b></div>
    ${btn('deck','调整编队','secondary')}</div>
    <p class="desc">${info} 每位玩家使用自己在舰桥选定的阵营和编队。</p>
    <div class="opts"><label>创建房间</label>${['1v1','2v2'].map(m=>btn('roomMode:'+m,m,roomMode===m?'active':'')).join('')}<small>${mapOf(p.map).name} · 标准地形</small></div>
    ${btn('raid',ui.badge('seaborn')+'<b>海嗣围剿</b><span>四人合作 · 选择难度并建房</span>'+icon('arrow'),'raid-entry')}
    <div class="rooms">${items}</div>`,(import.meta.xmetaBuild?btn('xmetaLogout','退出授权','secondary'):'')+btn('online','刷新列表','secondary')+btn('create','创建 '+roomMode+' 房间','primary'),'narrow')
  show('lobby',uiLobby('正在搜索…'))
  try{
    const rooms=await listRooms()
    if(popup!=='lobby'||version!==lobbyVersion)return
    lobbyList=rooms
    show('lobby',uiLobby(rooms.map((o,i)=>btn('join:'+i,
      `<b>${o.mode==='raid'?'合作 · '+tier(o.difficulty).name:o.mode}　${mapOf(o.map).name}</b><span>${o.count} / ${o.capacity}　加入 ${icon('arrow')}</span>`)).join('')||'<small>暂无可加入的房间</small>'))
  }catch(e){
    if(popup!=='lobby'||version!==lobbyVersion)return
    if(import.meta.xmetaBuild&&!xmeta.uid){toast(e.message);return authorize()}
    show('lobby',uiLobby('<small id="lobbyError"></small>'))
    $('#lobbyError').textContent=e.message
  }
}
function updateOnline(game,notice,room,skip){
  if(!netMode||!net.session)return
  if(skip)toast(skip.message)
  else if(notice)toast(net.offline?(import.meta.xmetaBuild?'有玩家暂时离线':'有玩家暂时离线，保留席位 45 秒'):'所有玩家均已连接')
  if(!game){
    if(g){showTurnClock();return}
    const count=$('#roomCount')
    if(count&&room)count.textContent=room.count+' / '+room.capacity
    const taken=$('#raidTaken')
    if(taken&&room?.taken)taken.textContent=tier(room.difficulty).name+'　·　已就位　'+room.taken.map(id=>fa(id).name).join(' / ')
    return
  }
  if(!g)return play(game,net.session.team,true)
  g=game;sel=null;touchConfirm=null;world.sync(g);render();notifyDelivery()
  if(g.winner!==null)finish()
}
function roomError(error){
  if(!net.session&&netMode)toHome()
  toast(error.message)
}
async function poll(){
  if(!netMode||!net.session||polling||g?.winner!=null)return
  polling=true
  let delay=400
  try{
    await receive(updateOnline)
    if(g?.bots?.includes(g.turn))delay=125
  }catch(e){
    if(!net.session)roomError(e)
    else{delay=350;toast('正在重连…')}
  }finally{
    polling=false
    if(netMode&&net.session&&g?.winner==null)roomTimer=setTimeout(poll,delay)
  }
}
async function connect(room,raid=false){
  if(import.meta.xmetaBuild&&!net.session&&!xmeta.uid)return authorize()
  const attempt=++connection
  show('waitRoom',box('连接对战室','DUEL',import.meta.xmetaBuild&&room?'正在与房主直连，可能需要一分钟…':'正在连接…',
    import.meta.xmetaBuild?btn('cancelJoin','取消连接','secondary'):'','narrow',false))
  try{
    const p=prefs()
    if(!net.session)await joinRoom(room,p.map,p.decks[raid?raidFaction:p.faction],raid?'raid':roomMode,
      raid?raidLevel:undefined,raid&&!room?raidBots:undefined)
    if(attempt!==connection)return
    netMode=true;seat=net.session.team
    const coop=net.session.mode==='raid',four=net.session.mode==='2v2'
    if(coop)show('waitRoom',box('海嗣围剿 · 等待集结','CO-OP',`
      <div class="room-wait"><b id="roomCount">… / 4</b><span>你是 ${seat+1} 号玩家</span></div>
      <p id="raidTaken"></p>
      <p class="desc">满员后自动开战。房主也可以提前开始，由电脑补齐空席。${localOnly?'请在同一浏览器的其他标签页进入联机大厅加入。':'其他玩家可在联机大厅加入。'}</p>`,
      btn('home','离开房间','secondary')+(seat===0?btn('launch','电脑补齐并开战','primary'):''),'narrow',false))
    else show('waitRoom',box('等待玩家加入',four?'2V2':'1V1',`
      <div class="room-wait"><b id="roomCount">… / ${four?4:2}</b><span>你是 ${seat+1} 号玩家${four?'，与 '+((seat^2)+1)+' 号组队':''}</span></div>
      <p>满员后自动开战。入场后使用各自的出战编队。</p>`,btn('home','离开房间','secondary'),'narrow',false))
    poll()
  }catch(e){
    if(attempt!==connection)return
    if(raid&&room&&!net.session)lobby()
    else toHome()
    toast(e.message)
  }
}
function handleRoomAction(name,val){
  if(import.meta.xmetaBuild){
    if(name==='xmetaLogin')return login()
    if(name==='xmetaLogout'){xmeta.logout();return close()}
    if(name==='cancelJoin'){connection++;leaveRoom();return lobby()}
  }
  switch(name){
    case 'raidHost':prefs().raidLevel=raidLevel;prefs().raidBots=raidBots;localSave();return connect(null,true)
    case 'raidJoin':return connect(raidRoom.id,true)
    case 'launch':return receive(updateOnline,{type:'launch'}).catch(roomError)
    case 'online':return lobby()
    case 'roomMode':roomMode=val;return lobby()
    case 'create':return connect()
    case 'join':{
      const room=lobbyList[Number(val)]
      return room.mode==='raid'?chooseRaid(room):connect(room.id)
    }
  }
}
function handle(name,val){
  const p=prefs()
  switch(name){
    case 'listen':case 'landing':case 'strike':
      if(!sound.enabled)return toast('请先在主界面开启声音')
      return sound.demo({id:val,type:name==='listen'?'skill':'attack',impact:name==='landing'})
    case 'close':return close()
    case 'full':
      if(document.fullscreenElement)document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('当前容器未开放全屏'))
      else toast('当前容器未开放全屏')
      return
    case 'gallery':{
      const restore=popup==='deck'?deckView:close
      show('gallery','')
      return openGallery(returnToRaid?draft.faction:p.faction,restore,val)
    }
    case 'help':return show('help',ui.manual())
    case 'copyright':{
      show('copyright',ui.copyright())
      screen.inert=true
      const panel=modal.querySelector('.copyright-panel')
      panel.setAttribute('role','dialog')
      panel.setAttribute('aria-modal','true')
      panel.setAttribute('aria-labelledby','copyright-title')
      panel.querySelector('h2').id='copyright-title'
      const body=panel.querySelector('.body')
      body.tabIndex=0
      body.focus({preventScroll:true})
      return
    }
    case 'volume':
      return show('volume',box('音量设置','AUDIO',ui.mixer(sound.volumes,sound.enabled),btn('close','完成','primary'),'narrow'))
    case 'audio':
      if(sound.toggle())sound.hit('switch')
      if(popup==='pause')pause()
      if(popup==='volume')handle('volume')
      if(g)render();else front()
      return
    case 'scale':case 'mirror':case 'normal':case 'contrast':case 'glass':
      if(name==='scale')p.ui=Number(val)
      if(name==='mirror'||name==='normal')p.mirrored=name==='mirror'
      if(name==='contrast'||name==='glass')p.contrast=name==='contrast'
      localSave();render();layout();return
    case 'fac':p.faction=val;localSave();return front()
    case 'deck':
      if(!import.meta.soloBuild)returnToLobby=popup==='lobby'
      returnToRaid=popup==='raid'
      draft=structuredClone(p.decks[returnToRaid?raidFaction:p.faction]);tab=0;focus=null
      return deckView()
    case 'tab':tab=Number(val);focus=null;$('.pool').scrollTop=0;return deckView()
    case 'choose':case 'minus':case 'plus':case 'remove':return choose(val,name)
    case 'standard':draft=standard(fa(draft.faction));focus=null;return deckView()
    case 'saveDeck':
      if(!isCompleteLoadout(fa(draft.faction),draft))return toast('请带满 24 张卡牌和 3 种建筑')
      p.decks[draft.faction]=draft;localSave();flush();return close()
    case 'map':settings=structuredClone(p);return mapView()
    case 'field':settings.map=val;return mapView()
    case 'mode':settings.mode=val;return mapView()
    case 'diff':settings.difficulty=val;return mapView()
    case 'enemy':case 'ally':case 'rival':settings[name]=val;return mapView()
    case 'confirmMap':data.prefs=settings;localSave();flush();return close()
    case 'edit':
      if(settings.map==='random')return
      edit=makeTiles(settings.map,settings.mode,settings.maps[settings.map+'/'+settings.mode]);return editView()
    case 'paint':return paint(val)
    case 'brush':brush=val;return editView()
    case 'resetEdit':edit=makeTiles(settings.map,settings.mode);return editView()
    case 'saveEdit':{
      const key=settings.map+'/'+settings.mode
      if(edit[0].void==null){
        settings.maps[key]=edit
        return mapView()
      }
      const orig=makeTiles(settings.map,settings.mode)
      const changed=edit.filter((t,i)=>['mine','rock','high','river','hazard'].some(k=>t[k]!==orig[i][k]))
      if(changed.length)settings.maps[key]=changed
      else delete settings.maps[key]
      return mapView()
    }
    case 'raid':return chooseRaid()
    case 'raidFaction':
      raidFaction=val;raidBots=raidChoices(raidFaction,raidBots);return raidView()
    case 'raidLevel':if(!raidRoom)raidLevel=Number(val);return raidView()
    case 'raidSolo':return guardStart(true)
    case 'newRaid':return startRaid()
    case 'start':return guardStart()
    case 'new':return start()
    case 'continue':return play(data.save)
    case 'home':return toHome()
    case 'restart':return restart()
    case 'pause':return pause()
    case 'play':return selectCard(Number(val))
    case 'center':return world.reset()
    case 'fold':folded=!folded;return render()
    case 'speed':fast=!fast;render();return bot()
    case 'log':return show('log',box('战况记录','LOG',g.log.slice().reverse().map(line=>'<div class="logline">'+line+'</div>').join(''),'','narrow'))
    case 'inspectHand':{
      const t=g.teams[seat]
      return show('cards',box('作战牌库','LOADOUT',`<p>余牌 ${t.deck.length}　弃牌 ${t.discard.length}　手牌 ${t.hand.length} / 6</p><p class="desc">${fa(t.faction).desc}</p>${[...new Set(t.cards)].map(id=>`<p class="logline">${spec(id).name} ×${t.cards.filter(i=>i===id).length}　·　牌库剩余 ${t.deck.filter(i=>i===id).length}</p>`).join('')}`,'','narrow'))
    }
    case 'cancel':return select(null)
    case 'skill':return select({kind:sel.kind==='skill'?'piece':'skill',id:sel.id})
    case 'wait':return commit({type:'wait',id:sel.id})
    case 'end':case 'mulligan':case 'draw':return commit({type:name})
    default:if(!import.meta.soloBuild)return handleRoomAction(name,val)
    case 'build':return selectBuilding()
    case 'facility':return selectBuilding(Number(val))
  }
}
modal.addEventListener('input',e=>{
  const input=e.target
  if(!input.matches('[data-volume]'))return
  sound.setVolume(input.dataset.volume,input.valueAsNumber)
  input.nextElementSibling.textContent=input.value+'%'
})
document.addEventListener('change',e=>{
  const {plan,raidSeat}=e.target.dataset,value=e.target.value
  if(e.target.matches('select'))sound.hit('choice')
  if(e.target.dataset.volume==='effects')sound.hit('tile')
  if(popup==='map'&&plan){
    settings.plans??={}
    settings.plans[plan]=value
  }
  if(popup==='raid'&&!raidRoom){
    if(plan!=null)raidBots[plan].plan=value
    if(raidSeat!=null){
      const other=raidBots.find(bot=>bot.faction===value)
      other.faction=raidBots[raidSeat].faction
      raidBots[raidSeat].faction=value
      raidView()
    }
  }
})
document.addEventListener('click',e=>{
  if(!e.target.closest('[data-action="audio"]'))sound.unlock()
  const el=e.target.closest('[data-action]')
  if(!el){
    const button=e.target.closest('button')
    if(button&&!button.disabled)sound.hit(galleryCue(button.dataset))
    return
  }
  if(el.disabled||pressed===el)return
  const [a,value]=el.dataset.action.split(':')
  cleanTip()
  sound.hit(buttonCue(a))
  handle(a,value)
})
document.addEventListener('contextmenu',e=>e.preventDefault())
document.addEventListener('pointerover',e=>{
  const el=e.target.closest('[data-spec]')
  if(!el||e.pointerType==='touch'||el.contains(e.relatedTarget))return
  const id=el.dataset.spec
  if(popup==='deck')inspectCard(id)
  else if(!popup&&!el.matches('.building.selected'))tipTimer=setTimeout(()=>previewCard(id,el),160)
})
document.addEventListener('pointerout',e=>{
  const el=e.target.closest('[data-spec]')
  if(el&&e.pointerType!=='touch'&&!el.contains(e.relatedTarget))cleanTip()
})
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('[data-action="audio"]'))sound.unlock()
  pressed=null;cleanTip()
  const el=e.target.closest('[data-spec]')
  if(e.pointerType!=='touch'||!el)return
  pressTimer=setTimeout(()=>{
    pressed=el
    if(popup==='deck')inspectCard(el.dataset.spec)
    else previewCard(el.dataset.spec,el)
  },320)
})
document.addEventListener('pointerup',()=>{clearTimeout(pressTimer);if(pressed)tipTimer=setTimeout(cleanTip,1800)})
document.addEventListener('pointercancel',cleanTip)
const fingers=new Map()
let dragged=false
const pinch=()=>{
  const [a,b]=fingers.values()
  return Math.hypot(a.x-b.x,a.y-b.y)
}
stage.addEventListener('pointerdown',e=>{
  if(popup)return
  if(!fingers.size)dragged=false
  else dragged=true
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  stage.setPointerCapture(e.pointerId)
})
stage.addEventListener('pointermove',e=>{
  if(popup)return
  const pt=fingers.get(e.pointerId),x=e.clientX,y=e.clientY
  if(pt){
    const dx=x-pt.x,dy=y-pt.y
    if(!dragged&&Math.hypot(dx,dy)<7)return
    dragged=true
    if(fingers.size===2){
      const d=pinch()
      pt.x=x;pt.y=y
      world.zoomBy(pinch()/Math.max(1,d))
    }else{
      world.pan(dx,dy)
      pt.x=x;pt.y=y
    }
  }else if(g&&!fingers.size&&e.pointerType!=='touch'){
    const t=world.pick(x,y)
    if(t===world.hover)return
    world.mark(targets,world.selection,t||null)
    stage.style.cursor=t?'pointer':'grab'
  }
})
stage.addEventListener('pointerleave',e=>{
  if(g&&world.hover&&e.pointerType==='mouse')world.mark(targets,world.selection,null)
})
stage.addEventListener('pointerup',e=>{
  if(fingers.delete(e.pointerId)&&g&&!popup&&!dragged){
    if(e.button===2)select(null)
    else pick(world.pick(e.clientX,e.clientY),e.pointerType!=='mouse')
  }
})
stage.addEventListener('pointercancel',e=>fingers.delete(e.pointerId))
stage.addEventListener('wheel',e=>{
  e.preventDefault()
  if(!popup)world.zoomBy(e.deltaY>0?.89:1.12,e.clientX,e.clientY)
},{passive:false})
const key=e=>({ArrowRight:'d',ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a'}[e.key]||e.key.toLowerCase())
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
  sound.unlock()
  if(popup==='gallery')return
  if(e.key==='Escape'){
    if(popup==='result')return
    if(popup){sound.hit('back');close()}
    else if(g){
      if(sel)select(null)
      else{sound.hit('pause');pause()}
    }
  }
  if(!g||popup)return
  if('wasd'.split('').includes(key(e)))world.keys.add(key(e))
  if(e.code==='Space'&&myTurn()){e.preventDefault();sound.hit('end');commit({type:'end'})}
  if(/^[1-6]$/.test(e.key)){
    const i=Number(e.key)-1
    if(sel?.kind==='build'){
      if(i<g.teams[seat].buildings.length)selectBuilding(i)
    }else if(i<g.teams[seat].hand.length)selectCard(i)
  }
})
window.addEventListener('keyup',e=>world.keys.delete(key(e)))
window.addEventListener('blur',()=>{world.keys.clear();fingers.clear()})
function suspendEffects(){
  sound.stopControls()
  sound.clearBattle()
  sound.stopDemo()
  flush()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendEffects()})
window.addEventListener('pagehide',suspendEffects)
let wearing=false
ishar.subscribe(()=>{
  if(wearing===ishar.active)return
  wearing=ishar.active
  if(g)world.refreshSkin()
  else if(prefs().faction==='seaborn')front()
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)ishar.suspend()
  else ishar.resume(!!modal.querySelector('.skin-panel [data-skadi][aria-pressed=true]'))
})
window.addEventListener('focus',()=>{if(!document.hidden)ishar.returned()})
window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden)ishar.resume(!!modal.querySelector('.skin-panel [data-skadi][aria-pressed=true]'))})
if(!import.meta.soloBuild&&net.session)connect()
else front()
ishar.resume()
if(import.meta.xmetaBuild){
  let exchanging=false
  const resume=async()=>{
    if(exchanging||g||net.session||document.hidden||xmeta.uid)return
    exchanging=true
    try{
      const uid=await xmeta.complete()
      if(uid&&!g&&(!popup||popup==='authorize'))lobby()
    }catch(e){toast(xmeta.message(e))}
    finally{exchanging=false}
  }
  window.addEventListener('pageshow',resume)
  window.addEventListener('focus',resume)
  window.addEventListener('storage',e=>{if(e.key==='xmeta:code')resume()})
  document.addEventListener('visibilitychange',resume)
  resume()
}
if(!import.meta.soloBuild&&!import.meta.xmetaBuild)syncCloud(()=>!g&&!popup,()=>{front();toast('已同步云端进度')})
