import {signature,actionPhase} from '../fx/signatures.js'

// Each line follows the faction's 15 cards, temporary ally and flagship.
const choreography={
  kazdel:'signal rush duet cleave bind pulse bind cleave rise channel chain slam channel veil drain latch',
  ursus:'howl rush dive throw drain recoil signal bind dive pounce slam pulse signal rush wave pounce',
  kazimierz:'pounce rush aim ignite aim guard drop veil channel echo dash slam volley bind rush spin',
  columbia:'pulse guard aim guard spin combo rush slam recoil volley combo dash rush pulse duet rise',
  seaborn:'pounce guard volley echo dash howl aim rush molt wave volley rise bud drain molt bud echo'
}
for(const f in choreography)choreography[f]=choreography[f].split(' ')
// The wind-up and impact differ even when two attacks share a damage type.
const attacks={
  kazdel:'chime thrust invoke backcut invoke backcut invoke slash thrust toss invoke maul invoke arc lash lash',
  ursus:'bite thrust bow toss invoke salvo cut invoke thrust bite maul backcut salvo thrust invoke bite',
  kazimierz:'clamp bow bow slash bow thrust salvo slash invoke arc cut maul bow chop thrust dive',
  columbia:'spark punch shoot bash salvo punch slash chop salvo salvo punch maul slash shoot invoke spark',
  seaborn:'bite bash spit spit bite arc dart lash spark clamp spit invoke spit invoke devour bite surge'
}
for(const f in attacks)attacks[f]=attacks[f].split(' ')
// forward step, lift, yaw, striking arm elevation, lean, follow-throughs
const moves={
  chime:[.08,.025,.35,.17,.13,1],thrust:[.235,.015,-.12,.01,.18,1],invoke:[.042,.066,-.225,.104,.035,1],
  backcut:[.135,.038,-.94,.035,.13,1],slash:[.163,.046,-.63,.018,.147,1],toss:[.045,.035,.42,.14,.18,1],
  maul:[.193,.077,.5,.09,.26,1],lash:[.134,.055,.51,.09,.11,1],bite:[.23,.072,.13,.055,.27,1],
  bow:[-.066,.019,.235,.09,.024,1],salvo:[-.08,.037,.058,.077,-.088,2],clamp:[.17,.047,-.174,.08,.075,1],
  chop:[.168,.064,-.278,.17,.214,1],arc:[.105,.033,.387,.067,.12,2],cut:[.21,.017,.48,.04,.16,1],
  spark:[.045,.127,.58,.16,-.07,1],punch:[.208,.027,-.45,.186,.13,1],bash:[.14,.029,.41,.089,.15,1],
  spit:[-.046,.071,.14,.035,-.108,1],dart:[.052,.052,-.19,.076,.062,1],devour:[.243,.113,.228,.05,.21,1],
  signal:[.04,.04,.42,.35,-.09,1],rush:[.4,.035,-.28,.06,.29,1],duet:[.09,.1,.68,.23,.08,2],
  cleave:[.22,.05,.84,.24,.18,1],bind:[.05,.085,-.32,.26,-.09,1],pulse:[.035,.16,.26,.28,-.12,1],
  rise:[.025,.27,-.28,.32,-.13,1],channel:[.03,.05,.34,.35,-.07,1],chain:[.13,.06,.56,.18,.07,4],
  slam:[.22,.23,-.46,.31,.32,1],latch:[.27,.11,.16,.19,.21,1],howl:[.03,.08,.23,.18,-.32,1],
  dive:[.26,.28,.33,.12,.29,1],throw:[.12,.075,-.62,.3,.19,1],drain:[-.09,.15,.32,.27,-.1,1],
  recoil:[-.17,.08,.13,.08,-.22,1],wave:[.145,.09,-.65,.18,.14,1],pounce:[.34,.21,.34,.1,.28,1],
  aim:[-.08,.02,-.24,.15,.1,1],ignite:[.18,.14,.54,.19,-.15,1],guard:[-.04,-.015,.53,.12,.12,1],
  drop:[.04,-.18,.4,.17,.11,1],veil:[-.12,-.06,-.49,.07,.23,1],echo:[.16,.07,.56,.13,.22,2],
  dash:[.34,.08,.62,.17,.25,1],volley:[-.045,.1,-.29,.21,-.04,3],spin:[.14,.12,2*Math.PI,.04,.05,1],
  combo:[.18,.02,-.78,.16,.17,3],molt:[.03,.16,-.37,.21,-.2,1],surge:[.29,.16,.62,.04,.2,1],
  bud:[.11,.23,-.09,.24,-.19,1],strike:[.16,.025,-.34,.05,.09,1],shoot:[-.05,.03,.14,.05,-.065,1]
}
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
const {sin,cos,PI}=Math
const index=s=>s.id==='seaborn_split'?13:s.kind==='base'?16:s.kind==='summon'?15:Number(s.id.slice(-2))-1

