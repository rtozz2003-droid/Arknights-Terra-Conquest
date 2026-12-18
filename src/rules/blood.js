export const BLOOD_LIMIT=5
export const BLOOD_PER_STACK=3
const stacksAfter=(piece,gain)=>Math.min(BLOOD_LIMIT,(piece.status.blood||0)+gain)
export const bloodBonus=(piece,gain=0)=>stacksAfter(piece,gain)*BLOOD_PER_STACK

// One reward per grant, even if the grant is multiple stacks or already capped.
export function gainBlood(ctx,piece,amount){
  if(!(amount>0))return
  piece.status.blood=stacksAfter(piece,amount)
  const shield=bloodBonus(piece)
  piece.shield+=shield
  ctx.event('shield',piece,shield,'沸血')
}
