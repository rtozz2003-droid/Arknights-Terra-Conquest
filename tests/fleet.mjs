import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeModel,animateModel} from '../src/models.js'
import {FACTIONS,SPECS} from '../src/roster.js'
import {BattleFX} from '../src/effects.js'
import {livery} from '../src/models/mesh.js'

const ships=FACTIONS.map(f=>SPECS[f.base]).filter(s=>s.model==='ship')
const equipment={
  kazdel:['scan','radar'],
  ursus:['rotorL','rotorR','float'],
  kazimierz:['plume'],
  columbia:['scan','radar','crystal']
}

test('所有陆行旗舰的艇体与可动机构互不混用',()=>{
  assert.deepEqual(ships.map(s=>s.faction).sort(),Object.keys(equipment).sort())
  const hulls=[]
  for(const spec of ships){
    const ship=makeModel(spec)
    assert.equal(ship.children.length,equipment[spec.faction].length+1)
    const pos=ship.getObjectByName('chassis').geometry.attributes.position
    assert.ok(hulls.every(other=>other.count!==pos.count||other.array.some((v,i)=>v!==pos.array[i])),'duplicate hull')
    hulls.push(pos)
    const moving=equipment[spec.faction].map(id=>ship.getObjectByName(id))
    ship.updateMatrixWorld()
    const pose=moving.map(obj=>obj.matrix.clone())
    animateModel(ship,.793,1)
    ship.updateMatrixWorld()
    for(const [i,obj] of moving.entries())assert.ok(!obj.matrix.equals(pose[i]))
    animateModel(ship,.793,0)
    assert.equal(ship.getObjectByName('chassis').position.y,0)
  }
})

test('金桂号没有悬浮晶体，盔缨全程扣在舰桥上并避开顶板和两侧支座',()=>{
  const ship=makeModel(SPECS.kazimierz_base)
  assert.equal(ship.getObjectByName('crystal'),undefined)
  const hull=ship.getObjectByName('chassis'),plume=ship.getObjectByName('plume')
  const points=plume.geometry.attributes.position
  const point=new T.Vector3()
  const pin=new T.Vector3(-.46,1.397,0)
  for(const type of ['idle','move','attack','skill','hurt']){
    for(let i=0;i<=48;i++){
      const progress=i/48
      animateModel(ship,progress*6,type==='move'?1:0,{type,progress})
      plume.updateMatrix()
      assert.ok(point.copy(plume.position).sub(hull.position).distanceTo(pin)<1e-6)
      for(let j=0;j<points.count;j++){
        point.fromBufferAttribute(points,j).applyMatrix4(plume.matrix).sub(hull.position)
        assert.ok(point.y>1.348,'plume clips the roof')
        assert.ok(Math.abs(point.z)<.069,'plume clips the socket cheeks')
      }
    }
  }
})

for(const spec of ships)test(spec.name+' 两队信号灯、俯视轮廓、动作边界与特效',()=>{
  let reference
  for(const team of [0,1]){
    const ship=makeModel(spec,team),duplicate=makeModel(spec,team)
    const hull=ship.getObjectByName('chassis')
    assert.notEqual(duplicate.getObjectByName('chassis'),hull)
    assert.equal(duplicate.getObjectByName('chassis').geometry,hull.geometry)
    const light=new T.Color(livery(spec.faction,team).light.slice(1)).multiplyScalar(2.4)
    const tint=new T.Color()
    let triangles=0,signals=0
    for(const obj of ship.children){
      const {color,position,normal}=obj.geometry.attributes
      assert.equal(color.count,position.count)
      triangles+=position.count/3
      for(let i=0;i<position.count;i++){
        if(!Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)))assert.fail('invalid vertex')
        if(new T.Vector3().fromBufferAttribute(normal,i).lengthSq()<.99)assert.fail('degenerate triangle')
        tint.fromBufferAttribute(color,i)
        if(Math.abs(tint.r-light.r)+Math.abs(tint.g-light.g)+Math.abs(tint.b-light.b)<.001)signals++
      }
    }
    assert.ok(signals>=36,'missing team lights')
    assert.ok(triangles>1000&&triangles<=9600,'fleet geometry budget')
    if(reference){
      assert.deepEqual(hull.geometry.attributes.position.array,reference.position.array)
      assert.notDeepEqual(hull.geometry.attributes.color.array,reference.color.array)
    }else reference=hull.geometry.attributes
    const box=new T.Box3().setFromObject(ship,true)
    assert.ok(box.min.y>=-.001&&box.min.y<.02,'tracks must touch ground')
    assert.ok(Math.abs(box.max.x+box.min.x)<.19&&Math.abs(box.max.z+box.min.z)<.06)
    const body=new T.Box3()
    ship.rotation.y=team?Math.PI+.21:-.21
    for(const type of ['attack','skill','hurt']){
      for(let k=0;k<=8;k++){
        animateModel(ship,k*.17,0,{type,progress:k/8})
        body.setFromObject(ship,true)
        assert.ok(body.max.y<1.89&&body.min.y>-.146,'motion crosses the health bar or sinks')
        for(const key of ['x','z'])assert.ok(Math.max(-body.min[key],body.max[key])<1.57)
      }
    }
    const scene=new T.Group(),fx=new BattleFX(scene)
    for(const type of ['attack','skill']){
      const origin=new T.Vector3(0,0,0),target=new T.Vector3(team?-2:2,0,0)
      fx.burst({spec,type,team,from:origin,to:target,start:0,duration:1000})
      assert.ok(fx.events[0].height>box.min.y&&fx.events[0].height<box.max.y)
      fx.frame(type==='attack'?500:580)
      assert.ok(scene.children.some(m=>m.visible&&m.geometry.drawRange.count>0))
      fx.frame(1100)
      assert.equal(fx.events.length,0)
    }
    fx.dispose()
  }
})