// Rigid articulation: all rotations are relative to the local pivot authored
// for the part. The shared, flat-shaded vertex buffers are never deformed.
export function motionProfile(spec,released=false){
  const n=index(spec)
  const mode=released?'dash':choreography[spec.faction][n]
  const attack=released?'arc':attacks[spec.faction][n]
  const hover=['ursus_05','ursus_06','ursus_13','kazimierz_07','kazimierz_spawn','columbia_01','columbia_spawn','seaborn_03','seaborn_injector','seaborn_base'].includes(spec.id)
  const weight=spec.hp>=135?1.24:spec.move>=4?.83:1
  const move=(hover?.93:.69)*weight, idle=2.55+(n%6)*.14
  return {mode,attack,hover,move,idle,n}
}
export function movement(actor,time,walk,pose){
  const {body,upper,parts,profile,spec}=actor
  const {idle,move,hover}=profile
  const skill=pose?.type==='skill',attack=pose?.type==='attack'
  const hop=pose?.type==='hop'?pose:null
  const air=hop?.air||0,load=hop?.load||0
  const elapsed=clamp(pose?.progress||0),hit=skill?.58:.5
  const timing=skill||attack?signature(spec.id,pose.type,actor.released):null
  const t=timing&&elapsed<hit?hit*actionPhase(elapsed/hit,timing,skill):elapsed
  const mode=skill?profile.mode:profile.attack
  const [stride,lift,twist,raise,bend,taps]=moves[mode]
  const active=skill||attack
  const wind=active?sin(PI*smooth(t/(hit*.94))):0
  const push=active?smooth((t-hit+.235)/.235)*(1-smooth((t-hit)/(1-hit))):0
  const follow=active?sin((t-hit)*PI*2*taps)*sin(PI*t):0
  const strike=push-wind*.45, phase=time*2*PI/(walk?move:idle)
  const hurt=pose?.type==='hurt'?sin(t*PI):0
  const gait=walk*sin(phase),breath=sin(phase)*.012
  const swing=mode==='spin'?twist*smooth(t):twist*(strike+follow*.32)
  const spring=lift*(mode==='slam'||mode==='dive'?wind:active?sin(PI*t):0)
  const stagger=follow*(taps>1?.065:.016)
  const lean=bend*strike+.082*walk-.18*hurt+.115*load+.15*(hop?.lean||0)
  body.position.set(stride*strike+stagger-.09*hurt,spring+(hover?.062* sin(phase):.036*Math.abs(gait)),0)
  if(spec.id==='seaborn_base')body.position.y+=.102
  body.rotation.set(gait*.04,mode==='spin'?swing:0,hover?-.095*gait-.08*strike:0)
  upper.rotation.set(.03*gait,mode==='spin'?0:swing+.068*gait,-lean+breath)
  upper.position.y=actor.pivot+breath-.041*wind+.019*push-.065*load+.017*air
  const lunge=['rush','pounce','dash','thrust','punch'].includes(mode)
  const overhead=['slam','throw','cleave','chop','maul','toss'].includes(mode)
  const cast=spec.range>1&&!lunge&&!overhead
  const drill=spec.id==='ursus_09',hound=spec.id==='ursus_10',crusher=spec.id==='ursus_11',wasp=spec.id==='ursus_14'
  const digging=drill&&skill?smooth((t-.06)/.21)*(actor.submerged?1:1-smooth((t-.62)/.3)):actor.submerged?1:0
  const opening=pose?.type==='emerge'?1-smooth(t):0
  if(drill){
    if(skill)body.position.set(0,0,0)
    body.position.y-=.64*(digging+opening)
    upper.rotation.z=breath-(skill?.14*wind:.18*strike)+.12*opening
  }
  // Keep the cheek and jaw on a common hinge, and the chain on the handle.
  const nod=.037*sin(phase+.9)+.16*wind-.16*push+.18*hurt+.05*load
  const swingAngle=.08*gait-.99*wind-(skill?2.92:2.63)*push-.14*follow
  if(crusher)upper.rotation.z*=.58
  if(wasp&&skill){
    body.position.x=.126*strike
    upper.rotation.z=-.11*wind-.39*push+.02*breath
    upper.rotation.y=.07*wind-.045*push
  }
  const animal=spec.id==='ursus_09'||spec.id==='ursus_10'||spec.id==='ursus_01'||spec.id==='ursus_spawn'||spec.id==='kazimierz_01'
  const wing=sin(phase*2)*.18
  for(const {obj,key,rot,pos,sign,offset} of parts){
    obj.rotation.copy(rot)
    obj.position.copy(pos)
    const s=sign,primary=s>0
    if(drill)obj.visible=key==='crest'||digging+opening<.96
    if(hound&&key==='scanner'){
      obj.rotation.z+=.12*gait+.098*air-.15*strike
      obj.rotation.y+=.19*sin(phase+.4)+.057*follow
    }else if(hound&&(key==='jaw'||key==='head')){
      const dx=pos.x-.351,dy=pos.y+actor.pivot-.623
      obj.position.x+=dx*(cos(nod)-1)-dy*sin(nod)
      obj.position.y+=dx*sin(nod)+dy*(cos(nod)-1)
      obj.rotation.z+=nod
      if(key==='jaw')obj.rotation.z-=.065+.039*sin(phase)+(skill?.64:.49)*wind+.17*Math.max(0,-follow)
    }else if(crusher&&key==='tether'){
      const x=.341,y=-.141
      obj.position.x+=x*(cos(swingAngle)-1)-y*sin(swingAngle)+.065*push
      obj.position.y+=x*sin(swingAngle)+y*(cos(swingAngle)-1)+.112*wind+.05*push
      obj.rotation.z+=.12*gait+.075*sin(phase)-.86*wind+1.34*push+.51*follow
    }else if(crusher&&key==='armR'){
      obj.position.x+=.065*push
      obj.position.y+=.112*wind+.05*push
      obj.rotation.z+=.04*wind
    }else if(wasp&&(key==='armR'||key==='weapon')){
      obj.position.x+=.185*push-.089*wind-.073*gait
      obj.position.y+=.163*push+.029*air
      if(key==='weapon'){
        obj.scale.x=actor.broken?.43:1
        obj.rotation.z+=actor.broken?-.65+.27*push:.15*wind+(skill?.365:.229)*push-.091*gait+.18*air
      }else obj.rotation.z+=.35*push-.23*wind
    }else if(spec.id==='seaborn_13'&&key==='dropR'){
      // The polyps contract at release, then inflate a new spore.
      obj.position.x+=.152*push-.127*wind
      obj.position.y+=.03*sin(phase)+.153*push-.082*wind
      obj.rotation.z-=.33*strike+.066*sin(phase)
      const eject=active?smooth((t-.18)/.104)*(1-smooth((t-.51)/.47)):0
      obj.scale.setScalar(1+.085*wind-.94*eject)
    }else if(spec.id==='seaborn_injector'){
      obj.rotation.z+=(key==='halo'?-1:1)*(.13*sin(phase)+.64*wind-.3*push)
      obj.position.y+=.079*wind-.042*push
      obj.scale.setScalar(1+.044*sin(phase)+.17*wind-.135*push)
    }else if((spec.id==='seaborn_14'||spec.id==='seaborn_split')&&key.startsWith('tendril')){
      const dir=key==='tendril0'?1:-1
      obj.rotation.z+=dir*(.157*sin(phase+offset)+.31*wind-.42*push)
      obj.rotation.y+=dir*(.134*cos(phase)+.43*wind-.51*push)
      obj.rotation.x+=.24*push
    }else if(key.startsWith('leg')||animal&&key.startsWith('arm')){
      const front=key.startsWith('arm')
      const beat=front?-gait:gait
      obj.rotation.z+=s*(beat*.49+.23*strike-.15*wind)
      obj.position.y+=Math.max(0,s*beat)*.074
      if(hop){
        obj.rotation.z+=air*(animal?(front?.48:-.48):.29*s-.2)
        obj.position.y+=air*(primary?.06:.09)
      }
    }else if(crusher&&key==='hammer'){
      obj.rotation.z+=swingAngle
      obj.position.x+=.065*push
      obj.position.y+=.112*wind+.05*push
    }else if(key==='hammer'){
      obj.rotation.z+=.13*gait-.52*wind-2.04*push-.12*follow
      obj.position.x+=.094*push
      obj.position.y+=.16*wind+.055*push
    }else if(key==='polearm'){
      // Plant the butt behind the foot, then lower the point into the charge.
      obj.rotation.z+=.15*gait+.08*wind-.99*push-.22*air
      obj.rotation.y+=.08*strike
      obj.position.x+=.091*push-.056*wind
      obj.position.y+=.133*push+.056*air
    }else if(key.startsWith('arm')||key==='weapon'){

      const gaitSwing=-s*gait*.29
      const ready=overhead?1.54:mode==='backcut'?-.78:lunge?.22:cast?.24:.94
      const drive=mode==='thrust'?.05:mode==='backcut'?-.33:cast?.37:lunge?.25:mode==='combo'?.9:.41
      const thrust=wind*ready+push*drive+follow*(taps>1?.43:.16)
      const mix=primary?1:mode==='bow'?.55:cast?.79:-.42
      obj.rotation.z+=gaitSwing+thrust*mix+raise*(.52*wind+push)+hurt*.34+breath*s+air*(.16-.24*s)-load*.12
      obj.rotation.y+=s*(wind*.23-push*.26+follow*.12)
      obj.rotation.x+=s*(strike*.16-(skill?.26:.12)*wind)
      if(primary)obj.position.x+=(lunge?.096:.049)*push-.031*wind
      if(mode==='bow')obj.position.x-=s*.061*(wind-push)
      if(mode==='backcut'&&primary)obj.rotation.y-=.66*wind+.24*push
      if(mode==='combo')obj.rotation.z+=s*follow*.45
    }else if(key.startsWith('head')||key==='crest'){
      obj.rotation.y+=.06*sin(phase+offset)-swing*(mode==='spin'?0:.34)
      obj.rotation.z+=.045*sin(phase+.9)+.14*wind-(mode==='bite'||mode==='devour'?.36:.12)*push+.21*hurt+.08*load
    }else if(key.startsWith('rotor')){
      obj.rotation.y+=s*phase*(walk?3:9)
    }else if(key==='jaw'){
      obj.rotation.z-=.06+.053*sin(phase)+.49*push
    }else if(key.startsWith('echo')){
      obj.rotation.x-=s*(.24*sin(phase+offset)+.35*air+.58*push)
      obj.rotation.z+=.14*cos(phase*2+offset)+.28*wind
    }else if(key.startsWith('drop')){
      obj.position.z+=s*(.021*sin(phase)+.056*wind+.2*push)
      obj.position.y+=.028*(1+cos(phase+offset))+.109*air+.072*push
      obj.rotation.z+=.17*sin(phase+offset)
    }else if(key.startsWith('mantle')){
      obj.rotation.x-=s*(.028*sin(phase)+.09*air+.119*push)
      obj.rotation.z+=.056*cos(phase+offset)+.095*wind-.164*air
    }else if(key==='halo'){
      obj.rotation.x+=.09*sin(phase)+.136*push
      obj.rotation.y+=.13*cos(phase)+.121*wind
      obj.rotation.z+=.21*sin(phase*.5)+.32*push
    }else if(key==='banner'||key==='tail'){
      obj.rotation.y+=sin(phase+.73)*(.16+.17*walk)+.4*strike
      obj.rotation.z+=.09*sin(phase*2)+wind*.27-.29*air
    }else if(key.startsWith('fin')||key.startsWith('wing')){
      obj.rotation.x+=s*(wing+.41*wind-.32*push+.32*air)
    }else if(/^(petal|tendril|claw|limb)/.test(key)){
      obj.rotation.z+=(.12+.11*walk)*sin(phase+offset)+.48*wind-.39*push
      obj.rotation.x+=.11*cos(phase+offset)+.09*follow
    }else if(key==='body'||key==='swim'||key==='float'){
      obj.rotation.y+=.045*sin(phase)+.08*gait
      obj.rotation.z+=.025*cos(phase)+.048*strike
    }
  }
}
