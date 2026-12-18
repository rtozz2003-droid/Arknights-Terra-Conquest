import {measurements} from './measurements.js'

// The two forms describe the weapon and its ability. Height is measured
// from the tile surface at game scale, including the hovering stance.
const forms={
  kazdel_spawn:['vine','ward',.38],
  kazdel_01:['bell','bell',.81],
  kazdel_02:['pike','charge',.65],
  kazdel_03:['twin','twin',.86],
  kazdel_04:['blade','eclipse',.75],
  kazdel_05:['hex','chain',.88],
  kazdel_06:['siphon','siphon',.91],
  kazdel_07:['iris','iris',.93],
  kazdel_08:['blade','fire',.69],
  kazdel_09:['pike','soul',.82],
  kazdel_10:['hex','core',.66],
  kazdel_11:['arc','arc',.84],
  kazdel_12:['hammer','decay',.67],
  kazdel_13:['spore','bloom',.91],
  kazdel_14:['mirror','mirror',.76],
  kazdel_15:['siphon','edict',.9],
  ursus_spawn:['fang','bell',.31],
  ursus_01:['fang','pack',.41],
  ursus_02:['blade','charge',.76],
  ursus_03:['bolt','drop',.78],
  ursus_04:['pike','pike',.82],
  ursus_05:['ice','siphon',1.02],
  ursus_06:['shell','bombard',.98],
  ursus_07:['blade','chain',.79],
  ursus_08:['hex','ice',.82],
  ursus_09:['drill','drill',.35],
  ursus_10:['fang','fang',.33],
  ursus_11:['hammer','hammer',.8],
  ursus_12:['blade','void',.83],
  ursus_13:['shell','bombard',.97],
  ursus_14:['pike','charge',.55],
  ursus_15:['chime','dread',.88],
  kazimierz_spawn:['pike','siphon',.61],
  kazimierz_01:['claw','claw',.33],
  kazimierz_02:['bolt','ward',.82],
  kazimierz_03:['bolt','aim',.71],
  kazimierz_04:['blade','fire',.76],
  kazimierz_05:['bolt','pierce',.8],
  kazimierz_06:['pike','verdict',.82],
  kazimierz_07:['ray','prize',.94],
  kazimierz_08:['blade','veil',.63],
  kazimierz_09:['solar','solar',.92],
  kazimierz_10:['hex','eclipse',.83],
  kazimierz_11:['blade','blade',.62],
  kazimierz_12:['hammer','hammer',.86],
  kazimierz_13:['bolt','volley',.8],
  kazimierz_14:['blood','blood',.84],
  kazimierz_15:['pike','wing',.76],
  columbia_spawn:['arc','core',.57],
  columbia_01:['arc','arc',.91],
  columbia_02:['fist','ward',.73],
  columbia_03:['shot','core',.79],
  columbia_04:['blade','mirrorGuard',.68],
  columbia_05:['ray','crossray',.58],
  columbia_06:['fist','piston',.73],
  columbia_07:['blade','charge',.73],
  columbia_08:['hammer','siphon',.81],
  columbia_09:['shell','fire',.75],
  columbia_10:['shot','arc',.72],
  columbia_11:['fist','fist',.68],
  columbia_12:['blade','shackle',.8],
  columbia_13:['pike','charge',.7],
  columbia_14:['clamp','clamp',.8],
  columbia_15:['shackle','prison',.89],
  columbia_15_released:['blade','shatter',.69],
  seaborn_base:['wave','wave',.99],
  seaborn_spawn:['vine','veil',.33],
  seaborn_01:['fang','nerve',.44],
  seaborn_02:['claw','reef',.36],
  seaborn_03:['spore','jelly',.94],
  seaborn_04:['wave','sonar',.48],
  seaborn_05:['claw','claw',.42],
  seaborn_06:['wave','sonar',.63],
  seaborn_07:['quill','quill',.64],
  seaborn_08:['pike','sonar',.69],
  seaborn_09:['quill','urchin',.38],
  seaborn_10:['hammer','wave',.49],
  seaborn_11:['spore','spore',.75],
  seaborn_12:['vine','vine',.92],
  seaborn_13:['egg','egg',.79],
  seaborn_14:['bud','bud',.82],
  seaborn_15:['maw','maw',.51],
  seaborn_injector:['quill','egg',.45],
  seaborn_split:['bud','bud',.55]
}

