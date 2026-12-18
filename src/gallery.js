import * as T from 'three'
import {FACTIONS,SPECS} from './roster.js'
import {icon,crest} from './art.js'
import {makeModel,animateModel,releaseModel,setReleased} from './models.js'
import {previewHop} from './travel.js'
import {Batch,lighting,clearScenery} from './scenery.js'
import {BattleFX,effectLabel,previewTargets} from './effects.js'
import {sound} from './sound.js'
import {skinFor} from './coin-skin.js'
import {mountSkinPanel} from './skin-panel.js'

const poses={idle:'待机',move:'移动',attack:'普攻',skill:'技能'}
const pad=n=>String(n).padStart(2,'0')
const clamp=T.MathUtils.clamp
const kind=s=>s.leader?'领袖':s.kind==='summon'?'增援':s.kind==='base'?'基地':'兵种'
const arrows=(a,name)=>`<button data-step="${a}" aria-label="${name}">${icon('arrow')}</button>`

function layout(){
  return `<header><h2>兵种图鉴</h2>
    <nav aria-label="阵营">${FACTIONS.map((f,i)=>`<button data-faction="${f.id}">${crest(i)}${f.name}</button>`).join('')}</nav>
    <button class="ib" data-gallery-close aria-label="关闭图鉴">${icon('close')}</button></header>
    <div class="gallery-index">
      <div class="gallery-picker">${arrows(-1,'上一单位')}<select aria-label="选择单位"></select>${arrows(1,'下一单位')}</div>
      <div class="gallery-list" aria-label="单位列表"></div>
    </div>
    <div class="gallery-studio">
      <div class="gallery-frame">
        <canvas class="gallery-view" aria-label="三维模型，拖动旋转，双指或滚轮缩放"></canvas>
        <div class="gallery-angle"></div>
        <div class="gallery-tools">
          <button data-lens="plus" aria-label="放大">${icon('plus')}</button>
          <button data-lens="minus" aria-label="缩小">${icon('minus')}</button>
          <button data-lens="reset" aria-label="恢复视角">${icon('center')}</button>
        </div>
        <div class="gallery-guide">${icon('flip')} 拖动旋转　双指或滚轮缩放</div>
      </div>
      <div class="gallery-playback">
        <input data-time type="range" min="0" max="1000" value="0" aria-label="动作进度">
        <div class="gallery-poses">
          ${Object.entries(poses).map(([id,label])=>`<button data-pose="${id}">${label}</button>`).join('')}
          <button data-gallery-audio aria-label="试听普攻与技能音效"></button>
          <button data-gallery-pause aria-label="暂停动作"></button>
        </div>
      </div>
    </div>
    <div class="gallery-info" aria-live="polite"></div>`
}

function info(s,index,released=false){
  const a=s.skill,p=s.passive
  return `<div class="gallery-title">
    <small>${kind(s)}　/　${pad(index+1)}　·　${s.id==='seaborn_base'?'海嗣基地':s.role}${s.leader?'　◆ '+s.cost:''}</small>
    <h2>${s.name}</h2></div>
    ${s.id==='seaborn_base'?'<div class="skin-panel"></div>':''}
    ${s.releasedSkill?`<button class="form-toggle" data-form>${released?'杀手形态 · 切换狱警':'狱警形态 · 切换杀手'}${icon('flip')}</button>`:''}
    <div class="gallery-numbers">
      ${[['生命',s.hp],['攻击',s.atk],['射程',s.range],['移动',s.move]].map(([k,v])=>`<span>${k}<b>${v||0}</b></span>`).join('')}
    </div>
    <div class="gallery-trait"><h3><small>普攻</small>${effectLabel(s,'attack',released)}</h3></div>
    ${a?`<div class="gallery-trait"><h3><small>技能</small>${a.name}<em>${icon('bolt')}${a.cost}</em></h3><p>${a.desc}</p></div>`:''}
    ${p?`<div class="gallery-trait"><h3><small>${a?'被动':'被动技能'}</small>${p.name}</h3><p>${p.desc}</p></div>`:''}`
}

