// Original mono sound effects. The live player and offline previews use the
// same PCM. Render on first use, with a private noise seed for each voice.
export const RATE=32000
const cache=new Map()
const frames=ms=>Math.round(ms*RATE/1000)
const phaseStep=2*Math.PI/RATE

export function renderVoice(name){
  if(cache.has(name))return cache.get(name)
  let seed=1
  for(const c of name)seed=Math.imul(seed,31)+c.charCodeAt(0)
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)

  // Layer times are in ms, pitches and filter cutoffs in Hz. A short release
  // on each layer prevents clicks even when a flurry is played at high speed.
  const layers=[]
  function layer(start,ms,gain,attack,sample){
    layers.push({offset:frames(start),length:frames(ms),gain,ramp:frames(attack),sample})
  }
  function tone(start,ms,gain,from,to=from,attack=2,depth=0,ratio=1){
    let phase=0
    layer(start,ms,gain,attack,u=>{
      phase+=phaseStep*(to+(from-to)*u*u)
      return Math.sin(phase+(depth?depth*u*u*Math.sin(phase*ratio):0))
    })
  }
  function air(start,ms,gain,from,to=from,attack=2){
    // Subtract two low passes to move a band of noise across the spectrum.
    let fast=0,slow=0
    layer(start,ms,gain,attack,u=>{
      const k=phaseStep*(to+(from-to)*u)
      fast+=(2*random()-1-fast)*k/(1+k)
      slow+=(fast-slow)*k/(4+k)
      return (fast-slow)/Math.sqrt(k)
    })
  }
  function impact(ms,pitch,brightness){
    tone(0,ms,.85,pitch*2.6,pitch,1,1.3,.71)
    air(0,ms*.45,1.8,brightness,brightness*.17,1)
    air(3,ms,1.2,pitch*4,pitch)
  }
  function ring(ms,f,ratios){
    air(0,24,.46,4900,1800,1)
    ratios.forEach((r,i)=>tone(0,ms/(1+i*.35),1/(1+i*.55),f*r))
  }
  function grains(n,span,f,kind){
    for(let i=0;i<n;i++){
      const start=span*(i+random()*.9)/n,p=f*(.6+random())
      const gain=(1-i/n*.67)*(.42+random()*.45)
      if(kind==='water')tone(start,44+random()*65,gain,p,p*1.9,2)
      else if(kind==='metal')tone(start,105+random()*110,gain,p,p,1,.82,2.32)
      else air(start,11+random()*38,gain*2,p,p*.32,1)
    }
  }
  function vocal(ms,from,to,roughness){
    tone(0,ms,.88,from,to,ms*.21,roughness,1.01)
    tone(9,ms*.96,.46,from*1.993,to*2.02,ms*.28,roughness*.4,.97)
    air(0,ms,.51,from*6,to*3,ms*.18)
  }

  switch(name){
    // Air passes, fabric and weather.
    case 'cut': air(0,178,1,6700,920,38); break
    case 'lunge': air(0,233,1,620,4600,65); tone(13,185,.16,417,132); break
    case 'rush': air(0,387,1,1380,152,112); air(89,303,.52,3100,580,48); break
    case 'veil': air(0,528,1,5300,1100,115); break
    case 'whiz': air(0,225,1,5500,1700,41); tone(0,204,.29,1730,570,51); break
    case 'wing': air(0,183,1,810,230,25); air(106,211,.82,1910,370,42); break
    case 'wind': air(0,686,1,470,1510,176); tone(0,660,.11,452,698,202); break
    case 'fall': air(0,379,1,4900,540,113); tone(0,357,.46,2100,220,62); break
    case 'frost': air(0,605,1,2700,6900,168); grains(9,311,3100,'metal'); break
    case 'shade': air(0,490,1,920,138,91); tone(0,515,.35,172,67,98,2.1,.5); break

    // Body impacts, fragments and footsteps.
    case 'thud': impact(196,76,1020); break
    case 'slam': impact(377,62,2960); grains(7,195,940); break
    case 'blast': impact(503,51,6400); air(15,702,2.4,540,91); grains(10,390,3100); break
    case 'fire': impact(281,94,6900); air(0,381,2.2,2300,140); break
    case 'step': impact(129,104,1300); grains(4,78,2500); break
    case 'piston': impact(235,145,1800); air(49,223,1.4,5400,3400,23); break
    case 'crack': impact(107,235,5800); grains(7,120,4160); break
    case 'split': impact(161,156,3620); grains(12,205,1980); break
    case 'snap': impact(89,375,3900); tone(14,71,.4,691,420); break
    case 'claw': air(0,212,1,3420,870,13); grains(9,108,4500); break
    case 'joust': impact(291,93,2700); grains(5,180,970,'metal'); break
    case 'glacier': impact(583,64,1130); grains(18,379,2370,'metal'); break
    case 'grit': air(0,246,.92,1500,600); grains(16,270,3290); break
    case 'ember': air(0,447,1.4,370,1100,61); grains(18,441,4780); break
    case 'lock': impact(132,310,3400); tone(45,116,.81,876,831,1,2.3,1.43); break

    // Inharmonic partials for struck metal, harmonic partials for strings.
    case 'plate': ring(251,370,[1,1.53,2.83,4.17,7.34]); impact(139,137,3100); break
    case 'edge': ring(350,1080,[1,1.71,2.5,3.79]); air(0,127,1.4,6150,3800); break
    case 'chain': grains(8,265,1760,'metal'); grains(5,162,3400); break
    case 'bell': ring(786,622,[1,2.019,2.71,4.08,5.32]); break
    case 'gong': ring(861,142,[1,1.47,2.32,3.97,6.13]); tone(0,660,.64,203,186,49); break
    case 'twang': ring(265,246,[1,2,3,5]); tone(0,264,1.4,480,237,1,2.9,2); break
    case 'ice': ring(231,1397,[1,2.51,3.08]); grains(10,224,2690,'metal'); break
    case 'ping': tone(0,312,1,1510,1490); tone(0,133,.26,3020); break
    case 'glint': grains(6,224,2000,'metal'); tone(0,403,.51,2349,2349,21); break
    case 'coin': ring(227,1298,[1,1.32,2.06]); tone(82,210,.72,1750); break
    case 'harp': ring(607,440,[1,2,3,4,5]); break
    case 'laurel': ring(524,587,[1,1.5,2,3]); air(0,480,.83,900,3500,87); break

    // Rising bubbles, ripples and receding surf.
    case 'foam': air(0,359,1.2,3300,1350,41); grains(14,260,1170,'water'); break
    case 'current': air(0,544,1.6,350,1600,149); grains(12,394,350,'water'); break
    case 'surf': air(0,700,1.4,1220,140,193); air(113,530,.62,3500,950,128); break
    case 'drop': tone(0,144,1,385,1160,1); tone(46,161,.36,612,1370); break
    case 'splash': impact(189,114,2170); air(0,420,1.8,4390,690); grains(15,270,660,'water'); break
    case 'blood': impact(176,92,1350); grains(9,162,231,'water'); break
    case 'drain': air(0,431,1,530,2100,174); tone(0,451,.7,128,544,164,2.6,1.53); break

    // Motors, switching and modulated electrical discharges.
    case 'arc': tone(0,250,.65,850,138,1,5,2.35); grains(9,220,4100); break
    case 'beam': tone(0,292,1,1380,320,5,2,.53); air(0,221,.85,3100,1320); break
    case 'coil': tone(0,467,1,115,625,169,2,3.03); tone(10,408,.55,220,1240,121); break
    case 'motor': tone(0,482,.8,49,105,51,5,1.9); air(0,456,1,216,892,43); break
    case 'relay': tone(0,56,.84,770,1050); tone(68,93,.91,1210,875); air(0,33,.91,3400); break
    case 'scan': tone(0,226,.87,655,1540,24); tone(145,210,.63,1540,655,16); break
    case 'servo': tone(0,214,.7,319,928,19,2.1,1.5); air(0,232,1,2710,830,38); break
    case 'volt': impact(240,117,4030); tone(0,282,.83,625,93,1,4.6,1.9); break
    case 'zap': tone(0,158,.82,1720,271,1,2.52,.76); air(0,99,.78,6000,2700); break

    // Calls, breath and ability accents.
    case 'choir': vocal(694,313,329,.65); vocal(655,471,494,.47); break
    case 'call': vocal(486,338,181,2.1); break
    case 'echo': vocal(315,548,395,1.31); tone(201,300,.37,548,395,49); break
    case 'howl': vocal(734,266,575,2.3); air(20,593,.78,730,1510,112); break
    case 'whale': vocal(834,296,81,1.16); tone(0,672,.35,277,101,214); break
    case 'growl': vocal(314,149,62,5.4); air(0,306,1,720,214,15); break
    case 'deep': vocal(641,93,52,1.74); air(0,575,1,364,71,138); break
    case 'horn': vocal(549,218,220,1.66); tone(0,500,.22,661,657,55); break
    case 'orb': tone(0,354,1,821,255,24,.89,2.52); tone(29,316,.58,423,133,28); break
    case 'pulse': tone(0,205,1,210,65); tone(122,220,.63,151,59); break
    case 'rite': vocal(621,166,147,1.32); tone(0,611,.5,202,215,185,.72,.5); break
    case 'bloom': vocal(607,490,523,.37); tone(60,478,.38,720,784,114); break
    case 'rise': tone(0,451,.73,187,840,194); air(0,425,1,468,4160,159); break
    default: throw new Error('Unknown sound '+name)
  }

  const pcm=new Float32Array(Math.max(...layers.map(l=>l.offset+l.length)))
  for(const {offset,length,gain,ramp,sample} of layers){
    for(let i=0;i<length;i++){
      const u=1-i/(length-1)
      const envelope=Math.min(1,i/ramp)*u*u
      pcm[offset+i]+=sample(u)*envelope*gain
    }
  }
  // Balance different timbres and leave space for overlapping hits.
  let energy=0
  for(const x of pcm)energy+=x*x
  const scale=.24/Math.sqrt(energy/pcm.length)
  for(let i=0;i<pcm.length;i++)pcm[i]=.73*Math.tanh(pcm[i]*scale)
  cache.set(name,pcm)
  return pcm
}

export function renderScore(plan){
  const tracks=plan.map(({at,voice,gain,pitch})=>({start:frames(at),samples:renderVoice(voice),gain,pitch}))
  const pcm=new Float32Array(Math.max(0,...tracks.map(t=>t.start+Math.ceil(t.samples.length/t.pitch))))
  for(const {start,samples,gain,pitch} of tracks){
    for(let i=0;i*pitch<samples.length;i++){
      const u=i*pitch,k=Math.floor(u),frac=u-k
      pcm[start+i]+=gain*(samples[k]*(1-frac)+(samples[k+1]||0)*frac)
    }
  }
  return pcm
}
