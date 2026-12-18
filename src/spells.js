// Original, resolution-independent tactical emblems. All coordinates use a
// 100-unit square. White ink carries the silhouette, coloured cuts and dark
// negative space keep the details legible after shrinking to hand-card size.
const ink='#fffdf4',black='#101624',ice='#ddffff'
const fill=(d,c=ink,o=1)=>'<path fill-rule="evenodd" fill="'+c+'" opacity="'+o+'" d="'+d+'"/>'
const stroke=(d,w=3,c=ink,o=1)=>'<path fill="none" stroke="'+c+'" opacity="'+o+'" stroke-width="'+w+'" d="'+d+'"/>'
const group=(art,transform)=>'<g transform="'+transform+'">'+art+'</g>'
const mirror=art=>art+group(art,'translate(100 0) scale(-1 1)')
const translate=(art,x,y,k=1,angle=0)=>group(art,'translate('+x+' '+y+') rotate('+angle+') scale('+k+')')
const around=(n,art)=>Array.from({length:n},(_,i)=>group(art,'rotate('+(360*i/n)+' 50 50)')).join('')
const disc=(x,y,r,c=ink,o=1)=>'<circle fill="'+c+'" opacity="'+o+'" cx="'+x+'" cy="'+y+'" r="'+r+'"/>'
const hoop=(x,y,r,w=3,c=ink,dx='none',o=1)=>'<circle fill="none" cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dx+'" opacity="'+o+'"/>'
const diamond=fill('M0 -10 6 0 0 10 -6 0Z')
const flare=fill('M0 -18 3 -3 15 0 3 3 0 18 -3 3 -15 0 -3 -3Z')
const drop=fill('M0 -28C-3 -15 -18 -6 -18 6A18 18 0 0 0 18 6C18 -6 4 -14 0 -28ZM-11 0Q-13 14 3 17Q-16 19 -11 0Z')
const crown=fill('M18 33 38 51 50 21 62 51 82 33 72 65H28ZM28 69H72V76H28Z')
const bolt=fill('M55 11 26 57H46L39 89 76 41H55L68 11Z')
const wing=fill('M10 25 43 38 47 51 18 42ZM17 46 45 55 47 63 26 59ZM28 63 47 67 46 73 35 72Z')
const leaves=mirror(fill('M17 34Q9 69 44 82Q17 68 17 34ZM16 54 6 41 9 55 19 62ZM20 67 8 60 17 73 28 76ZM30 78 15 77 28 85 43 84ZM22 46 28 33 29 47 22 57ZM28 63 32 50 38 66 35 72Z'))
const star=fill('M50 12 60 38 90 39 67 57 74 84 50 68 26 84 33 57 10 39 40 38Z')
const hex=fill('M50 12 83 31V69L50 88 17 69V31ZM50 20 24 35V65L50 80 76 65V35Z')
const eye=fill('M10 50Q50 9 90 50Q50 89 10 50ZM22 50Q50 76 78 50Q50 24 22 50Z')
const arc=stroke('M9 51Q22 21 52 19M91 49Q80 78 48 81',3)
const chain=translate(stroke('M-19 -4V-14Q-19 -22 -10 -22H10Q19 -22 19 -14V-4Q19 4 11 4H-11Q-19 4 -19 -4Z',6),0,8,.78,90)
const spine=fill('M50 8 59 30 54 56 50 83 46 56 41 30Z')
const plus=fill('M-5 -17H5V-5H17V5H5V17H-5V5H-17V-5H-5Z')
const crest=mirror(fill('M9 13 25 30 42 35 45 45 27 42 32 55 18 46Z'))
const blades=around(3,fill('M48 47Q64 10 91 28Q68 24 66 51L57 60Q62 34 78 27Q62 25 48 47Z'))
const dots=around(8,translate(diamond,50,10,.45))
const halo=hoop(50,50,32,2)+hoop(50,50,36,3,ink,'2 8',.74)
const target=hoop(50,50,26,4)+around(4,fill('M47 9H53L51 37H49Z'))
const horn=mirror(fill('M10 17 28 31 43 26 26 43 16 39Z'))
const wave=fill('M7 57C26 50 31 42 41 46S66 65 93 43C68 79 41 53 34 52Q27 50 7 57Z')
const iridescent='url(#cut)'
const entries={
  // Kazdel • bells, contracts, barbed seals and the blood ritual
  kazdel_t1:['ff402d','ffc850',mirror(stroke('M21 25Q8 41 18 62M13 21Q-1 41 10 64',3))+
    disc(50,20,7)+fill('M22 67Q31 63 31 42C31 19 69 19 69 42Q69 63 78 67V71H22ZM37 52Q36 31 49 31L43 38Z')+
    fill('M43 74H57Q50 90 43 74Z')+fill('M50 37 58 52 50 63 42 52Z',black)+translate(diamond,50,51,.62)],
  kazdel_t2:['c31944','ff833e',group(translate(chain,15,50)+translate(chain,50,50)+translate(chain,85,50)+
    fill('M21 46H43V54H21ZM56 46H79V54H56Z'),'rotate(-42 50 50)')+translate(flare,26,23,.79)+translate(flare,72,76,.68)+translate(flare,50,49,1.1)],
  kazdel_t3:['bd183b','ff6352',mirror(fill('M9 27 23 38 31 62 47 78 43 86 23 70ZM17 25 31 33 33 42Z'))+
    translate(drop,50,41,1.12)+translate(plus,50,46,.62).replace(ink,black)+translate(diamond,50,83,.61)],
  kazdel_t4:['a20e37','ff6a9c',mirror(fill('M11 27 29 39 35 69 19 62ZM6 48 14 63 25 71 11 68Z'))+
    fill('M50 7 67 36 60 74 40 74 33 36ZM10 78H90L74 85H26Z')+
    fill('M50 16 62 36 55 68H49L54 39 42 36Z',iridescent)+translate(drop,50,50,.48).replace(ink,black)],
  kazdel_t5:['bb1754','ff996a',horn+fill('M15 89Q28 75 25 55Q26 31 50 28Q74 33 74 54Q70 72 84 86L61 77 63 88 48 77 41 91 36 78ZM32 53 46 57 44 64 36 62ZM68 53 54 57 56 64 64 62Z')+
    translate(flare,50,29,.75)+fill('M50 41 54 49 50 54 46 49Z',black)],
  kazdel_t6:['c23e24','ffcc64',mirror(stroke('M48 70 22 56 22 33 42 21',3))+fill('M50 8 67 30 57 58 45 62 33 30ZM38 31 50 52 47 32 52 16Z')+
    fill('M16 70 40 81H72L87 65 69 71 63 67 38 70 30 64Z')+translate(flare,73,30,.63)],
  kazdel_t7:['a71e32','ff5a20',hoop(50,57,29,2)+fill('M11 81 33 56 40 60 50 20 57 54 66 49 88 81 61 67 49 84 38 66Z')+
    mirror(fill('M48 52 23 31 28 17 30 30 41 35 35 15 47 39Z'))+translate(drop,50,61,.52).replace(ink,black)+translate(diamond,50,17,.63)],
  kazdel_t8:['e13825','ffcc81',group(spine+mirror(fill('M17 48 44 56V62L26 60Z'))+fill('M43 78H57L50 88Z'),'rotate(38 50 50)')+
    fill('M5 74Q52 93 89 37Q68 91 5 74Z')+translate(flare,30,30,.8)],
  // Ursus • steel, snow and signal flares
  ursus_t1:['246bc3','63edff',fill('M50 8 72 29 56 24V43H44V24L28 29Z M12 49 39 36V44L28 49 50 59 72 49 61 44V36L88 49 50 65Z')+
    mirror(fill('M12 54 47 70V89L12 72ZM19 63 23 72 41 81 41 74Z'))+mirror(translate(flare,19,31,.51))],
  ursus_t2:['d54828','ffc876',fill('M18 84 32 54 11 61 57 18 78 13 68 33 90 24 60 71 48 64 42 84 37 63ZM42 42 65 31 53 44Z')+
    stroke('M10 45 30 24M5 40 20 22M60 85 90 43',3)],
  ursus_t3:['df3824','ffbd4a',fill('M20 13H28V89H20ZM32 18Q48 5 61 16T93 11L82 33 91 51Q74 61 57 49T32 53Z')+
    translate(star,39,12,.43).replace(ink,black)+mirror(stroke('M39 84 50 68',5))+stroke('M56 78 72 62 86 76',4)],
  ursus_t4:['c33525','ff913e',hoop(50,60,27,2)+fill('M10 87 37 59 26 54 44 53 50 33 56 53 75 47 64 60 89 87 55 69 50 80 44 69Z')+
    translate(diamond,50,23,1.65)+mirror(fill('M12 17 23 14 30 47Z M3 35 18 43 16 51Z'))],
  ursus_t5:['543889','bdadff',fill('M71 11A34 34 0 0 0 22 58Q48 47 76 54A28 28 0 0 1 71 11Z')+
    translate(flare,63,32,.84)+translate(flare,81,19,.45)+wave+translate(wave,-1,25,.83)+translate(wave,18,44,.69)],
  ursus_t6:['2c76a1','aee9ff',mirror(fill('M11 11 41 29 49 25 47 47 29 39 18 32 25 48 17 61 10 34ZM20 46 41 53 49 70 49 87 39 73 30 69Z'))+
    fill('M50 24 58 51 50 66 42 51ZM44 68H56L50 80Z')+mirror(fill('M23 46 40 50 36 55Z',iridescent))],
  ursus_t7:['157c9d','5afff4',around(6,stroke('M50 6V33M39 13 50 23 61 13',5))+
    fill('M50 26 70 41 65 64 50 74 35 64 30 41ZM35 43 50 65 45 45 50 32Z')+
    fill('M52 44 64 42 53 64Z',iridescent)],
  ursus_t8:['28678e','94f3ff',stroke('M14 36H60C86 36 80 9 65 14Q58 15 57 23M7 49H76C93 49 92 27 81 25M19 62H53C79 62 74 90 56 84Q49 82 48 74',7)+
    fill('M23 18 46 29H33ZM11 75 35 70 26 79Z')+translate(flare,82,68,.68)],
  // Kazimierz • the heraldry of a floodlit tournament
  kazimierz_t1:['dd8314','ffdd5f',leaves+disc(50,42,21)+translate(star,28,20,.44).replace(ink,black)+translate(flare,73,23,.73)+translate(diamond,50,81,.79)],
  kazimierz_t2:['d24215','ffe266',fill('M11 67 22 39 41 34 35 54 47 53 29 80 18 80ZM57 40 76 35 89 67 81 80H48L70 48 56 51Z')+
    fill('M53 8 42 46 59 43 34 86 70 36 53 38 72 8Z',iridescent)+
    mirror(fill('M8 21 28 28 23 32ZM17 11 37 24 28 23ZM6 44 17 39 11 49Z'))],
  kazimierz_t3:['b31334','ff7251',group(fill('M31 17H69V79H31ZM38 24V72H62V24Z')+fill('M41 27H59V69H41Z','#ff2f35'),'rotate(21 50 50)')+
    mirror(stroke('M11 48Q10 71 41 84',3))+translate(diamond,50,84,.8)],
  kazimierz_t4:['af1a35','ffaf4a',mirror(wing)+crown+translate(drop,50,54,.55).replace(ink,black)+translate(flare,50,17,.68)+mirror(stroke('M7 60Q22 88 47 84',3))],
  kazimierz_t5:['6734ac','dbafff',around(2,fill('M11 39Q28 12 62 21L63 9 85 35 51 40 58 30Q33 22 11 39Z')+
    translate(diamond,26,49,1.16))+translate(flare,50,50,.6)],
  kazimierz_t6:['ac4c1f','ffd047',mirror(fill('M8 68Q21 11 67 19Q30 22 8 68ZM21 77Q37 29 65 26Q41 35 21 77Z'))+
    translate(flare,50,21,1.1)+translate(star,26,33,.48)+fill('M9 83H91L67 88H28Z')],
  kazimierz_t7:['6541a5','f572ac',hoop(50,50,20,4)+translate(diamond,50,50,1.42)+
    around(4,fill('M50 6 65 22 50 17 35 22Z M50 21 55 25H45Z'))],
  kazimierz_t8:['d58511','fff18a',leaves+translate(crown,11,4,.78)+translate(flare,50,21,.8)+
    mirror(fill('M25 9 39 30 30 26Z M12 15 23 26 15 25Z'))+disc(50,74,5)],
  // Columbia • capacitors, split optics and PCB traces
  columbia_t1:['058491','5cffe6',bolt+around(3,stroke('M25 48H13V33L34 18',3)+disc(13,48,5)+disc(34,18,4))],
  columbia_t2:['df551e','fbe166',group(fill('M21 42H37V59A13 13 0 0 0 63 59V42H79V59A29 29 0 0 1 21 59Z M21 26H37V38H21ZM63 26H79V38H63Z')+
    fill('M45 8H55V34H62L50 55 38 34H45Z')+mirror(fill('M12 13 26 20 15 22ZM88 47 95 41 89 58Z')),'rotate(26 50 50)')],
  columbia_t3:['1c689b','77e6ff',fill('M50 12 80 23 74 60 50 81 26 60 20 23ZM50 21 29 28 34 56 50 70Z')+
    stroke('M31 41H46M59 41H71',4)+stroke('M65 34V48M58 41H72',4,black)+
    around(2,fill('M10 37Q2 73 39 86L36 94 58 87 40 73 41 81Q13 68 10 37Z'))],
  columbia_t4:['09746c','a1ef85',around(3,fill('M18 18 65 18 74 32H41L35 42 23 35 29 27Z'))+
    translate(plus,50,50,.91)+hoop(50,50,40,2,ice,'13 6')],
  columbia_t5:['12788e','5fffe5',hex+fill('M50 25 70 37 50 49 30 37ZM28 41 47 53V75L28 63ZM72 41 53 53V75L72 63Z')+
    around(3,stroke('M50 4V28',3)+disc(50,10,5))],
  columbia_t6:['bc3616','ffc351',target+translate(plus,50,50,.66)+around(4,fill('M12 12H36L25 17 37 33 32 37 17 25 12 36Z'))],
  columbia_t7:['188665','b5ff7e',group(translate(chain,19,50)+translate(chain,81,50)+fill('M25 46H42L35 54H25ZM59 54 65 46H75V54Z'),'rotate(-24 50 50)')+
    fill('M52 5 48 44 39 34 37 26ZM61 35 78 17 68 39ZM45 95 53 54 61 68 59 75ZM36 62 20 84 28 60Z')+translate(flare,50,50,.82)],
  columbia_t8:['d17d15','f5ff8f',fill('M10 73A44 44 0 0 1 90 73L79 69A33 33 0 0 0 21 69ZM39 61 88 18 55 74Z')+disc(48,66,10)+disc(48,66,4,black)+
    fill('M15 80H31L28 86H12ZM36 80H52L49 86H33ZM57 80H73L70 86H54Z')+stroke('M49 25V39M21 41 31 49',3)],
  // Seaborn • tidal eyes, reef growth and bioluminescent shells
  seaborn_t1:['2357a6','5ff8f3',blades+disc(50,50,11)+disc(50,50,6,black)+hoop(50,50,35,2,ice,'17 7',.83)+dots],
  seaborn_t2:['622ea5','ff659d',mirror(fill('M10 15Q25 44 45 42L39 72 31 54 28 62 17 44 16 57ZM15 64 35 76 48 74 50 88 31 85Z'))+
    translate(drop,50,27,.7)+translate(diamond,50,55,.79)],
  seaborn_t3:['214da2','95faff',eye+hoop(50,50,14,3)+disc(50,50,7)+
    around(3,stroke('M66 31Q77 19 71 12Q47 -1 49 25',3)+disc(49,21,5))+translate(flare,21,26,.5)],
  seaborn_t4:['276dc2','9fffc4',mirror(fill('M49 86Q48 58 14 40Q22 75 49 86ZM46 70Q56 41 26 18Q27 44 46 70Z'))+
    translate(drop,50,26,.74)+translate(diamond,50,26,.71).replace(ink,black)+disc(78,28,5)+disc(20,18,3)],
  seaborn_t5:['117f88','a8ffb0',around(6,fill('M50 4 62 25 50 32 38 25ZM50 13 45 23 50 26 55 23Z'))+translate(plus,50,50,1.1)],
  seaborn_t6:['314496','6bc3ff',translate(wave,0,7)+translate(wave,8,28,.84)+
    fill('M12 13Q42 11 49 30Q64 15 82 16Q69 26 66 35L54 42 48 49 42 41 30 35Z')+
    fill('M35 75 50 81 71 76 50 91Z')+mirror(disc(18,33,3))+disc(77,78,3)],
  seaborn_t7:['1b6195','7dfaf9',fill('M5 65C31 60 20 12 63 16Q85 16 88 40Q80 28 70 33Q57 43 81 56Q64 68 45 60Q25 51 5 65ZM17 69Q37 58 53 68T92 60Q77 86 48 76T17 69Z')+
    fill('M30 53Q38 22 69 24Q46 26 48 52L42 42Z',iridescent)+disc(19,31,4)+disc(27,18,3)+translate(flare,81,45,.51)],
  seaborn_t8:['37379b','78ffe0',around(4,fill('M45 34Q30 12 58 7C36 21 57 28 65 27L55 37Z')+disc(71,15,4))+disc(50,50,14)+
    translate(drop,50,50,.48).replace(ink,black)+hoop(50,50,32,1.7,ice,'4 6',.69)]
}

