import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {FieldFX} from '../src/fieldfx.js'
import {SPECS,STATUSES} from '../src/roster.js'
import {ZONES,pulseFields} from '../src/skills.js'
import {actions,applyAction,createGame,dist,hazardInfo,BUILDINGS} from '../src/rules.js'
import {context,spawnPiece} from '../src/rules/combat.js'
import {forecast} from '../src/rules/maps.js'
import {tileKey,loc} from '../src/terrain.js'

const cell={c:5,r:4}
function board(map='classic',mode='1v1'){
  const game=createGame({map,mode,seed:4352})
  const parent=new T.Group(),fx=new FieldFX(parent)
  game.pieces=[]
  game.events=[]
  const world={
    team:0,game,objects:new Map(),position:t=>loc(game.tiles[t.r*game.cols+t.c],game),
    get hazard(){return hazardInfo(game)}
  }
  const ctx=context(game)
  function add(spec,point=cell,team=0){
    game.tiles[point.r*game.cols+point.c].rock=0
    const p=spawnPiece(ctx,team,spec,point)
    const node=new T.Group()
    node.position.copy(world.position(p))
    world.objects.set(p.id,{node,info:p,shield:p.shield})
    return p
  }
  function frame(now=1000){
    fx.frame(now)
    assert.ok(parent.children.length<=2)
    const hash=createHash('sha256')
    let total=0
    for(const m of parent.children){
      const n=m.geometry.drawRange.count
      assert.equal(m.visible,n>0)
      assert.equal(m.material.depthWrite,false)
      total+=n
      for(const attr of Object.values(m.geometry.attributes)){
        assert.ok(n<=attr.count&&n%3===0)
        const used=attr.array.subarray(0,n*attr.itemSize)
        assert.ok(used.every(Number.isFinite))
        hash.update(used)
      }
    }
    return total?hash.digest('hex'):''
  }
  return {game,world,parent,fx,ctx,add,frame}
}

test('每项状态、护盾、寒冷和被动层数独立可见，移动跟随，消失和同局存读档无残留',()=>{
  const variants=new Set()
  const {game,world,add,fx,frame}=board()
  const p=add('kazdel_01')
  fx.sync(world,0,true)
  assert.equal(frame(),'')
  for(const key of [...Object.keys(STATUSES),'cold','stride','fed','remains','shield']){
    const node=world.objects.get(p.id)
    if(STATUSES[key])p.status[key]=2
    else if(key==='shield')node.shield=18
    else p[key]=2
    fx.sync(world,100,true)
    const stamp=frame()
    assert.ok(stamp,key)
    assert.notEqual(stamp,frame(1542),key)
    assert.ok(!variants.has(stamp),key)
    variants.add(stamp)
    node.node.position.x+=1
    assert.notEqual(stamp,frame(),key)
    node.node.position.x-=1
    node.node.visible=false
    assert.equal(frame(),'',key)
    node.node.visible=true
    p.status={}
    node.shield=0
    delete p[key]
    fx.sync(world,1000)
    assert.equal(frame(1100),'',key)
  }
  p.status={stun:1}
  fx.cue({actor:42,hit:2900,arrivals:new Map([[tileKey(p),3000]])})
  fx.sync(world,2100)
  assert.equal(frame(2999),'')
  assert.ok(frame(3000))
  game.pieces=[]
  fx.sync(world,3200)
  assert.equal(frame(3200),'')
})

