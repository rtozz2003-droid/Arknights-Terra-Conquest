import {test} from 'node:test'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {SPECS} from '../src/roster.js'
import {createGame} from '../src/rules.js'
import {context,spawnPiece} from '../src/rules/combat.js'
import {cast} from '../src/skills.js'
import {signature} from '../src/fx/signatures.js'
import {createAmbiencePlayer} from '../src/audio/ambience.js'
import {buttonCue,galleryCue,createInterfacePlayer} from '../src/audio/interface.js'
import {EVENT_KEYS,PASSIVES,actionKey,actionScore,eventScore} from '../src/audio/cues.js'
import {RATE,renderScore} from '../src/audio/synth.js'
import {createPlayer} from '../src/audio/player.js'

test('66 个程序声部均有独立波形，逆序首次渲染与缓存回放一致',async()=>{
  const voices=new Set()
  for(const id of [...Object.keys(SPECS),'roller','turret','mortar']){
    for(const cue of [{type:'attack'},{type:'skill'},{type:'attack',impact:true}]){
      for(const note of actionScore({id,...cue}))voices.add(note.voice)
    }
  }
  assert.equal(voices.size,66)
  const {renderVoice}=await import('../src/audio/synth.js?first')
  const second=await import('../src/audio/synth.js?second')
  const hashes=new Set()
  for(const name of voices){
    const pcm=renderVoice(name)
    assert.equal(renderVoice(name),pcm)
    assert.equal(Math.abs(pcm[0]),0)
    assert.equal(Math.abs(pcm.at(-1)),0)
    assert.ok(pcm.reduce((sum,x)=>sum+x*x,0)/pcm.length>.05**2,name)
    hashes.add(createHash('sha256').update(pcm).digest('hex'))
  }
  assert.equal(hashes.size,voices.size)
  for(const name of [...voices].reverse())assert.deepEqual(second.renderVoice(name),renderVoice(name),name)
  assert.throws(()=>renderVoice('unknown'),/Unknown sound/)
})

test('227 条战斗音效具有独立声部编排、清晰起音、峰值余量和正确命中点',()=>{
  const cues=[],signatures=new Set()
  for(const s of Object.values(SPECS)){
    const id=s.id
    if(s.kind!=='spell')cues.push({id,type:'attack'})
    cues.push({id,type:'skill'})
    if(s.releasedSkill)cues.push({id,type:'attack',released:true},{id,type:'skill',released:true})
    if(s.skill?.fx.delay)cues.push({id,type:'attack',impact:true})
  }
  cues.push({id:'roller',type:'attack'},{id:'turret',type:'attack'},
    {id:'mortar',type:'skill'},{id:'mortar',type:'attack',impact:true})
  assert.equal(cues.length,227)
  assert.equal(cues.filter(c=>SPECS[c.id]?.skill?.fx.tactic).length,20)
  assert.equal(SPECS.columbia_t1.skill.fx.field,'grid')
  assert.equal(new Set(cues.map(actionKey)).size,cues.length)
  assert.equal(cues.filter(c=>c.impact).length,8)
  for(const cue of cues){
    const key=JSON.stringify(cue),plan=actionScore(cue)
    const sequence=plan.map(n=>n.voice).join(' ')
    // A different playback rate alone does not qualify as a new arrangement.
    assert.ok(!signatures.has(sequence),key+' duplicate '+sequence)
    signatures.add(sequence)
    const attack=cue.type==='attack',contact=attack?325:870*.58
    const wind=cue.impact?.32:signature(cue.id,cue.type,cue.released)?.wind??(attack?.28:.18)
    assert.equal(plan[0].part,'release',key)
    assert.equal(plan[0].at,wind*contact,key)
    assert.ok(plan[0].at>=0&&plan[0].at<contact,key)
    assert.ok(plan.some(n=>n.contact&&n.at===contact&&n.gain>=.2),key)
    const pcm=renderScore(plan)
    let energy=0,peak=0
    for(const x of pcm){
      energy+=x*x
      peak=Math.max(peak,Math.abs(x))
    }
    assert.ok(energy/pcm.length>.02**2&&peak<.9,key+' peak '+peak)
    assert.ok(pcm.length>contact*RATE/1000&&pcm.length<3*RATE,key)
    assert.equal(Math.abs(pcm[0]),0,key)
    assert.ok(Math.abs(pcm.at(-1))<.005,key)
  }
})

