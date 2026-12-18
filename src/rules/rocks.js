export const ROCK_HP=130
export const REEF_ROCK_HP=80
export const WALL_HP=80

export function rockHp(map,t){
  if(t?.temporary?.kind==='wall')return WALL_HP
  return map==='shoal'?REEF_ROCK_HP:ROCK_HP
}

// Old saves used double durability. Keep partially damaged rocks breakable
// and leave temporary blood crystals alone.
export function upgradeRocks(s){
  if(s.rockHp!=null)return
  s.rockHp=rockHp(s.map)
  for(const t of s.tiles)if(t.rock&&t.temporary?.kind!=='wall')t.rock=Math.ceil(t.rock/2)
}
