import * as T from 'three'
import {movement,motionProfile} from './models/motion.js'
import {kazdel} from './models/kazdel.js'
import {knights} from './models/knights.js'
import {industrial} from './models/industrial.js'
import {livery} from './models/mesh.js'
import {vessel} from './models/vessels.js'

import {ocean} from './models/ocean.js'
import {singer} from './models/singer.js'
import {singerAura} from './models/singer-aura.js'
import {singerClips} from './models/singer-motion.js'
import {recruits} from './models/recruits.js'
import {leaders} from './models/leaders.js'
import {works} from './models/works.js'

const library=new Map(),actors=new WeakMap()

function figurine(spec,team,skin){
  const model=new T.Group(),body=new T.Group(),upper=new T.Group()
  model.name=spec.id
  body.name='stance';upper.name='torsoPivot'
  const c=livery(spec.faction,team)
  const dressed=spec.id==='seaborn_base'&&skin==='skadi'
  let perform
  if(dressed)perform=singer(body)
  else if(recruits[spec.id])recruits[spec.id](body)
  else if(leaders[spec.id])leaders[spec.id](body,c)
  else if(spec.faction==='kazdel')kazdel(body,spec,c)
  else if(spec.faction==='kazimierz')knights(body,spec,c)
  else if(spec.faction==='seaborn')ocean(body,c,spec.model,spec.kind==='base',spec)
  else industrial(body,spec,c)
  const loose=body.children.slice()
  if(!loose.length)throw Error('No model: '+spec.id)
  const profile=motionProfile(spec)
  const pivot=spec.faction==='seaborn'?.32:.395
  upper.position.y=pivot
  body.add(upper)
  model.add(body)
  const parts=loose.map((obj,i)=>{
    const key=obj.name
    if(!dressed&&!key.startsWith('leg')&&!(spec.id==='ursus_10'&&key.startsWith('arm'))){
      upper.add(obj)
      obj.position.y-=pivot
    }
    return {obj,key,rot:obj.rotation.clone(),pos:obj.position.clone(),sign:key.endsWith('L')?-1:1,offset:i*2.4}
  })
  const ext=new T.Box3().setFromObject(model,true).getSize(new T.Vector3())
  for(const {obj} of parts)if(obj.userData.released)upper.remove(obj)
  const size=Math.min(1.43/ext.y,1.74/Math.max(ext.x,ext.z),1.45)
  model.scale.setScalar(size*(spec.kind==='base'?1.35:spec.kind==='summon'?.72:1))
  model.userData.figurine=true
  model.userData.skin=dressed?skin:null
  model.userData.clips=dressed?singerClips:{idle:{duration:profile.idle},move:{duration:profile.move}}
  model.userData.parts=parts.length
  // Flying effects use the finished figure's scale and never resize the sculpt.
  const aura=dressed?singerAura(model):null
  if(dressed){
    model.userData.parts=0
    model.traverse(node=>{if(node.isMesh)model.userData.parts++})
  }
  actors.set(model,{body,upper,parts,profile,spec,pivot,perform,aura})
  return model
}
// Both sets of rigid parts share an actor and retain their joints while
// detached, so the inactive costume never enlarges portraits or GLB bounds.
export function setReleased(model,released){
  const actor=actors.get(model)
  if(actor?.spec.id!=='columbia_15'||!!actor.released===!!released)return
  actor.released=!!released
  for(const {obj} of actor.parts){
    if(obj.userData.released==null)continue
    if(obj.userData.released===actor.released)actor.upper.add(obj)
    else actor.upper.remove(obj)
  }
  actor.profile=motionProfile(actor.spec,actor.released)
}
export function setStance(model,piece){
  const actor=actors.get(model)
  if(!actor)return
  actor.submerged=!!piece.submerged
  actor.broken=!!piece.status.broken
}
export function releaseModel(model){
  const actor=actors.get(model)
  if(!actor)return
  actor.aura?.dispose()
  for(const {obj} of actor.parts)obj.traverse(node=>node.geometry?.dispose())
  actors.delete(model)
}
export function makeModel(spec,team=0,skin=null) {
  const {id,kind,faction,model}=spec
  if(kind==='unit'||kind==='summon'||(kind==='base'&&faction==='seaborn'))return figurine(spec,team,skin)
  const key=[id,kind,faction,model,team].join('.')
  if (!library.has(key)) {
    const object=new T.Group()
    const c=livery(faction,team)
    if (kind==='building') works(object,id,c)
    else vessel(object,faction,c)
    object.name=id
    library.set(key,object)
  }
  return library.get(key).clone()
}

export function animateModel(group,time,walk=0,pose=null) {
  const actor=actors.get(group)
  if(actor){
    if(actor.perform)actor.perform(time,walk,pose,actor.aura)
    else movement(actor,time,walk,pose)
    return
  }
  const impact=Math.sin((pose?.progress||0)*Math.PI)
  const suspension=walk*.02*Math.abs(Math.sin(time*15))
  group.rotation.z=(pose?.type==='hurt'?.09:pose?.type==='attack'?.045:-.035)*impact
  group.rotation.x=impact*(pose?.type==='skill'?.112:.018)
  for (const part of group.children) {
    switch(part.name) {
      case 'chassis':
        part.position.y=suspension
        break
      case 'plume':
        // Pinned to the bridge. Only the fabric above the pin sways.
        part.position.y=part.userData.y+suspension
        part.rotation.z=.035*Math.sin(time*2.4)+walk*.042*Math.sin(time*7.2)
          +impact*(pose?.type==='skill'?-.14:pose?.type==='attack'?.075:.04)
        break
      case 'swim':
      case 'finL':
      case 'finR':
        part.position.y=part.userData.y+.024*Math.sin(time*2.3)+.071*walk
        if (part.name!=='swim') part.rotation.x=(part.name==='finL'?1:-1)*(.16+.16*Math.cos(time*2.3))
        break
      case 'legL':
      case 'legR':
        part.rotation.z=(part.name==='legL'?1:-1)*walk*.46*Math.sin(time*17)
        break
      case 'chest':
        part.position.y=.011*Math.sin(time*2.3)+walk*.034*Math.abs(Math.sin(time*17))
        part.rotation.z=-walk*.084
        break
      case 'rotorL':
      case 'rotorR':
        part.rotation.y=time*17*(part.name==='rotorL'?1:-1)
        part.position.y=part.userData.y+.068*Math.sin(time*2.1)+.026*walk
        break
      case 'float':
        part.position.y=part.userData.y+.068*Math.sin(time*2.1)+.026*walk
        part.rotation.z=group.children.length>1?0:.047*Math.cos(time*2.1)
        break
      case 'scan':
        part.rotation.y=Math.sin(time*1.6)*.51
        break
      case 'drill':
        part.position.y=part.userData.y+.03*Math.sin(time*4)
        part.rotation.y=time*4
        break
      case 'crystal':
        part.position.y=part.userData.y+.045*Math.sin(time*2)
        part.rotation.y=time*1.1
        break
      case 'ember':
        part.scale.y=.9+Math.sin(time*9)*.2+Math.cos(time*17)*.08
        break
      case 'radar':
        part.rotation.y=time*1.5
        break
    }
  }
}
