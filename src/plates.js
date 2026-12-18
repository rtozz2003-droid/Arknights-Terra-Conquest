import * as T from 'three'
import {Batch} from './scenery.js'
import {step} from './rules/hex.js'
import {elevation,loc,stream,themes} from './terrain.js'

const PI=Math.PI, TAU=PI*2, H=Math.sqrt(3)/2
const blend=(a,b,q)=>new T.Color(a).lerp(new T.Color(b),q)
const shade=(a,k)=>new T.Color(a).multiplyScalar(k)
const trim=0x263242, rail=0x5c6b76, zinc=0xa4b4b3, paint=0xf4b43a

// One material for the tiled surfaces. Interpolating clearance from the rim
// lets the shoreline follow the actual elevation, including custom maps.
const header=`
varying vec4 vCell;
varying vec2 vLand;
uniform float flowTime;
float h2(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
// Triangular noise for faceted strata and ripples, continuous across tiles.
float shard(vec2 xy){
  vec2 p=vec2(xy.x-xy.y*.57735,xy.y*1.1547);
  vec2 i=floor(p),f=fract(p);
  if(f.x+f.y>1.0){ i+=1.; f=1.-f; }
  float s=step(1.,fract(p.x)+fract(p.y));
  float k=1.-2.*s;
  return h2(i)*(1.-f.x-f.y)+h2(i+vec2(k,0.))*f.x+h2(i+vec2(0.,k))*f.y;
}
float band(float d,float w){
  float a=max(fwidth(d)*.58,.001);
  return 1.-smoothstep(w-a,w+a,abs(d));
}
`

const finish=`
  vec2 uv=abs(vCell.xy);
  float radius=max(uv.y*1.154701,uv.x+uv.y*.57735);
  float occlusion=clamp(vCell.z,0.,1.);
  float biome=vCell.w;
  vec2 ground=vLand;
  float facets=shard(ground*vec2(1.38,1.86));
  float fine=shard(ground*vec2(7.,9.));
  float rim=smoothstep(.68,.955,radius);
  vec3 base=diffuseColor.rgb;
  vec3 lightInk=vec3(0.);
  if(biome>.5 && biome<3.5){
    float t=flowTime;
    vec2 drift=ground+vec2(.05*sin(ground.y*4.+t),-t*.32);
    float a=shard(drift*vec2(1.7,4.8));
    float b=shard((drift+vec2(.02*t,.16*t))*vec2(3.4,11.));
    float edge=occlusion*rim;
    if(biome<1.5){
      float w=.51*a+.18*b+.31*facets;
      base*=.58+floor(w*9.)*.116;
      base+=vec3(.024,.23,.16)*smoothstep(.25,.96,occlusion);
      float surf=band(a+.31*b-.84,.037)*smoothstep(.52,.88,occlusion);
      float glance=smoothstep(.67,.76,.62*b+.38*a)*.55;
      lightInk+=vec3(.66,.95,.97)*(surf*.41+glance*.58+edge*.12);
    }else if(biome<2.5){
      float vein=1.-smoothstep(.015,.116,abs(a*.28+facets*.65+fine*.07-.49));
      float hot=vein*(.5+.4*b)+.13*(1.+sin(t*1.7+ground.x*1.8));
      float molten=step(1.85,biome);
      base*=.43+.38*facets;
      lightInk+=vec3(.94,.09+.25*hot,.008)*hot*mix(.28,1.,molten);
    }else{
      float crack=band(facets+.085*fine-.53,.009);
      base*=.66+.094*floor(8.*facets);
      lightInk+=vec3(.46,.71,.94)*(crack*.41+edge*.17+.15*smoothstep(.67,.86,b));
    }
  }else if(biome>6.5){
    // Brushed steel, recessed panel lines and a white deck datum.
    base*=.83+.14*facets+.081*fine+.05*h2(floor(vec2(ground.x*4.,ground.y*91.)));
    float seam=band(uv.y-.523,.008)*smoothstep(.23,.41,uv.x);
    base*=1.-seam*.5;
    base+=vec3(.09,.115,.119)*band(uv.y-.509,.006)*smoothstep(.23,.41,uv.x);
    float line=band(uv.x-.49,.009)*band(uv.y-.475,.12);
    base+=vec3(.16,.17,.17)*line;
  }else{
    base*=.79+.057*floor(facets*6.)+.10*fine;
    if(biome>3.5 && biome<4.5){
      float tide=shard(ground*1.8+vec2(flowTime*.15,-.09*flowTime));
      float core=band(tide*.34+.66*facets-.51,.019);
      lightInk+=vec3(.16,.032,.36)*core*(.5+.5*fine);
    }else if(biome>4.5 && biome<5.5){
      base*=.94+.095*sin(23.*ground.y+6.*facets+2.*ground.x);
    }else if(biome>5.5){
      lightInk+=vec3(.024,.135,.23)*band(facets+.057*fine-.5,.012);
    }
    // Powdery frost or mineral flecks at the margins of earthen tiles.
    base+=vec3(.105)*smoothstep(.74,.92,fine)*smoothstep(.23,.79,radius);
  }
  base*=1.-.125*rim-.34*occlusion;
  base*=1.-.24*band(radius-.879,.008);
  base+=vec3(.061,.068,.071)*band(radius-.893,.006);
  // Long, soft cloud shadows unify the board under the same sky.
  base*=.91+.14*smoothstep(.27,.68,shard(ground*.144+vec2(.015*flowTime,0.)));
  diffuseColor.rgb=base;
  totalEmissiveRadiance+=lightInk;
`

