import * as T from 'three'
import {Batch,dice,clearScenery} from './scenery.js'
import {drawVistas} from './vistas.js'
import {drawDeposit} from './deposits.js'
import {layPlates} from './plates.js'
export {drawDeposit}
export const themes={
  classic:['#132535',0x9aae83,0x739780,0x1a869b,0x726b66,0x426362,0xffca71],
  volcano:['#321c24',0xa67e70,0x855c59,0xa03928,0x483440,0x312836,0xffce52],
  polar:['#19344a',0xb4d1d8,0x82a5b7,0x4a99bb,0x68889b,0x48677d,0xeafaff],
  storm:['#2e2938',0xc7a575,0xb68b67,0x8b624f,0x684a42,0x825c49,0xffdc99],
  shoal:['#0d2436',0x80b5ae,0x46858d,0x126080,0x233e51,0x285965,0x6ffde6],
  abyss:['#191530',0x9886aa,0x735e98,0x49358c,0x433255,0x463557,0xe37cfc],
  thunder:['#1a273c',0x8399ab,0x5b7888,0x415777,0x415469,0x364659,0x9beaff]
}
export const tileKey=t=>t.c+','+t.r
// Center of rotation passes through the odd-column home docks. Keep the
// largest cliff below half of a projected cell so a mine behind it stays visible.
export const elevation=t=>t.high?.44:t.river?-.205:0
export const loc=(t,map)=>new T.Vector3((t.c-(map.cols-1)/2)*1.5,elevation(t),(t.r+(t.c%2)*.5-map.rows*.5)*Math.sqrt(3))
// Do not let a mine being occupied or a rock being removed advance another
// tile's random stream. Keep the surrounding diorama and base tiles on the GPU.
export function stream(t,salt){
  const key=(t.c+1)*977+(t.r+1)*65537
  return dice(Math.imul(key^salt,0x9e3779b1)>>>0)
}
export function makeLand(group,map,tiles){
  const b=new Batch(),a=new Batch(),p=themes[map.id]
  const clock=layPlates(group,b,a,map,tiles)
  const rotors=drawVistas(b,a,map,p,group)
  b.mesh(group).name='plateau'
  if(a.positions.length)a.mesh(group,true).name='waypoints'
  const details=new T.Group()
  group.add(details)
  const update=(current,occupied)=>{
    clearScenery(details)
    const body=new Batch(),glow=new Batch()
    for(const tile of current)if(!tile.void&&(tile.rock||tile.mine))drawDeposit(body,glow,map,tile,occupied)
    if(body.positions.length)body.mesh(details).name='deposits'
    if(glow.positions.length)glow.mesh(details,true).name='ore highlights'
  }
  update.frame=seconds=>{
    clock.value=seconds
    for(let i=0;i<rotors.length;i++)rotors[i].rotation.z=(i?1:-1)*seconds*.54
  }
  return update
}