test('连锁只在已到达的目标上播回声，重叠落点不重复堆叠',()=>{
  const spell={id:'kazdel_11',type:'skill'}
  const single=actionScore({...spell,arrivals:[]})
  assert.equal(actionScore(spell).length,single.length+3)
  const multi=actionScore({...spell,arrivals:[544,583,583]})
  assert.equal(multi.length,single.length+2)
  assert.deepEqual(multi.slice(-2).map(n=>n.at),[544,583])
})

test('液压连打先剥盾，瞬时短路逐击破盾，二者只为真实出拳排音',()=>{
  for(const [id,sound] of [['columbia_06','piston'],['columbia_14','volt']])for(const lethal of [false,true]){
    const state=createGame({teams:[{faction:'columbia'},{faction:'ursus'}],seed:1729})
    const ctx=context(state)
    const p=spawnPiece(ctx,0,id,{c:5,r:4}),t=spawnPiece(ctx,1,'columbia_12',{c:6,r:4})
    t.hp=lethal?1:100
    t.shield=lethal?0:22
    if(id==='columbia_14')p.energy=3
    state.events=[]
    const spec=SPECS[p.spec]
    const e=ctx.event('skill',t,0,spec.skill.name,p)
    cast(ctx,p,spec.skill,t,e)
    const count=lethal?1:3
    assert.equal(e.strikes,count)
    const contacts=state.events.filter(x=>x.strike!=null)
    assert.deepEqual([...new Set(contacts.map(x=>x.strike))],lethal?[0]:[0,1,2])
    if(!lethal){
      if(id==='columbia_06'){
        assert.equal(state.events[1].type,'shield')
        assert.equal(state.events[1].value,22)
        assert.ok(contacts.every(x=>x.type==='damage'))
      }else assert.deepEqual(contacts.filter(x=>x.strike===1).map(x=>x.type),['shield','damage'])
    }
    const plan=actionScore({...e,id:p.spec})
    const impacts=plan.filter(n=>n.voice===sound)
    assert.deepEqual(impacts,plan.filter(n=>n.contact))
    assert.equal(impacts.length,count)
    for(let j=0;j<count;j++)assert.ok(Math.abs(impacts[j].at-870*(.58+j*.42*.25))<1e-6)
  }
})

test('区域脉冲、被动触发、抵挡和治疗具有不同的声音反馈',()=>{
  const signals=[...['ritual','fog','arena','grid','tide'].map(kind=>({type:'skill',kind})),
    ...['移形换影','破枷再起','惊惧扩散','凝血归来','神经爆发','誓约守护','破土震荡','眩晕打击','折刺','应激分裂','侵蚀爆发'].map(text=>({type:'skill',text})),
    {type:'shield',text:'抵挡'},{type:'heal'}]
  const pairs=signals.map(e=>eventScore(e).map(n=>n.voice).join(' '))
  assert.ok(pairs.every(Boolean))
  assert.equal(new Set(pairs).size,signals.length)
  assert.deepEqual(eventScore({type:'damage',text:'衰减'}),[])
})