export const spellIDs=Object.keys(entries)
export function spellSVG(id){
  const [accent,hot,shape]=entries[id]
  const index=spellIDs.indexOf(id)
  const side=Math.floor(index/8)
  const sigils=[crest,arc,leaves,hex,blades]
  const backdrop=group(sigils[side],'translate(-28 -30) scale(1.56)')
  const light=['#'+accent,'#'+hot]
  return '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100">'+
    '<defs><linearGradient id="bg" x1="0" y1=".12" x2=".72" y2="1"><stop stop-color="'+light[0]+'"/><stop offset=".72" stop-color="#161825"/><stop offset="1" stop-color="#090d19"/></linearGradient>'+
    '<linearGradient id="cut" x2="1" y2=".48"><stop stop-color="'+light[1]+'"/><stop offset="1" stop-color="'+light[0]+'"/></linearGradient>'+
    '<radialGradient id="flare"><stop stop-color="'+light[1]+'" stop-opacity=".95"/><stop offset=".54" stop-color="'+light[0]+'" stop-opacity=".7"/><stop offset="1" stop-color="'+light[0]+'" stop-opacity="0"/></radialGradient></defs>'+
    '<rect width="100" height="100" fill="url(#bg)"/>'+
    '<circle cx="72" cy="25" r="61" fill="url(#flare)"/><circle cx="11" cy="98" r="62" fill="url(#flare)" opacity=".8"/>'+
    '<g opacity=".13">'+backdrop+group(halo,'rotate(21 50 50)')+'</g>'+
    '<g opacity=".4">'+fill('M0 71 100 17 100 29 0 88ZM33 100 100 53V62ZM0 28 52 0H81Z',iridescent)+
    stroke('M-4 90 110 12M26 99 109 29M0 55 100 3',.7,ink,.55)+'</g>'+
    Array.from({length:22},(_,i)=>translate(flare,(i*47+index*13)%99,(i*i*19+index*6+i*13)%98,.035+(i%6)*.025)).join('')+
    '<g opacity=".75" transform="translate(1.8 3)" fill="'+black+'">'+shape.replaceAll(ink,black)+'</g>'+
    shape+'<path stroke="#ffffff" stroke-opacity=".33" fill="none" d="M1 1H99V99H1Z"/></svg>'
}
const cache=new Map()
export function spellImage(id){
  if(!cache.has(id))cache.set(id,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(spellSVG(id)))
  return '<img class="spell-art" draggable="false" alt="" src="'+cache.get(id)+'">'
}