test('五阵营地面场覆盖实际格与高差，生效时机、颜色归属、过期脉冲与释放',()=>{
  const styles=new Set()
  for(const kind of Object.keys(ZONES)){
    const {game,world,ctx,fx,frame,parent}=board()
    const effect=Object.values(SPECS).find(s=>s.skill?.fx?.field===kind)
    assert.ok(effect,kind)
    const zone={kind,...cell,radius:1,team:0,round:1,remaining:1,effect:effect.id}
    game.fields=[zone]
    const before=JSON.stringify(game)
    fx.cue({actor:1,hit:1500,arrivals:new Map([[tileKey(cell),1500]]),spec:effect})
    fx.sync(world,1000)
    assert.equal(frame(1450),'')
    const idle=frame(2520)
    assert.ok(idle)
    assert.notEqual(idle,frame(3300))
    styles.add(idle)
    const cells=fx.zones[0].cells
    assert.equal(cells.length,7)
    for(const t of game.tiles){
      const item=cells.find(c=>c.key===tileKey(t))
      assert.equal(!!item,!t.void&&dist(t,cell)<=1)
      if(item)assert.ok(Math.abs(item.p[1]-world.position(t).y-.113)<1e-5)
    }
    assert.equal(before,JSON.stringify(game))
    world.team=1
    fx.sync(world,2300)
    assert.notEqual(idle,frame(2520))
    pulseFields(ctx,0)
    assert.equal(game.fields.length,0)
    const e=game.events.find(e=>e.kind===kind)
    assert.ok(e,kind)
    fx.trigger(e,world.position(e),3500,game.map)
    fx.sync(world,3500)
    assert.ok(frame(3900))
    assert.equal(frame(4800),'')
    let freed=0
    for(const m of parent.children){
      m.geometry.addEventListener('dispose',()=>freed++)
      m.material.addEventListener('dispose',()=>freed++)
    }
    fx.clear()
    assert.equal(freed,4)
    assert.equal(parent.children.length,0)
  }
  assert.equal(styles.size,5)
})

test('交叠场域、地图边缘、延时火力与叠层满场不截断后续特效',()=>{
  const {game,world,fx,frame,parent}=board()
  const {c,r}=game.tiles.find(t=>!t.void&&game.tiles.some(q=>q.void&&dist(t,q)===1))
  const corner={c,r}
  game.shells=[{id:1,team:1,round:2,...corner,radius:1,fromC:2,fromR:4}]
  fx.sync(world,0,true)
  assert.deepEqual(fx.shells[0].cells.map(v=>v.key),game.tiles.filter(t=>!t.void&&dist(t,corner)<=1).map(tileKey))
  assert.notEqual(frame(),frame(1710))
  game.shells=[]
  game.fields=[]
  for(const team of [0,1])for(const kind of Object.keys(ZONES)){
    game.fields.push({kind,...corner,team,radius:2,remaining:2})
    game.fields.push({kind,...cell,team,radius:2,remaining:2})
  }
  fx.sync(world,0,true)
  assert.ok(frame())
  assert.equal(fx.zones.length,20)
  assert.ok(fx.overlaps.some(cell=>cell.layers.length===10))
  assert.ok(fx.body.count>8192)
  assert.equal(parent.children.length,2)
  fx.dispose()
  fx.sync(world,0,true)
  assert.ok(frame())
  game.fields=[]
  fx.sync(world,1200)
  assert.equal(fx.overlaps.length,0)
  assert.equal(frame(1250),'')
})

test('天气预警严格遵循避风格与保存后的雷击范围，五种天气均有命中与空场回收',()=>{
  for(const map of ['storm','thunder','volcano','polar','abyss']){
    const {game,world,fx,frame}=board(map)
    game.round=3
    forecast(game)
    fx.sync(world,0,true)
    assert.ok(frame(),map)
    assert.notEqual(frame(),frame(1234),map)
    assert.deepEqual(fx.weather.map(w=>w.p),hazardInfo(game).tiles.map(t=>{
      const p=world.position(t)
      return [p.x,p.y+.108,p.z]
    }))
    game.round=4
    for(const t of game.tiles)t.hazard=false
    fx.trigger({type:'hazard'},world.position(cell),1500,map)
    fx.sync(world,1500)
    assert.equal(fx.weather.length,0)
    assert.ok(frame(1680))
    assert.equal(frame(2350),'')
  }
})

test('设施回路、影响范围与充能/干扰目标区分敌我',()=>{
  for(const id in BUILDINGS){
    const {game,world,fx,frame,add}=board()
    const p=add(id)
    const friend=add('kazdel_02',{c:6,r:4},0),enemy=add('ursus_01',{c:4,r:4},1)
    fx.sync(world,0,true)
    assert.ok(frame(),id)
    assert.notEqual(frame(),frame(1332),id)
    const source=fx.stations[0]
    if(['furnace','charger','jammer'].includes(id)){
      assert.equal(source.cells.length,game.tiles.filter(t=>!t.void&&dist(t,p)<=BUILDINGS[id].range).length)
      if(id!=='furnace')assert.deepEqual(source.targets.map(o=>o.info.id),[id==='jammer'?enemy.id:friend.id])
    }
    game.pieces=[]
    fx.sync(world,1580)
    assert.equal(frame(1700),'')
  }
})

