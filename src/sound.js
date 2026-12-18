import {createPlayer} from './audio/player.js'
import {createInterfacePlayer} from './audio/interface.js'
import {createAmbiencePlayer} from './audio/ambience.js'

const storageKey='terra-sound-v1'
let enabled=true
const volumes={effects:85}
try{
  const saved=JSON.parse(localStorage.getItem(storageKey))
  enabled=saved?.enabled!==false
  for(const key of Object.keys(volumes)){
    const value=saved?.[key]
    if(Number.isInteger(value)&&value>=0&&value<=100)volumes[key]=value
  }
}catch{}
function saveVolume(){
  try{localStorage.setItem(storageKey,JSON.stringify({enabled,...volumes}))}catch{}
}

let player,controls,ambience,ac,master,mapId=null
const recent=new Map()

function channel(target,level) {
  const g=ac.createGain()
  g.gain.value=level
  g.connect(target)
  return g
}

function setup() {
  const Ctx=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Ctx) return false
  try {
    ac=new Ctx()
    const guard=ac.createDynamicsCompressor()
    guard.threshold.value=-13
    guard.knee.value=10
    guard.ratio.value=4
    guard.attack.value=.006
    guard.release.value=.24
    guard.connect(ac.destination)
    master=channel(guard,volumes.effects/100)
    controls=createInterfacePlayer(ac,master)
    ambience=createAmbiencePlayer(ac,master)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('pagehide',()=>ambience.stop(true))
    window.addEventListener('pageshow',refresh)
    return true
  } catch {
    if(ac) ac.close().catch(()=>{})
    ac=undefined
    return false
  }
}

function refresh(){
  if(!ambience)return
  if(!enabled||!volumes.effects||!mapId||document.hidden)ambience.stop(document.hidden)
  else ambience.play(mapId)
}

function hit(type) {
  if(!type||!enabled||!volumes.effects||!ac||document.hidden)return
  const t=ac.currentTime+.008
  if((recent.get(type)??-1)>t-.053) return
  recent.set(type,t)
  controls.play(type)
}

export const sound={
  get enabled(){return enabled},
  get volumes(){return {...volumes}},
  setVolume(key,value){
    if(!Object.hasOwn(volumes,key)||!Number.isFinite(value))return
    volumes[key]=Math.max(0,Math.min(100,Math.round(value)))
    if(!volumes.effects)controls?.stop()
    if(ac&&enabled){
      master.gain.setTargetAtTime(volumes.effects/100,ac.currentTime,.016)
      refresh()
    }
    saveVolume()
  },
  unlock() {
    if(!enabled)return
    if(!ac)setup()
    if(ac){
      player??=createPlayer(ac,master)
      if(ac.state!=='running') ac.resume().catch(()=>{})
      if(mapId)refresh()
    }
  },
  toggle() {
    enabled=!enabled
    saveVolume()
    if(enabled)this.unlock()
    else {
      controls?.stop()
      this.clearBattle()
      this.stopDemo()
      refresh()
    }
    if(ac)master.gain.setTargetAtTime(enabled?volumes.effects/100:0,ac.currentTime,.016)
    return enabled
  },
  setScene(id) {
    if(mapId===id)return
    mapId=id
    refresh()
  },
  battle(bursts,events,cam){
    if(enabled&&!globalThis.document?.hidden)player?.battle(bursts,events,cam)
  },
  clearBattle(){player?.clearBattle()},
  demo(options){
    if(!enabled||globalThis.document?.hidden)return
    this.unlock()
    player?.demo(options)
  },
  stopDemo(){player?.stopDemo()},
  stopControls(){controls?.stop()},
  hit,
}
