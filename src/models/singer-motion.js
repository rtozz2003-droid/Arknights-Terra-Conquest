// Retargeted from the project's char_1012_skadi2_boc_4, sampled at 30 fps.
// World-space +X is forward, +Z is the singer's right. All controls are
// absolute so a skipped frame, reversed scrub or view change is reproducible.
import {Vector3} from 'three'

const {sin,cos,PI,abs,min,max,sqrt}=Math
const rad=PI/180,tau=2*PI
const seconds=frames=>frames/30
export const singerClips={
  entrance:{duration:seconds(55)},idle:{duration:seconds(80)},
  move:{duration:seconds(80)},skill:{duration:seconds(80)}
}
const clamp=t=>min(1,max(t,0))
const fade=(t,a,b)=>{
  const u=clamp((t-a)/(b-a))
  return u*u*(3-2*u)
}
const mix=(a,b,t)=>a+(b-a)*t

// Smooth Hermite interpolation. Stop at local extrema so the pointed staff
// and trailing foot cannot overshoot an authored change of direction.
function track(keys){
  const slopes=keys.map(([frame,value],i)=>{
    if(i===0||i===keys.length-1)return 0
    const a=(value-keys[i-1][1])/(frame-keys[i-1][0])
    const b=(keys[i+1][1]-value)/(keys[i+1][0]-frame)
    return a*b<=0?0:2*a*b/(a+b)
  })
  return t=>{
    let i=0
    while(i<keys.length-2&&keys[i+1][0]<t)i++
    const [x,a]=keys[i],[y,b]=keys[i+1]
    const u=clamp((t-x)/(y-x)),v=1-u
    return mix(a,b,u*u*(3-2*u))+(y-x)*u*v*(v*slopes[i]-u*slopes[i+1])
  }
}

// Skill_2_Begin. The pelvis rises from 158 to 317 source units, then
// settles at 221. A real turn replaces the original front/back drawing swap.
const rise=track([[0,158],[4,161],[7,168],[10,180],[13,202],[17,239],[20,269],
  [23,290],[28,309],[33,317],[36,315],[40,263],[42,247],[45,234],[48,227],[51,223],[55,221]])
const spin=track([[0,0],[4,-9],[7,22],[10,93],[13,151],[17,185],[20,213],
  [23,267],[28,325],[33,352],[38,354],[45,365],[55,360]])
const arc=track([[0,0],[6,.039],[10,.127],[16,.008],[20,-.108],[25,-.02],[32,.016],[55,0]])
const tuck=track([[0,0],[5,.2],[11,.68],[17,.51],[23,.7],[32,1],[36,.98],[41,.35],[47,0]])
const liftStaff=track([[0,0],[5,1],[10,.38],[17,.24],[27,.49],[33,.54],[40,0]])
const turnStaff=track([[0,0],[4,-2],[10,-18],[17,-13],[28,-3],[35,-1],[40,-11],[45,-47],[55,-49]])
const incline=track([[0,0],[5,-5],[11,6],[16,0],[21,2],[26,-4],[32,-17],[36,-14],[41,4],[49,11],[55,12]])

// Skill_3_Begin. Unwrap C_Weapon_IV through +180 so the crozier actually
// swings down in front of the body, past the boots, then out to the left.
const sweep=track([[0,0],[4,2],[6,13],[8,36],[9,53],[10,74],[11,99],[12,126],
  [14,158],[16,189],[18,221],[21,257],[24,271],[28,287],[32,298],[36,303],
  [40,304],[60,306],[66,315],[70,329],[74,345],[80,360]])
const reach=track([[0,0],[5,-.24],[10,.04],[14,.54],[18,.92],[22,1],[26,.75],[31,.13],[36,0]])
// Raise the grip as the tip passes the floor. The staff is longer relative
// to the arm on this figure than it is on the 2D rig.
const sweepHeight=track([[0,.677],[6,.704],[10,.68],[14,.701],[16,.708],[18,.667],[22,.543],
  [26,.568],[32,.666],[38,.732],[60,.714],[69,.67],[80,.677]])