test('四人联机第 3、4 席能预览个人法术和设施，击倒赞助无人机无需读取他人手牌',()=>{
  for(const seat of [2,3]){
    const {game,world,fx,add,frame}=board('classic','2v2')
    game.beacon=null
    game.turn=seat
    game.round=13
    world.team=seat%2
    add('kazdel_base',{c:4,r:4},seat)
    add('kazimierz_base',{c:9,r:4},seat^1)
    const target=add('kazimierz_07',cell,seat^1)
    target.hp=1
    add('furnace',{c:6,r:4},seat^2)
    Object.assign(game.teams[seat],{faction:'kazdel',hand:['kazdel_t3'],buildings:['charger','jammer']})
    game.teams=game.teams.map((player,i)=>i===seat?player:{faction:player.faction,stats:player.stats})
    const options=actions(game),snapshot=JSON.stringify(game)
    fx.sync(world,0,true)
    fx.aim(world,options.find(a=>a.type==='play'&&!dist(a,target)))
    assert.deepEqual(fx.preview.dots.map(q=>[q.id,q.ally]),[[target.id,false]])
    assert.equal(fx.preview.areas.length,1)
    assert.ok(frame())
    for(const index of [0,1]){
      const a=options.find(cmd=>cmd.type==='build'&&cmd.index===index)
      assert.ok(a)
      fx.aim(world,a)
      const range=BUILDINGS[game.teams[seat].buildings[index]].range
      const cells=game.tiles.filter(t=>!t.void&&dist(a,t)<=range).map(tileKey)
      assert.deepEqual(fx.preview.areas[0].cells.map(t=>t.key),cells)
      assert.ok(frame())
    }
    assert.equal(JSON.stringify(game),snapshot)
  }
})

test('全部技能和法术预览遵循真实结算，不修改对局，连锁顺序及延迟爆发范围准确',()=>{
  let n=0
  for(const def of Object.values(SPECS)){
    if(!def.skill)continue
    const {game,world,fx,add,frame}=board()
    const team=game.teams[0]
    team.faction=def.faction
    const spell=def.kind==='spell'
    const base=add(def.faction+'_base',{c:4,r:4})
    add('ursus_base',{c:9,r:4},1)
    const actor=def.kind==='unit'?add(def.id,{c:5,r:4}):base
    actor.energy=SPECS[actor.spec].maxEnergy
    actor.stride=2
    actor.moved=actor.acted=actor.usedSkill=false
    const target=add('ursus_10',{c:actor.c+1,r:4},1)
    add('ursus_12',{c:actor.c+1,r:5},1)
    add('ursus_04',{c:actor.c+2,r:4},1)
    const ally=add('columbia_04',{c:actor.c,r:3})
    game.round=2
    team.gold=200
    if(spell)team.hand=[def.id]
    if(def.skill.fx.chargeLane)Object.assign(target,{c:5,r:6})
    const desired=({enemy:target,ally,tile:target,self:actor,empty:{c:actor.c,r:5}})[def.skill.target]
    const tile=game.tiles.find(t=>!dist(t,desired))
    switch(def.skill.fx.tactic){
      case 'rally':ally.acted=true;break
      case 'reset':ally.acted=ally.usedSkill=true;break
      case 'march':ally.bornRound=game.round;break
      case 'freeze':Object.assign(tile,{mine:1,stock:64});break
      case 'swap':add('kazimierz_05',{c:3,r:3});break
      case 'pull':target.c=7;break
      case 'invert':target.shield=20;break
      case 'drag':game.fields=[{kind:'tide',team:0,c:6,r:4,radius:1,round:3,remaining:2}];break
      case 'dive':tile.river=true;break
      case 'wall':tile.mine=tile.stock=0;break
      case 'raise':tile.high=false;break
    }
    const cmd=actions(game).find(a=>(spell?a.type==='play':a.type==='skill'&&a.id===actor.id)&&!dist(a,desired))
    assert.ok(cmd,def.id)
    const snapshot=JSON.stringify(game)
    fx.sync(world,0,true)
    fx.aim(world,cmd)
    const {dots,areas}=fx.preview
    assert.equal(JSON.stringify(game),snapshot,def.id)
    assert.ok(frame(),def.id)
    const projected=JSON.parse(snapshot)
    assert.ok(applyAction(projected,cmd),def.id)
    const cue=projected.events.find(e=>e.type==='skill'&&e.source)
    const targets=cue.targets.map(t=>game.pieces.find(p=>!dist(p,t))?.id).filter(Boolean)
    assert.deepEqual(dots.map(q=>q.id),targets,def.id)
    if(def.id==='columbia_05'){
      assert.equal(areas[0].cells.length,6)
      assert.ok(areas[0].cells.every(t=>t.d===1))
      assert.equal(fx.preview.chain,false)
    }
    if(def.id==='columbia_t1'){
      assert.equal(areas.length,1)
      assert.equal(areas[0].cells.length,7)
      assert.equal(fx.preview.chain,false)
      assert.ok(dots.every(q=>q.ally))
    }
    if(def.skill.fx.pierce){
      const line=[{c:6,r:4},{c:7,r:3},{c:8,r:3}]
      const last=game.tiles[3*game.cols+8]
      assert.ok(last.rock)
      assert.deepEqual(areas[0].cells.map(c=>c.key).sort(),line.slice(0,2).map(tileKey).sort(),'第三格有岩石，贯穿预览在岩前停止')
      fx.aim(world,null)
      last.rock=0
      fx.aim(world,cmd)
      assert.deepEqual(fx.preview.areas[0].cells.map(c=>c.key).sort(),line.map(tileKey).sort(),'开路后预览恢复为完整三格')
    }
    const changed=projected.tiles.filter((t,i)=>t.temporary&&!game.tiles[i].temporary)
    if(changed.length)assert.deepEqual(areas[0].cells.map(c=>c.key),changed.map(tileKey),def.id)
    for(const z of [...(projected.fields||[]),...projected.shells]){
      if(game.fields.some(old=>JSON.stringify(old)===JSON.stringify(z)))continue
      const expected=game.tiles.filter(t=>!t.void&&dist(z,t)<=(z.radius||0)).map(tileKey)
      assert.ok(areas.some(a=>JSON.stringify(a.cells.map(c=>c.key))===JSON.stringify(expected)),def.id)
    }
    fx.aim(world,null)
    assert.equal(fx.preview,null)
    n++
  }
  assert.equal(n,120)
})

