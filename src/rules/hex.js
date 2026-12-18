// Flat topped, odd columns offset down by half a hex. Geometry never stores
// neighbours as object references: the same position survives a JSON roundtrip.
const axialSteps = [[0,-1],[1,-1],[1,0],[0,1],[-1,1],[-1,0]]

export function dist(a,b) {
  const x = a.c - b.c
  const z = a.r - (a.c >> 1) - b.r + (b.c >> 1)
  return Math.max(Math.abs(x), Math.abs(z), Math.abs(x+z))
}

export function step(state,cell,dir) {
  if(!tileAt(state,cell))return null
  const [x,z] = axialSteps[dir]
  const c = cell.c + x
  const r = cell.r + z + (c >> 1) - (cell.c >> 1)
  return tileAt(state,{c,r})
}

export function tileAt(state,cell) {
  if(!cell)return null
  const {c,r}=cell
  if(!Number.isInteger(c)||!Number.isInteger(r)||c<0||c>=state.cols||r<0||r>=state.rows)return null
  const tile=state.tiles[r*state.cols+c]
  return !tile||tile.void?null:tile
}

export function neighbors(state,cell) {
  return axialSteps.map((_,dir)=>step(state,cell,dir)).filter(Boolean)
}

function roundedAxial(x,z) {
  const y = -x-z
  let q = Math.round(x), r = Math.round(z)
  const dq = Math.abs(q-x), dr = Math.abs(r-z), dy = Math.abs(Math.round(y)-y)
  if (dq>dy && dq>dr) q = -Math.round(y)-r
  else if (dr>dy) r = -q-Math.round(y)
  return {c:q,r:r+(q>>1)}
}

// Test both sides of an exact edge. A clear line along either face is legal
// so half-turns of a board produce the same firing lanes. High ground lets a
// unit see over rocks, never across a missing section of the battlefield.
function sightLine(state,a,b,n,overRocks) {
  const az=a.r-(a.c>>1),bz=b.r-(b.c>>1)
  for(const bias of [1e-7,-1e-7]){
    let clear=true
    for(let i=1;i<n;i++){
      const p=roundedAxial((a.c*(n-i)+b.c*i)/n+bias,(az*(n-i)+bz*i)/n+2*bias)
      const t=tileAt(state,p)
      if(!t||(!overRocks&&t.rock)){clear=false;break}
    }
    if(clear)return true
  }
  return false
}

export function inRange(state,a,b,range,overRocks=false) {
  if(!a||!b)return false
  const n = dist(a,b)
  if(n>range) return false
  const from=tileAt(state,a),to=tileAt(state,b)
  if(!from||!to)return false
  if(n<2)return true
  if(!overRocks&&!from.high&&to.high&&n+1>range)return false
  return sightLine(state,a,b,n,overRocks||from.high)
}

// A last point of movement always gets the piece up a cliff. A position
// previously reached via a climb can still receive a cheaper route.
export function reachable(state,actor,budget,empty,parents,stop) {
  const start = tileAt(state,actor)
  if(!start)return []
  const left = new Map([[start,budget]])
  const frontier = [start]
  for (const here of frontier) {
    const remaining = left.get(here)
    if(remaining<=0) continue
    for (const next of neighbors(state,here)) {
      if(!empty(next)) continue
      const cost = !here.high && next.high ? 2 : 1
      const rest = stop?.(next)?0:Math.max(remaining-cost,0)
      if ((left.get(next) ?? -1) < rest) {
        left.set(next,rest)
        parents?.set(next,here)
        frontier.push(next)
      }
    }
  }
  left.delete(start)
  return [...left.keys()]
}