// Fixed lights and a revolving plinth keep all faces readable during inspection.
function platform(group,color){
  clearScenery(group)
  const deck=new Batch(), light=new Batch()
  deck.slab(0,-.033,0,1,.068,24,0x263b49,0x101f30,0,.97)
  deck.slab(0,-.003,0,.982,.03,24,0x324754,0x1a2b37,0,1.02)
  light.ring(0,0,0,.94,.006,72,0x89aabe)
  light.ring(0,0,0,.76,.004,72,0x506775)
  light.ring(0,-.038,0,1.003,.011,24,color)
  for(let i=0;i<48;i++){
    const t=i*Math.PI/24
    light.box(.88*Math.cos(t),.002,.88*Math.sin(t),i%4?.028:.07,.004,.01,i%4?0x7593a4:color,-t)
  }
  light.tri([.84,.003,0],[.73,.003,-.065],[.73,.003,.065],color)
  deck.mesh(group)
  light.mesh(group,true)
}

export function openGallery(factionId,onClose,initialId){
  const panel=document.createElement('section')
  panel.className='gallery'
  panel.setAttribute('role','dialog')
  panel.setAttribute('aria-modal','true')
  panel.setAttribute('aria-label','兵种图鉴')
  panel.innerHTML=layout()
  document.getElementById('modal').replaceChildren(panel)
  const $=q=>panel.querySelector(q)
  const list=$('.gallery-list'),select=$('select'),canvas=$('canvas'),angle=$('.gallery-angle')
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,60)
  const scene=new T.Scene(),stage=new T.Group(),deck=new T.Group()
  const sun=lighting(scene,true),fx=new BattleFX(stage)
  sun.color.set(0xfff1db)
  const softbox=new T.DirectionalLight(0x99d7ff,1.18)
  softbox.position.set(3,5,3)
  scene.add(softbox)
  scene.add(stage)
  stage.add(deck)
  const pause=$('[data-gallery-pause]'),seek=$('[data-time]'),audio=$('[data-gallery-audio]')
  let released=false,unmountSkin
  let ids,index,spec,model,action,start,duration,raf,closed,held,casting,liveFX,dirty
  let castDuration,landing,targets=[]
  let zoom,yaw,pitch,width,height,extent,center,bounds
  const from=new T.Vector3(),to=new T.Vector3()
  let listen=true,audioCycle=-1
  function stopAudio(){
    if(audioCycle!==-1)sound.stopDemo()
    audioCycle=-1
  }
  function audioState(){
    const on=listen&&sound.enabled
    audio.disabled=!sound.enabled
    audio.setAttribute('aria-pressed',on)
    audio.title=audio.disabled?'全局声音已关闭':on?'静音图鉴':'试听普攻与技能音效'
    audio.innerHTML=icon(on?'sound':'mute')
    if(!on)stopAudio()
  }
  function preview(serial,clip,tick){
    if(!listen||!sound.enabled||document.hidden||held!=null||tick>=duration||serial===audioCycle)return
    audioCycle=serial
    sound.demo({id:spec.id,...clip,released,offset:tick-clip.start,repeat:serial>=2})
  }
  function segment(impact){
    return impact?{type:'attack',impact:true,start:castDuration,duration:landing}:
      {type:action,impact:false,start:0,duration:castDuration}
  }
  function burst(clip){
    fx.burst({spec,released,from,to,targets,...clip,team:0})
  }
  function resize(){
    width=Math.max(1,canvas.clientWidth)
    height=Math.max(1,canvas.clientHeight)
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(1900000/(width*height))))
    renderer.setSize(width,height,false)
    project()
  }
  function reset(){
    zoom=1
    yaw=model.userData.skin?-1.23:spec.role==='高速战舰'?-.58:spec.faction==='seaborn'?-.5:-.77
    pitch=model.userData.skin?.16:spec.role==='高速战舰'?.37:.24
  }
  function project(){
    if(!width||!height)return
    dirty=true
    stage.rotation.y=yaw
    const a=Math.abs(Math.cos(yaw)),b=Math.abs(Math.sin(yaw))
    const focus=center.clone().applyQuaternion(stage.quaternion)
    // Zoom towards her face, preserving the full-stage framing of attacks.
    if(model.userData.skin&&!casting)focus.y+=extent.y*.18*clamp((zoom-1)/1.06,0,1)
    const depth=b*extent.x+a*extent.z
    const y=extent.y*Math.cos(pitch)+Math.max(depth,deck.scale.x*2)*Math.sin(pitch)
    const margin=casting?1.17:1.115
    const ratio=width/height
    const half=margin*Math.max(y,extent.y,(a*extent.x+b*extent.z)/ratio)*.5/zoom
    camera.position.set(0,Math.sin(pitch)*12,Math.cos(pitch)*12).add(focus)
    camera.lookAt(focus)
    Object.assign(camera,{left:-half*ratio,right:half*ratio,top:half,bottom:-half})
    camera.updateProjectionMatrix()
    angle.textContent=String((Math.round(yaw*180/Math.PI)%360+360)%360).padStart(3,'0')+'°　/　'+Math.round(zoom*100)+'%'
  }
  function hold(ms){
    stopAudio()
    if(casting&&ms==null&&listen&&sound.enabled)sound.unlock()
    dirty=true
    held=ms
    pause.setAttribute('aria-label',held==null?'暂停动作':'继续动作')
    pause.setAttribute('aria-pressed',held!=null)
  }
  function showPose(time,progress,pose){
    const moving=action==='move'
    model.position.y=0
    const hops=model.userData.figurine&&!model.userData.skin
    if(moving&&hops)pose=previewHop(model,progress)
    if(action==='entrance')pose={type:action,progress}
    animateModel(model,time,moving&&!hops?1:0,pose)
  }
  // Size the view once per action. Framing only the idle pose clips lunges,
  // while fitting each frame makes the camera move during the animation.
  function frameAction(){
    const target=action==='attack'||(action==='skill'&&spec.skill&&spec.skill.target!=='self')
    const reach=(bounds.max.x-bounds.min.x)*.55+.44
    to.set(target?Math.max(reach,spec.range>1?1.52:1.05):0,0,0)
    targets=action==='skill'?previewTargets(spec.id,spec.skill,from,to):[]
    const safe=bounds.clone(),sample=new T.Box3()
    const steps=model.userData.skin?(casting?40:action==='entrance'?28:10):casting?16:8
    stage.rotation.y=0
    stage.updateMatrixWorld()
    for(let i=1;i<steps;i++){
      const progress=i/steps
      showPose(progress*castDuration*.001,progress,casting?{type:action,progress}:null)
      safe.union(sample.setFromObject(model,true))
    }
    // Fit the actual particle envelope as well as the rig. This includes
    // off-centre branches, airborne shells and both phases of delayed fire.
    if(casting){
      const p=new T.Vector3()
      for(const clip of landing?[segment(false),segment(true)]:[segment(false)]){
        burst(clip)
        for(const fraction of [.22,.43,.5,.58,.67,.76,.88]){
          fx.frame(clip.start+fraction*clip.duration)
          for(const batch of [fx.body,fx.glow]){
            for(let i=0;i<batch.count;i++)safe.expandByPoint(p.fromBufferAttribute(batch.pos,i))
          }
        }
        fx.frame(clip.start+clip.duration)
      }
    }
    if(target)safe.max.x=Math.max(safe.max.x,to.x+.63)
    safe.min.y=Math.min(safe.min.y,-.05)
    center=safe.getCenter(new T.Vector3())
    extent=safe.getSize(new T.Vector3())
    project()
  }
  function markPose(){
    for(const button of panel.querySelectorAll('[data-pose]'))button.setAttribute('aria-pressed',button.dataset.pose===action)
  }
  function play(id,progress){
    action=id
    casting=action==='attack'||action==='skill'
    const seconds=model.userData.clips?.[action]?.duration
    castDuration=seconds?1000*seconds:casting?(action==='attack'?1060:1460):1000
    landing=action==='skill'&&spec.skill?.fx.delay?930:0
    duration=castDuration+landing
    hold(progress==null?null:progress*duration)
    liveFX=-1
    fx.clear()
    markPose()
    frameAction()
    start=performance.now()
  }
  function setModel(skin){
    if(model){
      stopAudio()
      stage.remove(model)
      releaseModel(model)
    }
    model=makeModel(spec,0,skin)
    const entry=$('[data-pose="entrance"]')
    if(model.userData.clips?.entrance&&!entry){
      $('.gallery-poses').insertAdjacentHTML('afterbegin','<button data-pose="entrance">开场</button>')
    }else if(!model.userData.clips?.entrance){
      entry?.remove()
      if(action==='entrance')action='idle'
    }
    canvas.dataset.skin=model.userData.skin||'default'
    canvas.setAttribute('aria-label',(model.userData.skin?'浊心斯卡蒂':spec.name)+'三维预览，拖动旋转，双指或滚轮缩放')
    if(released)setReleased(model,true)
    bounds=new T.Box3().setFromObject(model)
    const size=bounds.getSize(new T.Vector3())
    deck.scale.setScalar(Math.max(.34,size.y*.56,size.x*.46,size.z*.61))
    stage.add(model)
    reset()
    play(action||'idle',held==null?null:seek.valueAsNumber/1000)
  }
  function choose(i,second=false,inspectSkin=false){
    unmountSkin?.()
    unmountSkin=null
    index=(i+ids.length)%ids.length
    const def=SPECS[ids[index]]
    released=!!def.releasedSkill&&second
    spec=released?{...def,range:1,skill:def.releasedSkill}:def
    select.value=spec.id
    for(const b of list.children)b.setAttribute('aria-pressed',b.dataset.unit===spec.id)
    list.children[index].scrollIntoView({block:'nearest'})
    const details=$('.gallery-info')
    details.innerHTML=info(spec,index,released)
    details.scrollTop=0
    // Only this viewer can render an unequipped look. A coin check finishing
    // must not replace the preview or reset the user's camera and playhead.
    const skin=inspectSkin?'skadi':skinFor(spec.id)
    setModel(skin)
    if(spec.id==='seaborn_base')unmountSkin=mountSkinPanel($('.skin-panel'),skin,setModel)
  }
  function faction(id,unit){
    const f=FACTIONS.find(f=>f.id===id)||FACTIONS[0]
    panel.style.setProperty('--side',f.color)
    platform(deck,f.color)
    for(const b of panel.querySelectorAll('[data-faction]'))b.setAttribute('aria-pressed',b.dataset.faction===f.id)
    ids=[...f.units,f.id+'_spawn',...(f.id==='seaborn'?['seaborn_injector']:[]),f.base]
    list.innerHTML=ids.map((id,i)=>`<button data-unit="${id}" class="${SPECS[id].leader?'gallery-leader':''}"><small>${SPECS[id].leader?'领袖':i<f.units.length?pad(i+1):kind(SPECS[id])}</small>${SPECS[id].name}</button>`).join('')
    select.innerHTML=ids.map((id,i)=>`<option value="${id}">${SPECS[id].leader?'领袖':i<f.units.length?pad(i+1):kind(SPECS[id])}　${SPECS[id].name}</option>`).join('')
    choose(Math.max(0,ids.indexOf(unit)),false,unit==='seaborn_base')
  }
  function frame(now){
    if(!panel.isConnected)return dispose()
    if(audio.disabled===sound.enabled)audioState()
    if(held!=null&&!dirty){raf=requestAnimationFrame(frame);return}
    dirty=false
    // The entrance plays once. Keep the camera and the same time origin
    // across the transition, even on a frame which skipped the last key.
    if(action==='entrance'&&held==null&&now>=start+duration){
      start+=duration
      action='idle'
      duration=castDuration=model.userData.clips.idle.duration*1000
      markPose()
    }
    const elapsed=held??Math.max(0,now-start)
    const period=duration+(casting?580:0),tick=elapsed%period
    const progress=held===duration?1:Math.min(1,tick/duration)
    seek.value=Math.round(progress*1000)
    seek.style.setProperty('--progress',seek.value/10+'%')
    let pose
    if(casting){
      // Use the animation clock so returning to the tab never queues missed loops.
      const impact=!!landing&&tick>=castDuration
      const clip=segment(impact)
      const serial=Math.floor(elapsed/period)*2+Number(impact)
      preview(serial,clip,tick)
      // A change of phase, a scrub backwards and a skipped frame across
      // the loop boundary must all be able to reconstruct the same burst.
      if(liveFX!==serial&&tick<duration){
        fx.frame(Infinity)
        burst(clip)
      }
      liveFX=tick<duration?serial:-1
      fx.frame(tick)
      if(tick<=castDuration)pose={type:action,progress:tick/castDuration}
    }
    showPose(elapsed*.001,progress,pose)
    renderer.render(scene,camera)
    raf=requestAnimationFrame(frame)
  }

  const fingers=new Map()
  function pinch(){
    const [p,q]=fingers.values()
    return Math.max(1,Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY))
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,e)
  }
  canvas.onlostpointercapture=e=>fingers.delete(e.pointerId)
  canvas.onpointermove=e=>{
    const p=fingers.get(e.pointerId)
    if(!p)return
    if(fingers.size===1){
      yaw+=(e.clientX-p.clientX)*2*Math.PI/width
      pitch=clamp(pitch+(e.clientY-p.clientY)*2/height,.025,1.25)
      fingers.set(e.pointerId,e)
    }else{
      const d=pinch()
      fingers.set(e.pointerId,e)
      zoom=clamp(zoom*pinch()/d,.55,3)
    }
    project()
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    zoom=clamp(zoom*Math.exp(-e.deltaY*.0014),.55,3)
    project()
  }
  canvas.ondblclick=()=>{reset();project()}
  select.onchange=()=>choose(ids.indexOf(select.value))
  seek.oninput=()=>hold(seek.valueAsNumber/1000*duration)
  function toggle(){
    if(held==null)hold(Math.max(0,performance.now()-start))
    else{
      start=performance.now()-held
      hold(null)
    }
  }
  panel.onclick=e=>{
    const button=e.target.closest('button')
    if(!button||button.disabled)return
    const d=button.dataset
    if('form' in d)return choose(index,!released)
    if('galleryClose' in d)return close()
    if('galleryPause' in d)return toggle()
    if('galleryAudio' in d){
      listen=!listen
      if(listen)sound.unlock()
      return audioState()
    }
    if(d.faction)return faction(d.faction)
    if(d.step)return choose(index+Number(d.step))
    if(d.unit)return choose(ids.indexOf(d.unit))
    if(d.pose)return play(d.pose)
    if(!d.lens)return
    if(d.lens==='reset')reset()
    else zoom=clamp(zoom*(d.lens==='plus'?1.2:1/1.2),.55,3)
    project()
  }
  function key(e){
    if(e.key==='Escape'){e.stopPropagation();sound.hit('back');close()}
    else if(e.key==='Tab'){
      const inputs=Array.from(panel.querySelectorAll('button,select,input')).filter(el=>el.offsetWidth&&!el.disabled)
      const first=inputs[0],last=inputs[inputs.length-1]
      if(e.shiftKey?e.target===first:e.target===last){
        e.preventDefault()
        ;(e.shiftKey?last:first).focus()
      }
    }else if(!e.target.matches?.('select,input')&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      sound.hit('unit')
      choose(index+(e.key==='ArrowRight'?1:-1))
    }
  }
  function dispose(){
    if(closed)return
    closed=true
    unmountSkin?.()
    stopAudio()
    cancelAnimationFrame(raf)
    observer.disconnect()
    window.removeEventListener('keydown',key,true)
    document.removeEventListener('visibilitychange',stopAudio)
    window.removeEventListener('pagehide',stopAudio)
    fx.clear()
    clearScenery(deck)
    releaseModel(model)
    sun.shadow.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  function close(){
    dispose()
    panel.remove()
    onClose?.()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  window.addEventListener('keydown',key,true)
  document.addEventListener('visibilitychange',stopAudio)
  window.addEventListener('pagehide',stopAudio)
  audioState()
  faction(factionId,initialId)
  resize()
  $('[data-gallery-close]').focus({preventScroll:true})
  raf=requestAnimationFrame(frame)
  return close
}