function surfaceMesh(group,b,attributes){
  const mesh=b.mesh(group)
  mesh.name='deck surfaces'
  mesh.castShadow=false
  mesh.geometry.setAttribute('cell',new T.Float32BufferAttribute(attributes,4))
  mesh.material.roughness=.81
  const clock={value:0}
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.flowTime=clock
    shader.vertexShader='attribute vec4 cell; varying vec4 vCell; varying vec2 vLand;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vCell=cell; vLand=position.xz;')
    shader.fragmentShader=header+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n'+finish)
  }
  return clock
}

// The rim is a set of chamfered metal rails. Do not build a buried wall
// between two level cells: even the widest board stays in three static draws.
function panel(b,A,B,C,D,lit,base=lit){
  const u=new T.Color(lit),v=new T.Color(base)
  for(const [pos,k] of [[A,u],[B,u],[C,v],[C,v],[B,u],[D,v]]){
    b.positions.push(...pos)
    b.colors.push(k.r,k.g,k.b)
  }
}
function pin(x,y,z,i,r){
  const a=i*PI/3
  return [x+Math.cos(a)*r,y,z+Math.sin(a)*r]
}
const dirs=Array.from({length:6},(_,i)=>i)
function surround(b,a,pt,p,adj,t,deck){
  const {x,y,z}=pt
  for(const i of dirs){
    const neighbor=adj[i],edge=!neighbor||neighbor.void
    const dy=edge?-2.1:elevation(neighbor)
    const drop=edge||dy<y
    const angle=(i+.5)*PI/3,s=Math.sin(angle),c=Math.cos(angle),turn=PI/2-angle
    function strip(r1,y1,r2,y2,col,shade){
      panel(b,pin(x,y+y1,z,i,r1),pin(x,y+y1,z,i+1,r1),
        pin(x,y+y2,z,i,r2),pin(x,y+y2,z,i+1,r2),col,shade)
    }
    const skin=deck?rail:blend(p[5],p[1],.29)
    const band=deck?0x344250:blend(p[4],trim,.5)
    strip(.922,0,.963,-.022,shade(skin,1.42),skin)
    strip(.963,-.022,.987,-.061,shade(skin,.88),shade(band,.89))
    strip(.987,-.061,1,-.078,trim,0x172433)
    if(!drop)continue
    const foot=Math.max(.2,y-dy-.037)
    strip(.989,-.078,.989,-.125,0x111c29)
    strip(.989,-.125,.998,-.17,skin,shade(band,1.12))
    strip(.998,-.17,.998,-foot,shade(band,1.12),0x111d2e)
    const rim=(q,d,h,w,depth,height,color,batch=b,tilt=0)=>
      batch.box(x+c*d+s*q,y+h,z+s*d-c*q,w,height,depth,color,turn+tilt)
    // Wall stiffeners, recessed conduits, yellow safety paint and edge lights.
    if(foot>.36){
      for(const sign of [-1,1]){
        rim(sign*.336,.865,-foot*.51-.06,.071,.055,foot-.19,shade(skin,.81))
        rim(sign*.336,.896,-.247,.066,.017,.083,deck?paint:rail)
      }
      rim(0,.868,-.262,.51,.027,.118,trim)
      rim(0,.887,-.236,.386,.014,.031,deck?0xffcf65:shade(p[6],.67),a)
      if(foot>.75)rim(0,.874,-.594,.85,.029,.055,shade(skin,.61))
    }
    if(edge||deck){
      rim(0,.77,.005,.77,.052,.008,edge?paint:zinc)
      for(let k=-2;k<=2;k++)rim(k*.11,.766,.011,.049,.062,.004,trim,b,.43)
      for(const sign of [-1,1])rim(sign*.378,.785,.016,.066,.079,.038,zinc)
    }else if(!t.river){
      rim(0,.77,.009,.39,.048,.01,shade(skin,.66))
      for(let k=-1;k<=1;k++)rim(k*.105,.771,.017,.064,.034,.007,0xf1c567)
    }
  }
}