const openArm=track([[0,0],[6,.38],[12,0],[18,-.74],[22,-1],[27,-.42],[32,.36],[38,1],[59,1],[66,.87],[74,.32],[80,0]])
const bow=track([[0,0],[7,10],[12,6],[19,-4],[24,-3],[34,0],[49,1],[65,4],[80,0]])

// Solve shoulder/elbow/wrist in the chest's coordinate system. Rigid rest
// lengths are preserved while the palm drives the staff independently.
function armSolver({s,sleeve,forearm,hand}){
  const shoulder=sleeve.position
  const upper=forearm.position.clone().sub(shoulder)
  const lower=hand.position.clone().sub(forearm.position)
  const a=upper.length(),b=lower.length()
  upper.normalize()
  lower.normalize()
  const staff=hand.getObjectByName('staff')
  const toward=new Vector3(),bend=new Vector3(),end=new Vector3()
  return (x,y,z,roll,twist=0)=>{
    toward.set(x,y-.755,z-s*.181)
    const dist=min(a+b-.0001,max(abs(a-b)+.0001,toward.length()))
    toward.normalize()
    const along=(a*a+dist*dist-b*b)/(2*dist)
    bend.set(-.44,-1,.76*s)
    bend.addScaledVector(toward,-bend.dot(toward)).normalize()
    bend.multiplyScalar(sqrt(max(0,a*a-along*along))).addScaledVector(toward,along)
    forearm.position.copy(shoulder).add(bend)
    hand.position.copy(shoulder).addScaledVector(toward,dist)
    end.subVectors(hand.position,forearm.position)
    sleeve.quaternion.setFromUnitVectors(upper,bend.normalize())
    forearm.quaternion.setFromUnitVectors(lower,end.normalize())
    // The shaft turns through the grip rather than twisting the wrist 360°.
    const wrist=staff ? .5*sin(roll) : roll
    hand.rotation.set(wrist,twist,0)
    if(staff)staff.rotation.x=roll-wrist
  }
}

// The wave travels to the forked ends after the waist moves. The first row
// is pinned, and each vertex is evaluated from its rest position every time.
function ribbon(mesh,s){
  const attr=mesh.geometry.attributes.position,rest=attr.array.slice()
  return (phase,float,wind,glide)=>{
    for(let i=0;i<rest.length;i+=3){
      const u=clamp((s*rest[i+2]+.04)/.59)
      const wave=sin(phase-3.9*u+s*.54)
      attr.array[i]=rest[i]-u*(glide*.17+wind*.105+float*.042*wave)
      attr.array[i+1]=rest[i+1]+u*(wind*.19+float*(.091+.091*wave)+glide*.086)
      attr.array[i+2]=rest[i+2]+s*u*float*.036*cos(phase-3.9*u+s*.54)
    }
    attr.needsUpdate=true
    mesh.geometry.computeVertexNormals()
  }
}