// Name, release transient and resonance. The same articulation is used by
// the armory, offline listening samples and the real-time mixer.
export const motifs={
  vine:['鞭状分枝','claw','drop'],bell:['振铃警报','bell','gong'],
  pike:['棱锋直刺','lunge','edge'],charge:['破风冲阵','rush','joust'],
  twin:['双核共鸣','orb','choir'],blade:['折光斩面','cut','edge'],
  eclipse:['暗蚀烟环','veil','shade'],hex:['多面术弹','orb','split'],
  chain:['绞链缠绕','chain','lock'],siphon:['逆流血线','drain','blood'],
  iris:['暗瞳凝视','shade','choir'],fire:['飞散焰片','fire','ember'],
  soul:['游魂旋流','rise','echo'],core:['分段蓄能','coil','relay'],
  arc:['电离分叉','arc','zap'],hammer:['破土锤纹','chain','grit'],
  decay:['腐化棘根','grit','growl'],spore:['孢囊破裂','foam','drop'],
  bloom:['新芽舒展','rise','harp'],mirror:['分裂镜面','split','glint'],
  edict:['血月开眼','pulse','rite'],ward:['叠甲护面','plate','lock'],
  fang:['合颚齿痕','growl','snap'],pack:['兽群呼应','howl','step'],
  bolt:['弩矢尾翎','twang','whiz'],drop:['空降气柱','wing','wind'],
  ice:['霜晶裂片','ice','frost'],shell:['旋膛炮弹','fire','blast'],
  bombard:['炮击校准','scan','ping'],drill:['螺旋掘进','motor','grit'],
  void:['坍缩黑域','shade','wind'],chime:['寒钟回声','bell','wind'],
  dread:['茧壳迸裂','crack','howl'],claw:['钳爪交剪','claw','split'],
  aim:['准星收束','lock','twang'],pierce:['重矢贯甲','twang','plate'],
  verdict:['裁决光柱','horn','glint'],ray:['棱镜光束','beam','relay'],
  prize:['空投筹码','ping','coin'],veil:['潜影消散','veil','rush'],
  solar:['灼光聚焦','rise','ember'],volley:['三羽布雷','twang','ping'],
  blood:['凝血回刃','blood','edge'],wing:['枪翼展开','wing','laurel'],
  fist:['拳风震层','rush','thud'],shot:['膛口焰','fire','snap'],
  mirrorGuard:['反射棱盾','lock','glint'],crossray:['十字偏转','beam','arc'],
  piston:['活塞冲压','servo','plate'],shackle:['锁链投射','chain','plate'],
  clamp:['钳口放电','servo','zap'],prison:['碎钢成笼','chain','lock'],
  shatter:['碎枷拔刃','split','edge'],wave:['卷浪白沫','surf','splash'],
  nerve:['神经脉冲','pulse','zap'],reef:['珊瑚骨架','grit','crack'],
  jelly:['伞膜拖光','veil','drop'],sonar:['声呐波瓣','call','echo'],
  quill:['扇形骨针','whiz','crack'],urchin:['荆棘刺伤','snap','echo'],
  egg:['卵鞘孵化','foam','split'],bud:['分体回流','pulse','bloom'],
  maw:['层齿捕食','growl','deep']
}

const profiles=new Map()
for(const [key,[attack,skill,height]] of Object.entries(forms)){
  const values=measurements[key]
  profiles.set(key,[attack,skill].map((shape,i)=>{
    const [name,release,ring]=motifs[shape]
    const swing=values[2*i+1]
    return {shape,name,release,ring,height,wind:values[2*i]/100,
      force:Math.abs(swing)/100,hand:Math.sign(swing)}
  }))
}
export function signature(id,type,released=false,impact=false){
  const key=released&&id==='columbia_15'?'columbia_15_released':id
  const both=profiles.get(key)
  if(!both)return null
  return both[type==='skill'||impact?1:0]
}

// Keep the usual spacing for two and three hits. Fit longer volleys into
// the same window, leaving time for the final contact to fade.
export const strikePhase=(index,count=3)=>index/Math.max(4,count+1)

// Attack and skill contacts stay fixed. Only the anticipation and release
// inside that interval are remapped. The two endpoints are invariant.
export function actionPhase(phase,profile,skill){
  if(!profile||phase<=0||phase>=1)return phase
  const guide=skill?.42:.3
  const wind=profile.wind
  return phase<wind?phase*guide/wind:guide+(phase-wind)*(1-guide)/(1-wind)
}