function decal(b,x,y,z,ang,along,normal,w,d,color){
  const c=Math.cos(ang),s=Math.sin(ang)
  const pt=(a,k)=>[x+(along+a)*c-(normal+k)*s,y,z+(along+a)*s+(normal+k)*c]
  panel(b,pt(-w/2,-d/2),pt(w/2,-d/2),pt(-w/2,d/2),pt(w/2,d/2),color)
}
function flightDeck(b,a,pt,t,sign){
  const {x,y,z}=pt
  const flip=sign>0?PI:0
  const mark=(u,v,w,h,ink,layer=0)=>decal(b,x,y+.005+layer*.002,z,flip,u,v,w,h,ink)
  // These two parallel guides echo the white and muted red lines on the bridge.
  if(t.c%2===0){
    mark(-.307,0,.02,1.48,0xbac5bd)
    mark(-.26,0,.07,1.48,0xb85943)
    mark(.29,0,.019,1.48,zinc)
    for(const k of [-1,1])mark(.35,k*.594,.084,.019,0xc4ceca)
  }else{
    for(const k of [-1,1]){
      mark(-.35,k*.446,.194,.024,zinc)
      mark(-.433,k*.388,.026,.115,zinc)
      mark(.393,k*.434,.062,.029,paint)
    }
  }
  if(!t.high){
    const k=(t.r+t.c)%2?1:-1
    mark(.02,k*.643,.35,.125,trim,1)
    for(let i=-3;i<=3;i++)mark(.02+i*.044,k*.643,.016,.112,rail,2)
    for(const j of [-1,1])mark(.021+j*.207,k*.643,.021,.075,zinc)
  }
  if(!t.mine&&!t.rock&&!t.hazard){
    for(const j of [-1,1]){
      const h=flip-j*.69
      decal(b,x,y+.011,z,h,.061,j*.111,.168,.037,0xc4c9b6)
    }
    a.box(x-sign*.173,y+.011,z,.023,.004,.151,0xefad4d)
  }
}
function growth(b,world,pt,rnd,p){
  const {x,y,z}=pt
  const angle=rnd()*TAU
  const cx=x+Math.cos(angle)*.626,cz=z+Math.sin(angle)*.626
  if(world==='shoal'){
    // Clusters of coral growing from the edges of the dry shelves.
    for(let i=-1;i<=1;i++){
      const h=.115+rnd()*.19,tip=rnd()<.6?0xffb49b:0x7effed
      b.shard(cx+i*.052,y+.007,cz,.055,h,i*.1,0x384873,tip)
    }
  }else if(world==='classic'){
    // Folded blades with sparse ochre seed heads.
    for(let n=0;n<10;n++){
      const px=cx+rnd()*.24-.12,pz=cz+rnd()*.22-.11,h=.056+rnd()*.146
      const dx=rnd()*.14-.04
      b.tri([px-.027,y+.008,pz],[px+.029,y+.008,pz+.013],[px+dx,y+h,pz+.057],
        n===0?0xffca75:blend(0x426846,0xb5c776,rnd()))
    }
  }else{
    for(let i=0;i<4;i++){
      const r=.028+rnd()*.073
      b.slab(cx+rnd()*.189-.095,y+r*.63,cz+rnd()*.19-.095,r*.68,r*.64,5,
        shade(p[1],.7+rnd()*.55),p[5],rnd()*PI,1.44)
    }
  }
}

