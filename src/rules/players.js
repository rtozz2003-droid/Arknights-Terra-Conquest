import {SEA} from '../raid.js'

// In 1v2 the second enemy keeps its original board seat (3). New games
// store three commanders contiguously. Older saves still share one enemy.
export const sideOf=(s,seat)=>s.mode==='raid'?Number(seat===SEA):seat%2

export function playerId(s,seat) {
  if(s.mode==='1v2'&&seat===3)return s.teams.length===3?2:1
  return seat
}

export function owner(s,piece) {
  return s.teams[playerId(s,piece.seat??piece.team)]
}

// In older snapshots lingering effects carried only a side and a caster ID.
export function effectSeat(s,effect) {
  return effect.seat??s.pieces.find(p=>p.id===effect.id)?.seat??effect.team
}
