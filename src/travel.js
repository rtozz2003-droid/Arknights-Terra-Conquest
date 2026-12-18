// Movement is scheduled in the same absolute milliseconds as combat cues.
// A piece may have more than one action queued before a frame is drawn.
const clamp=t=>Math.min(1,Math.max(0,t))
const ease=t=>t*t*(3-2*t)
const phase=(now,a,b)=>clamp((now-a)/(b-a))
const FOOT=.053, LIFT=.47

// All models look along local +X. Table coordinates already include the
// offset of odd columns. Neither the camera nor a change of seat affects aim.
export function turnTo(o,from,to,start,limit=220){
  const x=to.x-from.x,z=to.z-from.z
  if(!o.canTurn||!(x||z))return start
  const yaw=o.turns.at(-1)?.to??o.node.rotation.y
  const diff=Math.atan2(-z,x)-yaw
  const arc=Math.atan2(Math.sin(diff),Math.cos(diff))
  if(Math.abs(arc)<.0001)return start
  const end=start+Math.min(limit,(o.figurine?55:85)+Math.abs(arc)*(o.figurine?45:63))
  o.turns.push({from:yaw,to:yaw+arc,start,end})
  return end
}

export function turnFrame(o,now){
  const {node,turns}=o
  let turn=turns[0],changed=false
  // Commit even turns skipped entirely by a slow frame or a hidden tab.
  while(turn&&now>=turn.end){
    node.rotation.y=turn.to
    changed=true
    turns.shift()
    turn=turns[0]
  }
  if(!turn||now<turn.start)return changed
  node.rotation.y=turn.from+(turn.to-turn.from)*ease(phase(now,turn.start,turn.end))
  return true
}

export function planWalk(o,path,start,leapEnd){
  const steps=[],leap=leapEnd!=null,hop=o.figurine&&!leap
  let end=start
  for(let i=1;i<path.length;i++){
    const from=path[i-1],to=path[i],rise=to.y-from.y
    const begin=end
    // An airborne skill has already turned during its cast. A regular move
    // turns only while planted, then travels exactly one neighbour at a time.
    const aligned=leap?begin:turnTo(o,from,to,begin)
    const depart=hop?Math.max(begin+58,aligned):aligned
    const land=leap?leapEnd:depart+(hop?228:315)+Math.abs(rise)*42
    end=land+(hop?58:0)
    steps.push({from,to,begin,depart,land,end})
  }
  const glide=hop&&o.model?.userData.skin==='skadi'
  return {start,end,path,steps,leap,hop:hop&&!glide,glide}
}

// Straight skill movement occupies the cast wind-up. Every traversed cell
// gets its own interval, and the last contact shares the attack's exact time.
export function planRush(path,start,hit,tunnel=false){
  const span=(hit-start)/(path.length-1)
  const steps=path.slice(1).map((to,i)=>{
    const depart=start+span*i,land=i===path.length-2?hit:start+span*(i+1)
    return {from:path[i],to,depart,land,begin:depart,end:land}
  })
  return {path,start,end:hit,steps,rush:true,tunnel}
}

// The pose parameters are also used by the scrubber in the model gallery.
function hopPose(u,load){
  const air=4*u*(1-u)
  return {type:'hop',air,lean:(1-2*u)*air,load}
}
export function previewHop(model,t){
  const u=phase(t,.17,.83)
  const load=Math.sin(Math.PI*(t<.5?phase(t,0,.17):phase(t,.83,1)))
  const pose=hopPose(u,load)
  model.position.y=LIFT*pose.air
  return pose
}

export function walkFrame(node,walk,now){
  const step=walk.steps.find(s=>now<s.end)
  const {from,to,depart,land,begin,end}=step
  // Use the same scheduled turns, contacts and arrival time as the other
  // figurines. A floating singer spends the entire step in translation.
  if(walk.glide){
    const t=phase(now,begin,end)
    node.position.lerpVectors(from,to,ease(t))
    node.position.y+=FOOT
    return {type:'glide',speed:4*t*(1-t)}
  }
  const u=phase(now,depart,land),rise=to.y-from.y
  node.position.lerpVectors(from,to,walk.hop||walk.leap||walk.rush?u:ease(u))
  node.position.y+=FOOT
  if(walk.rush){
    node.position.y+=Math.sin(u*Math.PI)*(walk.tunnel?-.085:.085)
  }else if(walk.leap){
    node.position.y+=Math.sin(u*Math.PI)*1.12
  }else if(walk.hop){
    // Absorb a landing into the next take-off, with a single knee bend
    // between tiles even when the actor has to pivot on the spot.
    let load=0
    if(now<depart){
      const t=phase(now,depart-58,depart)
      load=begin===walk.start?Math.sin(Math.PI*t):1-ease(t)
    }else if(now>=land){
      const t=phase(now,land,end)
      load=end===walk.end?Math.sin(Math.PI*t):ease(t)
    }
    const pose=hopPose(u,load)
    node.position.y+=(LIFT+Math.abs(rise)*.2)*pose.air
    return pose
  }else{
    // Treads stay on the surface. Pitch only while crossing an elevation.
    node.rotation.z=Math.atan2(rise,Math.sqrt(3))*.55*Math.sin(u*Math.PI)
    if(now>=depart)return {type:'drive'}
  }
}