function alert(a,pt,t,p,world){
  const {x,y,z}=pt
  for(let i=0;i<6;i++){
    const r=(i+.5)*PI/3
    a.box(x+.708*Math.cos(r),y+.022,z+.708*Math.sin(r),.168,.012,.036,p[6],PI/2-r)
  }
  if(t.rock||t.mine)return
  const ink=p[6],d=y+.022
  if(world==='thunder'){
    a.tri([x+.09,d,z-.36],[x-.218,d,z+.02],[x+.054,d,z+.02],ink)
    a.tri([x-.09,d,z+.36],[x+.218,d,z-.02],[x-.054,d,z-.02],ink)
  }else if(world==='polar'){
    for(let i=0;i<3;i++)decal(a,x,d,z,i*PI/3,0,0,.519,.021,ink)
    a.ring(x,d+.001,z,.136,.037,6,ink)
  }else if(world==='storm'){
    for(let i=-1;i<=1;i++)decal(a,x,d,z,-.32,0,i*.117,i?.32:.554,.038,ink)
  }else{
    const n=world==='abyss'?4:3
    a.ring(x,d,z,.308,.048,n,ink,-PI/2)
    a.ring(x,d+.001,z,.127,.068,n,ink,-PI/2)
  }
}

export function layPlates(group,b,a,map,tiles){
  const mesh=new Batch(),attrs=[],p=themes[map.id]
  const board={cols:map.cols,rows:map.rows,tiles}
  for(const t of tiles){
    if(t.void)continue
    const rnd=stream(t,81),pt=loc(t,map),{x,y,z}=pt
    const adj=dirs.map(i=>step(board,t,(i+2)%6))
    const heights=adj.map(n=>n&&!n.void&&elevation(n)>y?1:0)
    const rear=Math.min(t.c,map.cols-1-t.c)
    const deck=rear<2&&!t.river&&!t.hazard
    const kind=deck?7:t.river?(map.id==='polar'?3:map.id==='volcano'?(t.hazard?2:1.7):1):
      t.hazard?({abyss:4,storm:5,thunder:6,volcano:2,polar:3})[map.id]||0:0
    let face=t.river?p[3]:t.high?p[1]:p[2]
    if(deck)face=blend(t.high?0x80939b:t.c%2?0x606e7c:0x4e5c68,p[1],.123)
    else if(t.hazard)face=blend(face,p[3],.58)
    const color=shade(face,.91+rnd()*.142)
    surround(b,a,pt,p,adj,t,deck)
    for(const i of dirs){
      const h=heights[i]
      const A=pin(x,y,z,i,.922),B=pin(x,y,z,i+1,.922)
      const C=[(A[0]+B[0])*.5,y,(A[2]+B[2])*.5]
      for(const [u,v,hu,hv] of [[A,C,Math.max(h,heights[(i+5)%6]*.83),h],[C,B,h,Math.max(h,heights[(i+1)%6]*.83)]]){
        mesh.tri([x,y,z],v,u,color)
        attrs.push(0,0,0,kind,v[0]-x,v[2]-z,hv,kind,u[0]-x,u[2]-z,hu,kind)
      }
    }
    if(deck)flightDeck(b,a,pt,t,Math.sign(x))
    // Short twin chevrons on the crest match the elevation key on the map.
    if(t.high&&!t.rock&&!t.hazard){
      for(const face of [-1,1])for(const side of [-1,1]){
        for(const [q,tint] of [[.019,0x414852],[0,0xffedab]]){
          const px=x+side*.074,pz=z+face*(.615+q)
          decal(b,px,y+(q?.013:.016),pz,face*side*.47,0,0,.176,.035,tint)
        }
      }
    }
    if(t.hazard)alert(a,pt,t,p,map.id)
    if(!deck&&!t.mine&&!t.rock&&!t.hazard&&!t.river){
      if(rnd()<.37)growth(b,map.id,pt,rnd,p)
    }
  }
  return surfaceMesh(group,mesh,attrs)
}