export function singerMotion({root,chest,tail,head,express,limbs}){
  for(const limb of limbs){
    limb.reach=armSolver(limb)
    limb.flow=ribbon(limb.mantle,limb.s)
  }
  const left=limbs.find(l=>l.s<0),right=limbs.find(l=>l.s>0)
  const fingers=right.hand.getObjectByName('fingers')
  return (time,glide=0,pose=null,aura)=>{
    const entering=pose?.type==='entrance',casting=pose?.type==='skill'
    const p=clamp(pose?.progress||0),f=entering?55*p:55,k=casting?80*p:0
    const phase=tau*(entering?(f-55)/80:time/singerClips.idle.duration)
    const airborne=fade(f,3,24),settle=fade(f,39,55)
    const turn=tuck(f),raise=liftStaff(f)
    const cast=fade(k,0,5)*(1-fade(k,68,80))
    const note=fade(k,19,28)*(1-fade(k,62,69))
    const cross=reach(k),gesture=openArm(k)
    const attack=pose?.type==='attack'?sin(PI*p):0
    const hurt=pose?.type==='hurt'?sin(PI*p):0
    const thrust=attack*fade(p,.27,.55)
    const breathing=(1-cos(phase))*.5
    const drift=sin(phase),sway=sin(phase-.56)
    const height=(rise(f)-158+13*breathing*settle)*.00355

    root.position.set(.085*thrust-.042*hurt+.012*drift*settle,
      height+.016*note+.018*thrust-.027*hurt,-arc(f)+.012*drift*settle)
    root.rotation.set(0,(spin(f)-360)*rad,0)
    chest.rotation.set(.031*drift*airborne-.07*turn-.05*gesture,
      -.117*turn+.17*cross-.114*gesture-.19*thrust+.029*sway*airborne,
      -.105*glide-.064*turn-.115*thrust+.041*note+.077*hurt+.019*airborne*drift)
    head.rotation.set(
      mix(incline(f)*rad+.071*sway*settle,bow(k)*rad,cast),
      .075*sin(phase+.45)*airborne+.085*turn-.082*cross,
      .093+airborne*(.052+.032*drift)+.085*glide-.14*turn-.079*cross+.073*note+.103*hurt)
    // Keep her eyes open in Skill_2_Loop. The short close and breath in
    // Skill_3_Begin follow the original eye and mouth changes.
    const shut=fade(k,7,12)*(1-fade(k,64,70))
    const breath=fade(f,21,25)*(1-fade(f,26,31))
    const hum=fade(f,41,51)*(.67-.25*breathing)*(1-cast)
    express((1-shut)*(1-.085*turn-.31*hurt),max(hum,breath,note*(.81+.19*sin(k*.32))))
    tail.rotation.set(.074*airborne*sway,
      -.37*turn+.127*airborne*sin(phase-.85)+.095*cross,
      -.105*airborne+.061*airborne*cos(phase-.45)-.226*glide-.201*turn-.098*note)

    // The free palm folds across her chest and opens as the staff clears
    // the hem. The small forward reach keeps the spinning shaft off her face.
    const spread=fade(f,37,46)
    const hold=turnStaff(f)+settle*(3.92*cos(phase+1.14)-1.64)
    const roll=mix(hold+(k>50?360:0),sweep(k),cast)
    left.reach(
      mix(.344+.059*turn-.073*spread+.016*drift*airborne,.333+.119*fade(k,5,10)*(1-fade(k,25,32)),cast)+.116*thrust,
      mix(.677+.132*raise-.075*spread+.028*settle*sway,sweepHeight(k),cast)+.066*attack,
      mix(-.473+.191*raise+.32*turn+.042*spread+.014*settle*drift,-.464+.32*cross,cast)+.067*thrust,
      (roll-18*thrust+11*(attack-thrust))*rad)
    const open=mix(spread*.77+.13*settle*drift,gesture,cast)
    const folded=max(turn,max(0,-open))
    fingers.rotation.y=2.96-2.65*fade(open,0,.9)
    right.reach(.176+.185*folded+.02*open,.432+.224*folded+.173*max(0,open)+.055*thrust,
      .34+.173*max(0,open)-.385*folded,-.91*open+.51*folded,-.27*open)

    for(const {s,thigh,shin,boot,echo,flow} of limbs){
      const back=s<0
      const kick=back?sin(phase-.35):sin(phase-.81)
      const swing=airborne*(back?.69-.045*kick:.063+.114*kick)
      const knee=airborne*(back?-1.04+.081*kick:-.083+.127*kick)
      const toe=airborne*(back?-1.06+.091*kick:-.423+.166*kick)
      const lift=turn*(back?.16:.45)
      thigh.rotation.set(-s*.073*airborne,0,swing+lift-.146*glide)
      shin.rotation.z=knee-swing-1.96*lift-.126*glide
      boot.rotation.z=toe-knee+.73*lift
      echo.rotation.set(s*(.056*drift+.145*turn+.076*note),s*.06*sway,.04*drift-.12*glide)
      flow(phase,airborne,turn+note*.38,glide)
    }
    aura.frame(phase,height,fade(f,7,38),fade(f,26,50),glide,cast)
  }
}