test('混音保留击倒前的攻击，限制群体叠音，试听和实战可分别清理',()=>{
  const playing=[]
  const ac={
    currentTime:10,
    createGain:()=>({connect(){},disconnect(){},gain:{cancelScheduledValues(){},setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}}}),
    createBuffer:(c,n,rate)=>({duration:n/rate,getChannelData:()=>new Float32Array(n)}),
    createBufferSource:()=>({
      connect(){},disconnect(){},playbackRate:{},
      start(at,offset){playing.push({at,offset,node:this})},
      stop(){this.stopped=true;this.onended()}
    })
  }
  const audio=createPlayer(ac,{}),now=performance.now()
  const burst={type:'attack',duration:650,start:now+300,hit:now+625,spec:SPECS.kazdel_08,arrivals:new Map([['x',now+625]])}
  const death={e:{type:'death',text:'fallen'},at:now+625}
  audio.battle([burst],Array(24).fill(death))
  const plan=actionScore({...burst,id:burst.spec.id})
  assert.equal(playing.length,plan.length+2)
  assert.ok(Math.abs(playing.at(-2).at-playing[plan.findIndex(n=>n.contact)].at)<1e-8)
  const end=playing.length
  const demo={id:'seaborn_05',type:'skill'}
  audio.demo({...demo,offset:actionScore(demo)[0].at+100})
  assert.ok(playing[end].offset>0)
  audio.stopDemo()
  assert.ok(playing.slice(end).every(x=>x.node.stopped))
  assert.ok(playing.slice(0,end).every(x=>!x.node.stopped))
  for(const type of ['attack','skill']){
    const before=playing.length
    const options={id:'columbia_15',type,released:true}
    audio.demo(options)
    const plan=actionScore(options)
    assert.deepEqual(playing.slice(before).map(v=>v.node.playbackRate.value),plan.map(n=>n.pitch))
    assert.notDeepEqual(plan,actionScore({...options,released:false}))
    audio.stopDemo()
  }
  audio.battle(Array.from({length:100},(_,i)=>({...burst,start:now+i*30})),[])
  assert.ok(playing.filter(x=>!x.node.stopped).length<=72)
  audio.clearBattle()
  assert.ok(playing.every(x=>x.node.stopped))
})

test('克里夫满能量转火只播放7次命中，末击不超出施法时间',()=>{
  const notes=actionScore({id:'columbia_14',type:'skill',strikes:7,arrivals:[551,597]}).filter(n=>n.contact)
  assert.equal(notes.length,7)
  assert.ok(notes.at(-1).at<870)
  assert.ok(notes.every((n,i)=>!i||n.at>notes[i-1].at))
})

test('34 类结算和被动反馈均有独立声部组合',()=>{
  const pairs=new Set()
  for(const key of EVENT_KEYS){
    const event=PASSIVES.includes(key)?{type:'skill',text:key}:key==='resist'?{type:'shield',text:'抵挡'}:
      ['ritual','fog','arena','grid','tide','landing'].includes(key)?{kind:key}:{type:key}
    const plan=eventScore(event)
    assert.equal(plan[0]?.key,key)
    assert.equal(plan[0].at,0)
    assert.ok(renderScore(plan).length>0)
    pairs.add(plan.map(n=>n.voice).join(' '))
  }
  assert.equal(pairs.size,34)
  assert.deepEqual(eventScore({type:'damage',text:'消耗'}),[])
})

test('28 种界面反馈和 7 张地图环境声不需加载文件，切换时停止旧声源',()=>{
  const starts=[],filters=[]
  const node=()=>({connect(){},disconnect(){this.disconnected=true}})
  const param=()=>({setValueAtTime(x){this.value=x},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}})
  const source=()=>({...node(),frequency:param(),start(){starts.push(this)},stop(t){this.stopAt=t}})
  const ac={
    currentTime:1,sampleRate:44100,
    createOscillator:source,createBufferSource:source,
    createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)}),
    createGain:()=>({...node(),gain:param()}),
    createBiquadFilter(){
      const filter={...node(),frequency:param(),Q:param()}
      filters.push(filter)
      return filter
    }
  }
  assert.equal(buttonCue('listen'),null)
  assert.equal(buttonCue('tab'),'tab')
  assert.equal(galleryCue({pose:'attack'}),null)
  assert.equal(galleryCue({galleryClose:''}),'back')
  const ui=createInterfacePlayer(ac,{})
  for(const key of 'click open back confirm switch tab choice map pick unpick plus minus tile focus unit start pause speed skill draw end notice blocked fold mark victory defeat result'.split(' ')){
    ui.play(key)
    assert.ok(starts.at(-1).stopAt>1.025)
  }
  ui.stop()
  assert.equal(starts.length,28)
  assert.ok(starts.every(s=>s.stopAt===1.025))
  starts.length=0
  const ambience=createAmbiencePlayer(ac,{})
  for(const id of ['classic','polar','thunder','volcano','storm','abyss','shoal']){
    ambience.play(id)
    ambience.play(id)
    assert.ok(starts.at(-1).loop)
    assert.ok(starts.slice(0,-2).every(s=>s.stopAt===1.18))
  }
  assert.equal(starts.length,14)
  assert.equal(new Set(filters.map(f=>f.frequency.value)).size,7)
  ambience.stop(true)
  assert.ok(starts.slice(-2).every(s=>s.stopAt===1))
})