test('仅投嗣预览拟嗣落点，集养者实际受伤后才额外显示分身落点',()=>{
  for(const type of ['attack','skill'])for(const shield of [0,60]){
    const {game,world,fx,add}=board()
    for(const t of game.tiles)Object.assign(t,{high:false,river:false,rock:0})
    add('seaborn_base',{c:1,r:2})
    add('seaborn_base',{c:9,r:4},1)
    const mother=add('seaborn_13',{c:3,r:4}),target=add('seaborn_14',{c:5,r:4},1)
    mother.energy=SPECS[mother.spec].maxEnergy
    mother.moved=mother.acted=mother.usedSkill=false
    game.round=2
    target.hp=66
    target.shield=shield
    const cmd=actions(game).find(a=>a.type===type&&a.id===mother.id&&!dist(a,target))
    assert.ok(cmd)
    const before=JSON.stringify(game)
    fx.aim(world,cmd)
    assert.equal(JSON.stringify(game),before)
    assert.ok(applyAction(game,cmd))
    const spawns=game.events.filter(e=>e.type==='spawn')
    assert.deepEqual(spawns.map(e=>e.source),[
      ...(shield?[]:['seaborn_split']),
      ...(type==='skill'?['seaborn_injector']:[])
    ])
    assert.deepEqual(fx.preview.areas.map(a=>a.cells[0].key),spawns.map(tileKey))
    if(spawns.length===2)assert.notEqual(fx.preview.areas[0].color,fx.preview.areas[1].color)
  }
})

test('破土、眩晕、折刺、分裂和侵蚀有独立特效，折刺碎片不延伸到邻兵脚下',()=>{
  const signatures=new Set()
  for(const text of ['破土震荡','眩晕打击','折刺','应激分裂','侵蚀爆发']){
    const {fx,parent,frame}=board()
    fx.trigger({type:'skill',text},new T.Vector3(),400,'classic')
    assert.equal(frame(399),'')
    signatures.add(frame(640))
    if(text==='折刺')for(let t=640;t<1020;t+=32){
      frame(t)
      for(const m of parent.children){
        const {attributes,drawRange}=m.geometry
        for(let i=0;i<drawRange.count;i++)
          assert.ok(Math.hypot(attributes.position.getX(i),attributes.position.getZ(i))<=1.05)
      }
    }
    assert.equal(frame(1031),'')
    fx.dispose()
  }
  assert.equal(signatures.size,5)
})
